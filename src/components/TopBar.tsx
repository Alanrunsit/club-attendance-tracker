import Link from 'next/link';
import { signOut } from '@/app/actions';

export function TopBar({ email, children }: { email: string; children?: React.ReactNode }) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
        <Link href="/" className="font-semibold">
          Club Check-In
        </Link>
        <nav className="flex flex-1 items-center gap-4 text-sm text-zinc-600">{children}</nav>
        <span className="hidden text-sm text-zinc-500 sm:inline">{email}</span>
        <form action={signOut}>
          <button className="text-sm text-zinc-600 hover:text-zinc-900">Sign out</button>
        </form>
      </div>
    </header>
  );
}
