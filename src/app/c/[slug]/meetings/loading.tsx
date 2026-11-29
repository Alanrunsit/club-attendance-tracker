import { Bar, PageSkeleton, PanelSkeleton } from '@/components/Skeleton';

export default function Loading() {
  return (
    <PageSkeleton title="Meetings">
      <div className="space-y-3">
        <Bar className="h-4 w-28" />
        <PanelSkeleton rows={4} />
      </div>
      <div className="space-y-3">
        <Bar className="h-4 w-28" />
        <PanelSkeleton rows={3} />
      </div>
    </PageSkeleton>
  );
}
