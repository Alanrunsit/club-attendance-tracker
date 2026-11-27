import Link from 'next/link';
import { isAppAdmin, redirectIfKioskLocked, requireUser } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { btn, panel } from '@/components/ui';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

type Row = { role: string; clubs: { name: string; slug: string } | null };

// My clubs: every club this email is on the officer list for.
export default async function MyClubsPage() {
  const { supabase, email } = await requireUser();
  await redirectIfKioskLocked(supabase);

  const [{ data }, admin] = await Promise.all([
    supabase.from('club_officers').select('role, clubs(name, slug)').eq('email', email).returns<Row[]>(),
    isAppAdmin(supabase, email),
  ]);
  const clubs = (data ?? [])
    .filter((r) => r.clubs)
    .sort((a, b) => a.clubs!.name.localeCompare(b.clubs!.name));

  return (
    <>
      <TopBar email={email} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 pt-10 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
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
            {clubs.map((r) => (
              <li key={r.clubs!.slug}>
                <Link
                  href={`/c/${r.clubs!.slug}`}
                  className={`${panel} group flex items-center gap-4 p-5 transition-[border-color,box-shadow,transform] duration-200 hover:border-line-strong hover:shadow-raised active:scale-[0.99]`}
                >
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-lg font-semibold text-accent-ink"
                  >
                    {r.clubs!.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-semibold tracking-tight">{r.clubs!.name}</span>
                    <span className="block text-sm text-ink-2 capitalize">{r.role}</span>
                  </span>
                  <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
