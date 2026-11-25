'use server';

import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { verifyPin } from '@/lib/pin';

export type PinState = { error?: string } | undefined;

type MeetingClub = { id: string; clubs: { slug: string; kiosk_pin_hash: string | null } };

// Loads the meeting (RLS: officers of its club only) and checks the PIN.
// A wrong PIN waits a second before answering to slow down guessing.
async function checkPin(meetingId: string, formData: FormData) {
  const { supabase, email } = await requireUser();
  const { data: meeting } = await supabase
    .from('meetings')
    .select('id, clubs(slug, kiosk_pin_hash)')
    .eq('id', meetingId)
    .returns<MeetingClub[]>()
    .maybeSingle();
  if (!meeting) notFound();

  const stored = meeting.clubs.kiosk_pin_hash;
  const pin = String(formData.get('pin') ?? '');
  const ok = stored ? await verifyPin(pin, stored) : true;
  if (!ok) await new Promise((r) => setTimeout(r, 1000));
  return { supabase, email, slug: meeting.clubs.slug, ok };
}

// Ends the meeting (no more check-ins) and releases the kiosk lock.
export async function endMeeting(meetingId: string, _prev: PinState, formData: FormData): Promise<PinState> {
  const { supabase, slug, ok } = await checkPin(meetingId, formData);
  if (!ok) return { error: 'Wrong PIN' };
  const { error } = await supabase.rpc('end_meeting', { p_meeting_id: meetingId });
  if (error) return { error: "Couldn't end the meeting. Try again." };
  redirect(`/c/${slug}`);
}

// Leaves kiosk mode but keeps the meeting open (e.g. to fix something).
export async function unlockKiosk(meetingId: string, _prev: PinState, formData: FormData): Promise<PinState> {
  const { supabase, email, slug, ok } = await checkPin(meetingId, formData);
  if (!ok) return { error: 'Wrong PIN' };
  await supabase.from('kiosk_locks').delete().eq('email', email);
  redirect(`/c/${slug}`);
}
