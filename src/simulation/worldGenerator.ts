/**
 * The world generator: fills every town with people, businesses, police, a
 * council and gangs, from the town's own profile (its file in
 * src/world/towns/) and a few rules that hold everywhere. Every town is
 * generated the same way, so one town or a thousand work alike.
 *
 * A story seed (see storySeeds.ts) can give some of the people, shops and
 * gangs the generator creates a hand-written identity: a name, traits,
 * savings, a particular home. It never adds people or rules of its own,
 * so the world works the same with or without it.
 */

import { buildingById, buildingsIn, TOWNS, gateOf, type WorldBuilding } from '../world/worldMap';
import { newGangName } from './careerSimulation';
import { createDepot } from './depotSimulation';
import { middlemanPrice } from './businessSimulation';
import { createDistributor } from './distributorSimulation';
import { createFarm, withCrops } from './farmSimulation';
import { isTreeCompany } from './treeCompanies';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { newRacket, type GangState } from './gangSimulation';
import { createPit, houseStable } from './pitSimulation';
import { JUSTICE_RULES } from './justiceSimulation';
import type { PersonState, Role, Traits } from './people';
import { inventPerson } from './population';
import type { OfficerState } from './policeSimulation';
import { POLITICS_RULES, type PoliticianState } from './politicsSimulation';
import { SeededRandom } from './random';
import { hire, WORK_RULES } from './workSimulation';
import { MONEY, STARTING_SAVINGS } from '../config/economy';
import { LUXURY_RULES, luxuryPrice } from './luxurySimulation';
import { createFactory, createMine, withLines } from './industrySimulation';

/** Rules for every town's institutions. */
export const GENERATION_RULES = {
  /** One police officer for every this many buildings (rounded up, so every town has at least one). */
  buildingsPerOfficer: 20,
  /** One council seat for every this many buildings (rounded down, so small towns have none). */
  buildingsPerCouncilSeat: 12,
  /** Councillors between them own this share of a town's storefronts (rounded down): those nearest the road in. */
  councillorShopsPercent: 34,
} as const;

/** A hand-written identity for someone the generator creates. Anything left out is generated as usual. */
export interface StoryPerson {
  id: string;
  name: string;
  traits: Traits;
  bank?: number;
  /** Where they live, instead of where the generator would put them. */
  homeId?: string;
}

/**
 * Identities for some of what the generator creates, by slot. Slots are:
 * - `owner:<storefront id>` and `market:<storefront id>`: a shop's owner and the shop itself;
 * - `officer:<town>:<n>` and `councillor:<town>:<n>`: the town's nth officer and councillor;
 * - `gang:<town>:<n>` and `gang-member:<town>:<n>:<m>`: a starting gang and its mth member;
 * - `resident:<home id>:<n>`: a home's nth ordinary resident.
 */
export interface StorySeed {
  people: Readonly<Record<string, StoryPerson>>;
  markets: Readonly<Record<string, { id: string; basePrice?: number }>>;
  gangs: Readonly<Record<string, { id: string; name: string }>>;
}

/** Everything the generator makes. */
export interface GeneratedWorld {
  people: Record<string, PersonState>;
  markets: Record<string, FoodMarketState>;
  gangs: Record<string, GangState>;
  officers: Record<string, OfficerState>;
  politicians: Record<string, PoliticianState>;
}

/** A town's own random stream, so towns don't depend on each other's generation. */
function townRandom(seed: number, townId: string): SeededRandom {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < townId.length; i++) h = Math.imul(h ^ townId.charCodeAt(i), 16777619);
  return new SeededRandom(h >>> 0);
}

/** What someone starts with, where savings follow the country's and not the town's (STARTING_SAVINGS): most have little, a few a great deal (a log-normal spread). Otherwise null. */
function startingSavings(townId: string, roll: () => number): number | null {
  const { median, mean, exceptTowns } = STARTING_SAVINGS;
  if (median === null || mean === null || exceptTowns.includes(townId)) return null;
  const spread = Math.sqrt(2 * Math.log(mean / median));
  const normal = Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
  return Math.round(median * Math.exp(spread * normal));
}

/** Names and ids already in use, which newly generated people and gangs must not take. */
export interface TakenNames {
  names?: Iterable<string>;
  ids?: Iterable<string>;
  gangNames?: Iterable<string>;
}

/**
 * Generates the world's towns (every town on the map, unless some are
 * named) from the seed, giving the story seed's slots their identities.
 * `taken` lists names and ids already used (when adding towns to a world
 * that already has people).
 */
export function generateWorld(
  seed: number,
  story: StorySeed | null = null,
  towns: readonly string[] = Object.keys(TOWNS),
  taken: TakenNames = {},
): GeneratedWorld {
  const world: GeneratedWorld = { people: {}, markets: {}, gangs: {}, officers: {}, politicians: {} };
  const usedNames = new Set<string>(taken.names);
  const usedIds = new Set<string>(taken.ids);
  const gangNames = new Set<string>(taken.gangNames);
  // Reserve the story's names and ids, so nobody generated takes them.
  for (const p of Object.values(story?.people ?? {})) {
    usedNames.add(p.name);
    usedIds.add(p.id);
  }
  for (const townId of [...towns].sort()) generateTown(townId, world, seed, story, usedNames, usedIds, gangNames);
  world.markets = withCrops(withLines(world.markets));
  nameTreeCompanies(world);
  return world;
}

/** The farms that grow wood are tree companies (see treeCompanies.ts): each takes a name of its own, which whoever calls on it learns too. */
function nameTreeCompanies(world: GeneratedWorld): void {
  for (const old of Object.keys(world.markets).sort()) {
    if (!isTreeCompany(world.markets[old]) || !/-farm-\d+$/.test(old)) continue;
    const id = old.replace(/-farm-(\d+)$/, '-tree-company-$1');
    world.markets[id] = { ...world.markets[old], id };
    delete world.markets[old];
    const renamed = <T>(visits: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(visits).map(([m, v]) => [m === old ? id : m, v]));
    for (const g of Object.keys(world.gangs)) world.gangs[g] = { ...world.gangs[g], rackets: renamed(world.gangs[g].rackets) };
    for (const o of Object.keys(world.officers)) world.officers[o] = { ...world.officers[o], beats: renamed(world.officers[o].beats) };
  }
}

function generateTown(
  townId: string,
  world: GeneratedWorld,
  seed: number,
  story: StorySeed | null,
  usedNames: Set<string>,
  usedIds: Set<string>,
  gangNames: Set<string>,
): void {
  const profile = TOWNS[townId].profile;
  const random = townRandom(seed, townId);
  const roll = () => random.next();
  const between = ([min, max]: readonly [number, number]) => min + Math.floor(roll() * (max - min + 1));
  const savings = (range: readonly [number, number]) => startingSavings(townId, roll) ?? between(range) * MONEY.times;
  // The municipal building is the council's hall, not housing or a business, so it doesn't count toward police or council seats.
  const buildings = buildingsIn(townId).filter((b) => b.kind !== 'municipal');
  const byDoor = (a: WorldBuilding, b: WorldBuilding) => a.door.y - b.door.y || a.door.x - b.door.x;
  const homes = buildings.filter((b) => b.kind === 'home').sort(byDoor);
  const storefronts = buildings.filter((b) => b.kind === 'storefront').sort(byDoor);
  const gate = gateOf(townId);
  const fromGate = (b: WorldBuilding) => Math.abs(b.door.x - gate.x) + Math.abs(b.door.y - gate.y);
  /** Homes nobody else may move into: councillors' houses and gang houses. */
  const reserved = new Set<string>();

  /** Someone in a slot: the story's identity if it has one, otherwise someone new. */
  const person = (slot: string, role: Role, bank: number, homeId: string | null): string => {
    const written = story?.people[slot];
    if (written) {
      world.people[written.id] = {
        name: written.name,
        role,
        bank: written.bank ?? bank,
        homeless: (written.homeId ?? homeId) === null,
        homeId: written.homeId ?? homeId,
        townId,
        traits: written.traits,
        notoriety: 0,
        jailedUntil: null,
      };
      return written.id;
    }
    const { id, person: invented } = inventPerson(roll, usedNames, usedIds, role, bank, homeId, townId);
    world.people[id] = invented;
    return id;
  };

  // The council: the biggest houses, far from the road in, and the shops nearest it.
  const seats = Math.floor(buildings.length / GENERATION_RULES.buildingsPerCouncilSeat);
  const councillors: string[] = [];
  for (let n = 0; n < seats; n++) {
    const home = [...homes].sort((a, b) => fromGate(b) - fromGate(a)).find((h) => !reserved.has(h.id));
    const id = person(`councillor:${townId}:${n}`, 'politician', POLITICS_RULES.startingBank, home?.id ?? null);
    reserved.add(world.people[id].homeId ?? '');
    world.politicians[id] = { id, offers: {} };
    councillors.push(id);
  }
  // A bank in every suburb and city: the last storefront along the street
  // before the empty ones (which are left for people to open shops in).
  // Farm towns use the nearest.
  const lastOpen = storefronts.length - profile.emptyStorefronts - 1;
  const bankFront = TOWNS[townId].type !== 'rural' && lastOpen >= 1 ? storefronts[lastOpen] : null;
  // Luxury stores: one in every suburb and two in every city, in the
  // storefronts farthest from the road in (the councillors take the
  // nearest), always leaving at least one food shop.
  const luxuryCount = Math.max(0, Math.min(LUXURY_RULES.storesPerTown[TOWNS[townId].type], lastOpen - 1));
  const luxuryFronts = bankFront
    ? storefronts
        .slice(0, lastOpen)
        .sort((a, b) => fromGate(b) - fromGate(a) || byDoor(a, b))
        .slice(0, luxuryCount)
    : [];
  const open = storefronts.slice(0, storefronts.length - profile.emptyStorefronts).filter((s) => s !== bankFront && !luxuryFronts.includes(s));
  const councillorShops = new Map<string, string>();
  if (councillors.length > 0) {
    const count = Math.floor((storefronts.length * GENERATION_RULES.councillorShopsPercent) / 100);
    [...open]
      .sort((a, b) => fromGate(a) - fromGate(b) || byDoor(a, b))
      .slice(0, count)
      .forEach((shop, i) => councillorShops.set(shop.id, councillors[i % councillors.length]));
  }

  // Starting gangs, each in a house of its own.
  const gangs: GangState[] = [];
  for (let g = 0; g < profile.startingGangs; g++) {
    const house = homes.find((h) => !reserved.has(h.id));
    if (!house) break;
    reserved.add(house.id);
    const written = story?.gangs[`gang:${townId}:${g}`];
    const name = written?.name ?? newGangName([...gangNames], roll);
    gangNames.add(name);
    const memberIds: string[] = [];
    for (let m = 0; m < profile.membersPerStartingGang; m++) {
      const id = person(`gang-member:${townId}:${g}:${m}`, 'gang-member', 0, house.id);
      world.people[id] = { ...world.people[id], notoriety: JUSTICE_RULES.notorietyForJoining };
      memberIds.push(id);
    }
    const gang: GangState = {
      id: written?.id ?? name.replace(/^the\s+/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name,
      bank: 0,
      memberIds,
      homeId: house.id,
      lastProvided: Object.fromEntries(memberIds.map((id) => [id, 1])),
      rackets: {},
    };
    gangs.push(gang);
    world.gangs[gang.id] = gang;
  }

  // Police: living among everyone else, nearest the road in.
  const officers = Math.ceil(buildings.length / GENERATION_RULES.buildingsPerOfficer);
  for (let n = 0; n < officers; n++) {
    const home = [...homes].sort((a, b) => fromGate(a) - fromGate(b)).find((h) => !reserved.has(h.id));
    const id = person(`officer:${townId}:${n}`, 'officer', savings(profile.savings), home?.id ?? null);
    world.officers[id] = { id, beats: {} };
  }

  // Everyone else, in the ordinary homes.
  const residents: string[] = [];
  for (const home of homes) {
    if (reserved.has(home.id)) continue;
    const count = between(profile.residentsPerHome);
    for (let n = 0; n < count; n++) residents.push(person(`resident:${home.id}:${n}`, 'unemployed', savings(profile.savings), home.id));
  }

  // Shops: owned by a councillor, or by someone living above them. Some start with a worker.
  open.forEach((storefront, i) => {
    const ownerId = councillorShops.get(storefront.id) ?? person(`owner:${storefront.id}`, 'shop-owner', savings(profile.ownerSavings), storefront.id);
    const written = story?.markets[`market:${storefront.id}`];
    const basePrice = written?.basePrice ?? between(profile.basePrice);
    let market = createFoodMarket(written?.id ?? `${townId}-shop-${i + 1}`, ownerId, basePrice, storefront.id);
    const free = residents.filter((id) => world.people[id].role === 'unemployed');
    if (free.length > 0 && roll() * 100 < profile.startsWithWorkerPercent) {
      const worker = free[Math.floor(roll() * free.length)];
      market = hire(market, worker, between([WORK_RULES.minimumWage, WORK_RULES.minimumWage + 2]), 1);
      world.people[worker] = { ...world.people[worker], role: 'worker' };
    }
    world.markets[market.id] = market;
  });

  // Each starting gang already has its eye on a shop in town: the first one along the street.
  const targets = Object.values(world.markets).filter((m) => m.buildingId.startsWith(`${townId}/`));
  gangs.forEach((gang, g) => {
    const target = targets.sort((a, b) => byDoor(byId(a.buildingId), byId(b.buildingId)))[g];
    if (target) world.gangs[gang.id] = { ...gang, rackets: { [target.id]: newRacket(0) } };
  });

  // The bank: run by someone who lives above it, with its vault empty until the town's savings come in tonight.
  if (bankFront) {
    const ownerId = person(`owner:${bankFront.id}`, 'shop-owner', savings(profile.ownerSavings), bankFront.id);
    const bank = createFoodMarket(`${townId}-bank-1`, ownerId, middlemanPrice(profile.basePrice), bankFront.id, 'bank');
    world.markets[bank.id] = { ...bank, stock: 0 };
  }

  // Luxury stores: each run by someone who lives above it (each takes up a line once every town is made).
  luxuryFronts.forEach((front, i) => {
    const ownerId = person(`owner:${front.id}`, 'shop-owner', savings(profile.ownerSavings), front.id);
    const foodPrice = middlemanPrice(profile.basePrice);
    const store = createFoodMarket(`${townId}-luxury-${i + 1}`, ownerId, foodPrice, front.id, 'luxury');
    world.markets[store.id] = { ...store, price: luxuryPrice(foodPrice) };
  });

  // Mines and the factory: each run by someone who lives there.
  const material = TOWNS[townId].industry;
  if (material) {
    buildings
      .filter((b) => b.kind === 'mine')
      .sort(byDoor)
      .forEach((building, i) => {
        const ownerId = person(`owner:${building.id}`, 'shop-owner', savings(profile.ownerSavings), building.id);
        const mine = createMine(`${townId}-mine-${i + 1}`, ownerId, between(profile.basePrice), building.id, material);
        world.markets[mine.id] = mine;
      });
    buildings
      .filter((b) => b.kind === 'factory')
      .sort(byDoor)
      .forEach((building, i) => {
        const ownerId = person(`owner:${building.id}`, 'shop-owner', savings(profile.ownerSavings), building.id);
        const factory = createFactory(`${townId}-factory-${i + 1}`, ownerId, middlemanPrice(profile.basePrice), building.id, material);
        world.markets[factory.id] = factory;
      });
  }

  // The colosseum (the biggest city's): one pit, run by someone who lives there. Anyone may buy it later, like any business.
  buildings
    .filter((b) => b.kind === 'arena')
    .forEach((building) => {
      const ownerId = person(`owner:${building.id}`, 'shop-owner', savings(profile.ownerSavings), building.id);
      const colosseum = createPit(`${townId}-colosseum-1`, ownerId, between(profile.basePrice), building.id);
      world.markets[colosseum.id] = colosseum;
    });

  // Fighting pits in the first empty storefronts, for a town that starts with some: each run by someone who lives above it.
  storefronts
    .slice(storefronts.length - profile.emptyStorefronts)
    .slice(0, profile.startingPits ?? 0)
    .forEach((front, i) => {
      const ownerId = person(`owner:${front.id}`, 'shop-owner', savings(profile.ownerSavings), front.id);
      const written = story?.markets[`market:${front.id}`];
      const pit = createPit(written?.id ?? `${townId}-pit-${i + 1}`, ownerId, between(profile.basePrice), front.id);
      world.markets[pit.id] = pit;
      // Its house stable: fighters for anyone who comes to fight when nobody else will (playerPit.ts).
      const stable = houseStable();
      world.people[ownerId] = { ...world.people[ownerId], creatures: [...(world.people[ownerId].creatures ?? []), ...stable] };
    });

  // Farms: each run by someone who lives there.
  buildings
    .filter((b) => b.kind === 'farm')
    .sort(byDoor)
    .forEach((building, i) => {
      const ownerId = person(`owner:${building.id}`, 'shop-owner', savings(profile.ownerSavings), building.id);
      const farm = createFarm(`${townId}-farm-${i + 1}`, ownerId, between(profile.basePrice), building.id);
      world.markets[farm.id] = farm;
    });

  // Warehouses: each run by someone who lives there, with a truckload already in store.
  buildings
    .filter((b) => b.kind === 'warehouse')
    .sort(byDoor)
    .forEach((building, i) => {
      const ownerId = person(`owner:${building.id}`, 'shop-owner', savings(profile.ownerSavings), building.id);
      const warehouse = createDistributor(`${townId}-warehouse-${i + 1}`, ownerId, middlemanPrice(profile.basePrice), building.id);
      world.markets[warehouse.id] = warehouse;
    });

  // Depots: each run by someone who lives there, with a third of a store's worth of food in.
  buildings
    .filter((b) => b.kind === 'depot')
    .sort(byDoor)
    .forEach((building, i) => {
      const ownerId = person(`owner:${building.id}`, 'shop-owner', savings(profile.ownerSavings), building.id);
      const depot = createDepot(`${townId}-depot-${i + 1}`, ownerId, middlemanPrice(profile.basePrice), building.id);
      world.markets[depot.id] = depot;
    });
}

const byId = buildingById;
