'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Club name + tabs. The active tab gets an underline that sits on the header border.
export function ClubNav({ slug, clubName }: { slug: string; clubName: string }) {
  const path = usePathname();
  const base = `/c/${slug}`;
  const tabs = [
    { href: base, label: 'Overview', active: path === base || path.startsWith(`${base}/meetings`) },
    { href: `${base}/members`, label: 'Members', active: path.startsWith(`${base}/members`) },
    { href: `${base}/settings`, label: 'Settings', active: path.startsWith(`${base}/settings`) },
  ];
  return (
    <nav aria-label={clubName} className="flex min-w-0 items-stretch gap-1">
      <span aria-hidden className="mr-2 hidden self-center text-line-strong sm:inline">/</span>
      <span className="mr-3 hidden max-w-48 self-center truncate font-medium sm:inline">{clubName}</span>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={`relative flex items-center px-2.5 text-sm transition-colors after:absolute after:inset-x-2.5 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors ${
            t.active ? 'font-medium text-ink after:bg-accent' : 'text-ink-2 after:bg-transparent hover:text-ink'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
