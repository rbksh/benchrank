import { isValidPrice, isValidQty, rejected } from './types.ts';
import type { Ack, Command, DepthLevel, MatchingEngine, Side, Trade } from './types.ts';

export interface RestingOrder {
  id: number;
  side: Side;
  price: number;
  qty: number;
  prev: RestingOrder | null;
  next: RestingOrder | null;
}

/** All orders resting at one price. `head` is the oldest order, `tail` the newest. */
export interface PriceLevel {
  price: number;
  qty: number;
  head: RestingOrder | null;
  tail: RestingOrder | null;
}

/** One side of the book. `prices` is sorted from worst to best, so the best price is last. */
class BookSide {
  readonly levels = new Map<number, PriceLevel>();
  readonly prices: number[] = [];
  private readonly sign: 1 | -1;

  constructor(side: Side) {
    // Bids improve upwards, asks improve downwards.
    this.sign = side === 'buy' ? 1 : -1;
  }

  best(): PriceLevel | undefined {
    return this.prices.length ? this.levels.get(this.prices[this.prices.length - 1]) : undefined;
  }

  getOrCreate(price: number): PriceLevel {
    let level = this.levels.get(price);
    if (!level) {
      level = { price, qty: 0, head: null, tail: null };
      this.levels.set(price, level);
      this.prices.splice(this.indexOf(price), 0, price);
    }
    return level;
  }

  removeLevel(price: number): void {
    this.levels.delete(price);
    this.prices.splice(this.indexOf(price), 1);
  }

  /** Binary search: the first position whose price is not worse than `price`. */
  private indexOf(price: number): number {
    let lo = 0;
    let hi = this.prices.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.prices[mid] * this.sign < price * this.sign) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  depth(): DepthLevel[] {
    return this.prices.map((p): DepthLevel => [p, this.levels.get(p)!.qty]).reverse();
  }
}

/**
 * The reference matching engine: a limit order book with price-time priority.
 *
 * The three protected methods are the rules a wrong engine most often gets wrong.
 * They are overridden in contestants.ts to build engines with known bugs.
 */
export class OrderBook implements MatchingEngine {
  private readonly bids = new BookSide('buy');
  private readonly asks = new BookSide('sell');
  private readonly orders = new Map<number, RestingOrder>();

  submit(cmd: Command): Ack {
    if (cmd.type === 'cancel') return this.cancel(cmd.id);
    if (!isValidQty(cmd.qty) || this.orders.has(cmd.id)) return rejected();
    if (cmd.type === 'limit' && !isValidPrice(cmd.price)) return rejected();

    // A market order is a limit order that accepts any price and never rests.
    const limit = cmd.type === 'limit' ? cmd.price : cmd.side === 'buy' ? Infinity : 0;
    const trades: Trade[] = [];
    const left = this.match(cmd.id, cmd.side, limit, cmd.qty, trades);

    if (left > 0 && cmd.type === 'limit') {
      this.rest(cmd.id, cmd.side, cmd.price, left);
      return { accepted: true, trades, resting: left };
    }
    return { accepted: true, trades, resting: 0 };
  }

  depth() {
    return { bids: this.bids.depth(), asks: this.asks.depth() };
  }

  /** Time priority: the oldest order at the best price trades first. */
  protected nextMaker(level: PriceLevel): RestingOrder {
    return level.head!;
  }

  /** The order that was already waiting sets the price. */
  protected tradePrice(maker: RestingOrder, _takerLimit: number): number {
    return maker.price;
  }

  protected cancel(id: number): Ack {
    const order = this.orders.get(id);
    if (!order) return rejected();
    const side = order.side === 'buy' ? this.bids : this.asks;
    const level = side.levels.get(order.price)!;
    level.qty -= order.qty;
    this.unlink(side, level, order);
    return { accepted: true, trades: [], resting: 0 };
  }

  private match(takerId: number, side: Side, limit: number, qty: number, trades: Trade[]): number {
    const opposite = side === 'buy' ? this.asks : this.bids;
    while (qty > 0) {
      const level = opposite.best();
      if (!level) break;
      const crosses = side === 'buy' ? level.price <= limit : level.price >= limit;
      if (!crosses) break;

      const maker = this.nextMaker(level);
      const fill = Math.min(qty, maker.qty);
      trades.push({ makerId: maker.id, takerId, price: this.tradePrice(maker, limit), qty: fill });
      qty -= fill;
      maker.qty -= fill;
      level.qty -= fill;
      if (maker.qty === 0) this.unlink(opposite, level, maker);
    }
    return qty;
  }

  private rest(id: number, side: Side, price: number, qty: number): void {
    const level = (side === 'buy' ? this.bids : this.asks).getOrCreate(price);
    const order: RestingOrder = { id, side, price, qty, prev: level.tail, next: null };
    if (level.tail) level.tail.next = order;
    else level.head = order;
    level.tail = order;
    level.qty += qty;
    this.orders.set(id, order);
  }

  /** Remove an order from its queue in O(1), and the level too if it is now empty. */
  private unlink(side: BookSide, level: PriceLevel, order: RestingOrder): void {
    if (order.prev) order.prev.next = order.next;
    else level.head = order.next;
    if (order.next) order.next.prev = order.prev;
    else level.tail = order.prev;
    this.orders.delete(order.id);
    if (!level.head) side.removeLevel(level.price);
  }
}
