'use client';

import React, { useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import type { BenchmarkReport, EngineReport } from '@/engine/benchmark';
import type { Ack, Command } from '@/engine/types';

const FIELDS = [
  { name: 'orders', label: 'Orders', initial: '20000', min: 1_000, max: 30_000 },
  { name: 'rate', label: 'Arrival rate (orders/s)', initial: '400000', min: 1_000, max: 5_000_000 },
  { name: 'seed', label: 'Seed', initial: '42', min: 1, max: 1_000_000 },
] as const;

const HEADERS = [
  'Engine',
  'Score',
  'Speed',
  'Stability',
  'Accuracy',
  'P50',
  'P99',
  'P99 if you only timed the engine',
  'Sustained rate',
  'Correct answers',
];

export default function EngineLabClient() {
  const [form, setForm] = useState<Record<string, string>>(
    Object.fromEntries(FIELDS.map((f) => [f.name, f.initial]))
  );
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    setRunning(true);
    setError('');
    try {
      const response = await fetch(`/api/benchmark?${new URLSearchParams(form)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setReport(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The benchmark could not be run.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <header className="px-6 py-4 border-b border-border bg-card/40">
        <h1 className="text-lg font-bold tracking-tight">Engine Lab</h1>
        <p className="text-xs text-muted-foreground mt-1 max-w-3xl">
          Five matching engines receive the same stream of orders on the server. Two are correct and
          three have a planted bug. Every number below is measured when you press Run, so it changes
          a little each time.
        </p>
      </header>

      <div className="flex-1 p-6 space-y-6 max-w-screen-2xl mx-auto w-full">
        <form onSubmit={run} className="card-surface p-4 flex flex-wrap items-end gap-4">
          {FIELDS.map((f) => (
            <label key={f.name} className="flex flex-col gap-1 text-[11px] text-muted-foreground">
              {f.label}
              <input
                type="number"
                required
                min={f.min}
                max={f.max}
                value={form[f.name]}
                onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                className="w-44 bg-muted border border-border rounded-md px-3 py-1.5 text-sm text-foreground font-mono-data focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
          ))}
          <button
            type="submit"
            disabled={running}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2 rounded-md text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <Play size={14} />
            {running ? 'Running…' : 'Run benchmark'}
          </button>
        </form>

        {error && (
          <p role="alert" className="text-sm text-neon-magenta">
            {error}
          </p>
        )}

        {report ? (
          <Results report={report} />
        ) : (
          <p className="text-sm text-muted-foreground py-16 text-center">
            Press Run to benchmark the five engines.
          </p>
        )}
      </div>
    </div>
  );
}

function Results({ report }: { report: BenchmarkReport }) {
  const broken = report.engines.filter((e) => e.verdict.firstMismatch);
  return (
    <>
      <section className="card-surface">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="text-sm font-semibold">Results</h2>
          <p className="text-[11px] text-muted-foreground font-mono-data mt-0.5">
            {report.config.orders.toLocaleString()} orders at{' '}
            {report.config.ratePerSec.toLocaleString()}/s · market regimes:{' '}
            {Object.entries(report.regimeCounts)
              .map(([name, n]) => `${name} ${((100 * n) / report.config.orders).toFixed(0)}%`)
              .join(', ')}
          </p>
        </div>
        <div className="overflow-x-auto scrollbar-terminal">
          <table className="w-full min-w-[1000px] text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-3/40 text-left align-bottom">
                {HEADERS.map((h) => (
                  <th
                    key={h}
                    className="px-4 py-2.5 text-[11px] font-semibold text-muted-foreground max-w-[9rem]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono-data">
              {report.engines.map((e) => (
                <ResultRow key={e.id} engine={e} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-4 py-3 text-[11px] text-muted-foreground">
          P50 and P99 include the time an order waits in the queue. Where the last P99 column is
          much smaller, a tester that waits for each reply would have missed the problem. Sustained
          rate is the highest arrival rate at which 99% of orders still finish within 1 ms.
        </p>
      </section>

      {broken.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold mb-3">First wrong answer from each broken engine</h2>
          <div className="grid lg:grid-cols-3 gap-4">
            {broken.map((e) => (
              <MismatchCard key={e.id} engine={e} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function ResultRow({ engine: e }: { engine: EngineReport }) {
  const correct = e.verdict.mismatches === 0;
  return (
    <tr className="border-b border-border/50">
      <td className="px-4 py-3 font-sans">
        <p className="font-semibold text-sm">{e.name}</p>
        <p className="text-[11px] text-muted-foreground max-w-[16rem]">{e.description}</p>
      </td>
      <td className="px-4 py-3 text-base font-bold text-primary">{e.score.composite}</td>
      <td className="px-4 py-3">{e.score.speed}</td>
      <td className="px-4 py-3">{e.score.stability}</td>
      <td className="px-4 py-3">{e.score.accuracy}</td>
      <td className="px-4 py-3">{formatNs(e.open.p50)}</td>
      <td className="px-4 py-3 font-semibold">{formatNs(e.open.p99)}</td>
      <td className="px-4 py-3 text-muted-foreground">{formatNs(e.closed.p99)}</td>
      <td className="px-4 py-3">{Math.round(e.sustainedRate / 1000).toLocaleString()}k/s</td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${correct ? 'text-neon-green' : 'text-neon-magenta'}`}
        >
          {correct ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
          {(e.verdict.correctness * 100).toFixed(2)}%
        </span>
      </td>
    </tr>
  );
}

function MismatchCard({ engine }: { engine: EngineReport }) {
  const { index, command, expected, actual } = engine.verdict.firstMismatch!;
  return (
    <div className="card-surface p-4 text-xs space-y-3">
      <p className="font-semibold text-sm">{engine.name}</p>
      <dl className="space-y-2">
        <div>
          <dt className="text-muted-foreground">Command {(index + 1).toLocaleString()}</dt>
          <dd className="font-mono-data">{describeCommand(command)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Correct answer</dt>
          <dd className="font-mono-data text-neon-green">{describeAck(expected)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">This engine said</dt>
          <dd className="font-mono-data text-neon-magenta">{describeAck(actual)}</dd>
        </div>
      </dl>
    </div>
  );
}

function describeCommand(c: Command): string {
  if (c.type === 'cancel') return `cancel order #${c.id}`;
  const price = c.type === 'limit' ? ` at ${(c.price / 100).toFixed(2)}` : '';
  return `#${c.id}: ${c.type} ${c.side} ${c.qty}${price}`;
}

function describeAck(a: Ack): string {
  if (!a.accepted) return 'rejected';
  const trades = a.trades.map((t) => `${t.qty} @ ${(t.price / 100).toFixed(2)} with #${t.makerId}`);
  if (a.resting) trades.push(`${a.resting} left waiting in the book`);
  return trades.length ? trades.join(', ') : 'accepted, no trade';
}

function formatNs(ns: number): string {
  if (ns < 1_000) return `${Math.round(ns)} ns`;
  if (ns < 1_000_000) return `${(ns / 1_000).toFixed(1)} µs`;
  return `${(ns / 1_000_000).toFixed(2)} ms`;
}
