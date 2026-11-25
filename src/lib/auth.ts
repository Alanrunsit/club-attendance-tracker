import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { createServerClient, type ServerSupabase } from './supabase/server';

export type Club = { id: string; name: string; slug: string };
export type OfficerRole = 'advisor' | 'officer';

// The signed-in officer, or a redirect to /login. Cached per request so the
// layout and page share one lookup.
export const requireUser = cache(async (): Promise<{ supabase: ServerSupabase; email: string }> => {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === 'string' ? data.claims.email.toLowerCase() : null;
  if (!email) redirect('/login');
  return { supabase, email };
});

// Every club page and layout calls this. 404 (not 403) for clubs you don't
// run, so the URL doesn't confirm a club exists.
export const requireOfficer = cache(
  async (slug: string): Promise<{ supabase: ServerSupabase; club: Club; role: OfficerRole; email: string }> => {
    const { supabase, email } = await requireUser();

    const { data: club } = await supabase.from('clubs').select('id, name, slug').eq('slug', slug).maybeSingle();
    if (!club) notFound();

    const { data: officer } = await supabase
      .from('club_officers')
      .select('role')
      .eq('club_id', club.id)
      .eq('email', email)
      .maybeSingle();
    if (!officer) notFound();

    return { supabase, club, role: officer.role as OfficerRole, email };
  },
);

export async function isAppAdmin(supabase: ServerSupabase, email: string): Promise<boolean> {
  const { data } = await supabase.from('app_admins').select('email').eq('email', email).maybeSingle();
  return Boolean(data);
}
