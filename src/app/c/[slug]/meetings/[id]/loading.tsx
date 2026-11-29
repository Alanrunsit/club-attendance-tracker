import { Bar, PageSkeleton, PanelSkeleton } from '@/components/Skeleton';
import { panel } from '@/components/ui';

export default function Loading() {
  return (
    <PageSkeleton>
      <div className={`${panel} h-36 rounded-2xl p-6 sm:p-7`}>
        <Bar className="h-10 w-32" />
        <Bar className="mt-5 h-2.5 w-full" />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <PanelSkeleton rows={6} />
        <PanelSkeleton rows={4} />
      </div>
    </PageSkeleton>
  );
}
