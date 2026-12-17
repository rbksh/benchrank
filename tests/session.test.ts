import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateFlow, orderFlow } from '../src/engine/orderFlow.ts';
import { MarketSession, SESSION_MESSAGES } from '../src/engine/session.ts';

test('a live session processes the same messages as the batch benchmark', () => {
  const session = new MarketSession(42);
  session.advance(1e9);
  assert.equal(session.messages, SESSION_MESSAGES);
  assert.ok(session.closed);
  const wrong = Object.fromEntries(session.rivals.map((r) => [r.id, r.wrong]));
  assert.equal(wrong.naive, 0);
  for (const id of ['queue-jumper', 'wrong-price', 'ghost-cancel']) assert.ok(wrong[id] > 0);
});

test('samples hold the book, the prints and the mistakes of their own interval only', () => {
  const session = new MarketSession(42);
  for (let i = 0; i < 100; i++) {
    session.advance(20);
    session.sample();
  }
  const prints = session.columns.flatMap((c) => c.prints);
  assert.equal(prints.length, session.trades);
  assert.equal(prints.at(-1)!.price, session.lastPrice);
  session.rivals.forEach((rival, i) => {
    assert.equal(
      session.columns.reduce((s, c) => s + c.wrong[i], 0),
      rival.wrong
    );
  });
  for (const { bids, asks } of session.columns) {
    if (bids.length && asks.length) assert.ok(bids[0][0] < asks[0][0]);
  }
});

test('a crash can be forced, and nothing changes when it is not', () => {
  const control = {};
  const flow = orderFlow(1, control);
  const first = Array.from({ length: 50 }, () => flow.next().value);
  assert.deepEqual(first, generateFlow(50, 1));
  Object.assign(control, { force: 'crash' });
  assert.equal(flow.next().value.regime, 'crash');
});
