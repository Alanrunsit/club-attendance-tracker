import Link from 'next/link';
import { signOut } from '@/app/actions';
import { Logo } from './ui';

// App header. Club pages pass their nav as children.
export function TopBar({ email, children }: { email: string; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-5 px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight" aria-label="Club Check-In: my clubs">
          <Logo className="size-6" />
          <span className="hidden sm:inline">Club Check-In</span>
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-1 self-stretch">{children}</div>
        <span className="hidden truncate text-sm text-ink-3 md:inline">{email}</span>
        <form action={signOut}>
          <button className="rounded-md px-2 py-1 text-sm text-ink-2 transition-colors hover:bg-sunken hover:text-ink">Sign out</button>
        </form>
      </div>
    </header>
  );
}
