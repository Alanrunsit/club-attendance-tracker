'use server';

import { refresh } from 'next/cache';
import { requireOfficer } from '@/lib/auth';
import { loadMeeting } from '@/lib/meetingData';

export type EditState = { error?: string } | undefined;

// Officer fixes the list after the fact. Tagged 'manual'; works on closed meetings.
export async function addManual(slug: string, meetingId: string, studentId: string): Promise<EditState> {
  const { supabase, club } = await requireOfficer(slug);
  if (!(await loadMeeting(supabase, club.id, meetingId))) return { error: 'Meeting not found.' };
  const { error } = await supabase.rpc('check_in_student', {
    p_meeting_id: meetingId,
    p_student_id: studentId,
    p_method: 'manual',
  });
  if (error) return { error: "Couldn't add them. Try again." };
  refresh();
}

export async function removeCheckin(slug: string, meetingId: string, checkinId: string): Promise<EditState> {
  const { supabase, club } = await requireOfficer(slug);
  if (!(await loadMeeting(supabase, club.id, meetingId))) return { error: 'Meeting not found.' };
  const { error } = await supabase.from('checkins').delete().eq('id', checkinId).eq('meeting_id', meetingId);
  if (error) return { error: "Couldn't remove them. Try again." };
  refresh();
}
