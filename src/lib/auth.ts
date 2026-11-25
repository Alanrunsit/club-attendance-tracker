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
export async function redirectIfKioskLocked(supabase: ServerSupabase): Promise<void> {
  const { data } = await supabase.from('kiosk_locks').select('meeting_id').maybeSingle();
  if (data) redirect(`/kiosk/${data.meeting_id}`);
}

export type Officer = { supabase: ServerSupabase; club: Club; role: OfficerRole; email: string };

// The club and your role in it, or null if the club doesn't exist or you
// don't run it. Still redirects signed-out and kiosk-locked browsers.
export const findOfficer = cache(async (slug: string): Promise<Officer | null> => {
  const { supabase, email } = await requireUser();
  await redirectIfKioskLocked(supabase);

  const { data: club } = await supabase.from('clubs').select('id, name, slug').eq('slug', slug).maybeSingle();
  if (!club) return null;

  const { data: officer } = await supabase
    .from('club_officers')
    .select('role')
    .eq('club_id', club.id)
    .eq('email', email)
    .maybeSingle();
  if (!officer) return null;

  return { supabase, club, role: officer.role as OfficerRole, email };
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
