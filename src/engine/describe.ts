import type { Ack, Command } from './types.ts';

/** Ticks to a price: 10005 becomes "100.05". */
export function formatPrice(ticks: number): string {
  return (ticks / 100).toFixed(2);
}

export function describeCommand(c: Command): string {
  if (c.type === 'cancel') return `Cancel #${c.id}`;
  const order = `${c.side === 'buy' ? 'Buy' : 'Sell'} ${c.qty}`;
  return c.type === 'limit' ? `${order} at ${formatPrice(c.price)}` : `${order} at market`;
}

/** One sentence on how a wrong answer differs from the right one. */
export function explainMismatch(expected: Ack, actual: Ack): string {
  if (expected.accepted !== actual.accepted) {
    return actual.accepted
      ? 'Accepted it. It should have been rejected.'
      : 'Rejected it. It should have been accepted.';
  }
  for (let i = 0; i < Math.max(expected.trades.length, actual.trades.length); i++) {
    const want = expected.trades[i];
    const got = actual.trades[i];
    if (!got) return `Missed a trade of ${want.qty} with #${want.makerId}.`;
    if (!want) return `Traded ${got.qty} with #${got.makerId}. That trade should not exist.`;
    if (want.makerId !== got.makerId) {
      return `Filled #${got.makerId} instead of #${want.makerId}.`;
    }
    if (want.price !== got.price) {
      return `Traded at ${formatPrice(got.price)}. The resting price was ${formatPrice(want.price)}.`;
    }
    if (want.qty !== got.qty) return `Traded ${got.qty} with #${got.makerId}, not ${want.qty}.`;
  }
  return `Left ${actual.resting} in the book, not ${expected.resting}.`;
}
