import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createServerClient, type ServerSupabase } from './supabase/server';

export type Club = { id: string; name: string; slug: string };
export type OfficerRole = 'advisor' | 'officer';

// The signed-in officer, or a redirect to /login. Cached per request so the
// layout and page share one lookup.
export const requireUser = cache(async (): Promise<{ supabase: ServerSupabase; email: string }> => {
  await connection(); // per-request: supabase checks token expiry against the clock
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === 'string' ? data.claims.email.toLowerCase() : null;
  if (!email) redirect('/login');
  return { supabase, email };
});

// While an officer's laptop is in kiosk mode, every page except that kiosk
// sends them back to it. The lock is a database row, so clearing cookies or
// local storage can't get around it (signing out drops all access anyway).
// Each Supabase request costs ~100ms, so pages start this query alongside
// their own reads (kioskLock) and check the result before rendering.
export function kioskLock(supabase: ServerSupabase) {
  return supabase.from('kiosk_locks').select('meeting_id').maybeSingle();
}

export function redirectIfLocked(lock: { data: { meeting_id: string } | null }): void {
  if (lock.data) redirect(`/kiosk/${lock.data.meeting_id}`);
}

export async function redirectIfKioskLocked(supabase: ServerSupabase): Promise<void> {
  redirectIfLocked(await kioskLock(supabase));
}

export type Officer = {
  supabase: ServerSupabase;
  club: Club;
  role: OfficerRole;
  email: string;
  openMeetingId: string | null; // the club's live meeting, if one is open
};

type ClubJoin = Club & { club_officers: { role: OfficerRole }[]; meetings: { id: string }[] };

// The club and your role in it, or null if the club doesn't exist or you
// don't run it. Still redirects signed-out and kiosk-locked browsers.
// Two parallel requests: the kiosk lock, and the club with your officer row
// and its open meeting (if any) joined in.
export const findOfficer = cache(async (slug: string): Promise<Officer | null> => {
  const { supabase, email } = await requireUser();
  const [lock, { data: club }] = await Promise.all([
    kioskLock(supabase),
    supabase
      .from('clubs')
      .select('id, name, slug, club_officers!inner(role), meetings(id)')
      .eq('slug', slug)
      .eq('club_officers.email', email)
      .is('meetings.closed_at', null)
      .returns<ClubJoin[]>()
      .maybeSingle(),
  ]);
  redirectIfLocked(lock);
  const role = club?.club_officers[0]?.role;
  if (!club || !role) return null;

  return {
    supabase,
    club: { id: club.id, name: club.name, slug: club.slug },
    role,
    email,
    openMeetingId: club.meetings[0]?.id ?? null,
  };
});

// Every club page, layout, and club server action calls this. 404 (not 403)
// for clubs you don't run, so the URL doesn't confirm a club exists.
export const requireOfficer = cache(async (slug: string): Promise<Officer> => {
  const officer = await findOfficer(slug);
  if (!officer) notFound();
  return officer;
});

export async function isAppAdmin(supabase: ServerSupabase, email: string): Promise<boolean> {
  const { data } = await supabase.from('app_admins').select('email').eq('email', email).maybeSingle();
  return Boolean(data);
}
