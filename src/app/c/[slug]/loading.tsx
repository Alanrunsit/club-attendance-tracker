import { Bar, PageSkeleton, PanelSkeleton } from '@/components/Skeleton';
import { panel } from '@/components/ui';

// Overview while it loads: hero panel, recent meetings, numbers.
export default function Loading() {
  return (
    <PageSkeleton>
      <div className={`${panel} h-56 p-6 sm:p-8`}>
        <Bar className="h-6 w-48" />
        <Bar className="mt-4 h-4 w-80 max-w-full" />
        <Bar className="mt-8 h-11 w-40" />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <PanelSkeleton rows={5} />
        <PanelSkeleton rows={3} />
      </div>
    </PageSkeleton>
  );
}
