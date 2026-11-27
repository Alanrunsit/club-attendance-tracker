import Link from 'next/link';
import { isAppAdmin, redirectIfKioskLocked, requireUser } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { btn, panel } from '@/components/ui';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

type Row = { role: string; clubs: { id: string; name: string; slug: string } | null };
type OpenMeeting = { club_id: string; title: string; checkins: { count: number }[] };

// My clubs: every club this email is on the officer list for.
export default async function MyClubsPage() {
  const { supabase, email } = await requireUser();
  await redirectIfKioskLocked(supabase);

  const [{ data }, admin, { data: openRows }] = await Promise.all([
    supabase.from('club_officers').select('role, clubs(id, name, slug)').eq('email', email).returns<Row[]>(),
    isAppAdmin(supabase, email),
    supabase.from('meetings').select('club_id, title, checkins(count)').is('closed_at', null).returns<OpenMeeting[]>(),
  ]);
  const live = new Map((openRows ?? []).map((m) => [m.club_id, m]));
  const clubs = (data ?? [])
    .filter((r) => r.clubs)
    .sort((a, b) => a.clubs!.name.localeCompare(b.clubs!.name));

  return (
    <>
      <TopBar email={email} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-16 sm:px-6 sm:pt-10">
        <div className="rise flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="display text-3xl font-semibold">Your clubs</h1>
            <p className="mt-1.5 text-ink-2">Pick a club to start a meeting or check attendance.</p>
          </div>
          {admin && (
            <Link href="/clubs/new" className={btn.secondary}>
              <span aria-hidden>+</span> Create club
            </Link>
          )}
        </div>
        {clubs.length === 0 ? (
          <div className={`${panel} mt-8 px-6 py-12 text-center`}>
            <p className="font-medium">No clubs yet</p>
            <p className="mx-auto mt-1 max-w-md text-ink-2">
              You&apos;re not on any club&apos;s officer list yet. Ask your club advisor to add {email}.
            </p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {clubs.map((r, i) => {
              const club = r.clubs!;
              const m = live.get(club.id);
              return (
                <li key={club.slug} className="rise" style={{ '--i': i + 1 } as React.CSSProperties}>
                  <Link
                    href={`/c/${club.slug}`}
                    className={`${panel} group flex items-center gap-4 p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised active:translate-y-0 active:scale-[0.99]`}
                  >
                    <span
                      aria-hidden
                      className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${
                        m ? 'bg-go text-surface' : 'bg-accent-soft text-accent-ink'
                      }`}
                    >
                      {club.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-lg font-semibold tracking-tight">{club.name}</span>
                      {m ? (
                        <span className="flex items-center gap-1.5 text-sm font-medium text-go-ink">
                          <span className="live-dot size-1.5 shrink-0 rounded-full bg-go" aria-hidden />
                          <span className="truncate">
                            Live: {m.title}, {m.checkins[0]?.count ?? 0} checked in
                          </span>
                        </span>
                      ) : (
                        <span className="block text-sm text-ink-2 capitalize">{r.role}</span>
                      )}
                    </span>
                    <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink">
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
