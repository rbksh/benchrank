import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runBenchmark } from '../src/engine/benchmark.ts';
import { LatencyHistogram, bucketIndex, bucketUpperBound } from '../src/engine/histogram.ts';
import { generateFlow, TRANSITIONS } from '../src/engine/orderFlow.ts';
import { maxRateWithinSlo, openLoopLatencies, scheduleArrivals } from '../src/engine/replay.ts';
import { NETWORK_PROFILE, scoreRun } from '../src/engine/scoring.ts';
import { protocolAggregate, TEAMS } from '../src/data/demoData.ts';

test('histogram buckets are continuous and within 1/128 of the true value', () => {
  for (let i = 0; i < 4_000; i++) {
    assert.equal(bucketIndex(bucketUpperBound(i)), i);
    assert.equal(bucketIndex(bucketUpperBound(i) + 1), i + 1);
  }
  for (const v of [1, 127, 128, 129, 1_000, 65_535, 65_536, 2 ** 40 - 1, 2 ** 40]) {
    const error = (bucketUpperBound(bucketIndex(v)) - v) / v;
    assert.ok(error >= 0 && error < 1 / 128, `${v}: ${error}`);
  }
});

test('histogram percentiles', () => {
  const h = new LatencyHistogram();
  for (let v = 1; v <= 100; v++) h.record(v);
  assert.equal(h.percentile(0.5), 50);
  assert.equal(h.percentile(0.99), 99);
  assert.equal(h.percentile(1), 100);
  assert.equal(h.mean(), 50.5);
});

test('open-loop replay charges a stall to every order stuck behind it', () => {
  // One order per 10 ns, each takes 1 ns, except the first, which stalls for 35 ns.
  assert.deepEqual(openLoopLatencies([35, 1, 1, 1, 1], [0, 10, 20, 30, 40]), [35, 26, 17, 8, 1]);
});

test('arrival schedule hits the requested average rate', () => {
  const arrivals = scheduleArrivals([1, 5, 2, 2], 1_000);
  assert.ok(Math.abs(arrivals[3] - 4e6) < 1e-3); // 4 orders at 1000/s take 4 ms
});

test('sustained rate of a perfectly regular engine is close to 1 / service time', () => {
  const n = 2_000;
  const rate = maxRateWithinSlo(new Array(n).fill(1_000), new Array(n).fill(1), 1_000);
  assert.ok(rate > 990_000 && rate <= 1_000_000, String(rate));
});

test('order flow is reproducible and the transition rows are probabilities', () => {
  assert.deepEqual(generateFlow(1_000, 5), generateFlow(1_000, 5));
  assert.notDeepEqual(generateFlow(1_000, 5), generateFlow(1_000, 6));
  for (const row of Object.values(TRANSITIONS)) {
    assert.ok(Math.abs(row.reduce((s, p) => s + p, 0) - 1) < 1e-9);
  }
});

test('score is bounded, and wrong answers cost more than slowness', () => {
  const perfect = { p50: 1, p99: 1, throughput: 1e6, availability: 1, correctness: 1 };
  assert.deepEqual(scoreRun(perfect, NETWORK_PROFILE), {
    speed: 333,
    stability: 333,
    accuracy: 334,
    composite: 1000,
  });
  const slow = { ...perfect, p99: 10, throughput: 30_000 };
  const wrong = { ...perfect, correctness: 0.9 };
  assert.ok(scoreRun(slow, NETWORK_PROFILE).composite > scoreRun(wrong, NETWORK_PROFILE).composite);
});

test('the verifier passes both correct engines and catches all three buggy ones', () => {
  const { engines } = runBenchmark({ orders: 5_000, ratePerSec: 100_000, seed: 42 });
  const byId = new Map(engines.map((e) => [e.id, e.verdict]));
  for (const id of ['indexed', 'naive']) {
    assert.equal(byId.get(id)!.correctness, 1);
    assert.equal(byId.get(id)!.finalBookMatches, true);
  }
  for (const id of ['queue-jumper', 'wrong-price', 'ghost-cancel']) {
    assert.ok(byId.get(id)!.correctness < 1);
    assert.ok(byId.get(id)!.firstMismatch);
  }
});

test('demo leaderboard: ranks follow scores and aggregates count real teams', () => {
  TEAMS.forEach((team, i) => {
    assert.equal(team.rank, i + 1);
    assert.equal(team.compositeScore, team.speedScore + team.stabilityScore + team.accuracyScore);
    if (i > 0) assert.ok(TEAMS[i - 1].compositeScore >= team.compositeScore);
  });
  assert.equal(protocolAggregate(TEAMS, 'FIX').teamCount, 7);
});
