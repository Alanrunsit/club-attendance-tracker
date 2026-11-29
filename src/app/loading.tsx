import { Bar, PageSkeleton, TopBarSkeleton } from '@/components/Skeleton';
import { panel } from '@/components/ui';

// My clubs (and entering a club from it) while the session and data load.
export default function Loading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-16 sm:px-6 sm:pt-10">
        <PageSkeleton>
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className={`${panel} flex items-center gap-4 p-5`}>
                <div className="skeleton size-11 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Bar className="h-5 w-32" />
                  <Bar className="h-4 w-20" />
                </div>
              </div>
            ))}
          </div>
        </PageSkeleton>
      </main>
    </>
  );
}
