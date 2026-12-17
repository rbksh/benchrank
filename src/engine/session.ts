import { CONTESTANTS } from './contestants.ts';
import { describeCommand, explainMismatch } from './describe.ts';
import { OrderBook } from './orderBook.ts';
import { orderFlow } from './orderFlow.ts';
import type { FlowControl, FlowEvent, Regime } from './orderFlow.ts';
import type { DepthLevel, MatchingEngine, Side } from './types.ts';
import { sameAck } from './verifier.ts';

/** A session ends here. The price random walk gets unrealistic if it runs for hours. */
export const SESSION_MESSAGES = 30_000;
const HISTORY = 700;
const TAPE_LENGTH = 80;
const LEVELS_PER_SIDE = 80;

export interface Print {
  id: number;
  price: number;
  qty: number;
  /** Side of the incoming order. */
  taker: Side;
}

/** The market during one sampling interval. */
export interface Column {
  bids: DepthLevel[];
  asks: DepthLevel[];
  prints: Print[];
  /** Last traded price when the interval ended, 0 before the first trade. */
  price: number;
  /** Wrong answers per rival in this interval, in the order of `rivals`. */
  wrong: number[];
}

export interface Rival {
  id: string;
  name: string;
  engine: MatchingEngine;
  wrong: number;
}

export interface Mistake {
  engine: string;
  messageId: number;
  command: string;
  explanation: string;
}

/**
 * A market that plays out over time. Every message goes to the reference book and to the other
 * four engines, and each of their answers is compared with the reference as it happens.
 */
export class MarketSession {
  readonly seed: number;
  readonly rivals: Rival[];
  readonly columns: Column[] = [];
  /** Newest first. */
  readonly tape: Print[] = [];
  regime: Regime = 'calm';
  messages = 0;
  trades = 0;
  openPrice = 0;
  lastPrice = 0;
  lastMistake: Mistake | null = null;

  private readonly book = new OrderBook();
  private readonly control: FlowControl = {};
  private readonly flow: Generator<FlowEvent, never>;
  private pending: FlowEvent;
  private clock = 0;
  private pendingAt: number;
  private prints: Print[] = [];
  private wrongNow: number[];

  constructor(seed: number) {
    this.seed = seed;
    this.flow = orderFlow(seed, this.control);
    this.pending = this.flow.next().value;
    this.pendingAt = this.pending.gap;
    this.rivals = CONTESTANTS.filter((c) => c.id !== 'indexed').map((c) => ({
      id: c.id,
      name: c.name,
      engine: c.create(),
      wrong: 0,
    }));
    this.wrongNow = this.rivals.map(() => 0);
  }

  get closed(): boolean {
    return this.messages >= SESSION_MESSAGES;
  }

  crash(): void {
    this.control.force = 'crash';
  }

  /** Move time forward. One unit is the average gap between messages in a calm market. */
  advance(units: number): void {
    this.clock += units;
    while (this.pendingAt <= this.clock && !this.closed) {
      this.process(this.pending);
      this.pending = this.flow.next().value;
      this.pendingAt += this.pending.gap;
    }
  }

  /** Close the current interval and add it to the history. */
  sample(): void {
    const { bids, asks } = this.book.depth();
    this.columns.push({
      bids: bids.slice(0, LEVELS_PER_SIDE),
      asks: asks.slice(0, LEVELS_PER_SIDE),
      prints: this.prints,
      price: this.lastPrice,
      wrong: this.wrongNow,
    });
    if (this.columns.length > HISTORY) this.columns.shift();
    this.prints = [];
    this.wrongNow = this.rivals.map(() => 0);
  }

  private process({ cmd, regime }: FlowEvent): void {
    this.regime = regime;
    this.messages++;
    const truth = this.book.submit(cmd);

    for (const t of truth.trades) {
      const taker = cmd.type === 'cancel' ? 'buy' : cmd.side;
      const print: Print = { id: ++this.trades, price: t.price, qty: t.qty, taker };
      this.prints.push(print);
      this.tape.unshift(print);
      this.openPrice ||= t.price;
      this.lastPrice = t.price;
    }
    if (this.tape.length > TAPE_LENGTH) this.tape.length = TAPE_LENGTH;

    this.rivals.forEach((rival, i) => {
      const answer = rival.engine.submit(cmd);
      if (sameAck(truth, answer)) return;
      rival.wrong++;
      this.wrongNow[i]++;
      this.lastMistake = {
        engine: rival.name,
        messageId: this.messages,
        command: describeCommand(cmd),
        explanation: explainMismatch(truth, answer),
      };
    });
  }
}
