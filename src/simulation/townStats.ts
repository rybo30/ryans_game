/**
 * Town statistics: the economic data for each town, worked out from the
 * world as it is (nothing is stored). The user's design (2026-12-06): every
 * stat we can think of is public, so people can see how each town is doing
 * and campaign on it. This is the data; showing it to the player is a
 * later step.
 */

import { townOfBuilding } from './people';
import type { WorldState } from './world';
import { averageIncome, policiesOf } from './councilSimulation';
import { buildingsInWorld } from '../world/worldMap';

export interface TownStats {
  townId: string;
  /** Everyone who lives in the town (the player included). */
  population: number;
  /** People by role. */
  workers: number;
  jobless: number;
  shopOwners: number;
  gangMembers: number;
  officers: number;
  catchers: number;
  councillors: number;
  /** People with no home. */
  homeless: number;
  /** Savings: the average and the median, in coins. */
  averageSavings: number;
  medianSavings: number;
  /** Businesses of every kind in the town. */
  businesses: number;
  /** Shops among them. */
  shops: number;
  /** Businesses that are wrecked and shut right now. */
  wrecked: number;
  /** Storefronts with nothing in them. */
  emptyStorefronts: number;
  /** The average shop price, the average shop rent, and the average wage paid to workers in the town's businesses. */
  averageShopPrice: number;
  averageRent: number;
  averageWage: number;
  /** Gangs based in the town. */
  gangs: number;
  /** The council's treasury, its public jobs, and its average daily income (sales tax, rent and payments). */
  councilTreasury: number;
  councilJobs: number;
  councilAverageIncome: number;
  /** The policies the council has set (see councilSimulation.ts). */
  policies: ReturnType<typeof policiesOf>;
  /** The mayor and councillors from the last election, if there's been one. */
  mayor: string | null;
  councillorIds: string[];
}

const average = (xs: readonly number[]) => (xs.length === 0 ? 0 : xs.reduce((sum, x) => sum + x, 0) / xs.length);

/** One town's statistics. */
export function townStats(world: WorldState, townId: string): TownStats {
  const people = Object.entries(world.people).filter(([, p]) => p.townId === townId);
  const count = (role: string) => people.filter(([, p]) => p.role === role).length;
  const savings = people.map(([, p]) => p.bank).sort((a, b) => a - b);
  const median = savings.length === 0 ? 0 : savings[Math.floor((savings.length - 1) / 2)];

  const built = world.built ?? {};
  const buildings = buildingsInWorld(townId, built);
  const townMarkets = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === townId);
  const used = new Set(Object.values(world.markets).map((m) => m.buildingId));
  const workers = townMarkets.flatMap((m) => m.workers);
  const council = world.councils[townId];

  return {
    townId,
    population: people.length,
    workers: count('worker'),
    jobless: count('unemployed'),
    shopOwners: count('shop-owner'),
    gangMembers: count('gang-member'),
    officers: count('officer'),
    catchers: count('catcher'),
    councillors: count('politician'),
    homeless: people.filter(([, p]) => p.homeless).length,
    averageSavings: Math.round(average(savings)),
    medianSavings: median,
    businesses: townMarkets.length,
    shops: townMarkets.filter((m) => m.kind === 'shop').length,
    wrecked: townMarkets.filter((m) => m.wrecked).length,
    emptyStorefronts: buildings.filter((b) => b.kind === 'storefront' && !used.has(b.id)).length,
    averageShopPrice: Math.round(average(townMarkets.filter((m) => m.kind === 'shop').map((m) => m.price))),
    averageRent: Math.round(average(townMarkets.map((m) => m.rent))),
    averageWage: Math.round(average(workers.map((w) => w.wage))),
    gangs: Object.values(world.gangs).filter((g) => g.homeId !== null && townOfBuilding(g.homeId) === townId).length,
    councilTreasury: council?.treasury ?? 0,
    councilJobs: council?.staff.length ?? 0,
    councilAverageIncome: Math.round(averageIncome(council ?? { treasury: 0, staff: [], income: [] })),
    policies: policiesOf(council),
    mayor: council?.mayor ?? null,
    councillorIds: council?.councillors ?? [],
  };
}

/** Every town's statistics, by town id. */
export function allTownStats(world: WorldState): Record<string, TownStats> {
  return Object.fromEntries(world.towns.map((townId) => [townId, townStats(world, townId)]));
}
