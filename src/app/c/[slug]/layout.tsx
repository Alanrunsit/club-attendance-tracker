import { requireOfficer } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { ClubNav } from '@/components/ClubNav';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

export default async function ClubLayout({ children, params }: LayoutProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { club, email } = await requireOfficer(slug);

  return (
    <>
      <TopBar email={email}>
        <ClubNav slug={slug} clubName={club.name} />
      </TopBar>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-8 pb-16">{children}</main>
    </>
  );
}
