import Link from 'next/link';
import { isAppAdmin, redirectIfKioskLocked, requireUser } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';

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
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">My clubs</h1>
          {admin && (
            <Link href="/clubs/new" className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white">
              Create club
            </Link>
          )}
        </div>
        {clubs.length === 0 ? (
          <p className="mt-6 max-w-prose text-zinc-600">
            You&apos;re not on any club&apos;s officer list yet. Ask your club advisor to add {email}.
          </p>
        ) : (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {clubs.map((r) => (
              <li key={r.clubs!.slug}>
                <Link
                  href={`/c/${r.clubs!.slug}`}
                  className="block rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-400"
                >
                  <span className="text-lg font-medium">{r.clubs!.name}</span>
                  <span className="mt-1 block text-sm capitalize text-zinc-500">{r.role}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
