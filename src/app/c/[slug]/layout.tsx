import { requireOfficer } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { ClubNav } from '@/components/ClubNav';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

export default async function ClubLayout({ children, params }: LayoutProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { supabase, club, email } = await requireOfficer(slug);
  const { count: live } = await supabase
    .from('meetings')
    .select('id', { count: 'exact', head: true })
    .eq('club_id', club.id)
    .is('closed_at', null);

  return (
    <>
      <TopBar email={email} title={club.name}>
        <ClubNav slug={slug} clubName={club.name} live={(live ?? 0) > 0} />
      </TopBar>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">{children}</main>
    </>
  );
}
