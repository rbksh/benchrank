import React from 'react';
import Link from 'next/link';
import SampleHeader from '@/components/SampleHeader';
import { protocolAggregate, protocolMetric, TEAMS } from '@/data/demoData';
import type { Protocol, ProtocolMetric } from '@/data/demoData';
import { logScale } from '@/engine/scoring';

const PROTOCOLS: Protocol[] = ['FIX', 'REST', 'WebSocket'];

const METRICS = [
  {
    key: 'p99',
    label: 'P99 latency',
    show: (v: number) => `${v.toFixed(2)} ms`,
    average: (p: Protocol) => protocolAggregate(TEAMS, p).avgP99,
  },
  {
    key: 'maxTps',
    label: 'Orders per second',
    show: (v: number) => Math.round(v).toLocaleString('en'),
    average: (p: Protocol) => protocolAggregate(TEAMS, p).avgTps,
  },
  {
    key: 'correctness',
    label: 'Correct',
    show: (v: number) => `${v.toFixed(1)}%`,
    average: (p: Protocol) => protocolAggregate(TEAMS, p).avgCorrectness,
  },
] as const;

const ROWS = TEAMS.map((team) => ({
  team,
  byProtocol: PROTOCOLS.map((p) => protocolMetric(team, p)),
}));

/** 0 for the weakest value of this metric on the page, 1 for the strongest. */
function strength(key: (typeof METRICS)[number]['key'], value: number): number {
  const all = ROWS.flatMap((r) => r.byProtocol)
    .filter((m): m is ProtocolMetric => m !== null)
    .map((m) => m[key]);
  const min = Math.min(...all);
  const max = Math.max(...all);
  // Latency is compared by ratio. Otherwise one very slow team makes the rest look equal.
  return key === 'p99' ? logScale(value, max, min) : (value - min) / (max - min);
}

export default function ProtocolsPage() {
  return (
    <main className="flex-1">
      <SampleHeader title="By protocol" view="protocols" />
      <div className="overflow-x-auto bg-pane">
        <table className="grid-table min-w-[1000px]">
          <thead>
            <tr>
              <th rowSpan={2}>Team</th>
              {METRICS.map((m) => (
                <th key={m.key} colSpan={PROTOCOLS.length} className="!text-center border-l">
                  {m.label}
                </th>
              ))}
            </tr>
            <tr>
              {METRICS.flatMap((m) =>
                PROTOCOLS.map((p) => (
                  <th key={`${m.key}-${p}`} className={`num ${p === 'FIX' ? 'border-l' : ''}`}>
                    {p}
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ team, byProtocol }) => (
              <tr key={team.id}>
                <td>
                  <Link
                    href={`/team-submission-detail?teamId=${team.id}`}
                    className="font-semibold hover:underline"
                  >
                    {team.name}
                  </Link>
                </td>
                {METRICS.flatMap((m) =>
                  byProtocol.map((metric, i) => {
                    const shade = metric ? Math.round(75 * strength(m.key, metric[m.key])) : 0;
                    return (
                      <td
                        key={`${m.key}-${PROTOCOLS[i]}`}
                        className={`num ${i === 0 ? 'border-l' : ''}`}
                        style={{
                          background: `color-mix(in srgb, var(--bid-fill) ${shade}%, transparent)`,
                        }}
                      >
                        {metric && m.show(metric[m.key])}
                      </td>
                    );
                  })
                )}
              </tr>
            ))}
            <tr className="text-dim">
              <td>Average</td>
              {METRICS.flatMap((m) =>
                PROTOCOLS.map((p) => (
                  <td key={`${m.key}-${p}`} className={`num ${p === 'FIX' ? 'border-l' : ''}`}>
                    {m.show(m.average(p))}
                  </td>
                ))
              )}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="px-3 py-3 text-dim">
        Stronger blue is a better result. An empty cell means the team does not support that
        protocol.
      </p>
    </main>
  );
}
