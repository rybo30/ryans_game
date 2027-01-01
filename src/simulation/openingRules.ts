/**
 * Opening from the bottom up (the user's design, 2026-12-10): "people only open a new business if the supply chain can
 * allow it... Can't open a food store if the depot or distributor is bankrupt. So they'd have to buy a farm, then a
 * distributor, then a depot, then a food store." The same goes for every business with a supply chain.
 *
 * Each link needs a working supplier below it, in its area:
 *
 * - food: farm (needs nothing) → warehouse (a farm in its county) → depot (a warehouse in its county) →
 *   shop (a depot in its town, or a warehouse in its county, whose trucks reach it);
 * - goods: mine (needs nothing) → factory (a mine of its material in its county) → luxury store (a factory making its
 *   line in its county). A builder firm needs nothing below it (the user, 2026-12-10: builders must never be held up
 *   for bricks): with no quarry or brickworks in its county it keeps their share of each load, and lays anyway.
 *
 * A supplier is working while it isn't wrecked. And a business opens only where there's room for it: there is none of its kind in its area
 * yet, or every one there is thriving (earned money over the last week). A new one that hasn't run a week yet isn't
 * thriving, so a town waits to see how its newest business does before another of the kind opens beside it.
 *
 * The world's NPCs and the player follow the same rules. No Phaser code.
 */

import type { Material } from '../world/industry';
import { countyOf } from '../world/worldMap';
import { BANKRUPTCY_RULES } from './bankruptcy';
import { townOf } from './trucking';
import type { BusinessKind, FoodMarketState } from './foodMarketSimulation';
import { industryOf } from './industrySimulation';
import { chainOf, tillPrice } from './chainEngine';
import { wantsAt } from './spending';
import { STOREFRONT_INDUSTRIES, type ChainLinkRule } from '../config/economy';

/** The kinds that are links in a supply chain. */
export type ChainKind = ChainLinkRule['kind'];

/** The kinds of the storefront industries (clothing, taverns, coffee...), suppliers before the tills. Their farms aren't in storefronts. */
export const STOREFRONT_CHAIN_KINDS: readonly ChainKind[] = [
  ...STOREFRONT_INDUSTRIES.flatMap((i) => i.links.slice(0, -1).map((l) => l.kind)).filter((k) => k !== 'farm'),
  ...STOREFRONT_INDUSTRIES.map((i) => i.links[i.links.length - 1].kind),
];

/** The storefront industry a kind of business belongs to, with its place in the chain, or undefined. */
export function storefrontIndustryOf(kind: string) {
  if (kind === 'farm') return undefined;
  for (const industry of STOREFRONT_INDUSTRIES) {
    const at = industry.links.findIndex((l) => l.kind === kind);
    if (at >= 0) return { industry, at, link: industry.links[at] };
  }
  return undefined;
}

const CHAIN_KINDS: readonly string[] = ['farm', 'distributor', 'depot', 'shop', 'mine', 'factory', 'luxury', 'builder', ...STOREFRONT_CHAIN_KINDS];

export function isChainKind(kind: string): kind is ChainKind {
  return CHAIN_KINDS.includes(kind);
}

/** The business kind that opens in a building of this kind (warehouses hold distributors; storefronts hold shops and the rest). */
export function businessKindFor(buildingKind: string): BusinessKind | null {
  if (buildingKind === 'warehouse') return 'distributor';
  if (buildingKind === 'farm' || buildingKind === 'depot' || buildingKind === 'mine' || buildingKind === 'factory') return buildingKind;
  return null;
}

type Markets = Readonly<Record<string, FoodMarketState>>;

/**
 * A supplier others can count on: open and not wrecked. (2026-12-10: on the chain engine a supplier earns only when the
 * links above it sell, so one with no customers loses money without being broken. Judging it by a losing week locked
 * counties out for good: no builder could open without a thriving brickworks, and no brickworks could thrive without a
 * builder.)
 */
export function isWorking(market: FoodMarketState): boolean {
  return !market.wrecked;
}

/** A business doing well enough that another of its kind could open beside it: a week on record, and money made over it. */
export function isThriving(market: FoodMarketState): boolean {
  const days = BANKRUPTCY_RULES.losingDaysToClose;
  if (market.wrecked || market.profitHistory.length < days) return false;
  return market.profitHistory.slice(-days).reduce((sum, p) => sum + p, 0) > 0;
}

/** One link a business would need below it, and whether there's a working one. */
export interface SupplyNeed {
  /** The kind of supplier needed (for a shop, a depot; a warehouse in the county does too). */
  kind: ChainKind;
  /** Its material, for mines and factories. */
  material?: Material;
  /** Where it has to be: in the same town, or anywhere in the county. */
  area: 'town' | 'county';
  /** The working suppliers there. */
  working: FoodMarketState[];
}

const sameTown = (townId: string) => (m: FoodMarketState) => townOf(m) === townId;
const sameCounty = (townId: string) => (m: FoodMarketState) => countyOf(townOf(m)) === countyOf(townId);

/**
 * What a business of `kind` opening in `townId` needs below it, or null if it needs nothing (a farm, a mine, or a
 * kind with no supply chain). `material` is a luxury store's line; a factory's and a mine's come from their town.
 */
export function supplyNeed(kind: string, townId: string, markets: Markets, material?: Material): SupplyNeed | null {
  const all = Object.values(markets).filter(isWorking);
  const county = sameCounty(townId);
  switch (kind) {
    case 'distributor':
      return { kind: 'farm', area: 'county', working: all.filter((m) => m.kind === 'farm' && m.crop === undefined && county(m)) };
    case 'depot':
      return { kind: 'distributor', area: 'county', working: all.filter((m) => m.kind === 'distributor' && county(m)) };
    case 'shop':
      // A depot in its town; a warehouse in its county can deliver too.
      return {
        kind: 'depot',
        area: 'town',
        working: all.filter((m) => (m.kind === 'depot' && sameTown(townId)(m)) || (m.kind === 'distributor' && county(m))),
      };
    case 'factory': {
      const made = industryOf(townId);
      return { kind: 'mine', material: made, area: 'county', working: all.filter((m) => m.kind === 'mine' && m.material === made && county(m)) };
    }
    case 'luxury':
      return { kind: 'factory', material, area: 'county', working: all.filter((m) => m.kind === 'factory' && m.material === material && county(m)) };
    default: {
      // Clothing, taverns, coffee and the rest: the link below, straight from the industry's data (a farm must grow its crop).
      const place = storefrontIndustryOf(kind);
      if (!place || place.at === 0) return null;
      const below = place.industry.links[place.at - 1].kind;
      return { kind: below, area: 'county', working: all.filter((m) => m.kind === below && (below !== 'farm' || m.crop === place.industry.crop) && county(m)) };
    }
  }
}

/** Whether the link below is working, so a business of `kind` could get its supplies here. */
export function supplyReady(kind: string, townId: string, markets: Markets, material?: Material): boolean {
  const need = supplyNeed(kind, townId, markets, material);
  return need === null || need.working.length > 0;
}

/**
 * Whether there's room for one more business of `kind` here: none of its kind in its area yet, or every one there
 * thriving. The area: the town for shops, depots and luxury stores; the county for the rest (of the same material,
 * for mines and factories). Kinds with no supply chain always have room (their own rules decide).
 */
export function roomFor(kind: string, townId: string, markets: Markets, material?: Material): boolean {
  if (!isChainKind(kind)) return true;
  const byTown = kind === 'shop' || kind === 'depot' || kind === 'luxury' || storefrontIndustryOf(kind)?.link.area === 'town';
  const inArea = byTown ? sameTown(townId) : sameCounty(townId);
  const made = kind === 'mine' || kind === 'factory' ? industryOf(townId) : kind === 'luxury' ? material : undefined;
  const rivals = Object.values(markets).filter((m) => m.kind === kind && inArea(m) && (made === undefined || m.material === made));
  return rivals.every(isThriving) && sharedWorkKeepsBusy(rivals);
}

/**
 * Whether the work these businesses share would still keep one more busy (2026-12-10): split between them and a newcomer,
 * each would still have its owner's and a worker's worth (`BUSY_WORKERS_TO_SHARE` times the link's items per worker).
 * Without this, owners (who serve the first worker's worth themselves) open tiny businesses instead of taking jobs. Builders
 * staff for the work booked, not items, so they're always busy enough.
 */
export function sharedWorkKeepsBusy(rivals: readonly FoodMarketState[]): boolean {
  if (rivals.length === 0) return true;
  const link = chainOf(rivals[0])?.link;
  if (!link || rivals[0].kind === 'builder') return true;
  const handled = rivals.reduce((sum, m) => sum + (m.handled ?? 0), 0);
  return handled / (rivals.length + 1) >= BUSY_WORKERS_TO_SHARE * link.itemsPerWorker;
}

/**
 * Whether a town has more food shops than its customers keep busy (2026-12-23): sharing the work, none would have more than
 * its owner and a worker to keep.
 */
export function tooManyShops(townId: string, markets: Markets): boolean {
  const shops = Object.values(markets).filter((m) => m.kind === 'shop' && townOf(m) === townId);
  if (shops.length < 2) return false;
  const handled = shops.reduce((sum, m) => sum + (m.handled ?? 0), 0);
  return handled / shops.length < BUSY_WORKERS_TO_SHARE * chainOf(shops[0])!.link.itemsPerWorker;
}

/**
 * Whether a town's own people would spend enough to keep one more till of `kind` busy (2026-12-23): `savings` is what each of
 * them has. A town's first of a kind needs enough customers to keep its owner busy; any more, split between them all, enough for each
 * owner and a worker.
 */
export function customersFor(kind: ChainKind, townId: string, savings: readonly number[], markets: Markets, prices: Readonly<Record<string, number>> = {}): boolean {
  const place = storefrontIndustryOf(kind);
  if (!place || place.link.area !== 'town') return false;
  const price = tillPrice(place.industry, prices[place.industry.id]);
  const items = savings.reduce((sum, s) => sum + wantsAt(place.industry.id, s), 0) / price;
  const here = Object.values(markets).filter((m) => m.kind === kind && townOf(m) === townId).length;
  return items / (here + 1) >= (here === 0 ? 1 : BUSY_WORKERS_TO_SHARE) * place.link.itemsPerWorker;
}

/** The tills (cafés, taverns, barbers...) a town's own people would keep busy and that could open there today. */
export function missingTills(townId: string, savings: readonly number[], markets: Markets, prices?: Readonly<Record<string, number>>): ChainKind[] {
  return STOREFRONT_CHAIN_KINDS.filter((kind) => customersFor(kind, townId, savings, markets, prices) && canOpenHere(kind, townId, markets));
}

/**
 * What a struggling food shop could become (2026-12-23), in a town with too many: any of `missingTills`, or a supplier (a
 * roaster, a sawmill...) the county has room for. Empty if the town's shops are busy enough.
 */
export function tradesToChangeTo(townId: string, savings: readonly number[], markets: Markets, prices?: Readonly<Record<string, number>>): ChainKind[] {
  if (!tooManyShops(townId, markets)) return [];
  const suppliers = STOREFRONT_CHAIN_KINDS.filter((kind) => storefrontIndustryOf(kind)!.link.area === 'county' && canOpenHere(kind, townId, markets));
  return [...suppliers, ...missingTills(townId, savings, markets, prices)];
}

/** How many people's work (the owner's and workers') each business would need to keep before another opens beside it. */
export const BUSY_WORKERS_TO_SHARE = 2;

/** Both: a working supplier below, and room beside. */
export function canOpenHere(kind: string, townId: string, markets: Markets, material?: Material): boolean {
  return supplyReady(kind, townId, markets, material) && roomFor(kind, townId, markets, material);
}

/** The links others buy from: farms, warehouses, depots, mines and factories. */
const SUPPLIER_KINDS: readonly string[] = ['farm', 'distributor', 'depot', 'mine', 'factory', ...STOREFRONT_INDUSTRIES.flatMap((i) => i.links.slice(0, -1).map((l) => l.kind))];

/**
 * Whether this business is the last supplier of its kind in its area (2026-12-10): a depot, the last in its town; a farm
 * or warehouse, the last in its county; a mine or factory, the last of its material in its county. Such a link is kept
 * open through a losing week, so the chain above it isn't cut off; it still closes if it fails outright.
 */
export function isLastLink(market: FoodMarketState, markets: Markets): boolean {
  if (!SUPPLIER_KINDS.includes(market.kind)) return false;
  const town = townOf(market);
  const inArea = market.kind === 'depot' ? sameTown(town) : sameCounty(town);
  return !Object.values(markets).some(
    (m) => m.id !== market.id && m.kind === market.kind && inArea(m) && m.material === market.material && m.crop === market.crop && !m.wrecked,
  );
}
