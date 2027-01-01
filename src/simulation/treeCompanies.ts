/**
 * Tree companies (the user, 2026-12-31): they cut wood for the sawmills and
 * paper mills every day, and clear land for whoever pays.
 *
 * - **What they are:** a business in a farm building that grows timber or
 *   pulpwood (`crop`), so the furniture and newspaper chains pay it for its
 *   wood like any link (see chainEngine.ts). It replants what it cuts there,
 *   so wood never runs out.
 * - **Clearing:** land is needed when a county's farms of some crop (or its
 *   mines) are all doing well and have work to share. Someone with savings
 *   picks a woodland lot by a farm town (see world/woodland.ts) and pays a
 *   tree company for every tree felled. Then builders put up a farm or mine.
 *   Both stages are one building site, with its `clearing`.
 * - **The land is the payer's.** They own the building, and may open the
 *   business on it themselves.
 * - **Two incomes:** clearing comes in bursts; wood sells every day.
 *
 * Pure functions, no Phaser code.
 */

import { countyOf, TOWNS } from '../world/worldMap';
import type { Crop, FoodMarketState } from './foodMarketSimulation';
import { isThriving, sharedWorkKeepsBusy } from './openingRules';
import { industryOf } from './industrySimulation';
import { townOfBuilding } from './people';
import { averageProfit } from './workSimulation';

// (The TREE_RULES settings are in config/economy.ts.)
import { TREE_RULES } from '../config/economy';
export { TREE_RULES };

/** What tree companies grow: wood for the sawmills, and for the paper mills. */
export const WOOD_CROPS: readonly Crop[] = ['timber', 'pulpwood'];

/** Whether a business is a tree company. */
export function isTreeCompany(market: Pick<FoodMarketState, 'kind' | 'crop'>): boolean {
  return market.kind === 'farm' && market.crop !== undefined && WOOD_CROPS.includes(market.crop);
}

/** The felling of a woodland lot, before the building on it starts. */
export interface Clearing {
  /** The tree company doing it; null while there's none free in the county. */
  companyId: string | null;
  trees: number;
  cut: number;
  /** What the landowner pays for each tree felled. */
  pricePerTree: number;
}

/** Whether a building site still has trees on it. */
export function beingCleared(site: { clearing?: Clearing }): boolean {
  return site.clearing !== undefined && site.clearing.cut < site.clearing.trees;
}

/** Trees a company's people can fell in a day: the owner and each worker (none while wrecked). */
export function fellingPace(company: FoodMarketState): number {
  return company.wrecked ? 0 : (company.workers.length + 1) * TREE_RULES.treesPerHand;
}

/** The county's tree company with the least felling booked (then by id), or null if it has none working. */
export function freestTreeCompany(county: string, markets: Readonly<Record<string, FoodMarketState>>, sites: Readonly<Record<string, { clearing?: Clearing }>>): FoodMarketState | null {
  const booked = (id: string) => Object.values(sites).reduce((sum, s) => sum + (s.clearing?.companyId === id ? s.clearing.trees - s.clearing.cut : 0), 0);
  return (
    Object.values(markets)
      .filter((m) => isTreeCompany(m) && !m.wrecked && countyOf(townOfBuilding(m.buildingId)) === county)
      .map((m) => ({ m, days: booked(m.id) / fellingPace(m) }))
      .sort((a, b) => a.days - b.days || a.m.id.localeCompare(b.m.id))[0]?.m ?? null
  );
}

/** What cleared land by a town would be used for: the business, what it grows, and what one like it makes a day. */
export interface LandUse {
  use: 'farm' | 'mine';
  crop?: Crop;
  profit: number;
}

/**
 * What new land by a farm town is needed for, or null if it isn't: a mine in a mining town, a farm in any other. The
 * county's mines of that material (or farms of one crop) must all be doing well, with enough work to share with one
 * more. Of the crops that would do, the one that pays best.
 */
export function landNeeded(townId: string, markets: Readonly<Record<string, FoodMarketState>>): LandUse | null {
  const county = countyOf(townId);
  const here = Object.values(markets).filter((m) => countyOf(townOfBuilding(m.buildingId)) === county);
  const needed = (rivals: FoodMarketState[]) => rivals.length > 0 && rivals.every(isThriving) && sharedWorkKeepsBusy(rivals);
  const profit = (rivals: FoodMarketState[]) => Math.floor(rivals.reduce((sum, m) => sum + averageProfit(m), 0) / rivals.length);
  if (TOWNS[townId].industry) {
    const material = industryOf(townId);
    const mines = here.filter((m) => m.kind === 'mine' && m.material === material);
    return needed(mines) ? { use: 'mine', profit: profit(mines) } : null;
  }
  const byCrop = new Map<Crop | undefined, FoodMarketState[]>();
  for (const m of here) if (m.kind === 'farm') byCrop.set(m.crop, [...(byCrop.get(m.crop) ?? []), m]);
  return (
    [...byCrop]
      .filter(([, farms]) => needed(farms))
      .map(([crop, farms]): LandUse => ({ use: 'farm', ...(crop ? { crop } : {}), profit: profit(farms) }))
      .sort((a, b) => b.profit - a.profit || (a.crop ?? '').localeCompare(b.crop ?? ''))[0] ?? null
  );
}
