/** Turn relative gaps into arrival times (ns) whose average rate is exactly ratePerSec. */
export function scheduleArrivals(gaps: number[], ratePerSec: number): number[] {
  const total = gaps.reduce((s, g) => s + g, 0);
  const scale = (gaps.length / ratePerSec) * (1e9 / total);
  let t = 0;
  return gaps.map((g) => (t += g * scale));
}

/**
 * Open-loop latency of every order: orders arrive on schedule whether or not the engine is
 * keeping up. Work on an order starts once it has arrived AND the previous one is finished.
 * This is Lindley's recursion for a single-server queue.
 */
export function openLoopLatencies(serviceNs: number[], arrivalsNs: number[]): number[] {
  let finish = 0;
  return serviceNs.map((service, i) => {
    const start = Math.max(arrivalsNs[i], finish);
    finish = start + service;
    return finish - arrivalsNs[i];
  });
}

/**
 * Highest arrival rate at which at least 99% of orders finish within the limit.
 * Found by bisection, replaying the same measured service times at each candidate rate.
 */
export function maxRateWithinSlo(serviceNs: number[], gaps: number[], limitNs: number): number {
  const meets = (rate: number) => {
    const latencies = openLoopLatencies(serviceNs, scheduleArrivals(gaps, rate));
    return shareWithin(latencies, limitNs) >= 0.99;
  };
  let lo = 0;
  // Arrivals faster than one per mean service time make the queue grow for the whole run.
  let hi = (1e9 * serviceNs.length) / serviceNs.reduce((s, x) => s + x, 0);
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (meets(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function shareWithin(latenciesNs: number[], limitNs: number): number {
  let within = 0;
  for (const l of latenciesNs) if (l <= limitNs) within++;
  return within / latenciesNs.length;
}
