import { CONTESTANTS } from './contestants.ts';
import type { Contestant } from './contestants.ts';
import { LatencyHistogram } from './histogram.ts';
import { generateFlow, REGIMES } from './orderFlow.ts';
import type { Regime } from './orderFlow.ts';
import { maxRateWithinSlo, openLoopLatencies, scheduleArrivals, shareWithin } from './replay.ts';
import { IN_PROCESS_PROFILE, scoreRun } from './scoring.ts';
import type { Score } from './scoring.ts';
import type { Ack, Command, MatchingEngine } from './types.ts';
import { verify } from './verifier.ts';
import type { Verdict } from './verifier.ts';

export interface BenchmarkConfig {
  orders: number;
  ratePerSec: number;
  seed: number;
}

export const DEFAULT_CONFIG: BenchmarkConfig = { orders: 20_000, ratePerSec: 100_000, seed: 42 };

/** An order counts as answered in time if it completes within this limit (1 ms). */
export const SLO_NS = 1_000_000;
const WARMUP_ORDERS = 10_000;
const TRIALS = 5;

export interface Percentiles {
  p50: number;
  p90: number;
  p99: number;
  p999: number;
  max: number;
}

export interface EngineReport {
  id: string;
  name: string;
  description: string;
  /** Latency including time spent queueing, in nanoseconds. */
  open: Percentiles;
  /** Time inside the engine only: what a "send, wait, send" tester would report. */
  closed: Percentiles;
  /** Highest rate (orders/s) that keeps 99% of orders within the SLO. */
  sustainedRate: number;
  /** Share of orders within the SLO at the configured rate. */
  availability: number;
  trades: number;
  verdict: Verdict;
  score: Score;
}

export interface BenchmarkReport {
  config: BenchmarkConfig;
  regimeCounts: Record<Regime, number>;
  /** Best composite score first. */
  engines: EngineReport[];
}

export function runBenchmark(
  config: BenchmarkConfig = DEFAULT_CONFIG,
  contestants: Contestant[] = CONTESTANTS
): BenchmarkReport {
  const flow = generateFlow(config.orders, config.seed);
  const commands = flow.map((e) => e.cmd);
  const gaps = flow.map((e) => e.gap);
  const arrivals = scheduleArrivals(gaps, config.ratePerSec);
  const warmup = generateFlow(WARMUP_ORDERS, config.seed + 1).map((e) => e.cmd);

  // Warm up every engine before timing any. Otherwise the first one measured pays for the JIT.
  for (const c of contestants) measure(c.create(), warmup);

  // Time every engine once per trial. Rotating the order stops any of them from always going
  // first, or from always running right after a slow neighbour that left garbage behind.
  const trials = new Map<string, number[][]>(contestants.map((c) => [c.id, []]));
  for (let t = 0; t < TRIALS; t++) {
    for (let k = 0; k < contestants.length; k++) {
      const c = contestants[(k + t) % contestants.length];
      trials.get(c.id)!.push(measure(c.create(), commands).serviceNs);
    }
  }

  const engines = contestants.map((c): EngineReport => {
    const { serviceNs, latencies, open } = medianTrial(trials.get(c.id)!, arrivals);
    const engine = c.create();
    const acks = commands.map((cmd) => engine.submit(cmd));
    const verdict = verify(commands, acks, engine);
    const sustainedRate = maxRateWithinSlo(serviceNs, gaps, SLO_NS);
    const availability = shareWithin(latencies, SLO_NS);
    return {
      id: c.id,
      name: c.name,
      description: c.description,
      open,
      closed: percentiles(serviceNs),
      sustainedRate,
      availability,
      trades: acks.reduce((n, a) => n + a.trades.length, 0),
      verdict,
      score: scoreRun(
        {
          p50: open.p50,
          p99: open.p99,
          throughput: sustainedRate,
          availability,
          correctness: verdict.correctness,
        },
        IN_PROCESS_PROFILE
      ),
    };
  });

  const regimeCounts = Object.fromEntries(REGIMES.map((r) => [r, 0])) as Record<Regime, number>;
  for (const e of flow) regimeCounts[e.regime]++;

  engines.sort((a, b) => b.score.composite - a.score.composite);
  return { config, regimeCounts, engines };
}

/** The trial whose open-loop p99 is the median, so one unlucky GC pause cannot decide a result. */
function medianTrial(trials: number[][], arrivals: number[]) {
  const runs = trials.map((serviceNs) => {
    const latencies = openLoopLatencies(serviceNs, arrivals);
    return { serviceNs, latencies, open: percentiles(latencies) };
  });
  runs.sort((a, b) => a.open.p99 - b.open.p99);
  return runs[Math.floor(runs.length / 2)];
}

/**
 * Time every command on its own. In Node, performance.now() is a monotonic clock with a
 * resolution far below a microsecond, and unlike hrtime.bigint() it adds no garbage to collect.
 */
function measure(engine: MatchingEngine, commands: Command[]) {
  const serviceNs = new Array<number>(commands.length);
  const acks = new Array<Ack>(commands.length);
  for (let i = 0; i < commands.length; i++) {
    const start = performance.now();
    acks[i] = engine.submit(commands[i]);
    serviceNs[i] = (performance.now() - start) * 1e6;
  }
  return { serviceNs, acks };
}

function percentiles(valuesNs: number[]): Percentiles {
  const h = new LatencyHistogram();
  for (const v of valuesNs) h.record(v);
  return {
    p50: h.percentile(0.5),
    p90: h.percentile(0.9),
    p99: h.percentile(0.99),
    p999: h.percentile(0.999),
    max: h.max,
  };
}
