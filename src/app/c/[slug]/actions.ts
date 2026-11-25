'use server';

import { redirect } from 'next/navigation';
import { refresh } from 'next/cache';
import { requireOfficer, type OfficerRole } from '@/lib/auth';
import { canRemoveOfficer } from '@/lib/members';
import { defaultMeetingTitle, type MeetingKind } from '@/lib/meetings';
import { hashPin, isValidPin } from '@/lib/pin';
import type { ServerSupabase } from '@/lib/supabase/server';

export type FormState = { ok?: string; error?: string } | undefined;

// Locks this officer's browser to the meeting's kiosk.
async function lockToKiosk(supabase: ServerSupabase, email: string, meetingId: string) {
  await supabase.from('kiosk_locks').delete().eq('email', email);
  const { error } = await supabase.from('kiosk_locks').insert({ email, meeting_id: meetingId });
  if (error) throw new Error(`Couldn't lock the kiosk: ${error.message}`);
}

export async function startMeeting(slug: string, formData: FormData) {
  const { supabase, club, email } = await requireOfficer(slug);

  const { data: pin } = await supabase.from('clubs').select('kiosk_pin_hash').eq('id', club.id).single();
  if (!pin?.kiosk_pin_hash) redirect(`/c/${slug}/settings?needPin=1`);

  const kind: MeetingKind = formData.get('kind') === 'event' ? 'event' : 'meeting';
  const title = String(formData.get('title') ?? '').trim() || defaultMeetingTitle(new Date(), kind);

  const { data: meetingId, error } = await supabase.rpc('start_meeting', {
    p_club_id: club.id,
    p_title: title,
    p_kind: kind,
  });
  if (error) throw new Error(`Couldn't start the meeting: ${error.message}`);

  await lockToKiosk(supabase, email, meetingId as string);
  redirect(`/kiosk/${meetingId}`);
}

// Go back into kiosk mode for a meeting that's still open.
export async function resumeKiosk(slug: string, meetingId: string) {
  const { supabase, club, email } = await requireOfficer(slug);
  const { data: meeting } = await supabase
    .from('meetings')
    .select('id')
    .eq('id', meetingId)
    .eq('club_id', club.id)
    .is('closed_at', null)
    .maybeSingle();
  if (!meeting) redirect(`/c/${slug}`);
  await lockToKiosk(supabase, email, meeting.id);
  redirect(`/kiosk/${meeting.id}`);
}

export async function setKioskPin(slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, club, role } = await requireOfficer(slug);
  if (role !== 'advisor') return { error: 'Only advisors can change the kiosk PIN.' };

  const pin = String(formData.get('pin') ?? '');
  if (!isValidPin(pin)) return { error: 'The PIN has to be exactly 4 digits.' };

  const { error } = await supabase.from('clubs').update({ kiosk_pin_hash: await hashPin(pin) }).eq('id', club.id);
  if (error) return { error: "Couldn't save the PIN. Try again." };
  return { ok: 'PIN saved.' };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Inviting" an officer = adding their email to the list. No email is sent.
export async function addOfficer(slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, club, role } = await requireOfficer(slug);
  if (role !== 'advisor') return { error: 'Only advisors can add officers.' };

  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const newRole = formData.get('role') === 'advisor' ? 'advisor' : 'officer';
  if (!EMAIL.test(email)) return { error: 'That doesn’t look like an email address.' };

  const { error } = await supabase.from('club_officers').insert({ club_id: club.id, email, role: newRole });
  if (error) return { error: error.code === '23505' ? `${email} is already on the list.` : "Couldn't add them. Try again." };
  refresh();
  return { ok: `Added ${email}. They can sign in now.` };
}

export async function removeOfficer(slug: string, email: string): Promise<FormState> {
  const { supabase, club, role } = await requireOfficer(slug);
  if (role !== 'advisor') return { error: 'Only advisors can remove officers.' };

  const { data: officers } = await supabase.from('club_officers').select('email, role').eq('club_id', club.id);
  if (!canRemoveOfficer((officers ?? []) as { email: string; role: OfficerRole }[], email)) {
    return { error: 'A club needs at least one advisor.' };
  }
  const { error } = await supabase.from('club_officers').delete().eq('club_id', club.id).eq('email', email);
  if (error) return { error: "Couldn't remove them. Try again." };
  refresh();
}
