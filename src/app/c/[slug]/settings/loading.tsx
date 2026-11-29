import { Bar, PageSkeleton, PanelSkeleton } from '@/components/Skeleton';
import { panel } from '@/components/ui';

export default function Loading() {
  return (
    <PageSkeleton title="Settings">
      {[2, 3].map((rows) => (
        <div key={rows} className="grid gap-x-10 gap-y-4 border-t border-line pt-8 first:border-t-0 first:pt-2 md:grid-cols-[260px_minmax(0,1fr)]">
          <div className="space-y-2">
            <Bar className="h-5 w-32" />
            <Bar className="h-4 w-52" />
          </div>
          {rows === 2 ? (
            <div className={`${panel} space-y-3 p-5`}>
              <Bar className="h-4 w-40" />
              <Bar className="h-10 w-full max-w-sm" />
            </div>
          ) : (
            <PanelSkeleton rows={rows} />
          )}
        </div>
      ))}
    </PageSkeleton>
  );
}
