/**
 * Town statistics: the economic data for each town, worked out from the
 * world as it is (nothing is stored). The user's design (2026-12-06): every
 * stat we can think of is public, so people can see how each town is doing
 * and campaign on it. This is the data; townStatsPanel.ts shows it.
 */

import { townOfBuilding, type PersonState } from './people';
import type { WorldState } from './world';
import type { BusinessKind } from './foodMarketSimulation';
import { averageIncome, policiesOf } from './councilSimulation';
import { commercialValue } from './propertySimulation';
import { averageProfit } from './workSimulation';
import { buildingsInWorld } from '../world/worldMap';

/** Every kind of business, in the order the panel lists them. */
export const BUSINESS_KINDS: readonly BusinessKind[] = [
  'shop', 'farm', 'distributor', 'depot', 'bank', 'luxury', 'mine', 'factory', 'builder', 'media', 'vet', 'creatureStore', 'breeder', 'kennel', 'trainer', 'pit',
  'mill', 'workshop', 'clothing', 'brewery', 'tavern', 'barber', 'sawmill', 'joinery', 'furniture', 'papermill', 'press', 'newsstand', 'roaster', 'cafe',
];

/** The kinds that hold food: shops on the shelves, farms and warehouses and depots in store. */
export const STOCKED_KINDS = ['shop', 'farm', 'distributor', 'depot'] as const;
export type StockedKind = (typeof STOCKED_KINDS)[number];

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
  /** The share of savings held by the richest tenth of people, in percent. */
  topTenthSavingsShare: number;
  /** Businesses of every kind in the town. */
  businesses: number;
  /** How many of each kind. */
  businessesByKind: Record<BusinessKind, number>;
  /** Shops among them. */
  shops: number;
  /** Businesses that are wrecked and shut right now. */
  wrecked: number;
  /** Storefronts with nothing in them. */
  emptyStorefronts: number;
  /** Owners who run two or more of the town's businesses. */
  ownersWithSeveral: number;
  /** Food stock in each kind of food business (items). */
  stockByKind: Record<StockedKind, number>;
  /** Coins in people's accounts plus the businesses' tills. */
  moneyHeld: number;
  /** Food money waiting to be spent in the town today. */
  spendingPool: number;
  /** The average shop price, the average shop rent, and the average wage paid to workers in the town's businesses. */
  averageShopPrice: number;
  averageRent: number;
  averageWage: number;
  /** Earnings. Sums are over the businesses with a profit record (`earningBusinesses`). */
  earningBusinesses: number;
  losingBusinesses: number;
  profitPerDay: number;
  averageDailyProfit: number;
  /** Rent paid per day across all the town's businesses. */
  rentPerDay: number;
  /** What the buildings are worth, all together (see commercialValue in propertySimulation.ts). */
  valueOfBusinesses: number;
  /** Profit in a month (YIELD_DAYS) as a share of that value, in percent. Rent isn't a yield: over the same month it's always 100% of the value. */
  profitYieldPercent: number;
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
const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10);
/** Yields are over the same month the buildings are valued by (commercialValue: 30 days of rent). */
const YIELD_DAYS = 30;

/** The share of the savings held by the richest tenth, in percent. */
function topTenthShare(savingsAscending: readonly number[]): number {
  const total = savingsAscending.reduce((sum, s) => sum + s, 0);
  const top = Math.ceil(savingsAscending.length / 10);
  const topSum = savingsAscending.slice(savingsAscending.length - top).reduce((sum, s) => sum + s, 0);
  return pct(topSum, total);
}

const emptyKindCounts = (): Record<BusinessKind, number> => Object.fromEntries(BUSINESS_KINDS.map((k) => [k, 0])) as Record<BusinessKind, number>;
const emptyStock = (): Record<StockedKind, number> => ({ shop: 0, farm: 0, distributor: 0, depot: 0 });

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

  const businessesByKind = emptyKindCounts();
  const stockByKind = emptyStock();
  const ownerCounts = new Map<string, number>();
  for (const m of townMarkets) {
    businessesByKind[m.kind] += 1;
    if (m.kind in stockByKind) stockByKind[m.kind as StockedKind] += m.stock;
    ownerCounts.set(m.ownerId, (ownerCounts.get(m.ownerId) ?? 0) + 1);
  }

  const withRecord = townMarkets.filter((m) => m.profitHistory.length > 0);
  const profitPerDay = withRecord.reduce((sum, m) => sum + averageProfit(m), 0);
  const rentPerDay = townMarkets.reduce((sum, m) => sum + m.rent, 0);
  const valueOfBusinesses = townMarkets.reduce((sum, m) => sum + commercialValue(m.rent), 0);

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
    topTenthSavingsShare: topTenthShare(savings),
    businesses: townMarkets.length,
    businessesByKind,
    shops: businessesByKind.shop,
    wrecked: townMarkets.filter((m) => m.wrecked).length,
    emptyStorefronts: buildings.filter((b) => b.kind === 'storefront' && !used.has(b.id)).length,
    ownersWithSeveral: [...ownerCounts.values()].filter((n) => n >= 2).length,
    stockByKind,
    moneyHeld: people.reduce((sum, [, p]) => sum + p.bank, 0) + townMarkets.reduce((sum, m) => sum + m.cash, 0),
    spendingPool: world.spending[townId] ?? 0,
    averageShopPrice: Math.round(average(townMarkets.filter((m) => m.kind === 'shop').map((m) => m.price))),
    averageRent: Math.round(average(townMarkets.map((m) => m.rent))),
    averageWage: Math.round(average(workers.map((w) => w.wage))),
    earningBusinesses: withRecord.length,
    losingBusinesses: withRecord.filter((m) => averageProfit(m) < 0).length,
    profitPerDay,
    averageDailyProfit: withRecord.length === 0 ? 0 : Math.round(profitPerDay / withRecord.length),
    rentPerDay,
    valueOfBusinesses,
    profitYieldPercent: pct(profitPerDay * YIELD_DAYS, valueOfBusinesses),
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

/** The whole county: the towns' figures added up, with the averages and yields worked out over everyone. */
export interface CountyStats {
  towns: number;
  population: number;
  workers: number;
  jobless: number;
  shopOwners: number;
  gangMembers: number;
  officers: number;
  catchers: number;
  councillors: number;
  homeless: number;
  averageSavings: number;
  medianSavings: number;
  topTenthSavingsShare: number;
  businesses: number;
  businessesByKind: Record<BusinessKind, number>;
  shops: number;
  wrecked: number;
  emptyStorefronts: number;
  ownersWithSeveral: number;
  stockByKind: Record<StockedKind, number>;
  moneyHeld: number;
  spendingPool: number;
  earningBusinesses: number;
  losingBusinesses: number;
  profitPerDay: number;
  averageDailyProfit: number;
  rentPerDay: number;
  valueOfBusinesses: number;
  profitYieldPercent: number;
  gangs: number;
  councilTreasury: number;
  councilJobs: number;
  councilIncome: number;
  averageShopPrice: number;
  averageRent: number;
  averageWage: number;
}

/** The county's figures from every town's (pass `allTownStats` values). */
export function countyStats(world: WorldState, towns: readonly TownStats[]): CountyStats {
  const sum = (pick: (t: TownStats) => number) => towns.reduce((total, t) => total + pick(t), 0);
  const kinds = emptyKindCounts();
  const stock = emptyStock();
  for (const t of towns) {
    for (const k of BUSINESS_KINDS) kinds[k] += t.businessesByKind[k];
    for (const k of STOCKED_KINDS) stock[k] += t.stockByKind[k];
  }
  const marketList = Object.values(world.markets);
  const shopList = marketList.filter((m) => m.kind === 'shop');
  const savings = Object.values(world.people).map((p: PersonState) => p.bank).sort((a, b) => a - b);
  const median = savings.length === 0 ? 0 : savings[Math.floor((savings.length - 1) / 2)];
  const profitPerDay = sum((t) => t.profitPerDay);
  const earning = sum((t) => t.earningBusinesses);
  const value = sum((t) => t.valueOfBusinesses);
  const rentPerDay = sum((t) => t.rentPerDay);
  return {
    towns: towns.length,
    population: sum((t) => t.population),
    workers: sum((t) => t.workers),
    jobless: sum((t) => t.jobless),
    shopOwners: sum((t) => t.shopOwners),
    gangMembers: sum((t) => t.gangMembers),
    officers: sum((t) => t.officers),
    catchers: sum((t) => t.catchers),
    councillors: sum((t) => t.councillors),
    homeless: sum((t) => t.homeless),
    averageSavings: Math.round(average(savings)),
    medianSavings: median,
    topTenthSavingsShare: topTenthShare(savings),
    businesses: sum((t) => t.businesses),
    businessesByKind: kinds,
    shops: kinds.shop,
    wrecked: sum((t) => t.wrecked),
    emptyStorefronts: sum((t) => t.emptyStorefronts),
    ownersWithSeveral: sum((t) => t.ownersWithSeveral),
    stockByKind: stock,
    moneyHeld: sum((t) => t.moneyHeld),
    spendingPool: sum((t) => t.spendingPool),
    earningBusinesses: earning,
    losingBusinesses: sum((t) => t.losingBusinesses),
    profitPerDay,
    averageDailyProfit: earning === 0 ? 0 : Math.round(profitPerDay / earning),
    rentPerDay,
    valueOfBusinesses: value,
    profitYieldPercent: pct(profitPerDay * YIELD_DAYS, value),
    gangs: sum((t) => t.gangs),
    councilTreasury: sum((t) => t.councilTreasury),
    councilJobs: sum((t) => t.councilJobs),
    councilIncome: sum((t) => t.councilAverageIncome),
    averageShopPrice: Math.round(average(shopList.map((m) => m.price))),
    averageRent: Math.round(average(marketList.map((m) => m.rent))),
    averageWage: Math.round(average(marketList.flatMap((m) => m.workers).map((w) => w.wage))),
  };
}
