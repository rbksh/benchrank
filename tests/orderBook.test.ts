import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NaiveBook } from '../src/engine/contestants.ts';
import { OrderBook } from '../src/engine/orderBook.ts';
import { generateFlow } from '../src/engine/orderFlow.ts';
import type { MatchingEngine, Side } from '../src/engine/types.ts';

const limit = (id: number, side: Side, price: number, qty: number) =>
  ({ type: 'limit', id, side, price, qty }) as const;

const implementations: [string, () => MatchingEngine][] = [
  ['OrderBook', () => new OrderBook()],
  ['NaiveBook', () => new NaiveBook()],
];

for (const [name, create] of implementations) {
  test(`${name}: better price first, then older order first`, () => {
    const book = create();
    book.submit(limit(1, 'sell', 101, 5));
    book.submit(limit(2, 'sell', 100, 5));
    book.submit(limit(3, 'sell', 100, 5));
    const ack = book.submit(limit(4, 'buy', 101, 12));
    assert.deepEqual(ack.trades, [
      { makerId: 2, takerId: 4, price: 100, qty: 5 },
      { makerId: 3, takerId: 4, price: 100, qty: 5 },
      { makerId: 1, takerId: 4, price: 101, qty: 2 },
    ]);
    assert.equal(ack.resting, 0);
    assert.deepEqual(book.depth(), { bids: [], asks: [[101, 3]] });
  });

  test(`${name}: the unfilled part of a limit order rests, of a market order does not`, () => {
    const book = create();
    book.submit(limit(1, 'buy', 99, 4));
    assert.equal(book.submit(limit(2, 'sell', 99, 10)).resting, 6);
    assert.deepEqual(book.depth(), { bids: [], asks: [[99, 6]] });
    const market = book.submit({ type: 'market', id: 3, side: 'buy', qty: 50 });
    assert.equal(market.trades[0].qty, 6);
    assert.equal(market.resting, 0);
    assert.deepEqual(book.depth(), { bids: [], asks: [] });
  });

  test(`${name}: cancel works from the middle of a queue, and only once`, () => {
    const book = create();
    for (const id of [1, 2, 3]) book.submit(limit(id, 'sell', 100, 1));
    assert.equal(book.submit({ type: 'cancel', id: 2 }).accepted, true);
    assert.equal(book.submit({ type: 'cancel', id: 2 }).accepted, false);
    const makers = book.submit(limit(4, 'buy', 100, 3)).trades.map((t) => t.makerId);
    assert.deepEqual(makers, [1, 3]);
  });

  test(`${name}: rejects bad quantities, bad prices and duplicate ids`, () => {
    const book = create();
    assert.equal(book.submit(limit(1, 'buy', 100, 0)).accepted, false);
    assert.equal(book.submit(limit(1, 'buy', 100, 1.5)).accepted, false);
    assert.equal(book.submit(limit(1, 'buy', -1, 1)).accepted, false);
    assert.equal(book.submit(limit(1, 'buy', NaN, 1)).accepted, false);
    assert.equal(book.submit(limit(1, 'buy', 100, 1)).accepted, true);
    assert.equal(book.submit(limit(1, 'buy', 100, 1)).accepted, false);
  });
}

test('two independent implementations agree on every answer, and the book never crosses', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const fast = new OrderBook();
    const naive = new NaiveBook();
    generateFlow(5_000, seed).forEach(({ cmd }, i) => {
      assert.deepEqual(fast.submit(cmd), naive.submit(cmd), `seed ${seed}, command ${i}`);
      if (i % 100 === 0) {
        const { bids, asks } = fast.depth();
        if (bids.length && asks.length) assert.ok(bids[0][0] < asks[0][0]);
      }
    });
    assert.deepEqual(fast.depth(), naive.depth());
  }
});

test('shares are conserved: everything bought was sold, nothing is lost', () => {
  const book = new OrderBook();
  const open = new Map<number, number>();
  for (const { cmd } of generateFlow(20_000, 9)) {
    const ack = book.submit(cmd);
    if (cmd.type === 'cancel') {
      if (ack.accepted) open.delete(cmd.id);
      continue;
    }
    const filled = ack.trades.reduce((s, t) => s + t.qty, 0);
    if (cmd.type === 'limit') assert.equal(filled + ack.resting, cmd.qty);
    else assert.ok(filled <= cmd.qty);
    if (ack.resting) open.set(cmd.id, ack.resting);
    for (const t of ack.trades) open.set(t.makerId, open.get(t.makerId)! - t.qty);
  }
  const { bids, asks } = book.depth();
  const inBook = [...bids, ...asks].reduce((s, [, qty]) => s + qty, 0);
  assert.equal(
    inBook,
    [...open.values()].reduce((s, q) => s + q, 0)
  );
});
