import type { CheckInResult } from '../types';

// Scans waiting to reach the database. Sent one at a time, in order, so two
// students scanning back to back are both recorded. A network failure keeps
// the scan and retries; the queue lives in localStorage so a reload keeps it.

export type PendingScan = { meetingId: string; code: string; at: number };

type KioskStorage = Pick<Storage, 'getItem' | 'setItem'>;

export type ScanQueueOptions = {
  send: (s: PendingScan) => Promise<CheckInResult>;
  storage: KioskStorage; // key 'kiosk-queue'
  onResult: (s: PendingScan, r: CheckInResult) => void;
  // The scan can never succeed (meeting ended, not an officer); it was dropped.
  onError: (s: PendingScan, e: unknown) => void;
  // The scan failed for a reason that may pass (wifi); it stays queued.
  onRetry?: (s: PendingScan, e: unknown) => void;
  retryMs?: number; // default 3000
};

const KEY = 'kiosk-queue';
const FATAL = new Set(['not_officer', 'meeting_closed']);

function isFatal(e: unknown): boolean {
  return e instanceof Error && FATAL.has(e.message);
}

function isScan(v: unknown): v is PendingScan {
  const s = v as PendingScan;
  return Boolean(s) && typeof s.code === 'string' && typeof s.meetingId === 'string' && typeof s.at === 'number';
}

function load(storage: KioskStorage): PendingScan[] {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter(isScan) : [];
  } catch {
    return [];
  }
}

export type ScanQueue = {
  add(code: string, meetingId: string): void;
  pending(): PendingScan[];
  // Stops sending and retrying (unsent scans stay in storage for the next queue).
  stop(): void;
};

export function createScanQueue(opts: ScanQueueOptions): ScanQueue {
  const retryMs = opts.retryMs ?? 3000;
  const items = load(opts.storage);
  let busy = false;
  let waiting = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const save = () => {
    try {
      opts.storage.setItem(KEY, JSON.stringify(items));
    } catch {
      // Storage full or blocked: keep going in memory.
    }
  };

  // Callbacks are UI code; a bug there must not resend or stall the queue.
  const safely = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  };

  async function pump() {
    if (busy || waiting || stopped) return;
    busy = true;
    while (items.length > 0 && !stopped) {
      const scan = items[0];
      let result: CheckInResult;
      try {
        result = await opts.send(scan);
      } catch (e) {
        if (stopped) break; // another queue owns storage now
        if (isFatal(e)) {
          items.shift();
          save();
          safely(() => opts.onError(scan, e));
          continue;
        }
        safely(() => opts.onRetry?.(scan, e));
        busy = false;
        waiting = true;
        timer = setTimeout(() => {
          waiting = false;
          void pump();
        }, retryMs);
        return;
      }
      if (stopped) break;
      items.shift();
      save();
      safely(() => opts.onResult(scan, result));
    }
    busy = false;
  }

  // Restored scans start on the next tick, so a queue stopped right away
  // (React mounting effects twice in dev) never sends them.
  if (items.length > 0) timer = setTimeout(() => void pump(), 0);

  return {
    add(code, meetingId) {
      items.push({ meetingId, code, at: Date.now() });
      save();
      void pump();
    },
    pending: () => [...items],
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
