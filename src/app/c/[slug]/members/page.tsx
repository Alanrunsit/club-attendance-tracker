import { requireOfficer } from '@/lib/auth';
import { loadClubStats } from '@/lib/clubData';
import { recentHistory } from '@/lib/members';
import { btn } from '@/components/ui';
import { MembersTable } from './MembersTable';
import { RosterUpload } from './RosterUpload';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

const HISTORY = 8;

export default async function MembersPage({ params, searchParams }: PageProps<'/c/[slug]/members'>) {
  const { slug } = await params;
  const { show } = await searchParams;
  const { supabase, club } = await requireOfficer(slug);
  const { rows, meetings, checkins, memberships } = await loadClubStats(supabase, club.id);
  const slipping = rows.filter((r) => r.slipping).length;
  const history = recentHistory(memberships, meetings, checkins, HISTORY);

  return (
    <div className="space-y-8">
      <div className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-3xl font-semibold">Members</h1>
          <p className="mt-1.5 text-ink-2">
            {rows.length === 0
              ? 'Students join the list the first time they check in, or from a roster.'
              : `${rows.length} ${rows.length === 1 ? 'member' : 'members'}. ${
                  slipping > 0
                    ? `${slipping} slipping, meaning they missed 3 or more meetings in a row.`
                    : 'Nobody is slipping right now.'
                }`}
          </p>
        </div>
        <div className="flex gap-2">
          <a href="#roster" className={btn.secondary}>
            Upload roster
          </a>
          {rows.length > 0 && (
            <a href={`/c/${slug}/members/export`} className={btn.secondary}>
              <svg viewBox="0 0 16 16" aria-hidden className="size-4">
                <path d="M8 2.5v8m0 0L4.5 7M8 10.5L11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Export CSV
            </a>
          )}
        </div>
      </div>
      <MembersTable
        rows={rows}
        history={Object.fromEntries(history.byStudent)}
        historyMeetings={history.meetings.map((m) => ({ id: m.id, title: m.title, date: m.opened_at }))}
        initialFilter={show === 'slipping' && slipping > 0 ? 'slipping' : 'all'}
      />
      <RosterUpload slug={slug} />
    </div>
  );
}
