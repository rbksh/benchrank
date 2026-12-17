export interface ScoreInput {
  /** p50 and p99 must share a unit with the profile's latency bounds. */
  p50: number;
  p99: number;
  /** Orders per second. */
  throughput: number;
  /** Share of orders answered in time, 0 to 1. */
  availability: number;
  /** Share of answers that were right, 0 to 1. */
  correctness: number;
}

/** The values worth full marks and zero marks. They depend on what is being measured. */
export interface ScoreProfile {
  latency: { best: number; worst: number };
  throughput: { best: number; worst: number };
}

export interface Score {
  speed: number; // out of 333
  stability: number; // out of 333
  accuracy: number; // out of 334
  composite: number; // out of 1000
}

/** Function calls inside one process. Latency in nanoseconds. */
export const IN_PROCESS_PROFILE: ScoreProfile = {
  latency: { best: 1_000, worst: 10_000_000 },
  throughput: { best: 2_000_000, worst: 10_000 },
};

/** Servers reached over a network. Latency in milliseconds. */
export const NETWORK_PROFILE: ScoreProfile = {
  latency: { best: 1, worst: 50 },
  throughput: { best: 100_000, worst: 10_000 },
};

const MIN_AVAILABILITY = 0.9;
const CORRECTNESS_EXPONENT = 10;

export function scoreRun(input: ScoreInput, profile: ScoreProfile): Score {
  const latency = logScale(input.p99, profile.latency.worst, profile.latency.best);
  const throughput = logScale(input.throughput, profile.throughput.worst, profile.throughput.best);
  // 1 when p99 equals p50, 0 when the tail is 100 times the median.
  const tail = input.p50 > 0 ? clamp01(1 - Math.log10(input.p99 / input.p50) / 2) : 0;
  const availability = clamp01((input.availability - MIN_AVAILABILITY) / (1 - MIN_AVAILABILITY));

  // Wrong answers drag down every part, so being fast cannot make up for being broken.
  const gate = clamp01(input.correctness) ** CORRECTNESS_EXPONENT;

  const speed = Math.round(333 * gate * (0.5 * latency + 0.5 * throughput));
  const stability = Math.round(333 * gate * (0.5 * tail + 0.5 * availability));
  const accuracy = Math.round(334 * gate);
  return { speed, stability, accuracy, composite: speed + stability + accuracy };
}

/** Position of x between worst (0) and best (1) on a logarithmic axis. */
export function logScale(x: number, worst: number, best: number): number {
  if (!(x > 0)) return 0;
  return clamp01(Math.log(x / worst) / Math.log(best / worst));
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}
