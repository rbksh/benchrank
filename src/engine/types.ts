/** Prices are integer ticks (1 tick = 0.01). Floats would make "equal price" ambiguous. */
export type Side = 'buy' | 'sell';

export type Command =
  | { type: 'limit'; id: number; side: Side; price: number; qty: number }
  | { type: 'market'; id: number; side: Side; qty: number }
  | { type: 'cancel'; id: number };

export interface Trade {
  makerId: number;
  takerId: number;
  price: number;
  qty: number;
}

/** What an engine answers to a single command. */
export interface Ack {
  accepted: boolean;
  trades: Trade[];
  /** Quantity left resting in the book under this id after the command. */
  resting: number;
}

/** Aggregated depth, best price first: [price, total quantity]. */
export type DepthLevel = [price: number, qty: number];

export interface MatchingEngine {
  submit(cmd: Command): Ack;
  depth(): { bids: DepthLevel[]; asks: DepthLevel[] };
}

export function rejected(): Ack {
  return { accepted: false, trades: [], resting: 0 };
}

export function isValidQty(qty: number): boolean {
  return Number.isSafeInteger(qty) && qty > 0;
}

export function isValidPrice(price: number): boolean {
  return Number.isSafeInteger(price) && price > 0;
}
