/**
 * Businesses opening and closing: the top rung of the ladder from poverty
 * to riches, and the fall from it.
 *
 * A shop that sinks deep into debt, with an owner who has nothing left to
 * cover it, closes for good: the debt is written off, the workers lose
 * their jobs, and the owner loses the flat upstairs. Its storefront stands
 * empty until someone with enough savings opens a new business there.
 * Anyone can, if they have the money: a worker, someone out of work, even a
 * gang member going straight. The more ambitious they are, the likelier
 * they are to try.
 */

import { createFoodMarket, dailyRent, restockCost, type FoodMarketState } from './foodMarketSimulation';
import type { PersonState } from './people';
import { TOWNS } from '../world/worldMap';

export const BUSINESS_RULES = {
  /** A shop closes once its debt passes this many days of rent and its owner has nothing left. */
  closeAtDebtDaysOfRent: 10,
  /** What it costs to open a shop, in days of its rent: the first stock and money in the till. */
  openingCostDaysOfRent: 15,
  /** The chance, in percent, that someone takes on an empty storefront on a given day (if anyone can afford it). */
  openChancePercent: 10,
  /** How much more likely someone from the same town is to take a storefront than someone from elsewhere. */
  localPreference: 3,
  /** Items on the shelves of a newly opened shop. */
  openingStock: 12,
} as const;

/** The usual price of the average product for new shops in a town (an inclusive range), from its profile. */
export function newShopPrices(townId: string): readonly [number, number] {
  return TOWNS[townId]?.profile.basePrice ?? [8, 8];
}

/** The base price a new business opens at in a town (the player's choice, 2026-12-06): the middle of the town's usual range. */
export function openingBasePrice(townId: string): number {
  const [low, high] = newShopPrices(townId);
  return Math.floor((low + high) / 2);
}

/**
 * The base price of a warehouse or depot in a town with these shop prices:
 * the cheapest. They don't sell to the public, so it only sets their rent
 * and what they pay for food, which must be less than any shop they supply
 * pays them.
 */
export function middlemanPrice(townPrices: readonly [number, number]): number {
  return townPrices[0];
}

/** Whether a shop has failed for good: deep in debt, and an owner with nothing left to cover it. */
export function hasFailed(market: FoodMarketState, ownerBank: number): boolean {
  return ownerBank <= 0 && market.cash < -dailyRent(market) * BUSINESS_RULES.closeAtDebtDaysOfRent;
}

/** What it costs to open a shop at this base price. */
export function openingCost(basePrice: number): number {
  return createFoodMarket('', '', basePrice, '').rent * BUSINESS_RULES.openingCostDaysOfRent;
}

/**
 * Whether someone could open a business: free, with the money, and not
 * tied to the police or the council. Owners may open another, and
 * another (the user's design, 2026-12-02).
 */
export function canOpenShop(person: PersonState, cost: number): boolean {
  const tied = person.role === 'officer' || person.role === 'politician';
  return !tied && person.jailedUntil === null && person.bank >= cost;
}

/**
 * How keen someone is to open a shop in a town: ambition, and savings
 * (well beyond the cost is more tempting, up to a point), and more so in
 * their own town.
 */
export function keennessToOpen(person: PersonState, cost: number, townId: string): number {
  const savings = Math.min(2, person.bank / cost);
  const local = person.townId === townId ? BUSINESS_RULES.localPreference : 1;
  return person.traits.ambition * savings * local;
}

/**
 * A new shop in an empty storefront. The opening money goes into its first
 * stock and its till.
 */
export function openShop(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  const market = createFoodMarket(id, ownerId, basePrice, buildingId);
  const stock = BUSINESS_RULES.openingStock;
  return { ...market, stock, cash: openingCost(basePrice) - restockCost(market, stock) };
}
