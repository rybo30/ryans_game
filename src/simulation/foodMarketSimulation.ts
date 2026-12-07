import type { Creature } from '../creatures/creature';
import { pickWeighted } from './random';
import type { Material } from '../world/industry';
import type { Worker } from './workSimulation';
import type { PitCard } from './pitSimulation';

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

/** The shared rules for every food market. Percentages are of the market's base price. */
export const FOOD_MARKET_RULES = {
  /**
   * Daily rent for a new market: 100% = the price of the average product.
   * Fixed after that. (It was 200% while rent left the world; halved once
   * it went to the building's owner, the user's decision, 2026-12-02.)
   */
  rentPercent: 100,
  /** What the supplier charges per item: 25%, leaving a 75% margin at the base price. */
  supplierCostPercent: 25,
  /** The owner never prices below this or above `maxPricePercent`. */
  minPricePercent: 50,
  maxPricePercent: 200,
  /**
   * Passing trade: customers from outside the world, bringing money from
   * nowhere. The user's rule (2026-12-02): it's on or off, and if it's on,
   * only the least that keeps the world afloat. Off, the world collapses
   * today (shop takings pile up in the savings of the few, nobody spends
   * them, and every shop and farm closes within three years); so it's on,
   * at the least that keeps a county healthy, until money flows back down
   * by other means (the rich spending and building, Phase C).
   */
  passingTradeOn: true as boolean,
  /** With passing trade on: customers from outside on an average day at the base price. 2 (2026-12-06, cut from 3 once the loans, farms and mines carried growth): with 1 the world shrinks to about half its people in three years; with 2 it holds, with fewer shops and more of the money in the richest 10%. It was 6, then 3. */
  baseCustomers: 2,
  /** Each day's footfall is the expected number times a random factor in this range. */
  moodMin: 0.6,
  moodMax: 1.4,
  /** How many items fit on the shelves. */
  maxStock: 30,
  /** How far into debt the supplier allows for stock, in days of rent. */
  creditLimitDaysOfRent: 4,
  /** The most items the supplier sends on credit at once. */
  emergencyOrder: 8,
  /** Cash the owner leaves in the till (in days of rent) on top of a full restock; the rest is banked. */
  reserveDaysOfRent: 2,
  /** What it costs to repair a wrecked building, in days of rent. */
  repairDaysOfRent: 10,
  /** A repair by a builder firm comes to about this share of `repairDaysOfRent` (the user, 2026-12-03: owners pay it all, so a quarter off). */
  repairPricePercent: 75,
  /** A repair takes this many days, counting the day it's paid for; the business stays shut until it's done. */
  repairTakesDays: 3,
  /** Each worker keeps the shop open longer, bringing in this many percent more customers. */
  extraCustomersPerWorkerPercent: 20,
} as const;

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
export type BusinessKind = 'shop' | 'farm' | 'distributor' | 'depot' | 'bank' | 'luxury' | 'mine' | 'factory' | 'builder' | 'media' | 'vet' | 'creatureStore' | 'breeder' | 'kennel' | 'pit';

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
  /** The business's cash in the till. Can go below zero when the owner can't cover the rent. */
  cash: number;
  /** Rent paid every day, open or not, to whoever owns the building. Set when the market is created; only a landlord raising it changes it. */
  rent: number;
  /** The rent before the landlord raised it (see landlord.ts). Missing while it's the usual. */
  usualRent?: number;
  /** A wrecked building can't trade until it is repaired. */
  wrecked: boolean;
  /** The people employed here, oldest hire first. */
  workers: Worker[];
  /** The business's profit on each of the last few days, oldest first (see WORK_RULES). */
  profitHistory: number[];
  /** Townsfolk who came in to buy yesterday, as a guide to how many will come today. (A factory: the pieces it made today.) */
  regulars: number;
  /** The line a mine digs, a factory works, or a luxury store sells (only those). */
  material?: Material;
  /** The material a factory holds, waiting to be made into goods (only a factory). */
  materials?: number;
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
    stock: 12,
    cash: 4 * basePrice,
    rent: Math.round(percentOf(basePrice, FOOD_MARKET_RULES.rentPercent)),
    wrecked: false,
    workers: [],
    profitHistory: [],
    regulars: 0,
  };
}

/** Marta's corner shop: average product 8 coins, so rent is 16 and items cost 2. */
export function createMartasMarket(): FoodMarketState {
  return createFoodMarket('marta-shop', 'marta', 8, 'tin-street/building-26-8');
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

export function minPrice(market: FoodMarketState): number {
  return Math.max(1, Math.ceil(percentOf(market.basePrice, FOOD_MARKET_RULES.minPricePercent)));
}

export function maxPrice(market: FoodMarketState): number {
  return Math.floor(percentOf(market.basePrice, FOOD_MARKET_RULES.maxPricePercent));
}

export function creditLimit(market: FoodMarketState): number {
  return dailyRent(market) * FOOD_MARKET_RULES.creditLimitDaysOfRent;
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
  return staffing * (market.basePrice / price) ** 2;
}

/** Passing trade on an average day at the market's current price: none while it's switched off. */
export function passingTrade(market: FoodMarketState, price = market.price): number {
  return FOOD_MARKET_RULES.passingTradeOn ? FOOD_MARKET_RULES.baseCustomers * appeal(market, price) : 0;
}

/**
 * How many customers the owner expects on an average day: passing trade,
 * plus about as many townsfolk as came yesterday.
 */
export function expectedCustomers(market: FoodMarketState, price = market.price): number {
  return passingTrade(market, price) + market.regulars;
}

// --- one day of trading ---

export interface DaySales {
  customers: number;
  sold: number;
  /** Customers who wanted something after the shelves were empty. */
  turnedAway: number;
  /** Coins taken from sales, before rent. */
  takings: number;
  /** Of the takings, what townsfolk spent (the rest came from passing trade). */
  localSpending: number;
}

/**
 * One day of trading: townsfolk with `localBudget` coins to spend here come
 * in first (one item each, as far as the money goes), then passing trade;
 * everyone buys what's on the shelves, then rent is paid from the till. A
 * wrecked market sells nothing (and townsfolk spend nothing) but still
 * owes rent.
 */
export function tradeOneDay(
  market: FoodMarketState,
  random: () => number,
  localBudget = 0,
  localPrice = market.price,
): { market: FoodMarketState; sales: DaySales } {
  if (market.wrecked) {
    return {
      market: { ...market, cash: market.cash - dailyRent(market), regulars: 0 },
      sales: { customers: 0, sold: 0, turnedAway: 0, takings: 0, localSpending: 0 },
    };
  }
  const { moodMin, moodMax } = FOOD_MARKET_RULES;
  const mood = moodMin + random() * (moodMax - moodMin);
  // Townsfolk pay their own price (see relationships.ts); passing trade pays the posted one.
  const locals = Math.floor(Math.max(0, localBudget) / localPrice);
  const passing = Math.round(passingTrade(market) * mood);
  const localSold = Math.min(locals, market.stock);
  const passingSold = Math.min(passing, market.stock - localSold);
  const sold = localSold + passingSold;
  const takings = localSold * localPrice + passingSold * market.price;
  return {
    market: { ...market, stock: market.stock - sold, cash: market.cash + takings - dailyRent(market), regulars: locals },
    sales: {
      customers: locals + passing,
      sold,
      turnedAway: locals + passing - sold,
      takings,
      localSpending: localSold * localPrice,
    },
  };
}

// --- the owner's decision ---

export type MarketActionKind = 'restock' | 'lower-price' | 'raise-price' | 'repair' | 'carry-on';

export interface MarketAction {
  kind: MarketActionKind;
  /** Items bought for 'restock'; the new price for price changes; the owner's bill for 'repair'; 0 otherwise. */
  amount: number;
}

/**
 * How many items the owner can buy. With cash to spare they keep a day's
 * rent aside and spend the rest. When money is tight, the supplier still
 * allows a small emergency order on credit, as long as the market isn't
 * past its credit limit afterwards; without that, a market with empty
 * shelves could never recover.
 */
export function affordableRestock(market: FoodMarketState): number {
  const cost = supplierCost(market);
  const room = FOOD_MARKET_RULES.maxStock - market.stock;
  const withCash = Math.floor((market.cash - dailyRent(market)) / cost);
  const onCredit = Math.min(FOOD_MARKET_RULES.emergencyOrder, Math.floor((market.cash + creditLimit(market)) / cost));
  return Math.max(0, Math.min(room, Math.max(withCash, onCredit)));
}

/**
 * How appealing each option is to the owner after a day's trading. Higher
 * is more likely; 0 means it isn't considered. Exported so tests (and later
 * a debug view) can see why a choice was made.
 *
 * `ownerBank` is the owner's savings, which they will dip into to repair a
 * wrecked building.
 */
export function scoreMarketActions(market: FoodMarketState, sales: DaySales, ownerBank = 0, repairOrdered = false): Record<MarketActionKind, number> {
  if (market.wrecked) {
    // Nothing to sell and nowhere to sell it: call in the builders if the money is there (and they haven't been already), otherwise wait.
    const canRepair = !repairOrdered && !underRepair(market) && market.cash + ownerBank >= repairBill(market);
    return { restock: 0, 'lower-price': 0, 'raise-price': 0, repair: canRepair ? 6 : 0, 'carry-on': 1 };
  }

  const expected = expectedCustomers(market);
  const canRestock = affordableRestock(market) >= 3;
  const soldOut = sales.turnedAway > 0;
  const slow = !soldOut && sales.sold < expected * 0.7;
  const broke = market.cash < dailyRent(market);

  let restock = 0;
  if (canRestock) {
    if (market.stock < expected) restock = 6; // Won't last tomorrow.
    else if (market.stock < expected * 2) restock = 2;
  }

  let lowerPrice = 0;
  if (market.price > minPrice(market) && market.stock > 0) {
    if (slow) lowerPrice += 3;
    if (market.stock > sales.sold * 3) lowerPrice += 1; // Shelves full of things nobody buys.
  }

  let raisePrice = 0;
  if (market.price < maxPrice(market)) {
    if (soldOut) raisePrice += 3;
    if (broke && market.stock > 0) raisePrice += 3; // Squeeze more out of what's left.
  }

  const carryOn = market.stock < expected && canRestock ? 0.5 : 2; // Empty shelves need dealing with.

  return { restock, 'lower-price': lowerPrice, 'raise-price': raisePrice, repair: 0, 'carry-on': carryOn };
}

/**
 * The owner weighs their options and picks one, with a bit of chance, unless
 * the building is wrecked: then repairing is the owner's first priority, not a
 * roll. They call the builders in as soon as the till and savings cover the
 * bill, and otherwise carry on until they do.
 */
export function decideMarketAction(
  market: FoodMarketState,
  sales: DaySales,
  random: () => number,
  ownerBank = 0,
  repairOrdered = false,
): MarketAction {
  if (market.wrecked) {
    const canRepair = !repairOrdered && !underRepair(market) && market.cash + ownerBank >= repairBill(market);
    return canRepair ? { kind: 'repair', amount: repairBill(market) } : { kind: 'carry-on', amount: 0 };
  }
  const scores = scoreMarketActions(market, sales, ownerBank, repairOrdered);
  const kind =
    pickWeighted(
      (Object.keys(scores) as MarketActionKind[]).map((item) => ({ item, weight: scores[item] })),
      random,
    ) ?? 'carry-on';
  switch (kind) {
    case 'restock':
      return { kind, amount: affordableRestock(market) };
    case 'lower-price':
      return { kind, amount: market.price - 1 };
    case 'raise-price':
      return { kind, amount: market.price + 1 };
    case 'repair':
      return { kind, amount: repairBill(market) };
    case 'carry-on':
      return { kind, amount: 0 };
  }
}

export function applyMarketAction(market: FoodMarketState, action: MarketAction): FoodMarketState {
  switch (action.kind) {
    case 'restock':
      return { ...market, stock: market.stock + action.amount, cash: market.cash - restockCost(market, action.amount) };
    case 'lower-price':
    case 'raise-price':
      return { ...market, price: action.amount };
    case 'repair':
      // The owner calls in a builder firm (the world books the job); they pay as the work goes in.
      return market;
    case 'carry-on':
      return market;
  }
}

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
  if (spare > 0) transfer = spare;
  else if (market.cash < 0) transfer = -Math.min(-market.cash, Math.max(0, ownerBank));
  return { market: { ...market, cash: market.cash - transfer }, ownerBank: ownerBank + transfer, transfer };
}
