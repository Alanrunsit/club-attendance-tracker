import { requireOfficer } from '@/lib/auth';
import { loadClubStats } from '@/lib/clubData';
import { MembersTable } from './MembersTable';
import { RosterUpload } from './RosterUpload';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

export default async function MembersPage({ params }: PageProps<'/c/[slug]/members'>) {
  const { slug } = await params;
  const { supabase, club } = await requireOfficer(slug);
  const { rows } = await loadClubStats(supabase, club.id);
  const slipping = rows.filter((r) => r.slipping).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Members</h1>
          <p className="mt-1 text-zinc-600">
            {rows.length} {rows.length === 1 ? 'member' : 'members'}
            {slipping > 0 && ` · ${slipping} slipping (missed 3+ meetings in a row)`}
          </p>
        </div>
        <a
          href={`/c/${slug}/members/export`}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 font-medium hover:bg-zinc-50"
        >
          Export CSV
        </a>
      </div>
      <MembersTable rows={rows} />
      <RosterUpload slug={slug} />
    </div>
  );
}
