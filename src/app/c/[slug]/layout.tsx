import Link from 'next/link';
import { requireOfficer } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

export default async function ClubLayout({ children, params }: LayoutProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { club, email } = await requireOfficer(slug);

  return (
    <>
      <TopBar email={email}>
        <span className="font-medium text-zinc-900">{club.name}</span>
        <Link href={`/c/${slug}`} className="hover:text-zinc-900">
          Home
        </Link>
        <Link href={`/c/${slug}/members`} className="hover:text-zinc-900">
          Members
        </Link>
        <Link href={`/c/${slug}/settings`} className="hover:text-zinc-900">
          Settings
        </Link>
      </TopBar>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">{children}</main>
    </>
  );
}
