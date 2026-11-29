import { Bar, PageSkeleton, PanelSkeleton } from '@/components/Skeleton';

export default function Loading() {
  return (
    <PageSkeleton title="Members">
      <div className="flex flex-wrap gap-3">
        <Bar className="h-10 w-64" />
        <Bar className="h-10 w-36" />
      </div>
      <PanelSkeleton rows={8} />
    </PageSkeleton>
  );
}
