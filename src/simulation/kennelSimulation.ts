/**
 * Kennels (the user, 2026-12-03 and 2026-12-04; see docs/CREATURES.md):
 *
 * - **Everyone carries up to 6 creatures** (`MAX_PARTY_SIZE`), NPCs too, and
 *   boards the rest at a kennel, for a daily fee per creature.
 * - **Unlimited space:** a kennel never turns a creature away.
 * - **Anyone can open one**, in a storefront (kind 'kennel'); a town with no
 *   kennel gets one when a storefront opens there (after a vet and a breeder:
 *   the user wants one of each in every town if possible).
 * - **The owner sets the fee** (its `price`). NPC owners review it every
 *   `priceReviewDays`: up a coin when they're busier than one pair of hands
 *   can look after, down a coin when they're nearly empty. The player sets
 *   their own kennel's fee from the business menu.
 * - **Where:** NPCs board at the cheapest kennel in their town or the
 *   nearest few; they stay there while it's open. The player's boarded
 *   creatures stay where they were first boarded, and the player manages
 *   them from the creatures panel (C), from anywhere.
 * - **Can't pay the board:** the kennel turns out the weakest boarded
 *   creatures, back to the wild, until what's left can be paid for.
 * - **No kennel in reach:** an NPC can't keep more than they carry, and lets
 *   the rest go. The player's extras are held, free, until one opens.
 *
 * Staffing: it takes someone on when it boards more than its hands look
 * after (`boardersPerHand` each), and lets them go when it's quiet.
 */

import type { Creature } from '../creatures/creature';
import { strength } from '../creatures/fight';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

export const KENNEL_RULES = {
  /** A new kennel's fee: coins a day for each creature it boards. */
  usualFee: 1,
  /** An NPC owner never asks more than this a day. */
  maxFee: 10,
  /** How often an NPC owner reviews the fee, in days. */
  priceReviewDays: 30,
  /** Creatures one pair of hands (the owner's, or a worker's) looks after before the kennel wants help. */
  boardersPerHand: 40,
  /** The most people a kennel takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many creatures' worth of looking after went unused. */
  idleToLetGo: 60,
  /** Besides their own town, people look this many nearest towns away for a kennel. */
  nearbyTowns: 3,
} as const;

/** How a kennel staffs up and down: by how many it boards, against what its hands look after. */
export const KENNEL_STAFF: MovingStaff = {
  maxStaff: KENNEL_RULES.maxStaff,
  daysBetweenChanges: KENNEL_RULES.daysBetweenChanges,
  idleToLetGo: KENNEL_RULES.idleToLetGo,
};

/** Someone's creatures boarded at a kennel (`at`, a kennel's id; null: held, free, until one opens: only ever the player's). */
export interface Kennelled {
  at: string | null;
  creatures: Creature[];
}

/** A new kennel. Its price is the fee per creature per day. */
export function createKennel(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'kennel'), price: KENNEL_RULES.usualFee, stock: 0 };
}

/** Creatures a kennel's people look after before it wants help (it boards everyone regardless). */
export function kennelHands(kennel: FoodMarketState): number {
  return (kennel.workers.length + 1) * KENNEL_RULES.boardersPerHand;
}

/** An NPC owner's fee after a review: up a coin when busier than one pair of hands, down a coin when nearly empty. */
export function reviewedFee(fee: number, boarders: number): number {
  if (boarders > KENNEL_RULES.boardersPerHand) return Math.min(KENNEL_RULES.maxFee, fee + 1);
  if (boarders < KENNEL_RULES.boardersPerHand / 4) return Math.max(1, fee - 1);
  return fee;
}

/** An NPC's creatures sorted out: their strongest 6 carried, the rest to board (strongest first). */
export function arranged(creatures: readonly Creature[]): { carried: Creature[]; boarded: Creature[] } {
  const sorted = [...creatures].sort((a, b) => strength(b) - strength(a));
  return { carried: sorted.slice(0, MAX_PARTY_SIZE), boarded: sorted.slice(MAX_PARTY_SIZE) };
}

/**
 * Boarded creatures someone can pay for with `money` at `fee` a day each: if
 * they can't pay for them all, the weakest are turned out until they can.
 * Returns those kept and those turned out.
 */
export function affordableBoard(boarded: readonly Creature[], fee: number, money: number): { kept: Creature[]; turnedOut: Creature[] } {
  const sorted = [...boarded].sort((a, b) => strength(b) - strength(a));
  const canPay = fee <= 0 ? sorted.length : Math.max(0, Math.floor(money / fee));
  return { kept: sorted.slice(0, canPay), turnedOut: sorted.slice(canPay) };
}

/** Whether a kennel is open for boarders: it exists, is a kennel, and isn't wrecked. */
export function kennelOpen(markets: Readonly<Record<string, FoodMarketState>>, id: string | null | undefined): id is string {
  return !!id && markets[id]?.kind === 'kennel' && !markets[id].wrecked;
}

/** The open kennels among these businesses, by id. */
export function openKennels(markets: Readonly<Record<string, FoodMarketState>>): string[] {
  return Object.keys(markets)
    .sort()
    .filter((id) => kennelOpen(markets, id));
}

/**
 * The cheapest of these open kennels (`kennelIds`, from `openKennels`) in
 * these towns (given nearest first; on a tie, the nearer, then the first by
 * id). Null if none.
 */
export function cheapestKennel(
  markets: Readonly<Record<string, FoodMarketState>>,
  kennelIds: readonly string[],
  townIds: readonly string[],
  townOf: (buildingId: string) => string,
): string | null {
  let best: string | null = null;
  let bestRank = Infinity;
  for (const id of kennelIds) {
    const near = townIds.indexOf(townOf(markets[id].buildingId));
    if (near < 0) continue;
    // Price first, then nearness.
    const rank = markets[id].price * 1000 + near;
    if (rank < bestRank) {
      best = id;
      bestRank = rank;
    }
  }
  return best;
}
