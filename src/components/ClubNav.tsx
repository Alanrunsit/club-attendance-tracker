'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Club tabs. The active tab gets an underline that sits on the header border.
export function ClubNav({ slug, clubName, live }: { slug: string; clubName: string; live: boolean }) {
  const path = usePathname();
  const base = `/c/${slug}`;
  const tabs = [
    { href: base, label: 'Overview', active: path === base },
    { href: `${base}/meetings`, label: 'Meetings', active: path.startsWith(`${base}/meetings`), live },
    { href: `${base}/members`, label: 'Members', active: path.startsWith(`${base}/members`) },
    { href: `${base}/settings`, label: 'Settings', active: path.startsWith(`${base}/settings`) },
  ];
  return (
    <nav aria-label={clubName} className="flex min-w-0 items-stretch gap-0.5">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={`relative flex h-11 shrink-0 items-center gap-1.5 px-3 text-sm transition-colors after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:origin-center after:rounded-full after:transition-[transform,background-color] after:duration-200 sm:h-auto ${
            t.active ? 'font-medium text-ink after:scale-x-100 after:bg-accent' : 'text-ink-2 after:scale-x-0 after:bg-ink-3 hover:text-ink hover:after:scale-x-100'
          }`}
        >
          {t.label}
          {t.live && <span className="live-dot size-1.5 rounded-full bg-go" title="A meeting is live" />}
        </Link>
      ))}
    </nav>
  );
}
