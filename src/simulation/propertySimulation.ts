/**
 * Property: who owns the homes, and what living in one costs. The user's
 * design (2026-12-02), kept as simple as possible to start with:
 *
 * - Every building starts out owned by its town's council. Only buildings
 *   someone has bought are listed in `WorldState.property`.
 * - Anyone with enough saved for the first few mortgage payments can buy a
 *   home from the council: the one they live in, or an empty one in their
 *   town. The bank lends them the price (see bankSimulation.ts) and they
 *   pay it `mortgagePayment` a day until they've paid it off with
 *   interest, then live there free.
 * - A home's price rises when the town's shops are doing well and falls
 *   when gangs are squeezing them.
 * - An owner who misses `missedPaymentsToLose` payments in a row loses the
 *   home to the bank, which keeps what was paid. They stay on as a renter.
 * - Everyone else living in a home pays the roof part of their living
 *   costs as rent to its owner: the person who bought it, a bank, or the
 *   council.
 *   So that money stays in the world.
 * - Business buildings (storefronts, farms, warehouses, depots) can be
 *   bought too, by anyone with the first few payments saved: the business
 *   inside keeps paying its rent, to the new owner. Their price is a year's
 *   rent, borrowed from the bank and paid off at the rent.
 */

import { buildingById } from '../world/worldMap';
import type { FoodMarketState } from './foodMarketSimulation';
import type { GangState } from './gangSimulation';
import { townOfBuilding, type PersonState } from './people';
import { averageProfit, foodCost, hiringLine, livingCost } from './workSimulation';

export const HOME_RULES = {
  /** What a home owner pays the bank each day until the loan is paid off. */
  mortgagePayment: 4,
  /** A home's price in a town doing ordinarily: 50 days of payments (the user: prices really low; it was 400). */
  baseValue: 200,
  /** To buy, someone needs this many payments saved. */
  paymentsToBuy: 3,
  /** The chance each day that someone who could buy a home does (more for the ambitious, less for the content). */
  buyChancePercent: 2,
  /** An owner who misses this many payments in a row loses the home. */
  missedPaymentsToLose: 7,
  /** Each coin a town's shops make a day, on average, above the hiring line adds this percent to its homes' price (and each coin below takes it away). */
  percentPerCoinOfProfit: 1,
  /** A town whose every shop is squeezed by a gang has homes worth this many percent less. */
  gangDiscountPercent: 50,
  /** Prices never go below or above these percentages of the base value. */
  minValuePercent: 50,
  maxValuePercent: 150,
} as const;

/**
 * A building someone has bought, and what they still owe on it. The owner
 * is a person, or a bank that took it back (see bankSimulation.ts).
 */
export interface PropertyState {
  ownerId: string;
  /** Coins still owed (price and interest); 0 once paid for. */
  owed: number;
  /** The daily payment until it's paid for. */
  payment: number;
  /** Payments missed in a row. */
  missed: number;
  /** The bank that lent the money, by its id. Missing on loans from before the banks, which are still paid to the council. */
  lenderId?: string;
  /** Of what's owed, how much is the bank's interest. */
  interest?: number;
}

/**
 * What a home in a town is worth today: the base value, up or down with how
 * its shops are doing, and down with how many of them a gang is squeezing.
 */
export function homeValue(
  townId: string,
  markets: Readonly<Record<string, FoodMarketState>>,
  gangs: Readonly<Record<string, GangState>>,
): number {
  const shops = Object.values(markets).filter((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === townId);
  const squeezed = new Set(Object.values(gangs).flatMap((g) => Object.keys(g.rackets)));
  let percent = 100;
  if (shops.length > 0) {
    const profit = shops.reduce((sum, s) => sum + averageProfit(s), 0) / shops.length;
    percent += Math.max(-50, Math.min(50, (profit - hiringLine()) * HOME_RULES.percentPerCoinOfProfit));
    percent -= (HOME_RULES.gangDiscountPercent * shops.filter((s) => squeezed.has(s.id)).length) / shops.length;
  }
  percent = Math.max(HOME_RULES.minValuePercent, Math.min(HOME_RULES.maxValuePercent, percent));
  return Math.round((HOME_RULES.baseValue * percent) / 100);
}

/** What someone pays for their roof today, and to whom. */
export type Housing =
  | { kind: 'free' }
  /** Rent to the home's owner; `landlordId` null means the council of `townId`. */
  | { kind: 'rent'; amount: number; landlordId: string | null; townId: string };

/**
 * What someone's roof costs today. Sleeping rough or in a home of their
 * own is free (what they owe on it is paid separately, see
 * `payMortgage`); anywhere else costs rent to its owner.
 */
export function housingFor(personId: string, person: PersonState, property: Readonly<Record<string, PropertyState>>): Housing {
  if (person.homeId === null) return { kind: 'free' };
  const owned = property[person.homeId];
  if (owned?.ownerId === personId) return { kind: 'free' };
  return { kind: 'rent', amount: livingCost(person) - foodCost(person), landlordId: owned?.ownerId ?? null, townId: townOfBuilding(person.homeId) };
}

/**
 * A day's payment on a building someone is buying, wherever they live:
 * paid if they have it, missed if not. Returns the property after (null
 * once the owner has missed too many payments in a row and lost it), what
 * was paid, and the owner's money after.
 */
export function payMortgage(owned: PropertyState, ownerBank: number): { property: PropertyState | null; paid: number; bank: number } {
  const due = Math.min(owned.payment, owned.owed);
  if (due === 0) return { property: owned, paid: 0, bank: ownerBank };
  if (ownerBank >= due) return { property: { ...owned, owed: owned.owed - due, missed: 0 }, paid: due, bank: ownerBank - due };
  if (owned.missed + 1 >= HOME_RULES.missedPaymentsToLose) return { property: null, paid: 0, bank: ownerBank };
  return { property: { ...owned, missed: owned.missed + 1 }, paid: 0, bank: ownerBank };
}

/**
 * The home someone would buy, or null: the home they live in, if it's for
 * sale, or else an empty home for sale in their town (the first along the
 * streets). A home is for sale if the council still owns it, or a bank
 * took it back (`forSale`). `occupied` is every home someone lives in.
 */
export function homeToBuy(
  person: PersonState,
  forSale: (buildingId: string) => boolean,
  occupied: ReadonlySet<string>,
  homesInTown: readonly { id: string; kind: string }[],
): string | null {
  if (person.homeId && buildingById(person.homeId).kind === 'home' && forSale(person.homeId)) return person.homeId;
  return homesInTown.find((b) => b.kind === 'home' && forSale(b.id) && !occupied.has(b.id))?.id ?? null;
}

/**
 * Whether someone is in a position to buy a home: free, not in a gang (the
 * pack houses its own), not already an owner, with the first few payments
 * saved.
 */
export function canBuyHome(person: PersonState, ownsProperty: boolean): boolean {
  if (ownsProperty || person.role === 'gang-member' || person.jailedUntil !== null) return false;
  return person.bank >= HOME_RULES.mortgagePayment * HOME_RULES.paymentsToBuy;
}

/** The chance today that someone who could buy a home does: ambition makes it likelier. */
export function buyChance(person: PersonState): number {
  return (HOME_RULES.buyChancePercent / 100) * (0.5 + person.traits.ambition);
}

export const COMMERCIAL_RULES = {
  /** A business building's price is a year's rent at this return: 100% makes it one year's rent (the user: prices really low; it was 50%, two years). */
  returnPercent: 100,
  /** To buy, someone needs this many payments (each a day's rent) saved. */
  paymentsToBuy: 3,
  /** The chance each day that a business owner who could buy the building they trade from does. */
  ownBuildingChancePercent: 1,
  /** The chance each day that someone who could buy a business building in their town, to let, does. */
  investChancePercent: 0.2,
} as const;

/** What a business building is worth: a year of its rent, at the going return. */
export function commercialValue(rent: number): number {
  return Math.round((rent * 365 * 100) / COMMERCIAL_RULES.returnPercent);
}

/** Whether someone could buy a business building paying this rent: free, not in a gang, with the first payments saved. */
export function canBuyCommercial(person: PersonState, rent: number): boolean {
  if (person.role === 'gang-member' || person.jailedUntil !== null) return false;
  return person.bank >= rent * COMMERCIAL_RULES.paymentsToBuy;
}

/** The chance today that someone buys a business building: their own business's, or one to let; ambition makes it likelier. */
export function commercialBuyChance(person: PersonState, ownBusiness: boolean): number {
  const percent = ownBusiness ? COMMERCIAL_RULES.ownBuildingChancePercent : COMMERCIAL_RULES.investChancePercent;
  return (percent / 100) * (0.5 + person.traits.ambition);
}
