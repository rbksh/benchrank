'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { formatPrice } from '@/engine/describe';
import { MarketSession } from '@/engine/session';
import {
  drawHistory,
  drawMistakes,
  drawPrice,
  LANE_HEIGHT,
  priceRange,
  ROW_HEIGHT,
} from './drawMarket';
import Ladder from './Ladder';

const SAMPLE_MS = 100;
const SPEEDS = [
  { label: 'Slow', perSecond: 10 },
  { label: 'Normal', perSecond: 40 },
  { label: 'Fast', perSecond: 200 },
];
const NORMAL = SPEEDS[1].perSecond;
/** Samples played before the first paint, so the screen opens on a working market. */
const PRELOADED_SAMPLES = 700;

const REGIME_LABEL = {
  calm: 'Calm',
  trend: 'Trending',
  volatile: 'Volatile',
  crash: 'Crash',
};

function openSession(seed: number): MarketSession {
  const session = new MarketSession(seed);
  for (let i = 0; i < PRELOADED_SAMPLES; i++) {
    session.advance((NORMAL * SAMPLE_MS) / 1000);
    session.sample();
  }
  return session;
}

export default function MarketScreen() {
  const [session, setSession] = useState<MarketSession | null>(null);
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(NORMAL);
  const [rows, setRows] = useState(33);
  const [, repaint] = useState(0);
  const price = useRef<HTMLCanvasElement>(null);
  const history = useRef<HTMLCanvasElement>(null);
  const mistakes = useRef<HTMLCanvasElement>(null);
  const centre = useRef(0);

  // Created after mount: the history is far too much to render on the server and send along.
  useEffect(() => {
    setSession(openSession(42));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setRunning(false);
  }, []);

  useEffect(() => {
    if (!session || !running) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      if (session.closed) {
        setSession(openSession(session.seed + 1));
        return;
      }
      session.advance((speed * SAMPLE_MS) / 1000);
      session.sample();
      repaint((n) => n + 1);
    }, SAMPLE_MS);
    return () => clearInterval(timer);
  }, [session, running, speed]);

  // Follow the last trade, but hold still for small moves so the rows stay readable.
  if (session && Math.abs(session.lastPrice - centre.current) > rows / 5) {
    centre.current = session.lastPrice;
  }
  const topPrice = centre.current + Math.floor(rows / 2);

  // No dependency list: the canvases follow every render, whether from a tick or a resize.
  useEffect(() => {
    if (!session || !price.current || !history.current || !mistakes.current) return;
    drawPrice(price.current, session);
    drawHistory(history.current, session, topPrice);
    drawMistakes(mistakes.current, session);
  });

  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setRows(Math.max(11, Math.floor(element.clientHeight / ROW_HEIGHT)));
      repaint((n) => n + 1);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (!session) return <main className="flex-1" />;

  const book = session.columns[session.columns.length - 1];
  const { high, low } = priceRange(session);
  const change = session.lastPrice - session.openPrice;
  const spread =
    book.bids.length && book.asks.length ? formatPrice(book.asks[0][0] - book.bids[0][0]) : 'none';

  return (
    <main className="flex-1 lg:flex-none flex flex-col lg:h-[calc(100vh-2.25rem)] lg:min-h-[520px]">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-3 py-2 border-b border-line">
        <p className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold leading-none w-20">
            {formatPrice(session.lastPrice)}
          </span>
          <span className="text-dim w-28">
            {change >= 0 ? '+' : ''}
            {formatPrice(change)} ({((100 * change) / session.openPrice).toFixed(2)}%)
          </span>
        </p>
        <Reading label="Market" value={REGIME_LABEL[session.regime]} width="w-16" />
        <Reading label="Spread" value={spread} width="w-10" />
        <Reading label="Messages" value={session.messages.toLocaleString('en')} width="w-12" />
        <Reading label="Trades" value={session.trades.toLocaleString('en')} width="w-12" />

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <div className="flex" role="group" aria-label="Speed">
            {SPEEDS.map((s) => (
              <button
                key={s.label}
                type="button"
                aria-pressed={speed === s.perSecond}
                onClick={() => setSpeed(s.perSecond)}
                className={`button -ml-px ${speed === s.perSecond ? '!bg-text !text-ground' : ''}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button type="button" className="button w-16" onClick={() => setRunning(!running)}>
            {running ? 'Pause' : 'Resume'}
          </button>
          <button type="button" className="button" onClick={() => session.crash()}>
            Start a crash
          </button>
          <button
            type="button"
            className="button"
            onClick={() => setSession(openSession(session.seed + 1))}
          >
            New market
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_13rem] lg:grid-cols-[minmax(0,1fr)_17rem_15rem] lg:grid-rows-[4.5rem_minmax(0,1fr)_auto]">
        <canvas
          ref={price}
          role="img"
          aria-label="Recent traded price"
          className="w-full h-[4.5rem] border-b border-line"
        />
        <dl className="grid grid-cols-[auto_1fr] content-center gap-x-4 px-3 bg-pane border-l border-b border-line">
          <dt className="text-dim">Recent high</dt>
          <dd className="text-right">{formatPrice(high)}</dd>
          <dt className="text-dim">Recent low</dt>
          <dd className="text-right">{formatPrice(low)}</dd>
        </dl>

        <div ref={measure} className="relative h-[440px] lg:h-auto overflow-hidden">
          <canvas
            ref={history}
            role="img"
            aria-label="Recent resting orders at each price, with trades marked"
            className="absolute inset-0 w-full h-full"
          />
        </div>
        <Ladder book={book} topPrice={topPrice} rows={rows} lastPrice={session.lastPrice} />

        <section className="hidden lg:flex flex-col min-h-0 row-span-2 row-start-1 col-start-3 border-l border-line bg-pane">
          <h2 className="flex justify-between px-3 h-7 items-center border-b border-line text-dim">
            <span>Trades</span>
            <span>Quantity</span>
          </h2>
          <ol className="flex-1 overflow-hidden">
            {session.tape.map((p) => (
              <li key={p.id} className="flex justify-between px-3 h-[17px] leading-[17px]">
                <span className={p.taker === 'buy' ? 'text-bid' : 'text-ask'}>
                  {formatPrice(p.price)} {p.taker === 'buy' ? 'bought' : 'sold'}
                </span>
                <span>{p.qty}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="relative border-t border-line bg-pane">
          <h2 className="px-3 h-7 flex items-center text-dim border-b border-line whitespace-nowrap overflow-hidden">
            Wrong answers over time
          </h2>
          <canvas
            ref={mistakes}
            role="img"
            aria-label="When each engine gave a wrong answer"
            className="block w-full"
            style={{ height: session.rivals.length * LANE_HEIGHT }}
          />
        </section>
        <table className="border-t border-l border-line bg-pane w-full self-start">
          <thead>
            <tr className="h-7 text-dim text-right border-b border-line">
              <th className="pl-3 font-normal text-left">Engine</th>
              <th className="pr-3 font-normal">Wrong</th>
            </tr>
          </thead>
          <tbody>
            {session.rivals.map((r) => (
              <tr key={r.id} className="border-b border-line" style={{ height: LANE_HEIGHT }}>
                <th scope="row" className="pl-3 font-normal text-left">
                  {r.name}
                </th>
                <td className="pr-3 text-right">
                  {r.wrong === 0 ? 'None' : `${((100 * r.wrong) / session.messages).toFixed(1)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <section className="col-span-2 lg:col-span-1 border-t lg:border-l border-line bg-pane">
          <h2 className="px-3 h-7 flex items-center text-dim border-b border-line">
            Latest wrong answer
          </h2>
          {session.lastMistake && (
            <div className="px-3 py-2 leading-snug min-h-[96px]">
              <p>
                {session.lastMistake.engine}, message{' '}
                {session.lastMistake.messageId.toLocaleString('en')}
              </p>
              <p className="text-dim">{session.lastMistake.command}</p>
              <p>{session.lastMistake.explanation}</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Reading({ label, value, width }: { label: string; value: string; width: string }) {
  return (
    <p className="flex gap-2">
      <span className="text-dim">{label}</span>
      <span className={width}>{value}</span>
    </p>
  );
}
