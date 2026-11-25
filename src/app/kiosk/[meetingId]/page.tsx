import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { Kiosk } from './Kiosk';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

type MeetingRow = {
  id: string;
  title: string;
  closed_at: string | null;
  clubs: { name: string; slug: string };
};

export default async function KioskPage({ params }: PageProps<'/kiosk/[meetingId]'>) {
  const { meetingId } = await params;
  const { supabase } = await requireUser();

  // Locked to a different meeting? Go there instead.
  const { data: lock } = await supabase.from('kiosk_locks').select('meeting_id').maybeSingle();
  if (lock && lock.meeting_id !== meetingId) redirect(`/kiosk/${lock.meeting_id}`);

  const { data: meeting } = await supabase
    .from('meetings')
    .select('id, title, closed_at, clubs(name, slug)')
    .eq('id', meetingId)
    .returns<MeetingRow[]>()
    .maybeSingle();
  if (!meeting) notFound();

  if (meeting.closed_at) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-2xl font-semibold">This meeting has ended.</p>
        <Link href={`/c/${meeting.clubs.slug}`} className="text-zinc-600 underline">
          Back to {meeting.clubs.name}
        </Link>
      </main>
    );
  }

  const { count } = await supabase
    .from('checkins')
    .select('id', { count: 'exact', head: true })
    .eq('meeting_id', meeting.id);

  return (
    <Kiosk
      key={meeting.id}
      meetingId={meeting.id}
      clubName={meeting.clubs.name}
      title={meeting.title}
      initialCount={count ?? 0}
    />
  );
}
