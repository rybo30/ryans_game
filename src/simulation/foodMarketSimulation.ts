import type { Dispute, DisputeTerms } from './disputes';
import type { Creature } from '../creatures/creature';
import type { Material } from '../world/industry';
import type { Worker } from './workSimulation';
import type { PitCard } from './pitSimulation';
import { FOOD_MARKET_RULES } from '../config/economy';
export { FOOD_MARKET_RULES };

/**
 * The food market simulation: a small food shop run by an NPC, simulated
 * one world day at a time. Customers come and buy, rent is paid, the owner
 * decides what to do next, and any spare cash goes into the owner's bank
 * account.
 *
 * Every market follows the same rules (`FOOD_MARKET_RULES`). Its costs are
 * worked out from its `basePrice`, the usual price of its average product,
 * so a new market only needs a base price to fit in. Rent is set once, when
 * the market is created, and stays fixed after that.
 */

/** One food market's business state. The owner's personal money is kept separately, in their bank account. */
/**
 * What a business is: a shop selling food to the town, a farm growing it
 * (see farmSimulation.ts), a distributor trucking it from the farms (see
 * distributorSimulation.ts), or a city depot taking in the trucks and
 * supplying the shops nearby (see depotSimulation.ts), a bank, keeping the
 * town's savings and lending them out (see bankSimulation.ts), or a luxury
 * store, selling fine things to those with money to spare (see
 * luxurySimulation.ts), a mine, digging a material, or a factory, making it
 * into fine goods for the luxury stores (see industrySimulation.ts).
 */
export type BusinessKind =
  | 'shop' | 'farm' | 'distributor' | 'depot' | 'bank' | 'luxury' | 'mine' | 'factory' | 'builder' | 'media' | 'vet' | 'creatureStore' | 'breeder' | 'kennel' | 'pit'
  // The clothing, tavern and barber chains (2026-12-10, see config/economy.ts).
  | 'mill' | 'workshop' | 'clothing' | 'brewery' | 'tavern' | 'barber'
  // Furniture, newspapers and coffee (2026-12-23).
  | 'sawmill' | 'joinery' | 'furniture' | 'papermill' | 'press' | 'newsstand' | 'roaster' | 'cafe';

/** What a farm grows besides food: cotton for the mills, grain for the breweries, timber for the sawmills, pulpwood for the paper mills, or coffee for the roasters. */
export const CROPS = ['cotton', 'grain', 'timber', 'pulpwood', 'coffee'] as const;
export type Crop = (typeof CROPS)[number];

export interface FoodMarketState {
  id: string;
  /** A shop sells to the town; a farm grows food; a distributor buys it from the farms and trucks it to the shops. */
  kind: BusinessKind;
  /** The NPC who runs the market and makes its decisions. */
  ownerId: string;
  /** The storefront it trades from, the farm building, or the warehouse (a world building id, see worldMap.ts). */
  buildingId: string;
  /** The usual price of its average product. All of its costs come from this. */
  basePrice: number;
  /** The current price per item, in coins. Starts at the base price. */
  price: number;
  /** Items on the shelves. */
  stock: number;
  /** Black-market goods on the shelves, by item id (creature stores only; see blackMarket.ts). Missing means none. */
  goods?: Partial<Record<string, number>>;
  /** The business's cash in the till. Can go below zero when the owner can't cover the rent. */
  cash: number;
  /** Rent paid every day, open or not, to whoever owns the building. Set when the market is created; only a landlord raising it changes it. */
  rent: number;
  /** The rent before the landlord raised it (see landlord.ts). Missing while it's the usual. */
  usualRent?: number;
  /** A wrecked building can't trade until it is repaired. */
  wrecked: boolean;
  /** Frozen by the Council (frozenAssets.ts): the town whose pit it's fought for at. Its profit stays in the till. Missing: it isn't. */
  frozen?: string;
  /** The people employed here, oldest hire first. */
  workers: Worker[];
  /** The business's profit on each of the last few days, oldest first (see WORK_RULES). */
  profitHistory: number[];
  /** Items the businesses buying from this one asked for today and it has not yet ordered from its own supplier (see supplyChain.ts). Cleared once ordered. */
  requested?: number;
  /** Townsfolk who came in to buy yesterday, as a guide to how many will come today. (A factory: the pieces it made today.) */
  regulars: number;
  /** The line a mine digs, a factory works, or a luxury store sells (only those). */
  material?: Material;
  /** What a farm grows, if not food: cotton or grain (only farms). */
  crop?: Crop;
  /**
   * What the owner has had to bid to take someone on, when nobody was
   * looking for work (see WORK_RULES.bidStepCoins). Missing while the usual
   * offer is enough.
   */
  wageOffer?: number;
  /**
   * How its owner runs it by hand (the player, from the businesses panel;
   * see management.ts). Each is missing while the manager decides:
   * a price it keeps to (shops and luxury stores), the wage everyone is paid
   * and new hands are offered, and whether the owner hires and lets go
   * themselves. Cleared when the business changes hands.
   */
  setPrice?: number;
  setWage?: number;
  /** A pit's cut of its betting pools, in percent, if its owner set one (see management.ts). Missing: the usual cut. */
  cutPercent?: number;
  staffByHand?: boolean;
  /**
   * The items it handles a day, smoothed over a few days (2026-12-10, see chainEngine.ts): a food-chain business staffs
   * for these. Missing until its first day.
   */
  handled?: number;
  /** Its wage where it has drifted to, before rounding (2026-12-10, see chainEngine.ts). Missing: the minimum wage. */
  wageLevel?: number;
  /** A strike or boycott on now, or the terms the last one was settled on (see disputes.ts). Missing: neither. */
  dispute?: Dispute;
  terms?: DisputeTerms;
  /** How many times running a gang has been turned away from it by a guard of the player's (GUARD_RULES.grudgeAfter). Missing: none. */
  grudge?: number;
  /** Its owner has declared it bankrupt; it closes at the end of the day (see bankruptcy.ts). Missing unless declared. */
  bankruptcyDeclared?: boolean;
  /** Its owner has chosen to close it (2026-12-10, see bankruptcy.ts); it closes at the end of the day. Missing unless chosen. */
  closeDeclared?: boolean;
  /** Days left until the council's crews finish repairing it (it stays wrecked until then). Missing unless under repair. */
  repairDaysLeft?: number;
  /**
   * Silent partners: people who own a share of the business without running
   * it, by person id, with their share of each day's profit in percent.
   * Missing if it has none.
   */
  partners?: Record<string, number>;
  /** The creatures a breeder holds, to sell (only a breeder; see breederSimulation.ts). */
  pens?: Creature[];
  /** The creature guarding the business against gangs, if it has one (see guardSimulation.ts). */
  guard?: Creature;
  /** A fight pit's card for its next fight night: who fights whom, and the player's bets (see pitSimulation.ts). */
  card?: PitCard;
}

export function createFoodMarket(id: string, ownerId: string, basePrice: number, buildingId: string, kind: BusinessKind = 'shop'): FoodMarketState {
  return {
    id,
    kind,
    ownerId,
    buildingId,
    basePrice,
    price: basePrice,
    stock: FOOD_MARKET_RULES.startingStock,
    cash: FOOD_MARKET_RULES.startingCashDays * basePrice,
    rent: Math.round(percentOf(basePrice, kind === 'farm' || kind === 'distributor' || kind === 'depot' ? FOOD_MARKET_RULES.middlemanRentPercent : FOOD_MARKET_RULES.rentPercent)),
    wrecked: false,
    workers: [],
    profitHistory: [],
    regulars: 0,
  };
}

/** Marta's corner shop: average product 15 coins, items cost about 4, and rent is set at 7 a day (the user's choice, 2026-12-07). */
export function createMartasMarket(): FoodMarketState {
  return { ...createFoodMarket('marta-shop', 'marta', FOOD_MARKET_RULES.martaShopPrice, 'tin-street/building-26-8'), rent: FOOD_MARKET_RULES.martaShopRent };
}

// --- costs, all worked out from the base price ---

function percentOf(base: number, percent: number): number {
  return (base * percent) / 100;
}

/** The market's fixed daily rent. */
export function dailyRent(market: FoodMarketState): number {
  return market.rent;
}

/** What the supplier charges per item. */
export function supplierCost(market: FoodMarketState): number {
  return percentOf(market.basePrice, FOOD_MARKET_RULES.supplierCostPercent);
}

/** What `count` items cost from the supplier, rounded up to whole coins. */
export function restockCost(market: FoodMarketState, count: number): number {
  return Math.ceil(count * supplierCost(market));
}

/** A business's rent before any landlord raised it: what its building and trade are like, as a guide to costs. */
export function usualRent(market: FoodMarketState): number {
  return market.usualRent ?? market.rent;
}

/** What it costs to repair a wrecked building (from its usual rent: a greedy landlord doesn't make the bricks dearer). */
export function repairCost(market: FoodMarketState): number {
  return usualRent(market) * FOOD_MARKET_RULES.repairDaysOfRent;
}

/** Whether the council's crews are already at work on it. */
export function underRepair(market: FoodMarketState): boolean {
  return (market.repairDaysLeft ?? 0) > 0;
}

/** The owner pays their share of the repair from the till, and the crews start: it stays shut until they finish. */
export function startRepair(market: FoodMarketState): FoodMarketState {
  return { ...market, cash: market.cash - repairBill(market), repairDaysLeft: FOOD_MARKET_RULES.repairTakesDays };
}

/** A day's work on a repair: one day fewer to go, and open again once it's done. */
export function repairProgress(market: FoodMarketState): FoodMarketState {
  if (!market.repairDaysLeft) return market;
  const { repairDaysLeft, ...rest } = market;
  return repairDaysLeft > 1 ? { ...rest, repairDaysLeft: repairDaysLeft - 1 } : { ...rest, wrecked: false };
}

/**
 * What a repair should come to, all paid by the owner to the builder firm
 * that does it (see constructionSimulation.ts): the owner calls one in once
 * they can cover this.
 */
export function repairBill(market: FoodMarketState): number {
  return Math.ceil((repairCost(market) * FOOD_MARKET_RULES.repairPricePercent) / 100);
}

/** Cash the owner keeps in the till: enough for a full restock plus a couple of days' rent. */
export function workingReserve(market: FoodMarketState): number {
  return restockCost(market, FOOD_MARKET_RULES.maxStock) + dailyRent(market) * FOOD_MARKET_RULES.reserveDaysOfRent;
}

/**
 * How appealing the shop is to customers, compared with one at its base
 * price and no staff (1). Higher prices drive people away quickly (double
 * the price, a quarter of the appeal); each worker adds a little.
 */
export function appeal(market: FoodMarketState, price = market.price): number {
  const staffing = 1 + (market.workers.length * FOOD_MARKET_RULES.extraCustomersPerWorkerPercent) / 100;
  return staffing * (market.basePrice / price) ** FOOD_MARKET_RULES.appealPriceExponent;
}

// --- the owner's decision (2026-12-10: the chain engine decides for food shops; see chainEngine.ts) ---

/** What an owner did after a day's trading, as old market-day news records it. Since the chain engine, always 'carry-on'. */
export type MarketActionKind = 'restock' | 'lower-price' | 'raise-price' | 'repair' | 'carry-on';

// --- the owner's pay ---

/**
 * Settles up between the till and the owner's bank account at the end of
 * the day. Cash above the working reserve is banked as the owner's profit;
 * if the till is in debt, the owner covers it from savings as far as they
 * can. `transfer` is how much moved into the bank (negative: taken out).
 * `reserve` is what the owner leaves in the till (a shop's working reserve
 * unless given).
 */
export function settleWithOwner(
  market: FoodMarketState,
  ownerBank: number,
  reserve = workingReserve(market),
): { market: FoodMarketState; ownerBank: number; transfer: number } {
  let transfer = 0;
  const spare = market.cash - reserve;
  if (spare > 0) transfer = market.frozen ? 0 : spare;
  else if (market.cash < 0) {
    // (A plain 0 when nothing is covered, not -0, so saves round-trip exactly.)
    const covered = Math.min(-market.cash, Math.max(0, ownerBank));
    transfer = covered > 0 ? -covered : 0;
  }
  return { market: { ...market, cash: market.cash - transfer }, ownerBank: ownerBank + transfer, transfer };
}
