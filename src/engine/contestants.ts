import { OrderBook } from './orderBook.ts';
import type { PriceLevel, RestingOrder } from './orderBook.ts';
import { isValidPrice, isValidQty, rejected } from './types.ts';
import type { Ack, Command, DepthLevel, MatchingEngine, Side, Trade } from './types.ts';

/**
 * Correct but slow. Orders sit in one unsorted array per side and every lookup is a full scan.
 * It shares no matching code with OrderBook, so the tests use it as an independent second opinion.
 */
export class NaiveBook implements MatchingEngine {
  // Arrays stay in arrival order, so scanning from the front gives time priority for free.
  private readonly book: Record<Side, { id: number; price: number; qty: number }[]> = {
    buy: [],
    sell: [],
  };

  submit(cmd: Command): Ack {
    if (cmd.type === 'cancel') {
      for (const orders of [this.book.buy, this.book.sell]) {
        const i = orders.findIndex((o) => o.id === cmd.id);
        if (i >= 0) {
          orders.splice(i, 1);
          return { accepted: true, trades: [], resting: 0 };
        }
      }
      return rejected();
    }

    const isDuplicate = [this.book.buy, this.book.sell].some((s) => s.some((o) => o.id === cmd.id));
    if (isDuplicate || !isValidQty(cmd.qty)) return rejected();
    if (cmd.type === 'limit' && !isValidPrice(cmd.price)) return rejected();

    const buying = cmd.side === 'buy';
    const opposite = this.book[buying ? 'sell' : 'buy'];
    const trades: Trade[] = [];
    let left = cmd.qty;
    while (left > 0 && opposite.length > 0) {
      let best = 0;
      for (let i = 1; i < opposite.length; i++) {
        const better = buying
          ? opposite[i].price < opposite[best].price
          : opposite[i].price > opposite[best].price;
        if (better) best = i;
      }
      const maker = opposite[best];
      if (cmd.type === 'limit' && (buying ? maker.price > cmd.price : maker.price < cmd.price)) {
        break;
      }
      const fill = Math.min(left, maker.qty);
      trades.push({ makerId: maker.id, takerId: cmd.id, price: maker.price, qty: fill });
      left -= fill;
      maker.qty -= fill;
      if (maker.qty === 0) opposite.splice(best, 1);
    }

    if (cmd.type === 'market' || left === 0) return { accepted: true, trades, resting: 0 };
    this.book[cmd.side].push({ id: cmd.id, price: cmd.price, qty: left });
    return { accepted: true, trades, resting: left };
  }

  depth() {
    const side = (s: Side): DepthLevel[] => {
      const totals = new Map<number, number>();
      for (const o of this.book[s]) totals.set(o.price, (totals.get(o.price) ?? 0) + o.qty);
      return [...totals].sort((a, b) => (s === 'buy' ? b[0] - a[0] : a[0] - b[0]));
    };
    return { bids: side('buy'), asks: side('sell') };
  }
}

/** Bug: the newest order at a price trades first, so waiting in line is worthless. */
export class QueueJumperBook extends OrderBook {
  protected override nextMaker(level: PriceLevel): RestingOrder {
    return level.tail!;
  }
}

/** Bug: limit orders trade at the incoming order's limit, losing any price improvement. */
export class WrongPriceBook extends OrderBook {
  protected override tradePrice(maker: RestingOrder, takerLimit: number): number {
    const isMarketOrder = takerLimit === Infinity || takerLimit === 0;
    return isMarketOrder ? maker.price : takerLimit;
  }
}

/** Bug: every 50th cancel is acknowledged but the order stays in the book. */
export class GhostCancelBook extends OrderBook {
  private cancels = 0;

  protected override cancel(id: number): Ack {
    this.cancels++;
    if (this.cancels % 50 === 0) return { accepted: true, trades: [], resting: 0 };
    return super.cancel(id);
  }
}

export interface Contestant {
  id: string;
  name: string;
  description: string;
  create: () => MatchingEngine;
}

export const CONTESTANTS: Contestant[] = [
  {
    id: 'indexed',
    name: 'Indexed Book',
    description: 'Correct. Sorted price levels, linked-list queues, hash lookup by id.',
    create: () => new OrderBook(),
  },
  {
    id: 'naive',
    name: 'Naive Book',
    description: 'Correct but slow. Scans a flat array for every operation.',
    create: () => new NaiveBook(),
  },
  {
    id: 'queue-jumper',
    name: 'Queue Jumper',
    description: 'Fast but wrong. Breaks time priority: newest order fills first.',
    create: () => new QueueJumperBook(),
  },
  {
    id: 'wrong-price',
    name: 'Wrong Price',
    description: 'Fast but wrong. Trades at the incoming limit, not the resting price.',
    create: () => new WrongPriceBook(),
  },
  {
    id: 'ghost-cancel',
    name: 'Ghost Cancel',
    description: 'Fast but wrong. Silently loses one cancel in fifty.',
    create: () => new GhostCancelBook(),
  },
];
