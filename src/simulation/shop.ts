import { pickWeighted } from './random';

/**
 * A small shop run by an NPC. The simulation runs it one world day at a
 * time: customers come and buy, rent is paid, and the owner decides what to
 * do next based on how the day went.
 */
export interface ShopState {
  id: string;
  /** The NPC who runs the shop and makes its decisions. */
  ownerId: string;
  /** Coins. Can go below zero when the owner can't cover the rent. */
  money: number;
  /** Items on the shelves. */
  stock: number;
  /** Coins per item. */
  price: number;
}

/** What it costs the owner to buy one item for the shelves. */
export const WHOLESALE_COST = 3;
/** Paid at the end of every day, whatever happened. */
export const DAILY_RENT = 17;
export const MIN_PRICE = 4;
export const MAX_PRICE = 9;
/** How many items fit on the shelves. */
export const MAX_STOCK = 30;
/** How far into debt the supplier will let the owner go for stock. */
export const CREDIT_LIMIT = 60;
/** The most items the supplier sends on credit at once. */
export const EMERGENCY_ORDER = 8;
/** On an average day at the reference price, this many customers come in. */
export const BASE_CUSTOMERS = 10;
export const REFERENCE_PRICE = 5;
/** Each day's footfall is the expected number times a random factor in this range. */
const MOOD_MIN = 0.6;
const MOOD_MAX = 1.4;

export function createMartasShop(): ShopState {
  return { id: 'marta-shop', ownerId: 'marta', money: 40, stock: 12, price: 5 };
}

/**
 * How many customers come in on an average day at this price. Higher
 * prices drive people away quickly: double the price, a quarter of the
 * customers.
 */
export function expectedCustomers(price: number): number {
  return BASE_CUSTOMERS * (REFERENCE_PRICE / price) ** 2;
}

/** What happened during one day of trading. */
export interface DaySales {
  customers: number;
  sold: number;
  /** Customers who wanted something after the shelves were empty. */
  turnedAway: number;
  /** Coins taken from sales, before rent. */
  takings: number;
}

/** One day of trading: customers buy what they can, then rent is paid. */
export function tradeOneDay(shop: ShopState, random: () => number): { shop: ShopState; sales: DaySales } {
  const mood = MOOD_MIN + random() * (MOOD_MAX - MOOD_MIN);
  const customers = Math.round(expectedCustomers(shop.price) * mood);
  const sold = Math.min(customers, shop.stock);
  const takings = sold * shop.price;
  return {
    shop: { ...shop, stock: shop.stock - sold, money: shop.money + takings - DAILY_RENT },
    sales: { customers, sold, turnedAway: customers - sold, takings },
  };
}

export type ShopActionKind = 'restock' | 'lower-price' | 'raise-price' | 'carry-on';

export interface ShopAction {
  kind: ShopActionKind;
  /** Items bought for 'restock'; the new price for price changes; 0 otherwise. */
  amount: number;
}

/**
 * How many items the owner can buy. With cash to spare they keep a day's
 * rent aside and spend the rest. When money is tight, the supplier still
 * allows a small emergency order on credit, as long as the shop isn't more
 * than `CREDIT_LIMIT` in debt afterwards; without that, a shop with empty
 * shelves could never recover.
 */
export function affordableRestock(shop: ShopState): number {
  const room = MAX_STOCK - shop.stock;
  const withCash = Math.floor((shop.money - DAILY_RENT) / WHOLESALE_COST);
  const onCredit = Math.min(EMERGENCY_ORDER, Math.floor((shop.money + CREDIT_LIMIT) / WHOLESALE_COST));
  return Math.max(0, Math.min(room, Math.max(withCash, onCredit)));
}

/**
 * How appealing each option is to the owner after a day's trading. Higher
 * is more likely; 0 means it isn't considered. Exported so tests (and later
 * a debug view) can see why a choice was made.
 */
export function scoreShopActions(shop: ShopState, sales: DaySales): Record<ShopActionKind, number> {
  const expected = expectedCustomers(shop.price);
  const canRestock = affordableRestock(shop) >= 3;
  const soldOut = sales.turnedAway > 0;
  const slow = !soldOut && sales.sold < expected * 0.7;
  const broke = shop.money < DAILY_RENT;

  let restock = 0;
  if (canRestock) {
    if (shop.stock < expected) restock = 6; // Won't last tomorrow.
    else if (shop.stock < expected * 2) restock = 2;
  }

  let lowerPrice = 0;
  if (shop.price > MIN_PRICE && shop.stock > 0) {
    if (slow) lowerPrice += 3;
    if (shop.stock > sales.sold * 3) lowerPrice += 1; // Shelves full of things nobody buys.
  }

  let raisePrice = 0;
  if (shop.price < MAX_PRICE) {
    if (soldOut) raisePrice += 3;
    if (broke && shop.stock > 0) raisePrice += 3; // Squeeze more out of what's left.
  }

  const carryOn = shop.stock < expected && canRestock ? 0.5 : 2; // Empty shelves need dealing with.

  return { restock, 'lower-price': lowerPrice, 'raise-price': raisePrice, 'carry-on': carryOn };
}

/** The owner weighs their options and picks one, with a bit of chance. */
export function decideShopAction(shop: ShopState, sales: DaySales, random: () => number): ShopAction {
  const scores = scoreShopActions(shop, sales);
  const kind =
    pickWeighted(
      (Object.keys(scores) as ShopActionKind[]).map((item) => ({ item, weight: scores[item] })),
      random,
    ) ?? 'carry-on';
  switch (kind) {
    case 'restock':
      return { kind, amount: affordableRestock(shop) };
    case 'lower-price':
      return { kind, amount: shop.price - 1 };
    case 'raise-price':
      return { kind, amount: shop.price + 1 };
    case 'carry-on':
      return { kind, amount: 0 };
  }
}

export function applyShopAction(shop: ShopState, action: ShopAction): ShopState {
  switch (action.kind) {
    case 'restock':
      return { ...shop, stock: shop.stock + action.amount, money: shop.money - action.amount * WHOLESALE_COST };
    case 'lower-price':
    case 'raise-price':
      return { ...shop, price: action.amount };
    case 'carry-on':
      return shop;
  }
}
