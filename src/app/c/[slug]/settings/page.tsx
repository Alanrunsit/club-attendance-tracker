import { requireOfficer } from '@/lib/auth';
import { canRemoveOfficer } from '@/lib/members';
import { PinForm } from './PinForm';
import { AddOfficerForm, RemoveOfficerButton } from './Officers';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

export default async function SettingsPage({ params, searchParams }: PageProps<'/c/[slug]/settings'>) {
  const { slug } = await params;
  const { needPin } = await searchParams;
  const { supabase, club, role, email } = await requireOfficer(slug);
  const [{ data }, { data: officerRows }] = await Promise.all([
    supabase.from('clubs').select('kiosk_pin_hash').eq('id', club.id).single(),
    supabase.from('club_officers').select('email, role').eq('club_id', club.id).order('role').order('email'),
  ]);
  const hasPin = Boolean(data?.kiosk_pin_hash);
  const officers = (officerRows ?? []) as { email: string; role: 'advisor' | 'officer' }[];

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

      <section className="max-w-2xl rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-medium">Officers and advisors</h2>
        <p className="mt-2 text-sm text-zinc-600">
          Anyone on this list can sign in with that email and run this club. No invite email is sent; just tell them
          to sign in.
        </p>
        <table className="mt-4 w-full text-left text-sm">
          <tbody>
            {officers.map((o) => (
              <tr key={o.email} className="border-t border-zinc-100">
                <td className="py-2">
                  {o.email}
                  {o.email === email && <span className="ml-2 text-zinc-400">(you)</span>}
                </td>
                <td className="py-2 capitalize text-zinc-600">{o.role}</td>
                <td className="py-2 text-right">
                  {role === 'advisor' && canRemoveOfficer(officers, o.email) && (
                    <RemoveOfficerButton slug={slug} email={o.email} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {role === 'advisor' ? (
          <AddOfficerForm slug={slug} />
        ) : (
          <p className="mt-4 text-sm text-zinc-500">Only advisors can add or remove officers.</p>
        )}
      </section>
    </div>
  );
}
