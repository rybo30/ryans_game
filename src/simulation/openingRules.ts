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
 *   line in its county) or builder firm (a brickworks in its county).
 *
 * A supplier is working while it isn't wrecked and hasn't had a losing week (see bankruptcy.ts); a new one, still
 * finding its feet, counts. And a business opens only where there's room for it: there is none of its kind in its area
 * yet, or every one there is thriving (earned money over the last week). A new one that hasn't run a week yet isn't
 * thriving, so a town waits to see how its newest business does before another of the kind opens beside it.
 *
 * The world's NPCs and the player follow the same rules. No Phaser code.
 */

import { BUILDING_LINE, type Material } from '../world/industry';
import { countyOf } from '../world/worldMap';
import { BANKRUPTCY_RULES, hasLosingWeek } from './bankruptcy';
import { townOf } from './distributorSimulation';
import type { BusinessKind, FoodMarketState } from './foodMarketSimulation';
import { industryOf } from './industrySimulation';

/** The kinds that are links in a supply chain. */
export type ChainKind = 'farm' | 'distributor' | 'depot' | 'shop' | 'mine' | 'factory' | 'luxury' | 'builder';

const CHAIN_KINDS: readonly string[] = ['farm', 'distributor', 'depot', 'shop', 'mine', 'factory', 'luxury', 'builder'];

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

/** A supplier others can count on: not wrecked, and not in a losing week. */
export function isWorking(market: FoodMarketState): boolean {
  return !market.wrecked && !hasLosingWeek(market);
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
      return { kind: 'farm', area: 'county', working: all.filter((m) => m.kind === 'farm' && county(m)) };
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
    case 'builder':
      return { kind: 'factory', material: BUILDING_LINE, area: 'county', working: all.filter((m) => m.kind === 'factory' && m.material === BUILDING_LINE && county(m)) };
    default:
      return null;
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
  const byTown = kind === 'shop' || kind === 'depot' || kind === 'luxury';
  const inArea = byTown ? sameTown(townId) : sameCounty(townId);
  const made = kind === 'mine' || kind === 'factory' ? industryOf(townId) : kind === 'luxury' ? material : undefined;
  const rivals = Object.values(markets).filter((m) => m.kind === kind && inArea(m) && (made === undefined || m.material === made));
  return rivals.every(isThriving);
}

/** Both: a working supplier below, and room beside. */
export function canOpenHere(kind: string, townId: string, markets: Markets, material?: Material): boolean {
  return supplyReady(kind, townId, markets, material) && roomFor(kind, townId, markets, material);
}

/** The links others buy from: farms, warehouses, depots, mines and factories. */
const SUPPLIER_KINDS: readonly string[] = ['farm', 'distributor', 'depot', 'mine', 'factory'];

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
    (m) => m.id !== market.id && m.kind === market.kind && inArea(m) && m.material === market.material && !m.wrecked,
  );
}
