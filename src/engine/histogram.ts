const PRECISION_BITS = 7;
const SUB_BUCKETS = 2 ** PRECISION_BITS;

/**
 * Log-linear histogram, the idea behind HdrHistogram. Every power of two is cut into 128 equal
 * buckets, so a recorded value is known to within 1/128 (under 0.8%) whether it is 200 ns or
 * 20 seconds, and memory depends on the range of values, not on how many are recorded.
 */
export class LatencyHistogram {
  private readonly counts: number[] = [];
  private sum = 0;
  count = 0;
  max = 0;

  record(valueNs: number): void {
    const v = Math.max(0, Math.round(valueNs));
    const i = bucketIndex(v);
    while (this.counts.length <= i) this.counts.push(0);
    this.counts[i]++;
    this.count++;
    this.sum += v;
    if (v > this.max) this.max = v;
  }

  mean(): number {
    return this.count ? this.sum / this.count : 0;
  }

  /** The value that at least a share q of all samples are at or below. q is in (0, 1]. */
  percentile(q: number): number {
    const target = Math.max(1, Math.ceil(q * this.count));
    let seen = 0;
    for (let i = 0; i < this.counts.length; i++) {
      seen += this.counts[i];
      if (seen >= target) return Math.min(bucketUpperBound(i), this.max);
    }
    return this.max;
  }
}

export function bucketIndex(v: number): number {
  if (v < SUB_BUCKETS) return v;
  let exponent = Math.floor(Math.log2(v));
  if (2 ** exponent > v) exponent--; // log2 can round up just below a power of two
  const shift = exponent - PRECISION_BITS;
  return shift * SUB_BUCKETS + Math.floor(v / 2 ** shift);
}

export function bucketUpperBound(index: number): number {
  if (index < SUB_BUCKETS) return index;
  const shift = Math.floor(index / SUB_BUCKETS) - 1;
  const sub = index - shift * SUB_BUCKETS;
  return (sub + 1) * 2 ** shift - 1;
}
