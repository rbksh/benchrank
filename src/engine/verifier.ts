import { OrderBook } from './orderBook.ts';
import type { Ack, Command, DepthLevel, MatchingEngine } from './types.ts';

export interface Mismatch {
  index: number;
  command: Command;
  expected: Ack;
  actual: Ack;
}

export interface Verdict {
  /** Share of answers identical to the reference engine's, 0 to 1. */
  correctness: number;
  mismatches: number;
  /** True when both books hold the same depth after the last command. */
  finalBookMatches: boolean;
  firstMismatch: Mismatch | null;
}

/** Replay the commands through the reference book and compare every single answer. */
export function verify(commands: Command[], acks: Ack[], engine: MatchingEngine): Verdict {
  const shadow = new OrderBook();
  let mismatches = 0;
  let firstMismatch: Mismatch | null = null;

  for (let index = 0; index < commands.length; index++) {
    const command = commands[index];
    const expected = shadow.submit(command);
    const actual = acks[index];
    if (sameAck(expected, actual)) continue;
    mismatches++;
    firstMismatch ??= { index, command, expected, actual };
  }

  const want = shadow.depth();
  const got = engine.depth();
  return {
    correctness: commands.length ? 1 - mismatches / commands.length : 1,
    mismatches,
    finalBookMatches: sameDepth(want.bids, got.bids) && sameDepth(want.asks, got.asks),
    firstMismatch,
  };
}

export function sameAck(a: Ack, b: Ack): boolean {
  return (
    a.accepted === b.accepted &&
    a.resting === b.resting &&
    a.trades.length === b.trades.length &&
    a.trades.every((t, i) => {
      const u = b.trades[i];
      return (
        t.makerId === u.makerId && t.takerId === u.takerId && t.price === u.price && t.qty === u.qty
      );
    })
  );
}

function sameDepth(a: DepthLevel[], b: DepthLevel[]): boolean {
  return a.length === b.length && a.every(([p, q], i) => p === b[i][0] && q === b[i][1]);
}
