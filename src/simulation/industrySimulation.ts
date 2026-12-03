/**
 * Mines and factories (the user's design, 2026-12-02): "the mining towns
 * mine the raw materials, sell those raw materials to manufacturers in
 * small suburbs, and those manufacturers produce goods that get sold to
 * luxury stores in other suburbs and in the city."
 *
 * Three lines, one per material (see world/industry.ts): every county has a
 * mining town and a factory for each, and every luxury store sells one line.
 *
 * - **A mine** is a business in a mine head (door 'm'), worked like a farm
 *   (see farmSimulation.ts): one miner per `tilesPerMiner` tiles of its
 *   town's quarry, the owner included, each digging `unitsPerMinerPerDay`
 *   units a day into a store of `storeDays` days. It hires miners while it
 *   sells what it digs and lets one go when it piles up, and takes on truck
 *   drivers to bring what the factories buy to them.
 * - **A factory** is a business in a factory (door 'k') that buys its
 *   material from the mines of its county (nearest first; the mines' trucks
 *   bring it), at `minePricePercent` of its own luxury price per unit. The
 *   owner and each maker turn a unit into a finished piece, up to
 *   `goodsPerMakerPerDay` a day each. It takes on a maker while material
 *   piles up faster than they can work it and the goods are selling, and
 *   lets one go when goods pile up or there's nothing to work. Its own
 *   drivers take the goods to the stores.
 * - **A luxury store** fills its shelves from its line's factories in its
 *   county (nearest first; the factory's trucks bring them, or nobody needs
 *   a truck in the factory's own town), paying `wholesalePercent` of its
 *   own price. When someone buys, the news says which piece it was.
 *
 * Each of them is a FoodMarketState (kinds 'mine', 'factory' and 'luxury',
 * with its `material`), so rent, wages, gangs, buyouts and closing work as
 * they do for shops. A factory's `materials` is the material it holds, its
 * `stock` its finished goods, and its `regulars` the pieces it made today.
 */

import { LUXURY_LINES, MATERIAL_NAMES, type LuxuryLine, type Material } from '../world/industry';
import { countyOf, TOWNS } from '../world/worldMap';
import { haul, payer, runLength, startTruckDay, townOf, type TruckDay } from './distributorSimulation';
import { createFoodMarket, dailyRent, type FoodMarketState } from './foodMarketSimulation';
import { luxuryPrice } from './luxurySimulation';
import type { MovingStaff, Worker } from './workSimulation';

export const MINE_RULES = {
  /** One person can work this many tiles of quarry. */
  tilesPerMiner: 10,
  /** Units of material one miner digs in a day: hard, slow work (the user's call, 2026-12-02, so wages are a real cost). */
  unitsPerMinerPerDay: 1,
  /** A mine's store holds this many days of its full dig. */
  storeDays: 3,
  /** What a factory pays a mine per unit: this share of the factory's own luxury price. */
  minePricePercent: 20,
} as const;

export const FACTORY_RULES = {
  /** Finished pieces the owner and each maker make in a day, a unit of material each. */
  goodsPerMakerPerDay: 1,
  /** The most makers a factory takes on. */
  maxMakers: 24,
  /** The most truck drivers a factory takes on. */
  maxDrivers: 2,
  /** A factory holds this many days of material, and this many days of finished goods, at its full pace. */
  materialDays: 3,
  goodsDays: 3,
  /** A factory with more than this many days of goods unsold lets a maker go. */
  overstockedDays: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** What a store pays a factory per piece: this share of the store's own price. */
  wholesalePercent: 50,
} as const;

/** What each luxury line's factories make (one is named in the news of each sale). */
export const GOODS: Readonly<Record<LuxuryLine, readonly string[]>> = {
  gold: ['a gold ring', 'a pocket watch'],
  silver: ['a set of silver cutlery', 'a silver candlestick'],
  gems: ['a gemstone necklace', 'a jewelled brooch'],
};

/** What each luxury line's stores, and each line's factories, are called. (A stone works makes bricks, by the load.) */
export const STORE_NAMES: Readonly<Record<LuxuryLine, string>> = { gold: 'jeweller', silver: 'silversmith', gems: 'gem dealer' };
export const FACTORY_NAMES: Readonly<Record<Material, string>> = { gold: 'goldsmith works', silver: 'silver works', gems: 'gem cutters', stone: 'brickworks' };

/** How a factory takes on and lets go its truck drivers (see workSimulation.ts). */
export const FACTORY_DRIVER_STAFF: MovingStaff = {
  maxStaff: FACTORY_RULES.maxDrivers,
  daysBetweenChanges: FACTORY_RULES.daysBetweenChanges,
  idleToLetGo: 2,
};

/** Whether a business id is a mine's or a factory's: "<town>-mine-<n>", "<town>-factory-<n>". */
export const isMineId = (marketId: string) => /-mine-\d+$/.test(marketId);
export const isFactoryId = (marketId: string) => /-factory-\d+$/.test(marketId);

/** The material a town's mines dig or its factory works, if any. */
export function industryOf(townId: string): Material | undefined {
  return TOWNS[townId]?.industry;
}

/** A new mine digging its town's material, with an empty store. */
export function createMine(id: string, ownerId: string, basePrice: number, buildingId: string, material: Material): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'mine'), stock: 0, material };
}

/** A new factory working its town's material, with nothing in. Its price is what its goods sell for in its own town. */
export function createFactory(id: string, ownerId: string, basePrice: number, buildingId: string, material: Material): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'factory'), price: luxuryPrice(basePrice), stock: 0, materials: 0, material };
}

/** A factory's makers: the workers who aren't its drivers. */
export function makersOf(factory: FoodMarketState): Worker[] {
  return factory.workers.filter((w) => w.duty !== 'driver');
}

/** Pieces a factory can make in a day: the owner and makers, a full day's work each (none while wrecked). */
export function factoryPace(factory: FoodMarketState): number {
  if (factory.wrecked) return 0;
  return FACTORY_RULES.goodsPerMakerPerDay * (makersOf(factory).length + 1);
}

/** The most material, and the most finished goods, a factory holds. */
export const materialStore = (factory: FoodMarketState) => FACTORY_RULES.materialDays * FACTORY_RULES.goodsPerMakerPerDay * (makersOf(factory).length + 1);
export const goodsStore = (factory: FoodMarketState) => FACTORY_RULES.goodsDays * FACTORY_RULES.goodsPerMakerPerDay * (makersOf(factory).length + 1);

/** What a factory pays a mine per unit of material. */
export function minePrice(factory: FoodMarketState): number {
  return (factory.price * MINE_RULES.minePricePercent) / 100;
}

/**
 * What a store pays a factory per piece: a share of the store's list price
 * (the luxury price in its town), whatever the store itself charges, so a
 * store cutting its price cuts its own margin, not the factory's.
 */
export function wholesalePrice(store: FoodMarketState): number {
  return (luxuryPrice(store.basePrice) * FACTORY_RULES.wholesalePercent) / 100;
}

/**
 * What a day of one more pair of hands brings a mine or factory: a
 * miner's dig at what the factories pay for it, or a maker's pieces at
 * what the stores pay, less the material in them. Prices are reckoned from
 * the business's own base price, as the luxury price there.
 */
export function workerEarns(business: FoodMarketState): number {
  const piece = luxuryPrice(business.basePrice);
  if (business.kind === 'mine') return (MINE_RULES.unitsPerMinerPerDay * piece * MINE_RULES.minePricePercent) / 100;
  return (FACTORY_RULES.goodsPerMakerPerDay * piece * (FACTORY_RULES.wholesalePercent - MINE_RULES.minePricePercent)) / 100;
}

/** A factory's day at the bench: as much of its material as its people can work, and its shelves hold, made into finished goods. */
export function make(factory: FoodMarketState): FoodMarketState {
  const made = Math.max(0, Math.min(factory.materials ?? 0, factoryPace(factory), goodsStore(factory) - factory.stock));
  return { ...factory, stock: factory.stock + made, materials: (factory.materials ?? 0) - made, regulars: made };
}

/** Whether a factory wants another maker: after today's work, material is left for a whole maker's day, and its goods are selling. */
export function wantsMaker(factory: FoodMarketState): boolean {
  if (makersOf(factory).length >= FACTORY_RULES.maxMakers) return false;
  return (factory.materials ?? 0) >= FACTORY_RULES.goodsPerMakerPerDay && !goodsPilingUp(factory);
}

/** Whether a factory's goods are piling up: over `overstockedDays` of its full pace unsold. */
export function goodsPilingUp(factory: FoodMarketState): boolean {
  return factory.stock > FACTORY_RULES.overstockedDays * factoryPace(factory);
}

/**
 * Whether a factory has a maker too many: its goods pile up, or it ran out
 * of material with a maker's day of work or more to spare. Only once its
 * last hire has had time to settle in.
 */
export function makerTooMany(factory: FoodMarketState, day: number): boolean {
  if (makersOf(factory).length === 0) return false;
  const idle = (factory.materials ?? 0) === 0 && factory.regulars <= factoryPace(factory) - FACTORY_RULES.goodsPerMakerPerDay;
  if (!goodsPilingUp(factory) && !idle) return false;
  const lastHire = Math.max(...factory.workers.map((w) => w.hiredDay));
  return day - lastHire >= FACTORY_RULES.daysBetweenChanges;
}

/** Mines, factories and stores as the day goes, with the trucks of the mines and factories. */
export interface IndustryChain {
  mines: Record<string, FoodMarketState>;
  factories: Record<string, FoodMarketState>;
  trucks: Record<string, TruckDay>;
}

/**
 * Brings `wanted` units from sellers (mines or factories of one material
 * in a county, nearest first, then the fullest) to `town`, on each
 * seller's own trucks; sellers in that same town need none. Pays each at
 * `price` per unit. Returns how many came, what each seller was paid, the
 * sellers after, and their trucks.
 */
function bringIn(
  sellers: Record<string, FoodMarketState>,
  trucks: Record<string, TruckDay>,
  town: string,
  wanted: number,
  price: number,
): { got: number; paid: Record<string, number>; spent: number; sellers: Record<string, FoodMarketState>; trucks: Record<string, TruckDay> } {
  const after = { ...sellers };
  const truckDays = { ...trucks };
  const paid: Record<string, number> = {};
  const pay = payer(price);
  let left = wanted;
  let got = 0;
  let spent = 0;
  const nearest = Object.values(sellers)
    .filter((s) => s.stock > 0 && !s.wrecked)
    .map((s) => ({ s, length: townOf(s) === town ? 0 : runLength(town, townOf(s)) }))
    .sort((a, b) => a.length - b.length || b.s.stock - a.s.stock || a.s.id.localeCompare(b.s.id));
  for (const { s, length } of nearest) {
    if (left <= 0) break;
    let carried: number;
    if (length === 0) carried = Math.min(s.stock, left);
    else {
      const hauled = haul(truckDays[s.id] ?? startTruckDay(s), `to:${town}`, length, Math.min(s.stock, left));
      truckDays[s.id] = hauled.trucks;
      carried = hauled.carried;
    }
    if (carried === 0) continue;
    left -= carried;
    got += carried;
    const coins = pay(carried);
    paid[s.id] = (paid[s.id] ?? 0) + coins;
    spent += coins;
    after[s.id] = { ...s, stock: s.stock - carried };
  }
  return { got, paid, spent, sellers: after, trucks: truckDays };
}

/** The businesses of a line in a county, by id. */
function ofLine(businesses: Record<string, FoodMarketState>, material: Material | undefined, county: string): Record<string, FoodMarketState> {
  return Object.fromEntries(Object.entries(businesses).filter(([, b]) => b.material === material && countyOf(townOf(b)) === county));
}

/**
 * A factory fills its store of material from its county's mines of its
 * material, as far as it has the money (the till, then the owner's
 * savings, `ownerBank`) and the mines' trucks have the road. Returns the
 * chain after, the factory after, what each mine was paid and what it spent.
 */
export function supplyFactory(
  factory: FoodMarketState,
  chain: IndustryChain,
  ownerBank = 0,
): { chain: IndustryChain; factory: FoodMarketState; paid: Record<string, number>; spent: number } {
  const price = minePrice(factory);
  const room = materialStore(factory) - (factory.materials ?? 0);
  const affordable = price <= 0 ? 0 : Math.max(0, Math.floor((factory.cash + Math.max(0, ownerBank) - dailyRent(factory)) / price));
  const wanted = factory.wrecked ? 0 : Math.min(room, affordable);
  if (wanted <= 0) return { chain, factory, paid: {}, spent: 0 };
  const town = townOf(factory);
  const brought = bringIn(ofLine(chain.mines, factory.material, countyOf(town)), chain.trucks, town, wanted, price);
  return {
    chain: { ...chain, mines: { ...chain.mines, ...brought.sellers }, trucks: brought.trucks },
    factory: { ...factory, materials: (factory.materials ?? 0) + brought.got, cash: factory.cash - brought.spent },
    paid: brought.paid,
    spent: brought.spent,
  };
}

/**
 * A luxury store fills its shelves (up to `shelf`) from its county's
 * factories of its line, as far as it has the money (the till, then the
 * owner's savings) and the factories' trucks have the road. Returns the
 * chain after, the store after, what each factory was paid and what it spent.
 */
export function restockStore(
  store: FoodMarketState,
  shelf: number,
  chain: IndustryChain,
  ownerBank = 0,
): { chain: IndustryChain; store: FoodMarketState; paid: Record<string, number>; spent: number } {
  const price = wholesalePrice(store);
  const affordable = price <= 0 ? 0 : Math.max(0, Math.floor((store.cash + Math.max(0, ownerBank) - dailyRent(store)) / price));
  const wanted = store.wrecked || !store.material ? 0 : Math.min(shelf - store.stock, affordable);
  if (wanted <= 0) return { chain, store, paid: {}, spent: 0 };
  const town = townOf(store);
  const brought = bringIn(ofLine(chain.factories, store.material, countyOf(town)), chain.trucks, town, wanted, price);
  return {
    chain: { ...chain, factories: { ...chain.factories, ...brought.sellers }, trucks: brought.trucks },
    store: { ...store, stock: store.stock + brought.got, cash: store.cash - brought.spent },
    paid: brought.paid,
    spent: brought.spent,
  };
}

/**
 * The line a new luxury store in a town takes up: the luxury line its
 * county has the fewest stores of (the first, on a tie). `stores` are the
 * luxury stores there already.
 */
export function lineFor(townId: string, stores: readonly FoodMarketState[]): LuxuryLine {
  const county = countyOf(townId);
  const count = (m: Material) => stores.filter((s) => s.material === m && countyOf(townOf(s)) === county).length;
  return [...LUXURY_LINES].sort((a, b) => count(a) - count(b) || LUXURY_LINES.indexOf(a) - LUXURY_LINES.indexOf(b))[0];
}

/** Businesses with every luxury store given a line: any without one takes the line its county has fewest stores of (in id order). */
export function withLines(markets: Record<string, FoodMarketState>): Record<string, FoodMarketState> {
  const after = { ...markets };
  for (const id of Object.keys(after).sort()) {
    if (after[id].kind !== 'luxury' || after[id].material) continue;
    const stores = Object.values(after).filter((m) => m.kind === 'luxury' && m.material);
    after[id] = { ...after[id], material: lineFor(townOf(after[id]), stores) };
  }
  return after;
}

/** "gold", "silver" or "gemstones", for news. */
export function materialName(material: Material | undefined): string {
  return material ? MATERIAL_NAMES[material] : 'materials';
}
