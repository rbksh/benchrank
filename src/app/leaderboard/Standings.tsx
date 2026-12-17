'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ScoreBar from '@/components/ScoreBar';
import { TEAMS } from '@/data/demoData';
import type { Team } from '@/data/demoData';

const COLUMNS = [
  { key: 'rank', label: 'Rank', lowFirst: true, show: (t: Team) => t.rank },
  { key: 'compositeScore', label: 'Score', lowFirst: false, show: (t: Team) => t.compositeScore },
  {
    key: 'p99Latency',
    label: 'P99',
    lowFirst: true,
    show: (t: Team) => `${t.p99Latency.toFixed(2)} ms`,
  },
  {
    key: 'maxTps',
    label: 'Orders per second',
    lowFirst: false,
    show: (t: Team) => t.maxTps.toLocaleString('en'),
  },
  {
    key: 'correctness',
    label: 'Correct',
    lowFirst: false,
    show: (t: Team) => `${t.correctness.toFixed(1)}%`,
  },
  { key: 'uptime', label: 'Uptime', lowFirst: false, show: (t: Team) => `${t.uptime.toFixed(1)}%` },
] as const;

type SortKey = (typeof COLUMNS)[number]['key'];

export default function Standings() {
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({
    key: 'rank',
    ascending: true,
  });
  const teams = [...TEAMS].sort(
    (a, b) => (a[sort.key] - b[sort.key]) * (sort.ascending ? 1 : -1) || a.rank - b.rank
  );

  const heading = ({ key, label, lowFirst }: (typeof COLUMNS)[number]) => {
    const active = sort.key === key;
    return (
      <th
        key={key}
        className="num"
        aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : undefined}
      >
        <button
          type="button"
          className={active ? 'text-text underline underline-offset-4' : 'hover:text-text'}
          onClick={() => setSort({ key, ascending: active ? !sort.ascending : lowFirst })}
        >
          {label}
        </button>
      </th>
    );
  };

  return (
    <div className="overflow-x-auto bg-pane">
      <table className="grid-table min-w-[1000px]">
        <thead>
          <tr>
            {heading(COLUMNS[0])}
            <th>Team</th>
            <th>Language</th>
            {COLUMNS.slice(1).map(heading)}
            <th className="w-[30%]">Speed, stability, accuracy</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((t) => (
            <tr key={t.id} className="hover:bg-raised">
              <td className="num">{t.rank}</td>
              <td>
                <Link
                  href={`/team-submission-detail?teamId=${t.id}`}
                  className="font-semibold hover:underline"
                >
                  {t.name}
                </Link>
                {t.status === 'Failed' && <span className="text-ask ml-2">Run failed</span>}
              </td>
              <td className="text-dim">{t.language}</td>
              {COLUMNS.slice(1).map((c) => (
                <td key={c.key} className="num">
                  {c.show(t)}
                </td>
              ))}
              <td>
                <ScoreBar team={t} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
