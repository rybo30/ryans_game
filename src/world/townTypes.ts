/**
 * Town types: rural, suburban and urban. Each town file says which it is,
 * and the type sets two things:
 *
 * - the rules the town's map must follow (how many buildings, how much
 *   farmland), which the tests check like the storefront rule;
 * - a default profile (how its people and businesses start out), which a
 *   town only overrides where it's special.
 *
 * Rural towns are a few buildings ringed by fields: the farms that feed
 * everyone else. Suburbs are bigger, with a little farmland (homesteads).
 * Cities are dense, with no farmland at all, and live on food from outside.
 */

import { findBuildings } from './buildings';
import { TOWN_BASE_PRICES } from '../config/economy';

export type TownType = 'rural' | 'suburban' | 'urban';

/** The map character for farmland. */
export const FARMLAND_CHAR = 'f';

/** The map character for quarry: a mining town's broken rock, where a farm town has its fields. */
export const QUARRY_CHAR = 'q';

/** What a town of each type must look like. */
export const TOWN_TYPE_RULES: Readonly<
  Record<TownType, { minBuildings: number; maxBuildings: number; farmland: 'all-around' | 'some' | 'none'; farms: readonly [number, number]; warehouses: readonly [number, number]; depots: readonly [number, number] }>
> = {
  rural: { minBuildings: 1, maxBuildings: 9, farmland: 'all-around', farms: [1, 3], warehouses: [0, 0], depots: [0, 0] },
  suburban: { minBuildings: 10, maxBuildings: 99, farmland: 'some', farms: [1, 2], warehouses: [1, 2], depots: [0, 0] },
  urban: { minBuildings: 100, maxBuildings: Infinity, farmland: 'none', farms: [0, 0], warehouses: [0, 0], depots: [1, Infinity] },
};

export const FARMLAND_RULES = {
  /** A rural town is at least this much farmland (percent of its tiles). A suburb has less. */
  ruralMinPercent: 25,
} as const;

/** How a town's people and businesses start out. Ranges are inclusive. */
export interface TownProfile {
  /** People living in each ordinary home. */
  residentsPerHome: readonly [number, number];
  /** An ordinary resident's savings, in coins. */
  savings: readonly [number, number];
  /** A shop owner's savings, in coins. */
  ownerSavings: readonly [number, number];
  /** The usual price of a shop's average product (its rent and costs follow from it). New shops use this too. */
  basePrice: readonly [number, number];
  /** The chance, in percent, that a shop starts with a worker. */
  startsWithWorkerPercent: number;
  /** Storefronts left empty at the start (the last ones along the street), waiting for someone to open a business. */
  emptyStorefronts: number;
  /** Of those empty storefronts, how many open at the start as fighting pits instead (the first ones along the street). None unless a town says so. */
  startingPits?: number;
  /** Gangs already working the town at the start. */
  startingGangs: number;
  /** Members in each starting gang. */
  membersPerStartingGang: number;
}

/** How a town of each type starts out, unless its file says otherwise. */
export const DEFAULT_PROFILES: Readonly<Record<TownType, TownProfile>> = {
  // Farming folk: modest savings, cheap food, no gang to speak of.
  rural: {
    residentsPerHome: [2, 4],
    savings: [0, 80],
    ownerSavings: [50, 250],
    basePrice: TOWN_BASE_PRICES.rural,
    startsWithWorkerPercent: 30,
    emptyStorefronts: 0,
    startingGangs: 0,
    membersPerStartingGang: 3,
  },
  // Comfortable: some savings, plenty of work, quiet streets.
  suburban: {
    residentsPerHome: [1, 3],
    savings: [50, 400],
    ownerSavings: [150, 700],
    basePrice: TOWN_BASE_PRICES.suburban,
    startsWithWorkerPercent: 50,
    emptyStorefronts: 0,
    startingGangs: 0,
    membersPerStartingGang: 3,
  },
  // Crowded and unequal: rich owners, poor tenants, dearer food, a gang already at work.
  urban: {
    residentsPerHome: [2, 4],
    savings: [0, 300],
    ownerSavings: [200, 1500],
    basePrice: TOWN_BASE_PRICES.urban,
    startsWithWorkerPercent: 60,
    emptyStorefronts: 1,
    startingGangs: 1,
    membersPerStartingGang: 3,
  },
};

/** A town's profile: its type's defaults, with whatever the town changes. */
export function townProfile(type: TownType, changes: Partial<TownProfile> = {}): TownProfile {
  return { ...DEFAULT_PROFILES[type], ...changes };
}

/** The type a town with this many buildings has to be. */
export function typeForBuildings(count: number): TownType {
  const types = Object.keys(TOWN_TYPE_RULES) as TownType[];
  return types.find((t) => count >= TOWN_TYPE_RULES[t].minBuildings && count <= TOWN_TYPE_RULES[t].maxBuildings) ?? 'rural';
}

/**
 * Everything wrong with a town's map for its type, as readable messages
 * (none if it follows the rules).
 */
export function townTypeProblems(name: string, type: TownType, rows: readonly string[]): string[] {
  const rules = TOWN_TYPE_RULES[type];
  const problems: string[] = [];
  const buildings = findBuildings(rows);
  const count = buildings.length;
  if (count < rules.minBuildings || count > rules.maxBuildings) {
    const range = rules.maxBuildings === Infinity ? `${rules.minBuildings} or more` : `${rules.minBuildings} to ${rules.maxBuildings}`;
    problems.push(`${name} is ${type}, so it needs ${range} buildings, but has ${count} (that makes it ${typeForBuildings(count)}).`);
  }

  // Mines (door 'm'): a mining town is a farm town whose barns are mine heads
  // and whose fields are quarry, so for the rules its mines count as its farms
  // and its quarry as its fields. It has no farms or farmland of its own.
  const mines = buildings.filter((b) => b.kind === 'mine').length;
  const quarry = rows.join('').split(QUARRY_CHAR).length - 1;
  const farmsOnly = buildings.filter((b) => b.kind === 'farm').length;
  const mining = mines > 0;
  if (mining && type !== 'rural') problems.push(`${name} is ${type}, so it can't have mines (door 'm'); only farm towns become mining towns.`);
  if (mining && farmsOnly > 0) problems.push(`${name} has mines, so it's a mining town and can't have farms too.`);
  if (!mining && quarry > 0) problems.push(`${name} has quarry ('${QUARRY_CHAR}') but no mine.`);
  if (mining && rows.some((r) => r.includes(FARMLAND_CHAR))) problems.push(`${name} is a mining town, so its fields are quarry ('${QUARRY_CHAR}'), not farmland.`);
  // Factories (door 'k') make fine goods: at most one, in a suburb.
  const factories = buildings.filter((b) => b.kind === 'factory').length;
  if (factories > (type === 'suburban' ? 1 : 0)) problems.push(`${name} is ${type}, so it can have ${type === 'suburban' ? 'at most one factory' : 'no factory'} (door 'k'), but has ${factories}.`);

  // Farms (barns, door 'b') work the fields: farm towns and suburbs have some, cities none.
  const farms = farmsOnly + mines;
  const [fewestFarms, mostFarms] = rules.farms;
  if (farms < fewestFarms || farms > mostFarms) {
    const range = fewestFarms === mostFarms ? `${fewestFarms}` : `${fewestFarms} to ${mostFarms}`;
    problems.push(`${name} is ${type}, so it needs ${range} farms (buildings with a barn door, 'b'), but has ${farms}.`);
  }

  // Warehouses (door 'w') move food from the farms to the shops: one or two in every suburb, none elsewhere (yet).
  const warehouses = buildings.filter((b) => b.kind === 'warehouse').length;
  const [fewestWarehouses, mostWarehouses] = rules.warehouses;
  if (warehouses < fewestWarehouses || warehouses > mostWarehouses) {
    const range = fewestWarehouses === mostWarehouses ? `${fewestWarehouses}` : `${fewestWarehouses} to ${mostWarehouses}`;
    problems.push(`${name} is ${type}, so it needs ${range} warehouses (buildings with a warehouse door, 'w'), but has ${warehouses}.`);
  }

  // Depots (door 'd') take in the trucks and supply the shops around them: a city has them on its blocks, other towns none.
  const depots = buildings.filter((b) => b.kind === 'depot').length;
  const [fewestDepots, mostDepots] = rules.depots;
  if (depots < fewestDepots || depots > mostDepots) {
    const range = mostDepots === Infinity ? `at least ${fewestDepots}` : `${fewestDepots}`;
    problems.push(`${name} is ${type}, so it needs ${range} depots (buildings with a depot door, 'd'), but has ${depots}.`);
  }

  const fields: { x: number; y: number }[] = [];
  const fieldChar = mining ? QUARRY_CHAR : FARMLAND_CHAR;
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === fieldChar && fields.push({ x, y })));
  const tiles = rows.length * (rows[0]?.length ?? 0);
  const percent = tiles === 0 ? 0 : (fields.length * 100) / tiles;
  const shown = `${Math.round(percent)}%`;

  if (rules.farmland === 'none' && fields.length > 0) {
    problems.push(`${name} is urban, so it can't have farmland, but has ${fields.length} tiles of it (first at (${fields[0].x}, ${fields[0].y})).`);
  }
  if (rules.farmland === 'some') {
    if (fields.length === 0) problems.push(`${name} is suburban, so it needs some farmland ('${FARMLAND_CHAR}'), but has none.`);
    if (percent >= FARMLAND_RULES.ruralMinPercent) {
      problems.push(`${name} is suburban, so its farmland must be under ${FARMLAND_RULES.ruralMinPercent}% of the town, but it's ${shown}.`);
    }
  }
  if (rules.farmland === 'all-around') {
    if (percent < FARMLAND_RULES.ruralMinPercent) {
      problems.push(`${name} is rural, so at least ${FARMLAND_RULES.ruralMinPercent}% of it must be farmland ('${FARMLAND_CHAR}'), but only ${shown} is.`);
    }
    if (buildings.length > 0) {
      const left = Math.min(...buildings.map((b) => b.x));
      const right = Math.max(...buildings.map((b) => b.x + b.width - 1));
      const top = Math.min(...buildings.map((b) => b.y));
      const bottom = Math.max(...buildings.map((b) => b.y + b.height - 1));
      const sides: [string, (f: { x: number; y: number }) => boolean][] = [
        ['north of', (f) => f.y < top],
        ['south of', (f) => f.y > bottom],
        ['west of', (f) => f.x < left],
        ['east of', (f) => f.x > right],
      ];
      for (const [side, test] of sides) {
        if (!fields.some(test)) problems.push(`${name} is rural, so farmland must surround it, but there's none ${side} its buildings.`);
      }
    }
  }
  return problems;
}
