/**
 * Sample data for the dashboard. The teams and their raw measurements are invented.
 * Scores, ranks and protocol averages are computed from them with the real scoring code.
 */
import { NETWORK_PROFILE, scoreRun } from '../engine/scoring.ts';

export type Protocol = 'FIX' | 'REST' | 'WebSocket';
export type Language = 'C++' | 'Rust' | 'Go';
export type SubmissionStatus = 'Active' | 'Under Test' | 'Completed' | 'Failed' | 'Queued';

export interface TeamMember {
  name: string;
  handle: string;
  role: string;
}

/** What a benchmark run would measure for one submission. Latencies are in milliseconds. */
export interface TeamResult {
  id: string;
  name: string;
  submissionId: string;
  language: Language;
  protocols: Protocol[];
  members: TeamMember[];
  status: SubmissionStatus;
  submittedAt: string;
  prevRank: number;
  p50Latency: number;
  p90Latency: number;
  p99Latency: number;
  maxTps: number;
  correctness: number;
  uptime: number;
  botFleetSize: number;
  flagged: boolean;
}

export interface Team extends TeamResult {
  rank: number;
  compositeScore: number;
  speedScore: number;
  stabilityScore: number;
  accuracyScore: number;
}

export interface MetricPoint {
  ts: string;
  p50: number;
  p90: number;
  p99: number;
  tps: number;
  correctness: number;
}

export interface ProtocolMetric {
  protocol: Protocol;
  p50: number;
  p90: number;
  p99: number;
  maxTps: number;
  correctness: number;
  uptime: number;
  score: number;
}

export const TEAM_RESULTS: TeamResult[] = [
  {
    id: 'team-001',
    name: 'QuantumEdge',
    submissionId: 'SUB-7f3a9b2c',
    language: 'Rust',
    protocols: ['FIX', 'REST', 'WebSocket'],
    members: [
      { name: 'Arjun Mehta', handle: '@arjun_m', role: 'Lead' },
      { name: 'Priya Nair', handle: '@priya_n', role: 'Backend' },
      { name: 'Rishi Kapoor', handle: '@rishi_k', role: 'Infra' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T14:22:00Z',
    prevRank: 2,
    p50Latency: 0.38,
    p90Latency: 0.71,
    p99Latency: 1.24,
    maxTps: 87400,
    correctness: 99.4,
    uptime: 99.9,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-002',
    name: 'NullPointerException',
    submissionId: 'SUB-2d8e4f1a',
    language: 'C++',
    protocols: ['FIX', 'WebSocket'],
    members: [
      { name: 'Yuki Tanaka', handle: '@yuki_t', role: 'Lead' },
      { name: 'Sven Larsson', handle: '@sven_l', role: 'Core' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T09:15:00Z',
    prevRank: 1,
    p50Latency: 0.29,
    p90Latency: 0.58,
    p99Latency: 1.07,
    maxTps: 92100,
    correctness: 97.8,
    uptime: 99.7,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-003',
    name: 'AlphaSignal',
    submissionId: 'SUB-9c1b7e3d',
    language: 'Go',
    protocols: ['REST', 'WebSocket'],
    members: [
      { name: 'Fatima Al-Hassan', handle: '@fatima_ah', role: 'Lead' },
      { name: 'Diego Reyes', handle: '@diego_r', role: 'Algo' },
      { name: 'Lin Wei', handle: '@lin_w', role: 'Infra' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T11:40:00Z',
    prevRank: 3,
    p50Latency: 0.52,
    p90Latency: 1.03,
    p99Latency: 2.18,
    maxTps: 71300,
    correctness: 98.6,
    uptime: 99.5,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-004',
    name: 'ByteForge',
    submissionId: 'SUB-5a2c8d4e',
    language: 'Rust',
    protocols: ['FIX', 'REST'],
    members: [
      { name: 'Nikolai Petrov', handle: '@nikolai_p', role: 'Lead' },
      { name: 'Amara Osei', handle: '@amara_o', role: 'Core' },
      { name: 'Kenji Watanabe', handle: '@kenji_w', role: 'Algo' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T16:05:00Z',
    prevRank: 5,
    p50Latency: 0.61,
    p90Latency: 1.24,
    p99Latency: 2.87,
    maxTps: 68900,
    correctness: 97.2,
    uptime: 99.1,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-005',
    name: 'OrderFlux',
    submissionId: 'SUB-3e7f9a1b',
    language: 'C++',
    protocols: ['FIX', 'REST', 'WebSocket'],
    members: [
      { name: 'Isabelle Fontaine', handle: '@isabelle_f', role: 'Lead' },
      { name: 'Tariq Hassan', handle: '@tariq_h', role: 'Infra' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T08:30:00Z',
    prevRank: 4,
    p50Latency: 0.74,
    p90Latency: 1.52,
    p99Latency: 3.41,
    maxTps: 63200,
    correctness: 96.9,
    uptime: 98.8,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-006',
    name: 'MatchEngine9',
    submissionId: 'SUB-6b4d2f8c',
    language: 'Go',
    protocols: ['WebSocket', 'REST'],
    members: [
      { name: 'Rohan Sharma', handle: '@rohan_s', role: 'Lead' },
      { name: 'Elena Volkova', handle: '@elena_v', role: 'Core' },
      { name: 'James Okafor', handle: '@james_o', role: 'Algo' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T13:20:00Z',
    prevRank: 7,
    p50Latency: 0.89,
    p90Latency: 1.78,
    p99Latency: 4.02,
    maxTps: 58700,
    correctness: 96.1,
    uptime: 98.4,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-007',
    name: 'CryptoArb',
    submissionId: 'SUB-1a9c5e7f',
    language: 'Rust',
    protocols: ['FIX'],
    members: [
      { name: 'Mei Ling Chen', handle: '@mei_lc', role: 'Lead' },
      { name: 'Oluwaseun Adeyemi', handle: '@seun_a', role: 'Infra' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T10:55:00Z',
    prevRank: 6,
    p50Latency: 1.02,
    p90Latency: 2.14,
    p99Latency: 5.38,
    maxTps: 52300,
    correctness: 95.7,
    uptime: 97.9,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-008',
    name: 'TurboBook',
    submissionId: 'SUB-8d3f6b2a',
    language: 'C++',
    protocols: ['REST', 'WebSocket'],
    members: [
      { name: 'Aditya Singh', handle: '@aditya_s', role: 'Lead' },
      { name: 'Sofia Martínez', handle: '@sofia_m', role: 'Backend' },
      { name: 'Luca Bianchi', handle: '@luca_b', role: 'Algo' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T15:10:00Z',
    prevRank: 9,
    p50Latency: 1.18,
    p90Latency: 2.47,
    p99Latency: 6.12,
    maxTps: 47800,
    correctness: 94.3,
    uptime: 97.2,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-009',
    name: 'NanosecHFT',
    submissionId: 'SUB-4e1a7c9d',
    language: 'C++',
    protocols: ['FIX', 'WebSocket'],
    members: [
      { name: 'Kwame Asante', handle: '@kwame_a', role: 'Lead' },
      { name: 'Hana Yoshida', handle: '@hana_y', role: 'Core' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T12:00:00Z',
    prevRank: 8,
    p50Latency: 1.34,
    p90Latency: 2.89,
    p99Latency: 7.44,
    maxTps: 43100,
    correctness: 93.8,
    uptime: 96.5,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-010',
    name: 'ZeroLatency',
    submissionId: 'SUB-7c2e4a8f',
    language: 'Go',
    protocols: ['REST'],
    members: [
      { name: 'Marcus Webb', handle: '@marcus_w', role: 'Lead' },
      { name: 'Preethi Nair', handle: '@preethi_n', role: 'Algo' },
      { name: 'Andrei Popescu', handle: '@andrei_p', role: 'Infra' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T17:30:00Z',
    prevRank: 10,
    p50Latency: 1.57,
    p90Latency: 3.24,
    p99Latency: 8.91,
    maxTps: 38600,
    correctness: 92.4,
    uptime: 95.8,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-011',
    name: 'PricePriority',
    submissionId: 'SUB-2f8b3d5e',
    language: 'Rust',
    protocols: ['FIX', 'REST'],
    members: [
      { name: 'Chioma Eze', handle: '@chioma_e', role: 'Lead' },
      { name: 'Viktor Svensson', handle: '@viktor_sv', role: 'Core' },
    ],
    status: 'Under Test',
    submittedAt: '2026-05-07T07:45:00Z',
    prevRank: 12,
    p50Latency: 1.93,
    p90Latency: 4.17,
    p99Latency: 11.2,
    maxTps: 31400,
    correctness: 91.1,
    uptime: 94.3,
    botFleetSize: 4200,
    flagged: false,
  },
  {
    id: 'team-012',
    name: 'DeadReckon',
    submissionId: 'SUB-9a5c1f3b',
    language: 'Go',
    protocols: ['WebSocket'],
    members: [
      { name: 'Rashid Al-Mansoori', handle: '@rashid_am', role: 'Lead' },
      { name: 'Nadia Kovač', handle: '@nadia_k', role: 'Backend' },
      { name: 'Soren Nielsen', handle: '@soren_n', role: 'Algo' },
    ],
    status: 'Failed',
    submittedAt: '2026-05-07T18:00:00Z',
    prevRank: 11,
    p50Latency: 4.82,
    p90Latency: 12.4,
    p99Latency: 38.7,
    maxTps: 12800,
    correctness: 74.2,
    uptime: 71.3,
    botFleetSize: 4200,
    flagged: true,
  },
];

function scoreTeam(t: Omit<TeamResult, 'prevRank'>) {
  return scoreRun(
    {
      p50: t.p50Latency,
      p99: t.p99Latency,
      throughput: t.maxTps,
      availability: t.uptime / 100,
      correctness: t.correctness / 100,
    },
    NETWORK_PROFILE
  );
}

/** Score every team, then rank by composite score. Ties go to the lower p99. */
export function rankTeams(results: TeamResult[]): Team[] {
  return results
    .map((t) => {
      const s = scoreTeam(t);
      return {
        ...t,
        rank: 0,
        compositeScore: s.composite,
        speedScore: s.speed,
        stabilityScore: s.stability,
        accuracyScore: s.accuracy,
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore || a.p99Latency - b.p99Latency)
    .map((t, i) => ({ ...t, rank: i + 1 }));
}

export const TEAMS: Team[] = rankTeams(TEAM_RESULTS);

/** One animation step: wobble each baseline by up to 2%. Never compounds, so nothing drifts. */
export function simulateTick(results: TeamResult[] = TEAM_RESULTS): Team[] {
  return rankTeams(
    results.map((t) => {
      if (t.status === 'Failed') return t;
      const jitter = (Math.random() - 0.5) * 0.04;
      return {
        ...t,
        p99Latency: round(t.p99Latency * (1 + jitter), 3),
        maxTps: Math.round(t.maxTps * (1 - jitter * 0.5)),
      };
    })
  );
}

/** A made-up history that ends at `now`: one point per minute, with two spikes and a dip. */
export function generateMetricTimeSeries(
  team: TeamResult,
  points: number,
  now: number
): MetricPoint[] {
  const series: MetricPoint[] = [];
  for (let i = points - 1; i >= 0; i--) {
    const wave = Math.sin(i * 0.7 + 1.2) * 0.15 + Math.sin(i * 1.3) * 0.08;
    const spike = i === 8 || i === 19 ? 2.1 : 1;
    const dip = i === 14 ? 0.7 : 1;
    series.push({
      ts: new Date(now - i * 60_000).toISOString(),
      p50: round(team.p50Latency * (1 + wave * 0.3) * spike * dip, 3),
      p90: round(team.p90Latency * (1 + wave * 0.4) * spike * dip, 3),
      p99: round(team.p99Latency * (1 + wave * 0.5) * spike * dip, 3),
      tps: Math.round(team.maxTps * (0.85 + wave * 0.15) * dip),
      correctness: round(Math.min(100, team.correctness * (1 + wave * 0.02)), 2),
    });
  }
  return series;
}

const PROTOCOL_EFFECT: Record<Protocol, { latency: number; tps: number; correctness: number }> = {
  FIX: { latency: 0.95, tps: 1.05, correctness: 0.3 },
  REST: { latency: 1.1, tps: 0.92, correctness: -0.2 },
  WebSocket: { latency: 1, tps: 0.98, correctness: 0.1 },
};

/** Null when the team does not support the protocol. */
export function protocolMetric(team: TeamResult, protocol: Protocol): ProtocolMetric | null {
  if (!team.protocols.includes(protocol)) return null;
  const effect = PROTOCOL_EFFECT[protocol];
  const adjusted = {
    ...team,
    p50Latency: round(team.p50Latency * effect.latency, 3),
    p90Latency: round(team.p90Latency * effect.latency, 3),
    p99Latency: round(team.p99Latency * effect.latency, 3),
    maxTps: Math.round(team.maxTps * effect.tps),
    correctness: round(Math.min(100, team.correctness + effect.correctness), 2),
  };
  return {
    protocol,
    p50: adjusted.p50Latency,
    p90: adjusted.p90Latency,
    p99: adjusted.p99Latency,
    maxTps: adjusted.maxTps,
    correctness: adjusted.correctness,
    uptime: adjusted.uptime,
    score: scoreTeam(adjusted).composite,
  };
}

/** Averages over the teams that support the protocol. */
export function protocolAggregate(teams: Team[], protocol: Protocol) {
  const rows = teams.flatMap((team) => {
    const metric = protocolMetric(team, protocol);
    return metric ? [{ team, metric }] : [];
  });
  const average = (pick: (m: ProtocolMetric) => number) =>
    rows.reduce((s, r) => s + pick(r.metric), 0) / rows.length;
  const top = rows.reduce((a, b) => (b.metric.score > a.metric.score ? b : a));
  return {
    avgP99: average((m) => m.p99),
    avgTps: average((m) => m.maxTps),
    avgCorrectness: average((m) => m.correctness),
    teamCount: rows.length,
    topTeam: top.team.name,
  };
}

function round(x: number, digits: number): number {
  return Number(x.toFixed(digits));
}
