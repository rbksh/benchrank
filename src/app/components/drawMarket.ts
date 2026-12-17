import type { MarketSession } from '@/engine/session';
import type { DepthLevel } from '@/engine/types';

export const ROW_HEIGHT = 17;
export const LANE_HEIGHT = 24;
const COLUMN_WIDTH = 3;
/** Resting quantity that gets full colour. Larger sizes look the same. */
const FULL_QTY = 150;

const BID = '73, 143, 214';
const ASK = '214, 92, 76';
const TRADE = '#f2cb3d';

/** Size the canvas for the screen's pixel density and return a context in CSS pixels. */
function prepare(canvas: HTMLCanvasElement) {
  const ratio = window.devicePixelRatio || 1;
  const { clientWidth: width, clientHeight: height } = canvas;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

/**
 * Resting quantity over time. The newest column touches the ladder on the right, and both use the
 * same rows, so every band of colour runs straight into its price.
 */
export function drawHistory(canvas: HTMLCanvasElement, session: MarketSession, topPrice: number) {
  const { ctx, width, height } = prepare(canvas);
  const { columns } = session;
  const rows = Math.ceil(height / ROW_HEIGHT);
  const y = (price: number) => (topPrice - price) * ROW_HEIGHT;
  const visible = (price: number) => price <= topPrice && price > topPrice - rows;
  const count = Math.min(columns.length, Math.ceil(width / COLUMN_WIDTH));

  const paint = (levels: DepthLevel[], x: number, rgb: string) => {
    for (const [price, qty] of levels) {
      if (!visible(price)) continue;
      ctx.fillStyle = `rgba(${rgb}, ${0.1 + 0.8 * Math.sqrt(Math.min(1, qty / FULL_QTY))})`;
      ctx.fillRect(x, y(price), COLUMN_WIDTH, ROW_HEIGHT - 1);
    }
  };
  for (let i = 0; i < count; i++) {
    const column = columns[columns.length - 1 - i];
    const x = width - (i + 1) * COLUMN_WIDTH;
    paint(column.bids, x, BID);
    paint(column.asks, x, ASK);
  }

  // Trades go on top, with area in proportion to quantity.
  ctx.fillStyle = TRADE;
  ctx.strokeStyle = '#1b2126';
  for (let i = 0; i < count; i++) {
    const x = width - (i + 0.5) * COLUMN_WIDTH;
    const byPrice = new Map<number, number>();
    for (const p of columns[columns.length - 1 - i].prints) {
      byPrice.set(p.price, (byPrice.get(p.price) ?? 0) + p.qty);
    }
    for (const [price, qty] of byPrice) {
      if (!visible(price)) continue;
      ctx.beginPath();
      ctx.arc(
        x,
        y(price) + ROW_HEIGHT / 2,
        Math.min(8, 1.2 + Math.sqrt(qty) * 0.6),
        0,
        2 * Math.PI
      );
      ctx.fill();
      ctx.stroke();
    }
  }
}

/** The traded price on the same time axis as the history, scaled to fit. */
export function drawPrice(canvas: HTMLCanvasElement, session: MarketSession) {
  const { ctx, width, height } = prepare(canvas);
  const prices = session.columns
    .slice(-Math.ceil(width / COLUMN_WIDTH))
    .map((c) => c.price)
    .filter((p) => p > 0);
  const high = Math.max(...prices);
  const low = Math.min(...prices);
  const y = (price: number) => 6 + ((high - price) / Math.max(1, high - low)) * (height - 12);

  ctx.beginPath();
  prices.forEach((price, i) => {
    ctx.lineTo(width - (prices.length - i - 0.5) * COLUMN_WIDTH, y(price));
  });
  ctx.strokeStyle = TRADE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Highest and lowest traded price in the whole stored history. */
export function priceRange(session: MarketSession) {
  const prices = session.columns.map((c) => c.price).filter((p) => p > 0);
  return { high: Math.max(...prices), low: Math.min(...prices) };
}

/** One lane per engine on the same time axis as the history. A mark is a wrong answer. */
export function drawMistakes(canvas: HTMLCanvasElement, session: MarketSession) {
  const { ctx, width } = prepare(canvas);
  const { columns, rivals } = session;
  const count = Math.min(columns.length, Math.ceil(width / COLUMN_WIDTH));
  rivals.forEach((_, lane) => {
    const bottom = (lane + 1) * LANE_HEIGHT;
    ctx.fillStyle = '#3c464e';
    ctx.fillRect(0, bottom - 1, width, 1);
    ctx.fillStyle = '#e1e6ea';
    for (let i = 0; i < count; i++) {
      const wrong = columns[columns.length - 1 - i].wrong[lane];
      if (!wrong) continue;
      const h = Math.min(LANE_HEIGHT - 5, 4 + wrong * 4);
      ctx.fillRect(width - (i + 1) * COLUMN_WIDTH, bottom - 1 - h, COLUMN_WIDTH - 1, h);
    }
  });
}
