import { findOfficer } from '@/lib/auth';
import { loadClubStats } from '@/lib/clubData';
import { membersCsv } from '@/lib/members';

// GET /c/{slug}/members/export → the members table as CSV.
export async function GET(_request: Request, ctx: RouteContext<'/c/[slug]/members/export'>) {
  const { slug } = await ctx.params;
  const officer = await findOfficer(slug);
  if (!officer) return new Response('Not found', { status: 404 });

  const { rows } = await loadClubStats(officer.supabase, officer.club.slug);
  return new Response(membersCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${officer.club.slug}-members.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
