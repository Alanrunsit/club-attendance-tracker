import type { NextRequest } from 'next/server';
import { findOfficer } from '@/lib/auth';
import { meetingCsv, meetingCsvFilename } from '@/lib/csv';
import { loadMeeting } from '@/lib/meetingData';

// GET /c/{slug}/meetings/{id}/export[?ids=1] → the attendance list as CSV.
export async function GET(request: NextRequest, ctx: RouteContext<'/c/[slug]/meetings/[id]/export'>) {
  const { slug, id } = await ctx.params;
  const officer = await findOfficer(slug);
  const data = officer && (await loadMeeting(officer.supabase, officer.club.id, id));
  if (!officer || !data) return new Response('Not found', { status: 404 });

  const includeIds = request.nextUrl.searchParams.get('ids') === '1';
  const filename = meetingCsvFilename(officer.club.slug, data.meeting.opened_at, data.meeting.title);
  return new Response(meetingCsv(data.rows, includeIds), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
