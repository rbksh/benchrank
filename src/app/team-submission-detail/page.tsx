import React from 'react';
import Link from 'next/link';
import SampleHeader from '@/components/SampleHeader';
import { protocolMetric, TEAMS } from '@/data/demoData';

interface TeamPageProps {
  searchParams: Promise<{ teamId?: string | string[] }>;
}

export default async function TeamPage({ searchParams }: TeamPageProps) {
  const { teamId = TEAMS[0].id } = await searchParams;
  const team = TEAMS.find((t) => t.id === teamId);

  if (!team) {
    return (
      <main className="flex-1">
        <SampleHeader title="Team not found" />
        <p className="px-3 py-6">
          No team has this ID.{' '}
          <Link href="/leaderboard" className="underline">
            See all teams
          </Link>
        </p>
      </main>
    );
  }

  const scores = [
    { name: 'Speed', points: team.speedScore, max: 333 },
    { name: 'Stability', points: team.stabilityScore, max: 333 },
    { name: 'Accuracy', points: team.accuracyScore, max: 334 },
  ];
  const submitted = new Date(team.submittedAt).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });

  return (
    <main className="flex-1">
      <SampleHeader title={team.name} />
      <div className="grid lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section className="px-3 py-4 lg:border-r border-b border-line space-y-5">
          <div>
            <p className="text-4xl font-semibold leading-none">{team.compositeScore}</p>
            <p className="text-dim mt-1">
              out of 1000, rank {team.rank} of {TEAMS.length}
            </p>
            {team.status === 'Failed' && <p className="text-ask mt-1">The run failed.</p>}
          </div>
          <dl className="space-y-2">
            {scores.map((s) => (
              <div key={s.name} className="grid grid-cols-[5rem_1fr_4.5rem] items-center gap-2">
                <dt className="text-dim">{s.name}</dt>
                <dd className="h-2 bg-pane" aria-hidden="true">
                  <span
                    className="block h-full bg-text"
                    style={{ width: `${(100 * s.points) / s.max}%` }}
                  />
                </dd>
                <dd className="text-right">
                  {s.points} / {s.max}
                </dd>
              </div>
            ))}
          </dl>
          <dl className="grid grid-cols-[5rem_1fr] gap-x-2 gap-y-1">
            <dt className="text-dim">Language</dt>
            <dd>{team.language}</dd>
            <dt className="text-dim">Submission</dt>
            <dd>{team.submissionId}</dd>
            <dt className="text-dim">Submitted</dt>
            <dd>{submitted} UTC</dd>
            <dt className="text-dim">Members</dt>
            <dd>
              {team.members.map((m) => (
                <p key={m.handle}>
                  {m.name} <span className="text-dim">{m.role}</span>
                </p>
              ))}
            </dd>
          </dl>
        </section>

        <section className="overflow-x-auto bg-pane self-start border-b border-line">
          <table className="grid-table min-w-[640px]">
            <thead>
              <tr>
                <th>Protocol</th>
                <th className="num">Median</th>
                <th className="num">P90</th>
                <th className="num">P99</th>
                <th className="num">Orders per second</th>
                <th className="num">Correct</th>
                <th className="num">Uptime</th>
                <th className="num">Score</th>
              </tr>
            </thead>
            <tbody>
              {team.protocols.map((protocol) => {
                const m = protocolMetric(team, protocol)!;
                return (
                  <tr key={protocol}>
                    <td>{protocol}</td>
                    <td className="num">{m.p50.toFixed(2)} ms</td>
                    <td className="num">{m.p90.toFixed(2)} ms</td>
                    <td className="num">{m.p99.toFixed(2)} ms</td>
                    <td className="num">{m.maxTps.toLocaleString('en')}</td>
                    <td className="num">{m.correctness.toFixed(1)}%</td>
                    <td className="num">{m.uptime.toFixed(1)}%</td>
                    <td className="num font-semibold">{m.score}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}
