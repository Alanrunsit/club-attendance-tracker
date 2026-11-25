import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { KioskControls } from './KioskControls';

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
    <main className="flex flex-1 flex-col bg-white">
      <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4">
        <div>
          <p className="text-xl font-semibold">{meeting.clubs.name}</p>
          <p className="text-zinc-500">{meeting.title}</p>
        </div>
        <p className="text-right">
          <span className="block text-4xl font-semibold tabular-nums">{count ?? 0}</span>
          <span className="text-sm text-zinc-500">checked in</span>
        </p>
      </header>
      <div className="flex flex-1 items-center justify-center p-8" />
      <footer className="px-8 py-4">
        <KioskControls meetingId={meeting.id} />
      </footer>
    </main>
  );
}
