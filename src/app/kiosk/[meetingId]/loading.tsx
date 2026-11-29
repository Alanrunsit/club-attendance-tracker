import { Logo } from '@/components/ui';

export default function Loading() {
  return (
    <main aria-busy="true" className="skeleton-in flex flex-1 flex-col items-center justify-center gap-4 p-8 text-ink-2">
      <Logo className="size-12" />
      <p className="text-lg">Opening the kiosk…</p>
    </main>
  );
}
