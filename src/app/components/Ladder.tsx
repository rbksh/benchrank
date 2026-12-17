import React from 'react';
import { formatPrice } from '@/engine/describe';
import type { Column } from '@/engine/session';
import { ROW_HEIGHT } from './drawMarket';

/** Quantity whose bar fills the whole cell. */
const FULL_BAR = 250;

interface LadderProps {
  book: Column;
  topPrice: number;
  rows: number;
  lastPrice: number;
}

/** A price ladder: buyers on the left, sellers on the right, one row per tick. */
export default function Ladder({ book, topPrice, rows, lastPrice }: LadderProps) {
  const bids = new Map(book.bids);
  const asks = new Map(book.asks);
  return (
    <div
      role="img"
      aria-label={`Order book. Last trade at ${formatPrice(lastPrice)}`}
      className="border-l border-line bg-pane overflow-hidden"
    >
      {Array.from({ length: rows }, (_, i) => {
        const price = topPrice - i;
        const traded = price === lastPrice;
        return (
          <div
            key={i}
            className="grid grid-cols-[1fr_4rem_1fr] border-b border-ground"
            style={{ height: ROW_HEIGHT, lineHeight: `${ROW_HEIGHT - 1}px` }}
          >
            <Cell qty={bids.get(price)} side="bid" />
            <span
              className={`text-center ${traded ? 'bg-trade text-ground font-semibold' : 'bg-raised'}`}
            >
              {formatPrice(price)}
            </span>
            <Cell qty={asks.get(price)} side="ask" />
          </div>
        );
      })}
    </div>
  );
}

function Cell({ qty, side }: { qty: number | undefined; side: 'bid' | 'ask' }) {
  if (!qty) return <span />;
  const isBid = side === 'bid';
  return (
    <span className={`relative px-2 ${isBid ? 'text-right' : 'text-left'}`}>
      <span
        className={`absolute inset-y-0 ${isBid ? 'right-0 bg-bid-fill' : 'left-0 bg-ask-fill'}`}
        style={{ width: `${Math.min(100, (100 * qty) / FULL_BAR)}%` }}
      />
      <span className="relative">{qty}</span>
    </span>
  );
}
