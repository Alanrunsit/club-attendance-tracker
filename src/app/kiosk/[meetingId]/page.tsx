import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { Logo, btn } from '@/components/ui';
import { Kiosk, type Arrival } from './Kiosk';

// Per-officer, per-request page: render it on the server for each request
// instead of streaming a placeholder (Next 16 instant-navigation opt-out).
export const instant = false;

type MeetingRow = {
  id: string;
  title: string;
  closed_at: string | null;
  clubs: { name: string; slug: string };
};

type RecentJoin = { students: { id: string; first_name: string; last_name: string } | null };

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
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
        <Logo className="size-12" />
        <div>
          <p className="display text-4xl font-semibold">This meeting has ended.</p>
          <p className="mt-2 text-lg text-ink-2">Check-ins are closed. The list and CSV are on the meeting page.</p>
        </div>
        <Link href={`/c/${meeting.clubs.slug}/meetings/${meeting.id}`} className={btn.primary}>
          See who came
        </Link>
        <Link href={`/c/${meeting.clubs.slug}`} className="text-ink-2 underline-offset-4 hover:underline">
          Back to {meeting.clubs.name}
        </Link>
      </main>
    );
  }

  const [{ count }, { data: latest }] = await Promise.all([
    supabase.from('checkins').select('id', { count: 'exact', head: true }).eq('meeting_id', meeting.id),
    supabase
      .from('checkins')
      .select('students(id, first_name, last_name)')
      .eq('meeting_id', meeting.id)
      .order('checked_in_at', { ascending: false })
      .limit(6)
      .returns<RecentJoin[]>(),
  ]);
  const recent: Arrival[] = (latest ?? [])
    .map((c) => c.students)
    .filter((s): s is NonNullable<RecentJoin['students']> => Boolean(s))
    .map((s) => ({ id: s.id, first: s.first_name, last: s.last_name }));

  return (
    <Kiosk
      key={meeting.id}
      meetingId={meeting.id}
      clubName={meeting.clubs.name}
      title={meeting.title}
      initialCount={count ?? 0}
      initialRecent={recent}
    />
  );
}
