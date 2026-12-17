'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { label: 'Market', href: '/', paths: ['/'] },
  { label: 'Benchmark', href: '/engine-lab', paths: ['/engine-lab'] },
  {
    label: 'Sample competition',
    href: '/leaderboard',
    paths: ['/leaderboard', '/team-submission-detail', '/protocol-comparison-analytics'],
  },
];

export default function TopBar() {
  const pathname = usePathname();
  return (
    <header className="flex items-stretch h-9 bg-pane border-b border-line overflow-x-auto flex-shrink-0">
      <Link href="/" className="flex items-center px-3 font-semibold border-r border-line">
        BenchRank
      </Link>
      <nav className="flex" aria-label="Main">
        {TABS.map((tab) => {
          const active = tab.paths.includes(pathname);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center px-3 border-r border-line whitespace-nowrap ${
                active ? 'bg-ground text-text' : 'text-dim hover:text-text'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <a
        href="https://github.com/rbksh/benchrank"
        className="hidden sm:flex items-center px-3 ml-auto text-dim hover:text-text"
      >
        Source code
      </a>
    </header>
  );
}
