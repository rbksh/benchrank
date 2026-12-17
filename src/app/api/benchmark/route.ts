import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { DEFAULT_CONFIG, runBenchmark } from '@/engine/benchmark';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Anyone can call this endpoint, so the amount of work per request is capped.
const LIMITS = {
  orders: { min: 1_000, max: 30_000, fallback: DEFAULT_CONFIG.orders },
  rate: { min: 1_000, max: 5_000_000, fallback: DEFAULT_CONFIG.ratePerSec },
  seed: { min: 1, max: 1_000_000, fallback: DEFAULT_CONFIG.seed },
};

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const read = (name: keyof typeof LIMITS): number => {
    const { min, max, fallback } = LIMITS[name];
    const raw = params.get(name);
    if (raw === null) return fallback;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new RangeError(`"${name}" must be a whole number from ${min} to ${max}`);
    }
    return n;
  };

  let config;
  try {
    config = { orders: read('orders'), ratePerSec: read('rate'), seed: read('seed') };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json(runBenchmark(config), { headers: { 'Cache-Control': 'no-store' } });
}
