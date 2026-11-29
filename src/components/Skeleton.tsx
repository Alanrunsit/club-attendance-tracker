import { panel } from './ui';

// Placeholder shapes for loading.tsx files. Next shows them the instant a link
// is clicked, while the server loads the real page (each Supabase request is a
// ~100ms round trip). They fade in after a short beat so fast loads don't flash.

export function Bar({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-md ${className}`} />;
}

// One page's loading state. `title` is known before any data loads, so it
// shows as real text right away.
export function PageSkeleton({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div data-skeleton aria-busy="true" className="skeleton-in space-y-6">
      <span className="sr-only">Loading{title ? ` ${title}` : ''}…</span>
      <div aria-hidden className="space-y-2.5">
        {title ? <p className="display text-3xl font-semibold">{title}</p> : <Bar className="h-8 w-56" />}
        <Bar className="h-4 w-72 max-w-full" />
      </div>
      <div aria-hidden className="space-y-6">
        {children}
      </div>
    </div>
  );
}

export function PanelSkeleton({ rows = 4, className = '' }: { rows?: number; className?: string }) {
  return (
    <div className={`${panel} divide-y divide-line ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5">
          <div className="skeleton size-7 shrink-0 rounded-full" />
          <Bar className="h-4 flex-1" />
          <Bar className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

// Header stand-in for pages outside a club (My clubs, Create club), whose
// TopBar needs the session before it can render.
export function TopBarSkeleton() {
  return (
    <div aria-hidden className="sticky top-0 z-30 border-b border-line bg-paper/90">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Bar className="h-6 w-36" />
        <Bar className="h-5 w-40" />
      </div>
    </div>
  );
}
