'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { BenchmarkReport, EngineReport } from '@/engine/benchmark';
import { describeCommand, explainMismatch } from '@/engine/describe';
import LatencyRange, { LatencyAxis } from './LatencyRange';

const FIELDS = [
  { name: 'orders', label: 'Messages', min: 1_000, max: 30_000, width: 'w-24' },
  { name: 'rate', label: 'Arrivals per second', min: 1_000, max: 5_000_000, width: 'w-28' },
  { name: 'seed', label: 'Market seed', min: 1, max: 1_000_000, width: 'w-24' },
] as const;

const INITIAL: Record<string, string> = { orders: '20000', rate: '400000', seed: '42' };

export default function BenchmarkScreen() {
  const [form, setForm] = useState(INITIAL);
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const run = useCallback(async (params: Record<string, string>) => {
    setRunning(true);
    setError('');
    try {
      const response = await fetch(`/api/benchmark?${new URLSearchParams(params)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setReport(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The benchmark did not finish. Run it again.');
    } finally {
      setRunning(false);
    }
  }, []);

  // Open on real results instead of an empty page.
  useEffect(() => {
    run(INITIAL);
  }, [run]);

  return (
    <main className="flex-1">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(form);
        }}
        className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2 border-b border-line"
      >
        <h1 className="text-base font-semibold">Benchmark</h1>
        {FIELDS.map((f) => (
          <label key={f.name} className="flex items-center gap-2 text-dim">
            {f.label}
            <input
              type="number"
              required
              min={f.min}
              max={f.max}
              value={form[f.name]}
              onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
              className={`field ${f.width}`}
            />
          </label>
        ))}
        <button type="submit" disabled={running} className="button w-32">
          {running ? 'Running' : 'Run benchmark'}
        </button>
      </form>

      {error && (
        <p role="alert" className="px-3 py-2 text-ask border-b border-line">
          {error}
        </p>
      )}
      {report ? (
        <Results report={report} />
      ) : (
        !error && <p className="px-3 py-6 text-dim">Timing five engines on the server.</p>
      )}
    </main>
  );
}

function Results({ report }: { report: BenchmarkReport }) {
  const broken = report.engines.filter((e) => e.verdict.firstMismatch);
  return (
    <>
      <div className="overflow-x-auto bg-pane">
        <table className="grid-table min-w-[1120px]">
          <thead>
            <tr>
              <th>Engine</th>
              <th className="num">Score</th>
              <th className="num">Wrong answers</th>
              <th className="num">Median</th>
              <th className="num">P99</th>
              <th className="num">P99, engine only</th>
              <th className="num">Sustained per second</th>
              <th className="w-[38%]">
                <LatencyAxis />
              </th>
            </tr>
          </thead>
          <tbody>
            {report.engines.map((e) => (
              <ResultRow key={e.id} engine={e} messages={report.config.orders} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-x-10 gap-y-6 px-3 py-5 lg:grid-cols-2">
        <section className="max-w-prose space-y-2 leading-relaxed">
          <h2 className="font-semibold">How to read this</h2>
          <p>
            All five engines get the same {report.config.orders.toLocaleString('en')} messages,
            timed on the server. Each bar runs from the median order to the slowest one in a
            thousand, with a yellow mark at P99. It includes time spent waiting in the queue.
          </p>
          <p>
            The hollow mark is P99 with the engine timed on its own. A large gap between the two
            marks is delay that a tester would miss if it waited for each reply before sending the
            next message.
          </p>
          <p className="text-dim">
            Sustained is the highest arrival rate at which 99% of orders still finish within 1 ms.
            Timings shift a little on every run. Wrong answers do not.
          </p>
        </section>

        <section>
          <h2 className="font-semibold mb-2">First wrong answer from each engine</h2>
          <dl className="border-t border-line">
            {broken.map((e) => {
              const { index, command, expected, actual } = e.verdict.firstMismatch!;
              return (
                <div
                  key={e.id}
                  className="grid sm:grid-cols-[7rem_1fr] gap-x-4 py-2 border-b border-line"
                >
                  <dt>{e.name}</dt>
                  <dd>
                    <span className="text-dim">
                      Message {(index + 1).toLocaleString('en')}: {describeCommand(command)}
                    </span>
                    <br />
                    {explainMismatch(expected, actual)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      </div>
    </>
  );
}

function ResultRow({ engine: e, messages }: { engine: EngineReport; messages: number }) {
  const { mismatches } = e.verdict;
  return (
    <tr>
      <th scope="row" className="font-normal" title={e.description}>
        {e.name}
      </th>
      <td className="num font-semibold">{e.score.composite}</td>
      <td className={`num ${mismatches ? 'text-ask' : ''}`}>
        {mismatches ? `${((100 * mismatches) / messages).toFixed(2)}%` : 'None'}
      </td>
      <td className="num">{formatNs(e.open.p50)}</td>
      <td className="num">{formatNs(e.open.p99)}</td>
      <td className="num text-dim">{formatNs(e.closed.p99)}</td>
      <td className="num">{(Math.round(e.sustainedRate / 1000) * 1000).toLocaleString('en')}</td>
      <td>
        <LatencyRange open={e.open} closedP99={e.closed.p99} />
      </td>
    </tr>
  );
}

function formatNs(ns: number): string {
  if (ns < 1_000) return `${Math.round(ns)} ns`;
  if (ns < 1_000_000) return `${(ns / 1_000).toFixed(1)} µs`;
  return `${(ns / 1_000_000).toFixed(2)} ms`;
}
