import Link from 'next/link';
import { signOut } from '@/app/actions';
import { Logo } from './ui';

// App header. Club pages pass the club name and their tabs. On phones the tabs
// drop to their own row so nothing collides.
export function TopBar({ email, title, children }: { email: string; title?: string; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 px-4 sm:h-14 sm:flex-nowrap sm:px-6">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-2.5 sm:h-auto sm:flex-none">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-md font-semibold tracking-tight transition-opacity hover:opacity-80"
            aria-label="Club Check-In: my clubs"
          >
            <Logo className="size-6" />
            <span className={title ? 'hidden lg:inline' : 'inline'}>Club Check-In</span>
          </Link>
          {title && (
            <>
              <span aria-hidden className="hidden text-line-strong lg:inline">
                /
              </span>
              <span className="min-w-0 truncate font-medium">{title}</span>
            </>
          )}
        </div>
        {children && (
          <div className="order-last -mx-4 flex w-[calc(100%+2rem)] items-stretch self-stretch overflow-x-auto border-t border-line px-2 sm:order-none sm:mx-0 sm:w-auto sm:min-w-0 sm:flex-1 sm:border-t-0 sm:px-0">
            {children}
          </div>
        )}
        <span className="hidden truncate text-sm text-ink-3 md:inline">{email}</span>
        <form action={signOut} className="shrink-0">
          <button className="rounded-md px-2 py-1 text-sm text-ink-2 transition-colors hover:bg-sunken hover:text-ink">Sign out</button>
        </form>
      </div>
    </header>
  );
}
