/**
 * Everybody's an investor (the user, 2026-12-30: "every person should at
 * least strive to buy a business or a building and then reinvest their
 * earnings into buying more"). On some days a person with cash to spare
 * goes looking for a building; the ambitious look more often. What's for
 * sale is whatever the council or a bank owns, and whatever an owner who's
 * nearly broke has to let go. Everybody looking that day can bid, and the
 * deepest pocket wins, paying just over what the next one would have.
 *
 * The rules are the same for everyone. The vampires do well by them only
 * because of what they start with. No loans. No Phaser code here.
 */

import { BUILDING_BID_RULES } from '../config/economy';
import type { PersonState } from './people';

export { BUILDING_BID_RULES };

/** What someone could put into buildings and still have their cushion left, in coins. Nothing until they've saved enough to start. */
export const spareCash = (savings: number): number => (savings < BUILDING_BID_RULES.from ? 0 : savings - BUILDING_BID_RULES.cushion);

/** The chance today, from 0 to 1, that someone with cash to spare goes looking. */
export const looksChance = (person: PersonState): number => (BUILDING_BID_RULES.looksPercent / 100) * (0.5 + person.traits.ambition);

/** Whether an owner is hard up enough to sell. Nobody else lets go of a building that pays for itself in a month. */
export const mustSell = (savings: number): boolean => savings < BUILDING_BID_RULES.sellBelow;

/** The most someone will bid for a building worth `value`: some of their spare cash, and never a silly price. */
export const highestBid = (savings: number, value: number): number =>
  Math.floor(Math.min((spareCash(savings) * BUILDING_BID_RULES.bidPercent) / 100, (value * BUILDING_BID_RULES.mostPercent) / 100));

export interface Bid {
  id: string;
  most: number;
}

/** Who gets it, and for how much: the highest bidder, for a coin more than the next would pay, and never under the asking price. Null if nobody reaches that. */
export function settleBids(bids: readonly Bid[], asking: number): { id: string; price: number } | null {
  const able = bids.filter((b) => b.most >= asking).sort((a, b) => b.most - a.most || a.id.localeCompare(b.id));
  if (able.length === 0) return null;
  const [first, second] = able;
  return { id: first.id, price: Math.min(first.most, Math.max(asking, second ? second.most + 1 : asking)) };
}
