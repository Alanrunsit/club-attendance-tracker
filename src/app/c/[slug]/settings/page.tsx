import Link from 'next/link';
import { requireOfficer } from '@/lib/auth';
import { canRemoveOfficer } from '@/lib/members';
import { Avatar, Pill, panel } from '@/components/ui';
import { PinForm } from './PinForm';
import { AddOfficerForm, RemoveOfficerButton } from './Officers';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

function Row({ id, title, body, children }: { id: string; title: string; body: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-24 gap-x-10 gap-y-4 border-t border-line py-8 first:border-t-0 first:pt-2 md:grid-cols-[260px_minmax(0,1fr)]">
      <div>
        <h2 id={`${id}-title`} className="font-semibold">
          {title}
        </h2>
        <div className="mt-1 text-sm text-ink-2">{body}</div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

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
    <div className="max-w-5xl">
      <div className="rise">
        <h1 className="display text-3xl font-semibold">Settings</h1>
        <p className="mt-1.5 text-ink-2">Who can run {club.name}, and how the kiosk is locked.</p>
      </div>

      <div className="mt-8">
        <Row
          id="pin"
          title="Kiosk PIN"
          body="Officers type it to leave kiosk mode or end a meeting, so a student at the laptop can’t open the member list."
        >
          <div className={`${panel} p-5`}>
            {needPin && !hasPin && (
              <p role="alert" className="mb-4 rounded-lg bg-wait-soft p-3 text-sm text-wait-ink">
                Set a kiosk PIN first. Then go back and start your meeting.
              </p>
            )}
            <div className="flex items-center gap-2">
              {hasPin ? <Pill tone="go">PIN is set</Pill> : <Pill tone="wait">No PIN yet</Pill>}
              <span className="text-sm text-ink-3">
                {hasPin ? 'Saving a new one replaces it.' : 'You need one before the first meeting.'}
              </span>
            </div>
            {role === 'advisor' ? (
              <PinForm slug={slug} afterSave={needPin ? `/c/${slug}#start` : null} />
            ) : (
              <p className="mt-4 text-sm text-ink-2">Only advisors can change the PIN. Ask yours if you need it.</p>
            )}
          </div>
        </Row>

        <Row
          id="officers"
          title="Officers and advisors"
          body={
            <>
              Anyone on this list can sign in with that email and run this club. No invite email goes out, so tell them to
              sign in. Advisors can also change the PIN and this list.
            </>
          }
        >
          <div className={`${panel} overflow-hidden`}>
            <table className="w-full text-left text-sm">
              <tbody>
                {officers.map((o) => (
                  <tr key={o.email} className="group border-t border-line first:border-t-0">
                    <td className="py-3 pr-3 pl-4 sm:pl-5">
                      <span className="flex items-center gap-3">
                        <Avatar name={o.email.split('@')[0].replace(/[._-]+/g, ' ')} />
                        <span className="min-w-0">
                          <span className="font-medium break-all">{o.email}</span>
                          {o.email === email && <span className="ml-1.5 text-ink-3">(you)</span>}
                          <span className="mt-0.5 block sm:hidden">
                            <Pill tone={o.role === 'advisor' ? 'accent' : 'neutral'}>{o.role}</Pill>
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell">
                      <Pill tone={o.role === 'advisor' ? 'accent' : 'neutral'}>{o.role}</Pill>
                    </td>
                    <td className="py-3 pr-4 pl-3 text-right sm:pr-5">
                      {role === 'advisor' && canRemoveOfficer(officers, o.email) && (
                        <RemoveOfficerButton slug={slug} email={o.email} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-line bg-paper px-4 py-4 sm:px-5">
              {role === 'advisor' ? (
                <AddOfficerForm slug={slug} />
              ) : (
                <p className="text-sm text-ink-2">Only advisors can add or remove officers.</p>
              )}
            </div>
          </div>
        </Row>

        <Row
          id="scanner"
          title="Barcode scanner"
          body="Any USB scanner that types like a keyboard works. No driver or app needed."
        >
          <ol className={`${panel} divide-y divide-line text-sm`}>
            {[
              'Plug the scanner into the officer laptop.',
              'Start a meeting. The kiosk opens with the scan box ready.',
              'Scan a school ID. The number types itself, then the student’s name shows up.',
              'No scanner today? Students can tap “No ID? Type your name.”',
            ].map((t, i) => (
              <li key={t} className="flex gap-3 px-5 py-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-sunken text-xs font-semibold text-ink-2 tabular-nums">
                  {i + 1}
                </span>
                <span className="text-ink-2">{t}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-ink-3">
            Ready? <Link href={`/c/${slug}#start`} className="font-medium text-accent-ink underline-offset-4 hover:underline">Start a meeting</Link>
          </p>
        </Row>
      </div>
    </div>
  );
}
