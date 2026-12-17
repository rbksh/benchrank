import React from 'react';
import Link from 'next/link';

const VIEWS = [
  { id: 'standings', label: 'Standings', href: '/leaderboard' },
  { id: 'protocols', label: 'By protocol', href: '/protocol-comparison-analytics' },
] as const;

interface SampleHeaderProps {
  title: string;
  view?: (typeof VIEWS)[number]['id'];
}

/** Heading for the sample pages. It always says that the teams are invented. */
export default function SampleHeader({ title, view }: SampleHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2 border-b border-line">
      <h1 className="text-base font-semibold">{title}</h1>
      <nav className="flex" aria-label="Sample competition">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={v.href}
            aria-current={view === v.id ? 'page' : undefined}
            className={`button -ml-px leading-[26px] ${view === v.id ? '!bg-text !text-ground' : ''}`}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      <p className="text-dim">
        These teams and their measurements are invented. The scores use the real formula.
      </p>
    </div>
  );
}
