import { requireOfficer } from '@/lib/auth';
import { PinForm } from './PinForm';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

export default async function SettingsPage({ params, searchParams }: PageProps<'/c/[slug]/settings'>) {
  const { slug } = await params;
  const { needPin } = await searchParams;
  const { supabase, club, role } = await requireOfficer(slug);
  const { data } = await supabase.from('clubs').select('kiosk_pin_hash').eq('id', club.id).single();
  const hasPin = Boolean(data?.kiosk_pin_hash);

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <section className="max-w-md rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-medium">Kiosk PIN</h2>
        {needPin && !hasPin && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Set a kiosk PIN first. Officers type it to leave kiosk mode or end a meeting.
          </p>
        )}
        <p className="mt-2 text-sm text-zinc-600">
          {hasPin ? 'A PIN is set.' : 'No PIN yet.'} Officers type it to leave kiosk mode or end a meeting, so a
          student at the laptop can&apos;t open the members list.
        </p>
        {role === 'advisor' ? (
          <PinForm slug={slug} />
        ) : (
          <p className="mt-4 text-sm text-zinc-500">Only advisors can change the PIN.</p>
        )}
      </section>
    </div>
  );
}
