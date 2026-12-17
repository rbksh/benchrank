import { parseArgs } from 'node:util';
import { DEFAULT_CONFIG, runBenchmark } from '../src/engine/benchmark.ts';

const { values } = parseArgs({
  options: {
    orders: { type: 'string', default: String(DEFAULT_CONFIG.orders) },
    rate: { type: 'string', default: String(DEFAULT_CONFIG.ratePerSec) },
    seed: { type: 'string', default: String(DEFAULT_CONFIG.seed) },
  },
});

function positiveInt(name: string, raw: string): number {
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) {
    console.error(`--${name} must be a positive whole number, got "${raw}"`);
    process.exit(1);
  }
  return n;
}

const report = runBenchmark({
  orders: positiveInt('orders', values.orders),
  ratePerSec: positiveInt('rate', values.rate),
  seed: positiveInt('seed', values.seed),
});

const us = (ns: number) => `${(ns / 1000).toFixed(1)} us`;

console.info('config ', report.config);
console.info('regimes', report.regimeCounts);
console.table(
  report.engines.map((e) => ({
    engine: e.name,
    score: e.score.composite,
    'p50 open': us(e.open.p50),
    'p99 open': us(e.open.p99),
    'p99 closed': us(e.closed.p99),
    'sustained/s': Math.round(e.sustainedRate),
    'in time': `${(e.availability * 100).toFixed(1)}%`,
    correct: `${(e.verdict.correctness * 100).toFixed(2)}%`,
    'final book': e.verdict.finalBookMatches ? 'ok' : 'WRONG',
  }))
);
