/**
 * Breeders (the user, 2026-12-04; see docs/CREATURES.md): storefront shops
 * that buy and sell creatures, like a pawn shop.
 *
 * - **One in every town**, a private business (kind 'breeder') anyone can
 *   open: an empty storefront in a town with none opens as one, after a vet
 *   and a creature store.
 * - **Buys any creature at three quarters of its list price** (see creatures/pricing.ts),
 *   while its pens have room and its till has the money.
 * - **Sells at the full list price**, but only creatures **up to level 10**
 *   for now; higher ones it keeps.
 * - The creatures it holds are in its pens (`FoodMarketState.pens`). If it
 *   closes, its owner takes them home.
 * - Trade only, for now: breeding itself comes in a later step. Until
 *   catchers (step 4, part 2), only the player sells to it.
 */

import type { Creature } from '../creatures/creature';
import { creatureValue } from '../creatures/pricing';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

export const BREEDER_RULES = {
  /** A breeder pays this share of a creature's list price, in percent. */
  buysAtPercent: 90,
  /** A breeder asks more for each creature as its pens empty: this many percent extra per empty pen (2026-12-08). */
  emptyPenPercent: 5,
  /** It only sells creatures up to this level (the user: keep it simple for now). */
  maxLevelSold: 10,
  /** The most creatures its pens hold. */
  pens: 9,
  /** Customers one pair of hands sees to in a day before it wants help. */
  customersPerHand: 10,
  /** The most people a breeder takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many customers' worth of time went unused in a day. */
  idleToLetGo: 15,
} as const;

export const BREEDER_STAFF: MovingStaff = {
  maxStaff: BREEDER_RULES.maxStaff,
  daysBetweenChanges: BREEDER_RULES.daysBetweenChanges,
  idleToLetGo: BREEDER_RULES.idleToLetGo,
};

/** A new breeder, with empty pens. */
export function createBreeder(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'breeder'), stock: 0, pens: [] };
}

/** Customers a breeder's people see to in a day before it wants help. */
export function breederHands(breeder: FoodMarketState): number {
  return (breeder.workers.length + 1) * BREEDER_RULES.customersPerHand;
}

/** What a breeder pays for a creature: three quarters of its list price (the user, 2026-12-04: so catching pays). */
export function breederOffer(creature: Creature): number {
  return Math.floor((creatureValue(creature) * BREEDER_RULES.buysAtPercent) / 100);
}

/** What a breeder asks for a creature: its list price, higher the more of its pens are empty (it has sold more). */
export function breederPrice(creature: Creature, penCount = 0): number {
  const emptyPens = Math.max(0, BREEDER_RULES.pens - penCount);
  return Math.floor((creatureValue(creature) * (100 + emptyPens * BREEDER_RULES.emptyPenPercent)) / 100);
}

/** Whether a breeder puts a creature up for sale (only up to level 10 for now). */
export function forSale(creature: Creature): boolean {
  return creature.level <= BREEDER_RULES.maxLevelSold;
}

/** The creatures a breeder sells, with their place in its pens. */
export function saleList(breeder: FoodMarketState): { index: number; creature: Creature; price: number }[] {
  return (breeder.pens ?? []).flatMap((creature, index) => (forSale(creature) ? [{ index, creature, price: breederPrice(creature, (breeder.pens ?? []).length) }] : []));
}
