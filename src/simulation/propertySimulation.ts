/**
 * Property: who owns the buildings, what living in one costs, and the
 * market in them. The user's design (2026-12-02):
 *
 * - Every building starts out owned by its town's council. Only buildings
 *   someone (a person, or a bank that took one back) has bought are listed
 *   in `WorldState.property`.
 * - Everyone living in a home they don't own pays rent to its owner: the
 *   person who bought it, a bank, or the council. Rents follow the town
 *   (`rentLevels`): more people than its homes were built for, or shops
 *   doing well, push them up; people leaving, struggling shops and gangs
 *   push them down.
 * - A building is worth 30 days of the rent it brings in (`homeValue`,
 *   `commercialValue`). Business rents are fixed for now.
 * - Buying: the council sells what it still owns cheap (half its value),
 *   and a bank sells what it took back at its value. Anyone else's building
 *   can be bought only by offering well over what it's worth: buyers offer
 *   around its value, and owners turn down anything under 10% above it.
 *   The buyer borrows the whole price from the bank (see
 *   bankSimulation.ts), paid off a day's rent at a time. People buy a home
 *   to live in, the building their business trades from, or any building
 *   in town to let (as many as they like, with savings put by).
 * - An owner who misses `missedPaymentsToLose` payments in a row loses the
 *   building to the bank, which keeps what was paid. Anyone living there
 *   stays on as a renter.
 */

import { buildingById, buildingsInWorld, TOWNS } from '../world/worldMap';
import type { FoodMarketState } from './foodMarketSimulation';
import type { GangState } from './gangSimulation';
import { townOfBuilding, type PersonState } from './people';
import { averageProfit, hiringLine, WORK_RULES } from './workSimulation';

export const HOME_RULES = {
  /** What each person living in a home pays for their roof, a day, in a town at its usual rent (100%): the roof part of living costs. */
  roofRent: WORK_RULES.livingCost - WORK_RULES.foodCost,
  /** To buy, someone needs this many payments saved. */
  paymentsToBuy: 3,
  /** The chance each day that someone who could buy a home does (more for the ambitious, less for the content). */
  buyChancePercent: 2,
  /** An owner who misses this many payments in a row loses the home. */
  missedPaymentsToLose: 7,
  /** Each coin a town's shops make a day, on average, above the hiring line adds this percent to its rents (and each coin below takes it away), at most 50 either way. */
  percentPerCoinOfProfit: 1,
  /** A town whose every shop is squeezed by a gang has rents this many percent lower. */
  gangDiscountPercent: 50,
  /** Rents never go below or above these percentages of the usual. */
  minRentPercent: 50,
  maxRentPercent: 200,
} as const;

/**
 * The property market (the user's design, 2026-12-02): a building is
 * worth a number of days of the rent it brings in (which could follow the
 * market one day; fixed for now). Anyone may offer for any building; an
 * owner sells only for well over what it's worth.
 */
export const MARKET_RULES = {
  /** A building is worth this many days of its rent (the user: 30 days; it was a year). */
  valueDaysOfRent: 30,
  /** An owner sells only for at least this many percent more than a building is worth (the user's decision). */
  sellAbovePercent: 10,
  /** The council sells what it still owns at this share of its value (the user: prices really low). */
  councilPricePercent: 50,
  /** A buyer's offer for someone's building is its value, up to this many percent more or less. */
  offerSpreadPercent: 15,
  /** Someone buying a building to let (not to live or trade in) needs savings of at least this share of the price. */
  investorSavingsPercent: 20,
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

/** How many people a home in this town is built for, on average (from its profile). */
export function peoplePerHome(townId: string): number {
  const [low, high] = TOWNS[townId]?.profile.residentsPerHome ?? [2, 2];
  return (low + high) / 2;
}

/**
 * Each town's rents today, as a percentage of the usual (the user's rule,
 * 2026-12-02): up as more people live in its homes than they were built
 * for (people coming for work) and down as they leave; up where its shops
 * do well and down where they struggle; and down where gangs squeeze them.
 * Between `minRentPercent` and `maxRentPercent`.
 */
export function rentLevels(
  towns: readonly string[],
  people: Readonly<Record<string, PersonState>>,
  markets: Readonly<Record<string, FoodMarketState>>,
  gangs: Readonly<Record<string, GangState>>,
  /** Buildings put up on plots (more homes, lower rents). */
  built: Readonly<Record<string, unknown>> = {},
): Map<string, number> {
  const living = new Map<string, number>();
  for (const p of Object.values(people)) {
    if (p.homeId && buildingById(p.homeId).kind === 'home') living.set(p.townId, (living.get(p.townId) ?? 0) + 1);
  }
  const shops = new Map<string, FoodMarketState[]>();
  for (const m of Object.values(markets)) {
    if (m.kind !== 'shop') continue;
    const town = townOfBuilding(m.buildingId);
    shops.set(town, [...(shops.get(town) ?? []), m]);
  }
  const squeezed = new Set(Object.values(gangs).flatMap((g) => Object.keys(g.rackets)));
  const levels = new Map<string, number>();
  for (const townId of towns) {
    const homes = buildingsInWorld(townId, built).filter((b) => b.kind === 'home').length;
    let percent = homes === 0 ? 100 : (100 * (living.get(townId) ?? 0)) / (homes * peoplePerHome(townId));
    const inTown = shops.get(townId) ?? [];
    if (inTown.length > 0) {
      const profit = inTown.reduce((sum, s) => sum + averageProfit(s), 0) / inTown.length;
      percent += Math.max(-50, Math.min(50, (profit - hiringLine()) * HOME_RULES.percentPerCoinOfProfit));
      percent -= (HOME_RULES.gangDiscountPercent * inTown.filter((s) => squeezed.has(s.id)).length) / inTown.length;
    }
    levels.set(townId, Math.max(HOME_RULES.minRentPercent, Math.min(HOME_RULES.maxRentPercent, percent)));
  }
  return levels;
}

/** What each person living in a home pays for their roof a day, at this rent level: whole coins, at least one. */
export function roofRent(rentPercent = 100): number {
  return Math.max(1, Math.round((HOME_RULES.roofRent * rentPercent) / 100));
}

/** What a home in a town is worth at this rent level: `valueDaysOfRent` days of the rent it brings in, full. */
export function homeValue(townId: string, rentPercent = 100): number {
  const dailyRent = (HOME_RULES.roofRent * rentPercent * peoplePerHome(townId)) / 100;
  return Math.round(dailyRent * MARKET_RULES.valueDaysOfRent);
}

/** The daily payment on a loan for a building of this value: what it would bring in a day in rent (at least a coin). */
export function dailyPayment(value: number): number {
  return Math.max(1, Math.ceil(value / MARKET_RULES.valueDaysOfRent));
}

/** What the council asks for a building it still owns. */
export function councilPrice(value: number): number {
  return Math.max(1, Math.round((value * MARKET_RULES.councilPricePercent) / 100));
}

/** What a buyer offers for someone's building worth `value`: its value, up to the spread more or less. */
export function offerFor(value: number, roll: number): number {
  return Math.round(value * (1 + ((roll * 2 - 1) * MARKET_RULES.offerSpreadPercent) / 100));
}

/** Whether an owner takes an offer: only for at least `sellAbovePercent` more than the building is worth, and enough to pay off what they still owe on it. */
export function acceptsOffer(offer: number, value: number, owed: number): boolean {
  return offer * 100 >= value * (100 + MARKET_RULES.sellAbovePercent) && offer >= owed;
}

/** What someone pays for their roof today, and to whom. */
export type Housing =
  | { kind: 'free' }
  /** Rent to the home's owner; `landlordId` null means the council of `townId`. */
  | { kind: 'rent'; amount: number; landlordId: string | null; townId: string };

/**
 * What someone's roof costs today, at their town's rent level (percent of
 * the usual). Sleeping rough or in a home of their own is free (what they
 * owe on it is paid separately, see `payMortgage`); anywhere else costs
 * rent to its owner.
 */
export function housingFor(personId: string, person: PersonState, property: Readonly<Record<string, PropertyState>>, rentPercent = 100): Housing {
  if (person.homeId === null) return { kind: 'free' };
  const owned = property[person.homeId];
  if (owned?.ownerId === personId) return { kind: 'free' };
  return { kind: 'rent', amount: roofRent(rentPercent), landlordId: owned?.ownerId ?? null, townId: townOfBuilding(person.homeId) };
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
 * Whether someone is in a position to buy a home to live in: free, not in
 * a gang (the pack houses its own), not already living in a home of their
 * own, with the first few payments saved.
 */
export function canBuyHome(person: PersonState, livesInOwnHome: boolean, payment: number): boolean {
  if (livesInOwnHome || person.role === 'gang-member' || person.jailedUntil !== null) return false;
  return person.bank >= payment * HOME_RULES.paymentsToBuy;
}

/** The chance today that someone who could buy a home does: ambition makes it likelier. */
export function buyChance(person: PersonState): number {
  return (HOME_RULES.buyChancePercent / 100) * (0.5 + person.traits.ambition);
}

export const COMMERCIAL_RULES = {
  /** To buy, someone needs this many payments (each a day's rent) saved. */
  paymentsToBuy: 3,
  /** The chance each day that a business owner who could buy the building they trade from does. */
  ownBuildingChancePercent: 1,
  /** The chance each day that someone looks at buying a building in their town (a home or a business building) to let. */
  investChancePercent: 0.2,
} as const;

/** What a business building is worth: `valueDaysOfRent` days of its rent. */
export function commercialValue(rent: number): number {
  return Math.round(rent * MARKET_RULES.valueDaysOfRent);
}

/** Whether someone could buy a building to let at this price: free (gang members too: crime money buys property like any other), with the first payments and enough savings put by (`savings` counts the bank). */
export function canInvest(person: PersonState, savings: number, price: number, payment: number): boolean {
  if (person.jailedUntil !== null) return false;
  return person.bank >= payment * COMMERCIAL_RULES.paymentsToBuy && savings * 100 >= price * MARKET_RULES.investorSavingsPercent;
}

/** Whether someone could buy a business building paying this rent: free (gang members too), with the first payments saved. */
export function canBuyCommercial(person: PersonState, rent: number): boolean {
  if (person.jailedUntil !== null) return false;
  return person.bank >= rent * COMMERCIAL_RULES.paymentsToBuy;
}

/** The chance today that someone buys a business building: their own business's, or one to let; ambition makes it likelier. */
export function commercialBuyChance(person: PersonState, ownBusiness: boolean): number {
  const percent = ownBusiness ? COMMERCIAL_RULES.ownBuildingChancePercent : COMMERCIAL_RULES.investChancePercent;
  return (percent / 100) * (0.5 + person.traits.ambition);
}
