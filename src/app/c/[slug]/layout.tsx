import { requireOfficer } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { ClubNav } from '@/components/ClubNav';

// The layout needs the session (club name, your email) before it can render,
// so entering a club from outside waits on one round trip behind the root
// loading.tsx skeleton. This opts only that entry out of Next's instant-nav
// validation. Moving between club tabs is still validated, and each tab has
// its own loading.tsx so those clicks swap to a skeleton right away.
export const instant = false;

export default async function ClubLayout({ children, params }: LayoutProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { club, email, openMeetingId } = await requireOfficer(slug);

  return (
    <>
      <TopBar email={email} title={club.name}>
        <ClubNav slug={slug} clubName={club.name} live={openMeetingId !== null} />
      </TopBar>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">{children}</main>
    </>
  );
}
