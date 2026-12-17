import React from 'react';
import type { Percentiles } from '@/engine/benchmark';
import { logScale } from '@/engine/scoring';

const MIN_NS = 100;
const MAX_NS = 100_000_000;
const TICKS = [
  { ns: 1_000, label: '1 µs' },
  { ns: 10_000, label: '10 µs' },
  { ns: 100_000, label: '100 µs' },
  { ns: 1_000_000, label: '1 ms limit' },
  { ns: 10_000_000, label: '10 ms' },
];

const at = (ns: number) => `${100 * logScale(ns, MIN_NS, MAX_NS)}%`;

/** Column heading: a logarithmic scale, so each step is ten times slower than the last. */
export function LatencyAxis() {
  return (
    <div className="relative h-7">
      {TICKS.map((t) => (
        <span
          key={t.ns}
          className={`absolute -translate-x-1/2 leading-7 ${t.ns === 1_000_000 ? 'text-text' : ''}`}
          style={{ left: at(t.ns) }}
        >
          {t.label}
        </span>
      ))}
    </div>
  );
}

interface LatencyRangeProps {
  open: Percentiles;
  closedP99: number;
}

export default function LatencyRange({ open, closedP99 }: LatencyRangeProps) {
  return (
    <div className="relative h-8" aria-hidden="true">
      {TICKS.map((t) => (
        <span
          key={t.ns}
          className={`absolute inset-y-0 w-px ${t.ns === 1_000_000 ? 'bg-dim' : 'bg-line'}`}
          style={{ left: at(t.ns) }}
        />
      ))}
      <span
        className="absolute top-3 h-2 bg-bid-fill"
        style={{ left: at(open.p50), right: `calc(100% - ${at(open.p999)})` }}
      />
      <span className="absolute top-2 h-4 w-[3px] -ml-px bg-trade" style={{ left: at(open.p99) }} />
      <span
        className="absolute top-[11px] h-2.5 w-2.5 -ml-[5px] border-2 border-text bg-pane rounded-full"
        style={{ left: at(closedP99) }}
      />
    </div>
  );
}
