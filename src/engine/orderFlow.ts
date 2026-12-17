import { Rng } from './rng.ts';
import type { Command, Side } from './types.ts';

export const REGIMES = ['calm', 'trend', 'volatile', 'crash'] as const;
export type Regime = (typeof REGIMES)[number];

export interface FlowEvent {
  cmd: Command;
  regime: Regime;
  /** Time since the previous event, in arbitrary units. The benchmark rescales it. */
  gap: number;
}

/** Row = current regime, column = next regime, in REGIMES order. Each row sums to 1. */
export const TRANSITIONS: Record<Regime, number[]> = {
  calm: [0.998, 0.0012, 0.0007, 0.0001],
  trend: [0.002, 0.9965, 0.0012, 0.0003],
  volatile: [0.002, 0.001, 0.996, 0.001],
  crash: [0, 0, 0.01, 0.99],
};

interface RegimeParams {
  /** Long-run volatility of the fair price per event. */
  vol: number;
  /** Drift of the fair price per event. */
  drift: number;
  buyProb: number;
  marketProb: number;
  cancelProb: number;
  /** Arrival-rate multiplier. */
  intensity: number;
}

export const REGIME_PARAMS: Record<Regime, RegimeParams> = {
  calm: { vol: 2e-5, drift: 0, buyProb: 0.5, marketProb: 0.08, cancelProb: 0.4, intensity: 1 },
  trend: {
    vol: 4e-5,
    drift: 4e-6,
    buyProb: 0.6,
    marketProb: 0.12,
    cancelProb: 0.36,
    intensity: 1.5,
  },
  volatile: {
    vol: 1.5e-4,
    drift: 0,
    buyProb: 0.5,
    marketProb: 0.18,
    cancelProb: 0.4,
    intensity: 2.5,
  },
  crash: {
    vol: 4e-4,
    drift: -2e-4,
    buyProb: 0.2,
    marketProb: 0.35,
    cancelProb: 0.45,
    intensity: 6,
  },
};

const START_PRICE = 10_000; // ticks, i.e. 100.00
const VOL_REVERSION = 0.02;
const VOL_OF_VOL = 0.08;
const MEAN_OFFSET = 12; // ticks
const AGGRESSION = 3; // ticks
const MEAN_EXTRA_QTY = 20;

/** Lets a caller push the market into a regime. It is used once, then cleared. */
export interface FlowControl {
  force?: Regime;
}

/**
 * Endless synthetic order flow. A Markov chain picks the market regime, a mean-reverting process drives
 * log-volatility, and the fair price follows a geometric random walk. Orders scatter around it.
 */
export function* orderFlow(seed: number, control: FlowControl = {}): Generator<FlowEvent, never> {
  const rng = new Rng(seed);
  const cancellable: number[] = []; // limit orders sent so far; some may have filled already
  let regime: Regime = 'calm';
  let logVol = Math.log(REGIME_PARAMS.calm.vol);
  let fair = START_PRICE;

  for (let id = 1; ; id++) {
    regime = nextRegime(regime, rng.next());
    if (control.force) {
      regime = control.force;
      control.force = undefined;
    }
    const p = REGIME_PARAMS[regime];

    logVol += VOL_REVERSION * (Math.log(p.vol) - logVol) + VOL_OF_VOL * rng.normal();
    fair = Math.max(100, fair * Math.exp(p.drift + Math.exp(logVol) * rng.normal()));

    const gap = rng.exponential() / p.intensity;
    const kind = rng.next();
    let cmd: Command;
    if (kind < p.cancelProb && cancellable.length > 0) {
      const i = Math.floor(rng.next() * cancellable.length);
      cmd = { type: 'cancel', id: cancellable[i] };
      cancellable[i] = cancellable[cancellable.length - 1];
      cancellable.pop();
    } else {
      const side: Side = rng.next() < p.buyProb ? 'buy' : 'sell';
      const qty = 1 + Math.floor(rng.exponential() * MEAN_EXTRA_QTY);
      if (kind >= p.cancelProb && kind < p.cancelProb + p.marketProb) {
        cmd = { type: 'market', id, side, qty };
      } else {
        // Usually passive. Subtracting AGGRESSION lets some orders cross the spread.
        const offset = rng.exponential() * MEAN_OFFSET - AGGRESSION;
        const price = Math.max(1, Math.round(side === 'buy' ? fair - offset : fair + offset));
        cmd = { type: 'limit', id, side, price, qty };
        cancellable.push(id);
      }
    }
    yield { cmd, regime, gap };
  }
}

export function generateFlow(count: number, seed: number): FlowEvent[] {
  const flow = orderFlow(seed);
  return Array.from({ length: count }, () => flow.next().value);
}

/** Walk along the row until the cumulative probability passes the uniform draw u. */
export function nextRegime(current: Regime, u: number): Regime {
  const row = TRANSITIONS[current];
  let cumulative = 0;
  for (let i = 0; i < row.length; i++) {
    cumulative += row[i];
    if (u < cumulative) return REGIMES[i];
  }
  return current;
}
