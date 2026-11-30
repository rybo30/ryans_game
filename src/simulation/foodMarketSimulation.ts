import { pickWeighted } from './random';

/**
 * The food market simulation: a small food shop run by an NPC, simulated
 * one world day at a time. Customers come and buy, rent is paid, the owner
 * decides what to do next, and any spare cash goes into the owner's bank
 * account.
 *
 * Every market follows the same rules (`FOOD_MARKET_RULES`). Its costs are
 * all worked out from its `basePrice`, the usual price of its average
 * product, so a new market only needs a base price to fit in.
 */

/** The shared rules for every food market. Percentages are of the market's base price. */
export const FOOD_MARKET_RULES = {
  /** Daily rent: 200% = twice the price of the average product. */
  rentPercent: 200,
  /** What the supplier charges per item: 25%, leaving a 75% margin at the base price. */
  supplierCostPercent: 25,
  /** The owner never prices below this or above `maxPricePercent`. */
  minPricePercent: 50,
  maxPricePercent: 200,
  /** Customers on an average day at the base price. */
  baseCustomers: 10,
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
} as const;

/** One food market's business state. The owner's personal money is kept separately, in their bank account. */
export interface FoodMarketState {
  id: string;
  /** The NPC who runs the market and makes its decisions. */
  ownerId: string;
  /** The usual price of its average product. All of its costs come from this. */
  basePrice: number;
  /** The current price per item, in coins. Starts at the base price. */
  price: number;
  /** Items on the shelves. */
  stock: number;
  /** The business's cash in the till. Can go below zero when the owner can't cover the rent. */
  cash: number;
}

export function createFoodMarket(id: string, ownerId: string, basePrice: number): FoodMarketState {
  return { id, ownerId, basePrice, price: basePrice, stock: 12, cash: 4 * basePrice };
}

/** Marta's corner shop: average product 8 coins, so rent is 16 and items cost 2. */
export function createMartasMarket(): FoodMarketState {
  return createFoodMarket('marta-shop', 'marta', 8);
}

// --- costs, all worked out from the base price ---

const percentOf = (base: number, percent: number) => (base * percent) / 100;

export function dailyRent(market: FoodMarketState): number {
  return Math.round(percentOf(market.basePrice, FOOD_MARKET_RULES.rentPercent));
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

/** Cash the owner keeps in the till: enough for a full restock plus a couple of days' rent. */
export function workingReserve(market: FoodMarketState): number {
  return restockCost(market, FOOD_MARKET_RULES.maxStock) + dailyRent(market) * FOOD_MARKET_RULES.reserveDaysOfRent;
}

/**
 * How many customers come in on an average day at the market's current
 * price. Higher prices drive people away quickly: double the price, a
 * quarter of the customers.
 */
export function expectedCustomers(market: FoodMarketState, price = market.price): number {
  return FOOD_MARKET_RULES.baseCustomers * (market.basePrice / price) ** 2;
}

// --- one day of trading ---

export interface DaySales {
  customers: number;
  sold: number;
  /** Customers who wanted something after the shelves were empty. */
  turnedAway: number;
  /** Coins taken from sales, before rent. */
  takings: number;
}

/** One day of trading: customers buy what they can, then rent is paid from the till. */
export function tradeOneDay(market: FoodMarketState, random: () => number): { market: FoodMarketState; sales: DaySales } {
  const { moodMin, moodMax } = FOOD_MARKET_RULES;
  const mood = moodMin + random() * (moodMax - moodMin);
  const customers = Math.round(expectedCustomers(market) * mood);
  const sold = Math.min(customers, market.stock);
  const takings = sold * market.price;
  return {
    market: { ...market, stock: market.stock - sold, cash: market.cash + takings - dailyRent(market) },
    sales: { customers, sold, turnedAway: customers - sold, takings },
  };
}

// --- the owner's decision ---

export type MarketActionKind = 'restock' | 'lower-price' | 'raise-price' | 'carry-on';

export interface MarketAction {
  kind: MarketActionKind;
  /** Items bought for 'restock'; the new price for price changes; 0 otherwise. */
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
 */
export function scoreMarketActions(market: FoodMarketState, sales: DaySales): Record<MarketActionKind, number> {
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

  return { restock, 'lower-price': lowerPrice, 'raise-price': raisePrice, 'carry-on': carryOn };
}

/** The owner weighs their options and picks one, with a bit of chance. */
export function decideMarketAction(market: FoodMarketState, sales: DaySales, random: () => number): MarketAction {
  const scores = scoreMarketActions(market, sales);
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
 */
export function settleWithOwner(
  market: FoodMarketState,
  ownerBank: number,
): { market: FoodMarketState; ownerBank: number; transfer: number } {
  let transfer = 0;
  const spare = market.cash - workingReserve(market);
  if (spare > 0) transfer = spare;
  else if (market.cash < 0) transfer = -Math.min(-market.cash, Math.max(0, ownerBank));
  return { market: { ...market, cash: market.cash - transfer }, ownerBank: ownerBank + transfer, transfer };
}
