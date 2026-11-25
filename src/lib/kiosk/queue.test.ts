import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScanQueue, type PendingScan } from './queue';
import type { CheckInResult } from '../types';

const ok = (code: string): CheckInResult => ({
  status: 'checked_in',
  student: { id: code, first_name: 'Test', last_name: code },
});

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

// Lets pending promise callbacks run.
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createScanQueue', () => {
  it('sends scans one at a time, in order', async () => {
    const sent: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const send = async (s: PendingScan) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 50));
      sent.push(s.code);
      inFlight--;
      return ok(s.code);
    };
    const results: string[] = [];
    const q = createScanQueue({
      send,
      storage: memoryStorage(),
      onResult: (s) => results.push(s.code),
      onError: () => {},
    });

    q.add('001', 'm1');
    q.add('002', 'm1');
    q.add('003', 'm1');
    await vi.advanceTimersByTimeAsync(200);

    expect(sent).toEqual(['001', '002', '003']);
    expect(results).toEqual(['001', '002', '003']);
    expect(maxInFlight).toBe(1);
    expect(q.pending()).toEqual([]);
  });

  it('keeps a scan after a network failure and retries it', async () => {
    let fail = true;
    const send = vi.fn(async (s: PendingScan) => {
      if (fail) throw new TypeError('Failed to fetch');
      return ok(s.code);
    });
    const onResult = vi.fn();
    const onRetry = vi.fn();
    const q = createScanQueue({ send, storage: memoryStorage(), onResult, onError: vi.fn(), onRetry, retryMs: 1000 });

    q.add('00123', 'm1');
    await flush();
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(q.pending().map((s) => s.code)).toEqual(['00123']);

    fail = false;
    await vi.advanceTimersByTimeAsync(999);
    expect(onResult).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult.mock.calls[0][0].code).toBe('00123');
    expect(q.pending()).toEqual([]);
  });

  it('a scan added while retrying waits its turn behind the failed one', async () => {
    let fail = true;
    const order: string[] = [];
    const send = async (s: PendingScan) => {
      if (fail) throw new TypeError('Failed to fetch');
      order.push(s.code);
      return ok(s.code);
    };
    const q = createScanQueue({ send, storage: memoryStorage(), onResult: () => {}, onError: () => {}, retryMs: 500 });

    q.add('A', 'm1');
    await flush();
    q.add('B', 'm1');
    await flush();
    expect(order).toEqual([]);

    fail = false;
    await vi.advanceTimersByTimeAsync(500);
    expect(order).toEqual(['A', 'B']);
  });

  it.each(['meeting_closed', 'not_officer'])('drops the scan and reports %s', async (code) => {
    const send = vi.fn(async () => {
      throw new Error(code);
    });
    const onError = vi.fn();
    const q = createScanQueue({ send, storage: memoryStorage(), onResult: vi.fn(), onError, retryMs: 100 });

    q.add('X1', 'm1');
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].code).toBe('X1');
    expect(q.pending()).toEqual([]);

    await vi.advanceTimersByTimeAsync(1000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('persists the queue and restores it on create', async () => {
    const storage = memoryStorage();
    const never = () => new Promise<CheckInResult>(() => {});
    const first = createScanQueue({ send: never, storage, onResult: () => {}, onError: () => {} });
    first.add('111', 'm1');
    first.add('222', 'm1');
    expect(JSON.parse(storage.data['kiosk-queue']).map((s: PendingScan) => s.code)).toEqual(['111', '222']);

    // Page reloads: a new queue picks up where the old one left off.
    const sent: string[] = [];
    const second = createScanQueue({
      send: async (s) => {
        sent.push(s.code);
        return ok(s.code);
      },
      storage,
      onResult: () => {},
      onError: () => {},
    });
    expect(second.pending().map((s) => s.code)).toEqual(['111', '222']);
    await flush();
    expect(sent).toEqual(['111', '222']);
    expect(JSON.parse(storage.data['kiosk-queue'])).toEqual([]);
  });

  it('ignores garbage in storage', () => {
    const q = createScanQueue({
      send: async (s) => ok(s.code),
      storage: memoryStorage({ 'kiosk-queue': '{not json' }),
      onResult: () => {},
      onError: () => {},
    });
    expect(q.pending()).toEqual([]);
  });

  it('a throwing onResult does not resend the scan', async () => {
    const send = vi.fn(async (s: PendingScan) => ok(s.code));
    const q = createScanQueue({
      send,
      storage: memoryStorage(),
      onResult: () => {
        throw new Error('ui bug');
      },
      onError: () => {},
      retryMs: 100,
    });
    q.add('Z', 'm1');
    await vi.advanceTimersByTimeAsync(500);
    expect(send).toHaveBeenCalledTimes(1);
    expect(q.pending()).toEqual([]);
  });

  it('stop() before the restore kicks in means only the next queue sends', async () => {
    const storage = memoryStorage({
      'kiosk-queue': JSON.stringify([{ meetingId: 'm1', code: '777', at: 1 }]),
    });
    const firstSend = vi.fn(async (s: PendingScan) => ok(s.code));
    const first = createScanQueue({ send: firstSend, storage, onResult: () => {}, onError: () => {} });
    first.stop();

    const secondSend = vi.fn(async (s: PendingScan) => ok(s.code));
    createScanQueue({ send: secondSend, storage, onResult: () => {}, onError: () => {} });
    await flush();
    expect(firstSend).not.toHaveBeenCalled();
    expect(secondSend).toHaveBeenCalledTimes(1);
  });

  it('a stopped queue stops retrying', async () => {
    const send = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const q = createScanQueue({ send, storage: memoryStorage(), onResult: () => {}, onError: () => {}, retryMs: 100 });
    q.add('R', 'm1');
    await flush();
    q.stop();
    await vi.advanceTimersByTimeAsync(1000);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
