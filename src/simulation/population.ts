/**
 * Population: fills a town's buildings with people and businesses, from
 * the world's seed. Every storefront becomes a food market with an owner
 * (who lives above it), every home gets a resident or two, and some
 * residents start with a job at a shop. Names and savings are random:
 * nobody is special, and everyone follows the same rules afterwards.
 *
 * Tin Street's cast (Marta, the Tin Street Crew, Officer Pike and the
 * job-seekers) is written by hand in people.ts. The other towns are
 * generated here.
 */

import { WORLD_BUILDINGS, type WorldBuilding } from '../world/worldMap';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { createPerson, townOfBuilding, type PersonState } from './people';
import { SeededRandom } from './random';
import { hire, WORK_RULES } from './workSimulation';

/** How a town's people and shops start out. Numbers are inclusive ranges. */
export interface TownProfile {
  /** Residents in each home. */
  residentsPerHome: readonly [number, number];
  /** A resident's savings, in coins. */
  savings: readonly [number, number];
  /** A shop owner's savings, in coins. */
  ownerSavings: readonly [number, number];
  /** The usual price of a shop's average product (its rent and costs follow from this). */
  basePrice: readonly [number, number];
  /** The chance, in percent, that a shop starts with a worker. */
  startsWithWorkerPercent: number;
  /** Storefronts left empty at the start (the last ones along the street), waiting for someone to open a business. */
  emptyStorefronts: number;
}

/** The generated towns and how well off each one is. */
export const TOWN_PROFILES: Readonly<Record<string, TownProfile>> = {
  // The richer uptown: dearer shops, people with savings, plenty of work.
  crestview: {
    residentsPerHome: [1, 2],
    savings: [150, 900],
    ownerSavings: [300, 1200],
    basePrice: [10, 14],
    startsWithWorkerPercent: 70,
    emptyStorefronts: 1,
  },
};

/** High Street shops Councillor Voss owns from the start: the two by the avenue. */
export const VOSS_SHOPS: readonly string[] = ['crestview/building-23-15', 'crestview/building-34-15'];

const FIRST_NAMES = [
  'Ada', 'Bram', 'Cora', 'Dell', 'Edda', 'Finn', 'Gus', 'Hattie', 'Ione', 'Jory', 'Kit', 'Lena', 'Milo', 'Nell',
  'Otto', 'Pearl', 'Quinn', 'Rosa', 'Sid', 'Tess', 'Ulla', 'Vic', 'Wes', 'Yara', 'Zeke', 'Bea', 'Cal', 'Dot',
  'Eli', 'Flo', 'Hal', 'Ira', 'June', 'Lew', 'Mae', 'Ned', 'Opal', 'Rex', 'Sal', 'Tom',
];
const SURNAMES = [
  'Farrow', 'Ashby', 'Brindle', 'Calloway', 'Dunmore', 'Elwood', 'Fenwick', 'Garrow', 'Hollis', 'Ingram',
  'Jessop', 'Kettle', 'Lark', 'Merriman', 'Norcott', 'Oakes', 'Pennell', 'Quarrie', 'Rudd', 'Stroud', 'Thorne',
  'Underhill', 'Vane', 'Whitlock', 'Yardley', 'Abbot', 'Blythe', 'Corbin', 'Dray', 'Ewart',
];

/**
 * Someone new: a random name nobody has (added to `usedNames`), an id from
 * it nobody has (added to `usedIds`), and random personality traits.
 */
export function inventPerson(
  roll: () => number,
  usedNames: Set<string>,
  usedIds: Set<string>,
  role: PersonState['role'],
  bank: number,
  homeId: string | null,
  townId: string,
): { id: string; person: PersonState } {
  let name = '';
  for (let tries = 0; tries < 50 && (!name || usedNames.has(name)); tries++) {
    name = `${FIRST_NAMES[Math.floor(roll() * FIRST_NAMES.length)]} ${SURNAMES[Math.floor(roll() * SURNAMES.length)]}`;
  }
  usedNames.add(name);
  const base = name.toLowerCase().replace(/\s+/g, '-');
  let id = base;
  for (let n = 2; usedIds.has(id); n++) id = `${base}-${n}`;
  usedIds.add(id);
  const trait = () => Math.round(roll() * 100) / 100;
  const traits = { ambition: trait(), ruthlessness: trait(), nerve: trait() };
  return { id, person: createPerson(name, role, bank, homeId, traits, townId) };
}

/** Everything generated for the towns. */
export interface Population {
  people: Record<string, PersonState>;
  markets: Record<string, FoodMarketState>;
}

/**
 * Generates the people and shops of every town in `TOWN_PROFILES`, adding
 * to the people who already exist (whose names and ids it won't reuse).
 * The same seed always gives the same towns. Councillor Voss, if he exists,
 * owns the shops in `VOSS_SHOPS`.
 */
export function populateTowns(seed: number, existing: Readonly<Record<string, PersonState>>): Population {
  // A separate stream from the simulation's, so the towns don't depend on how many days have run.
  const random = new SeededRandom((seed ^ 0x5eed1e55) >>> 0);
  const roll = () => random.next();
  const between = ([min, max]: readonly [number, number]) => min + Math.floor(roll() * (max - min + 1));
  const people: Record<string, PersonState> = {};
  const markets: Record<string, FoodMarketState> = {};
  const usedNames = new Set(Object.values(existing).map((p) => p.name));
  const usedIds = new Set(Object.keys(existing));

  const newPerson = (role: PersonState['role'], bank: number, homeId: string): string => {
    const { id, person } = inventPerson(roll, usedNames, usedIds, role, bank, homeId, townOfBuilding(homeId));
    people[id] = person;
    return id;
  };

  const voss = existing['councillor-voss'] ? 'councillor-voss' : null;
  const takenHomes = new Set(Object.values(existing).map((p) => p.homeId));

  for (const [townId, profile] of Object.entries(TOWN_PROFILES)) {
    const buildings = WORLD_BUILDINGS.filter((b) => b.townId === townId);
    const byDoor = (a: WorldBuilding, b: WorldBuilding) => a.door.y - b.door.y || a.door.x - b.door.x;

    // Homes first, so there are residents to hire.
    const residents: string[] = [];
    for (const home of buildings.filter((b) => b.kind === 'home').sort(byDoor)) {
      if (takenHomes.has(home.id)) continue;
      const count = between(profile.residentsPerHome);
      for (let i = 0; i < count; i++) residents.push(newPerson('unemployed', between(profile.savings), home.id));
    }

    const storefronts = buildings.filter((b) => b.kind === 'storefront').sort(byDoor);
    storefronts
      .slice(0, storefronts.length - profile.emptyStorefronts)
      .forEach((shop, i) => {
        const owner = voss && VOSS_SHOPS.includes(shop.id) ? voss : newPerson('shop-owner', between(profile.ownerSavings), shop.id);
        let market = createFoodMarket(`${townId}-shop-${i + 1}`, owner, between(profile.basePrice), shop.id);
        const free = residents.filter((id) => people[id].role === 'unemployed');
        if (free.length > 0 && roll() * 100 < profile.startsWithWorkerPercent) {
          const worker = free[Math.floor(roll() * free.length)];
          market = hire(market, worker, between([WORK_RULES.minimumWage, WORK_RULES.minimumWage + 2]), 1);
          people[worker] = { ...people[worker], role: 'worker' };
        }
        markets[market.id] = market;
      });
  }
  return { people, markets };
}
