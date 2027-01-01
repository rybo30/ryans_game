import { parseBadges, type BadgeState } from '../badges/badges';
import { STORY_KINDS } from '../simulation/townStories';
import type { ElectionAds } from '../simulation/electionAds';
import { BUSINESS_NAMES, type SpecialTaxes } from '../simulation/presidentTaxes';
import type { PresidentialCampaign, PresidentState } from '../simulation/presidentialElection';
import { PLAYER_ID } from '../simulation/people';
import { EXPERIENCE_RULES, experienceToLevel } from '../creatures/experience';
import { withMoves, type Creature } from '../creatures/creature';
import { blackMarketItem } from '../simulation/blackMarket';
import { isEconomyId, type EconomyId } from '../config/realAmerica';
import { isItemId, type Inventory } from '../creatures/items';
import { MATERIALS, type Material } from '../world/industry';
import { withLines } from '../simulation/industrySimulation';
import { withTownMoved } from './movedCity';
import { withCrops, withNewCrops } from '../simulation/farmSimulation';
import { getSpecies, HYBRIDS } from '../creatures/creatures';
import type { NpcState } from '../npc/npc';
import { CREATURE_STORE_RULES } from '../simulation/creatureStoreSimulation';
import { takenHome } from '../simulation/stolenGuards';
import { MAX_PARTY_SIZE, type PlayerState } from '../player/playerState';
import { DIRECTIONS, type Direction } from '../world/direction';
import { createFoodMarket, createMartasMarket, CROPS, type BusinessKind, type Crop, type FoodMarketState, type MarketActionKind } from '../simulation/foodMarketSimulation';
import { DEFAULT_POLICIES, isPolicyValue, type CouncilPolicies, type CouncilState } from '../simulation/councilSimulation';
import { REFUSAL_ORDERS, SKIM_ORDERS, SQUEEZE_ORDERS, type GangOrders } from '../simulation/gangBoss';
import type { GangCampaign } from '../simulation/gangElections';
import type { GoodsSold } from '../simulation/jokeGoods';
import type { GangWar, WarSide } from '../simulation/gangWars';
import type { GangWarEvent } from '../simulation/world';
import type { PropertyState } from '../simulation/propertySimulation';
import type { BankVault } from '../simulation/bankSimulation';
import type { BuildingKind } from '../world/buildings';
import type { AdCampaign } from '../simulation/advertisingSimulation';
import type { PlayerCampaign } from '../simulation/playerElection';
import type { Bargain } from '../simulation/world';
import { populateTowns } from '../simulation/population';
import { TUTORIAL_TOWNS } from '../simulation/tutorialWorld';
import { isTreeCompany, type Clearing } from '../simulation/treeCompanies';
import type { BuildingSite } from '../simulation/constructionSimulation';
import type { ShippingHub } from '../simulation/shippingSimulation';
import { buildingById, floorsOf, plotsIn, readFloorsSiteId, readFloorUnitId, readPlotBuildingId, TOWNS } from '../world/worldMap';
import {
  createTinStreetCrew,
  GANG_RULES,
  type GangResponse,
  type GangState,
  type Punishment,
  type RacketState,
} from '../simulation/gangSimulation';
import { createOfficerHale, createOfficerPike, type BeatState, type Bribe, type OfficerState } from '../simulation/policeSimulation';
import { CAUSES, type Reason, type Reasons } from '../simulation/reasons';
import { pairKey, RELATIONSHIP_RULES, type Relationships } from '../simulation/relationships';
import { JUSTICE_RULES } from '../simulation/justiceSimulation';
import type { DepartedPerson } from '../simulation/migrationSimulation';
import {
  createCouncillorVoss,
  POLITICS_RULES,
  type BadNews,
  type OfferHistory,
  type PoliticianState,
} from '../simulation/politicsSimulation';
import {
  createStartingPeople,
  HOMES,
  JOB_SEEKERS,
  ROLES,
  TIN_STREET_CREW_MEMBERS,
  type PersonState,
  type Role,
  townOfBuilding,
  type Traits,
} from '../simulation/people';
import { SeededRandom } from '../simulation/random';
import { WORK_RULES, type Worker } from '../simulation/workSimulation';
import type { BusinessLoan } from '../simulation/bankSimulation';
import { houseStable, type CardFighter, type PitCard } from '../simulation/pitSimulation';
import type { RepairJob } from '../simulation/constructionSimulation';
import {
  createWorldState,
  withBanks,
  withEveryTown,
  withoutTowns,
  type BuiltBuilding,
  type JobChange,
  type SaleOffer,
  type BuildingOffer,
  type ThreatEvent,
  type TurnedAwayReaction,
  type WorldEvent,
  type WorldState,
} from '../simulation/world';
import { parseAsciiMap, TILE_COUNT, type TileId } from '../world/tiles';
import { parseStory, type StoryState } from '../story/storyState';
import { parseCharacter, parseLook, type MadeCharacter } from '../player/character';

/**
 * The current save format version. Bump it whenever the shape of
 * `SaveData` changes, and add a migration below so older saves still load.
 */
export const SAVE_VERSION = 36;

/**
 * Everything needed to put the world back the way the player left it.
 * Plain JSON-friendly data, so it can be stored in the browser, exported as
 * a file, and later sent to a server.
 */
export interface SaveData {
  version: typeof SAVE_VERSION;
  /** When the save was made, as an ISO date string. */
  savedAt: string;
  /** Which map the tiles belong to. */
  mapId: string;
  /** The map's tiles as text rows, in the same format as the town files in src/world/towns/. */
  map: string[];
  /** Where the player stands, in pixels, and which way they face. */
  player: { x: number; y: number; facing: Direction };
  /**
   * The player's party, in saves from before creatures lived in the world
   * (2026-12-03). The game moves it to the player's own creatures in
   * `world.people` on loading; new saves don't write it.
   */
  playerState?: PlayerState;
  /** What each NPC remembers, by NPC id. */
  npcs: Record<string, NpcState>;
  /** The world simulation: day, people, food markets, gangs, police, politicians, event history. Added in v2; reshaped in v3 to v14. */
  world: WorldState;
  /**
   * The main storyline's record (src/story/storyState.ts), kept beside the
   * world and never inside it. Optional, with no version bump, so saves from
   * before the story load (the game starts them a new story) and a game
   * without the story simply drops it.
   */
  story?: StoryState;
  /**
   * The player's character from the character screen: name, gender and
   * look. Optional, with no version bump: games from before it have none,
   * and play on with the old look.
   */
  character?: MadeCharacter;
  /** The badges earned, and what's being counted towards them (src/badges/badges.ts). Optional, with no version bump. */
  badges?: BadgeState;
  /**
   * Scorched ground still growing back (src/world/groundHealing.ts), each
   * as [x, y, the tile it was, the day it burnt]. Optional, with no version
   * bump: an older game's scorched ground is picked up when it loads.
   */
  ground?: [number, number, number, number][];
}

export type ParseResult = { ok: true; save: SaveData } | { ok: false; error: string };

/** Seed for worlds created when upgrading a v1 save, which had no simulation yet. */
export const MIGRATED_WORLD_SEED = 1;

/**
 * Upgrades from older save versions, keyed by the version they upgrade
 * from. Each one returns data in the next version's shape.
 */
const MIGRATIONS: Readonly<Record<number, (old: Record<string, unknown>) => Record<string, unknown>>> = {
  // v2 added the world simulation; older games start it fresh on day 1.
  1: (old) => ({ ...old, version: 2, world: createWorldState(MIGRATED_WORLD_SEED, { towns: TUTORIAL_TOWNS }) }),
  // v3 replaced the shop with the food market simulation (new prices, rent,
  // and bank accounts). The day and random seed carry over; the market starts
  // fresh under the new rules, and the old shop's news is dropped.
  2: (old) => {
    const world = asObject(old.world, 'world');
    const fresh = createWorldState(asWholeNumber(world.rngSeed, 'world.rngSeed', 0), { towns: TUTORIAL_TOWNS });
    return {
      ...old,
      version: 3,
      world: { ...fresh, day: world.day, msIntoDay: world.msIntoDay },
    };
  },
  // v4 stored each market's rent (fixed from now on), added wrecked
  // buildings and the Tin Street Crew. News saved before v4 is dropped,
  // since it lacks the new details.
  3: (old) => {
    const world = asObject(old.world, 'world');
    const day = asWholeNumber(world.day, 'world.day', 1);
    const markets: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) {
      const market = asObject(raw, `world.markets.${id}`);
      const basePrice = asWholeNumber(market.basePrice, `world.markets.${id}.basePrice`, 1);
      const { rent, wrecked } = createFoodMarket(id, '', basePrice, '');
      markets[id] = { rent, wrecked, ...market };
    }
    let gangs = world.gangs;
    if (gangs === undefined && markets['marta-shop']) {
      const crew = createTinStreetCrew('marta-shop');
      // The gang's first visit comes a few days after the upgrade, not on a day long past.
      for (const racket of Object.values(crew.rackets)) racket.nextCollectionDay = day + GANG_RULES.collectEveryDays;
      gangs = { [crew.id]: crew };
    }
    const events = asArray(world.events, 'world.events').filter((e) => asObject(e, 'event').takings !== undefined);
    return { ...old, version: 4, world: { ...world, markets, gangs: gangs ?? {}, events } };
  },
  // v5 added the police. Officer Pike starts with no beats, and offers
  // protection after the gang's next visit.
  4: (old) => {
    const world = asObject(old.world, 'world');
    const officer = createOfficerPike();
    return { ...old, version: 5, world: { ...world, officers: world.officers ?? { [officer.id]: officer } } };
  },
  // v6 added politicians and homelessness. Councillor Voss arrives with his
  // starting savings, and nobody has lost their home yet.
  5: (old) => {
    const world = asObject(old.world, 'world');
    const politician = createCouncillorVoss();
    const people: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
      people[id] = { homeless: false, ...asObject(raw, `world.people.${id}`) };
    }
    people[politician.id] ??= { bank: POLITICS_RULES.startingBank, homeless: false };
    return {
      ...old,
      version: 6,
      world: { ...world, people, politicians: world.politicians ?? { [politician.id]: politician } },
    };
  },
  // v7 made everyone the same kind of person, with a name and a role.
  // Officers' and politicians' names and money moved into `people`, and the
  // Tin Street Crew gained its members.
  6: (old) => {
    const world = asObject(old.world, 'world');
    const cast = createStartingPeople();
    const officers = asObject(world.officers, 'world.officers');
    const politicians = asObject(world.politicians, 'world.politicians');
    const owners = new Set(Object.values(asObject(world.markets, 'world.markets')).map((m) => asObject(m, 'market').ownerId));
    /** A name for someone: from the starting cast, else what the old save called them, else their id. */
    const nameFor = (id: string, stored: unknown) => cast[id]?.name ?? (typeof stored === 'string' ? stored : id);

    const people: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
      const person = asObject(raw, `world.people.${id}`);
      const role: Role = politicians[id] ? 'politician' : officers[id] ? 'officer' : owners.has(id) ? 'shop-owner' : 'unemployed';
      const stored = politicians[id] ? asObject(politicians[id], `world.politicians.${id}`).name : undefined;
      people[id] = { name: nameFor(id, stored), role, ...person };
    }
    for (const [id, raw] of Object.entries(officers)) {
      const officer = asObject(raw, `world.officers.${id}`);
      people[id] ??= { name: nameFor(id, officer.name), role: 'officer', bank: officer.bank ?? 0, homeless: false };
    }
    const gangs: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.gangs, 'world.gangs'))) {
      const gang = asObject(raw, `world.gangs.${id}`);
      const memberIds = id === 'tin-street-crew' ? Object.keys(TIN_STREET_CREW_MEMBERS) : [];
      for (const memberId of memberIds) people[memberId] ??= TIN_STREET_CREW_MEMBERS[memberId];
      gangs[id] = { memberIds, ...gang };
    }
    return { ...old, version: 7, world: { ...world, people, gangs } };
  },
  // v8 added jobs and living costs. Markets start with no workers and no
  // memory of past profits, three people looking for work arrive, and old
  // market news paid no wages.
  7: (old) => {
    const world = asObject(old.world, 'world');
    const markets: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) {
      markets[id] = { workers: [], profitHistory: [], ...asObject(raw, `world.markets.${id}`) };
    }
    const people: Record<string, unknown> = { ...asObject(world.people, 'world.people') };
    for (const [id, person] of Object.entries(JOB_SEEKERS)) people[id] ??= person;
    const events = asArray(world.events, 'world.events').map((raw) => {
      const event = asObject(raw, 'event');
      return event.type === 'market-day' ? { wages: 0, ...event } : event;
    });
    return { ...old, version: 8, world: { ...world, markets, people, events } };
  },
  // v9 gave people homes and shops buildings on the map, and filled the
  // other towns (Crestview) with people and shops. Councillor Voss takes
  // over the High Street shops he owns in new worlds.
  8: (old) => {
    const world = asObject(old.world, 'world');
    const cast = createStartingPeople();
    const people: Record<string, PersonState> = {};
    for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
      const person = asObject(raw, `world.people.${id}`) as unknown as PersonState;
      if (person.homeId !== undefined) {
        people[id] = person; // Saves upgraded from v1 or v2 got a brand new world, which already has homes.
        continue;
      }
      const homeId = person.homeless ? null : (cast[id]?.homeId ?? null);
      people[id] = { ...person, homeId, homeless: homeId === null };
    }
    const markets: Record<string, Record<string, unknown>> = {};
    for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) {
      const market = asObject(raw, `world.markets.${id}`);
      if (market.buildingId === undefined && id !== 'marta-shop') throw new Error(`Don't know which building ${id} is in`);
      markets[id] = { buildingId: createMartasMarket().buildingId, ...market };
    }
    // Fill the other towns, unless they already have their shops.
    const placed = new Set(Object.values(markets).map((m) => m.buildingId));
    const towns = populateTowns(asWholeNumber(world.rngSeed, 'world.rngSeed', 0), people);
    const newTowns = Object.values(towns.markets).every((m) => !placed.has(m.buildingId));
    return {
      ...old,
      version: 9,
      world: newTowns
        ? { ...world, people: { ...people, ...towns.people }, markets: { ...markets, ...towns.markets } }
        : { ...world, people, markets },
    };
  },
  // v10 added personality traits and gang houses. The starting cast gets
  // its usual traits; anyone else gets random ones that always come out the
  // same for them. The Tin Street Crew's house is the one its members share.
  9: (old) => {
    const world = asObject(old.world, 'world');
    const cast = createStartingPeople();
    const people: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
      const person = asObject(raw, `world.people.${id}`);
      people[id] = { traits: cast[id]?.traits ?? traitsFromId(id), ...person };
    }
    const gangs: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.gangs, 'world.gangs'))) {
      gangs[id] = { homeId: id === 'tin-street-crew' ? HOMES.crewHouse : null, ...asObject(raw, `world.gangs.${id}`) };
    }
    return { ...old, version: 10, world: { ...world, people, gangs } };
  },
  // v11 added consequences: notoriety and jail. Gang members are already
  // known for it; nobody is in the cells yet. Officer Hale arrives to police
  // Crestview.
  10: (old) => {
    const world = asObject(old.world, 'world');
    const people: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
      const person = asObject(raw, `world.people.${id}`);
      const notoriety = person.role === 'gang-member' ? JUSTICE_RULES.notorietyForJoining : 0;
      people[id] = { notoriety, jailedUntil: null, ...person };
    }
    const officers = { ...asObject(world.officers, 'world.officers') };
    const hale = createOfficerHale();
    if (!officers[hale.id] && !people[hale.id]) {
      officers[hale.id] = hale;
      people[hale.id] = createStartingPeople()[hale.id];
    }
    return { ...old, version: 11, world: { ...world, people, officers } };
  },
  // v12 made money go round: everyone belongs to a town (their home's, or
  // Tin Street's for anyone without one), shops remember their regulars, and
  // each town's food money waits to be spent at its shops. Old saves start
  // with a day's food money from everyone.
  11: (old) => {
    const world = asObject(old.world, 'world');
    const people: Record<string, Record<string, unknown>> = {};
    for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
      const person = asObject(raw, `world.people.${id}`);
      const townId = typeof person.homeId === 'string' ? townOfBuilding(person.homeId) : 'tin-street';
      people[id] = { townId, ...person };
    }
    const markets: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) {
      markets[id] = { regulars: 0, ...asObject(raw, `world.markets.${id}`) };
    }
    const spending: Record<string, number> = {};
    for (const person of Object.values(people)) {
      const town = person.townId as string;
      const food = person.homeless ? WORK_RULES.homelessLivingCost : WORK_RULES.foodCost;
      spending[town] = (spending[town] ?? 0) + Math.min(food, Math.max(0, Number(person.bank) || 0));
    }
    return { ...old, version: 12, world: { spending, ...world, people, markets } };
  },
  // v13 let people come and go. Nobody has left yet.
  12: (old) => {
    const world = asObject(old.world, 'world');
    return { ...old, version: 13, world: { departed: {}, ...world } };
  },
  // v14 made gangs packs: each member's last day of providing is tracked
  // (everyone starts fresh), people can be killed as well as leave, and
  // gang news records who went collecting (unknown for older news).
  13: (old) => {
    const world = asObject(old.world, 'world');
    const day = asWholeNumber(world.day, 'world.day', 1);
    const gangs: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.gangs, 'world.gangs'))) {
      const gang = asObject(raw, `world.gangs.${id}`);
      const members = asArray(gang.memberIds, `world.gangs.${id}.memberIds`);
      gangs[id] = { lastProvided: Object.fromEntries(members.map((m) => [m, day])), ...gang };
    }
    const departed: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.departed, 'world.departed'))) {
      departed[id] = { fate: 'left', ...asObject(raw, `world.departed.${id}`) };
    }
    const events = asArray(world.events, 'world.events').map((raw) => {
      const event = asObject(raw, 'event');
      return event.type === 'protection' || event.type === 'police-visit' ? { collectorIds: [], ...event } : event;
    });
    return { ...old, version: 14, world: { ...world, gangs, departed, events } };
  },
  // v15 records which towns the world is made of. Every older world was
  // Tin Street and Crestview.
  14: (old) => {
    const world = asObject(old.world, 'world');
    return { ...old, version: 15, world: { towns: ['crestview', 'tin-street'], ...world } };
  },
  // v16 is the world board: towns on the map that a world doesn't have yet
  // are generated from its seed and added, with their people, shops,
  // police, councils and gangs. Nobody already there changes.
  15: (old) => {
    const world = asObject(old.world, 'world');
    // Checked in full once upgraded; withEveryTown only reads names, ids and the seed.
    return { ...old, version: 16, world: withEveryTown(world as unknown as WorldState) };
  },
  // v17 made each county rings of farm towns and suburbs around a city, so
  // the towns generated for the earlier board are gone: anything in a town
  // that's no longer on the map is dropped, and the new towns are filled.
  // Tin Street and Crestview, and everyone in them, stay.
  16: (old) => {
    const world = asObject(old.world, 'world') as unknown as WorldState;
    const gone = asStringList(world.towns, 'world.towns').filter((t) => !TOWNS[t]);
    return { ...old, version: 17, world: withEveryTown(withoutTowns(world, gone)) };
  },
  // v18 brought farms: every business so far is a shop. (The new farm
  // buildings stand empty in older worlds until someone takes them on.)
  17: (old) => {
    const world = asObject(old.world, 'world');
    const markets: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) markets[id] = { kind: 'shop', ...asObject(raw, `world.markets.${id}`) };
    return { ...old, version: 18, world: { ...world, markets } };
  },
  // v19 brought warehouses, one in every suburb: in each generated suburb a
  // building became a warehouse. A town where someone lived in, or ran a
  // business from, a building that's no longer there as it was is generated
  // afresh; everywhere else the new warehouses stand empty until someone
  // takes them on.
  18: (old) => {
    const world = asObject(old.world, 'world') as unknown as WorldState;
    return { ...old, version: 19, world: withEveryTown(withoutTowns(world, townsWithMovedBuildings(world))) };
  },
  // v20 brought depots to the city blocks: in a city, a building on each
  // block with shops became a depot. As for v19, a town where someone lived
  // in, or ran a business from, a building that changed is generated afresh.
  19: (old) => {
    const world = asObject(old.world, 'world') as unknown as WorldState;
    return { ...old, version: 20, world: withEveryTown(withoutTowns(world, townsWithMovedBuildings(world))) };
  },
  // v21 gave farms truck drivers (a worker's `duty`). Everyone working at a
  // farm so far works the fields, so nothing needs changing.
  20: (old) => ({ ...old, version: 21 }),
  // v22 brought property and councils: every building belongs to its
  // town's council, which starts with an empty treasury and no staff.
  21: (old) => {
    const world = asObject(old.world, 'world');
    const towns = asStringList(world.towns, 'world.towns');
    const councils = { ...Object.fromEntries(towns.map((t) => [t, { treasury: 0, staff: [], income: [] }])), ...((world.councils as Record<string, unknown>) ?? {}) };
    return { ...old, version: 22, world: { ...world, councils, property: world.property ?? {} } };
  },
  // v23 halved rents (rent now goes to the building's owner, not out of the
  // world), and a business building's mortgage payment with it. Only rents
  // set by the old rule (twice the base price) are halved: businesses an
  // earlier upgrade created with today's rules already pay the new rent.
  22: (old) => {
    const world = asObject(old.world, 'world');
    const markets: Record<string, unknown> = {};
    const halvedRent = new Map<string, number>();
    for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) {
      const market = asObject(raw, `world.markets.${id}`);
      const oldRent = asFiniteNumber(market.rent, `world.markets.${id}.rent`);
      if (oldRent !== Math.round(2 * asFiniteNumber(market.basePrice, `world.markets.${id}.basePrice`))) {
        markets[id] = market;
        continue;
      }
      const rent = Math.max(1, Math.round(oldRent / 2));
      markets[id] = { ...market, rent };
      if (typeof market.buildingId === 'string') halvedRent.set(market.buildingId, rent);
    }
    const property: Record<string, unknown> = {};
    for (const [buildingId, raw] of Object.entries(asObject(world.property ?? {}, 'world.property'))) {
      const owned = asObject(raw, `world.property.${buildingId}`);
      const rent = halvedRent.get(buildingId);
      property[buildingId] = rent !== undefined && buildingById(buildingId).kind !== 'home' ? { ...owned, payment: rent } : owned;
    }
    return { ...old, version: 23, world: { ...world, markets, property } };
  },
  // v24 brought banks: every suburb and city with an empty storefront gets
  // one (see withBanks). Loans already running stay with the council.
  23: (old) => {
    const world = asObject(old.world, 'world');
    return { ...old, version: 24, world: withBanks({ ...world, banks: world.banks ?? {} } as unknown as WorldState) };
  },
  // v25 brought mining towns and factories: in each county three farm towns'
  // barns became mine heads, and a home in each of three small suburbs became
  // a factory. As for v19, a town where someone lived in, or ran a business
  // from, a building that changed is generated afresh.
  24: (old) => {
    const world = asObject(old.world, 'world') as unknown as WorldState;
    return { ...old, version: 25, world: withEveryTown(withoutTowns(world, townsWithMovedBuildings(world))) };
  },
  // v26 brought mines and factories as businesses, and every luxury store
  // sells one line: each store takes the line its county has fewest of. The
  // empty mines and factories are taken on as anyone can afford to.
  25: (old) => {
    const world = asObject(old.world, 'world');
    const markets = withLines(asObject(world.markets, 'world.markets') as unknown as Record<string, FoodMarketState>);
    return { ...old, version: 26, world: { ...world, markets } };
  },
  // v27 brought a fourth line, stone, for the builders: in each county one
  // more farm town became a stone quarry and one more small suburb got a
  // brickworks. As for v19, a town where someone lived in, or ran a
  // business from, a building that changed is generated afresh.
  26: (old) => {
    const world = asObject(old.world, 'world') as unknown as WorldState;
    return { ...old, version: 27, world: withEveryTown(withoutTowns(world, townsWithMovedBuildings(world))) };
  },
  // v28 kept meadow round each generated town for the streets it may grow
  // by, which made farm towns' rings of fields come out differently. As for
  // v19, a town where someone lived in, or ran a business from, a building
  // that changed is generated afresh.
  27: (old) => {
    const world = asObject(old.world, 'world') as unknown as WorldState;
    return { ...old, version: 28, world: withEveryTown(withoutTowns(world, townsWithMovedBuildings(world))) };
  },
  // v29 (2026-12-10) brought clothing and taverns: some of each county's farms grow cotton or grain.
  28: (old) => {
    const world = asObject(old.world, 'world');
    const markets = withCrops(asObject(world.markets, 'world.markets') as unknown as Record<string, FoodMarketState>);
    return { ...old, version: 29, world: { ...world, markets } };
  },
  // v30 (2026-12-10) kept far more meadow round each generated town (a farm
  // town 4 streets, a suburb 8, a city 12), which again made farm towns'
  // rings of fields come out differently. As for v28, a town where someone
  // lived in, or ran a business from, a building that changed is generated afresh.
  29: (old) => {
    const world = withCompactTowns(asObject(old.world, 'world') as unknown as WorldState);
    return { ...old, version: 30, world: withEveryTown(withoutTowns(world, townsWithMovedBuildings(world))) };
  },
  // v31 (2026-12-20) gave each starting pit's owner a house stable, to fight the player when nobody else will.
  // An older game gives one to every storefront pit's owner who has no creatures (not the player; the Colosseum keeps none).
  30: (old) => {
    const world = withCompactTowns(asObject(old.world, 'world') as unknown as WorldState);
    const people = { ...world.people };
    for (const m of Object.values(world.markets)) {
      const owner = people[m.ownerId];
      if (m.kind !== 'pit' || buildingById(m.buildingId).kind === 'arena' || m.ownerId === PLAYER_ID || !owner || (owner.creatures ?? []).length > 0) continue;
      people[m.ownerId] = { ...owner, creatures: houseStable() };
    }
    return { ...old, version: 31, world: { ...world, people } };
  },
  // v32 (2026-12-23) brought furniture, newspapers and coffee: a few of each county's food farms (never the player's) turn to timber, pulpwood and coffee.
  31: (old) => {
    const world = asObject(old.world, 'world');
    return { ...old, version: 32, world: { ...world, markets: withNewCrops(asObject(world.markets, 'world.markets') as unknown as Record<string, FoodMarketState>) } };
  },
  // v33 (2026-12-23) split the city into five boroughs: everyone who lived or traded there moves into its new buildings.
  32: (old) => ({ ...old, version: 33 }),
  // v34 (2026-12-31) made every generated town compact: everyone who lived or traded in one moves into its new buildings, and
  // the streets towns grew by are gone (they grow upward now). (v33 moved the city alone, which this does too.)
  33: (old) => ({ ...old, version: 34, world: withCompactTowns(asObject(old.world, 'world') as unknown as WorldState) }),
  // v35 (2026-12-31) moved black-market goods from creature stores to the gangs: what was on the shelves is gone, with the news of what stores sold.
  34: (old) => {
    const world = asObject(old.world, 'world');
    const markets = Object.fromEntries(Object.entries(asObject(world.markets, 'world.markets')).map(([id, m]) => {
      const { goods: _goods, ...market } = m as Record<string, unknown>;
      return [id, market];
    }));
    const events = asArray(world.events, 'world.events').filter((e) => (e as { type?: unknown }).type !== 'black-market-sales');
    return { ...old, version: 35, world: { ...world, markets, events } };
  },
  // v36 (2026-12-31) did away with breeders: creature stores buy and sell creatures now.
  35: (old) => ({ ...old, version: 36, world: withoutBreeders(asObject(old.world, 'world') as unknown as WorldState) }),
};

/**
 * The world with its breeders made creature stores. In a town that already has one, an NPC's closes at the end of the day the
 * usual way: the till and the creatures go to its owner. More creatures than a store's pens hold go home with the owner now.
 */
function withoutBreeders(world: WorldState): WorldState {
  const isBreeder = (m: FoodMarketState) => (m.kind as string) === 'breeder';
  const markets = { ...world.markets };
  const people = { ...world.people };
  for (const id of Object.keys(markets).sort()) {
    const market = markets[id];
    if (!isBreeder(market)) continue;
    const town = market.buildingId.split('/')[0];
    const another = Object.values(markets).some((m) => m.kind === 'creatureStore' && m.buildingId.split('/')[0] === town);
    const pens = market.pens ?? [];
    const spare = pens.slice(CREATURE_STORE_RULES.pens);
    const owner = people[market.ownerId];
    if (spare.length > 0 && owner) people[market.ownerId] = spare.reduce((p, c) => takenHome(p, c, MAX_PARTY_SIZE), owner);
    markets[id] = { ...market, kind: 'creatureStore', pens: pens.slice(0, CREATURE_STORE_RULES.pens), ...(another && market.ownerId !== PLAYER_ID ? { closeDeclared: true } : {}) };
  }
  return { ...world, markets, people };
}

/** The world with everyone in its generated towns moved into the towns as they are today (see movedCity.ts). */
function withCompactTowns(world: WorldState): WorldState {
  const { streets: _streets, ...rest } = world as WorldState & { streets?: unknown };
  // (A world an earlier upgrade has just made, from today's map, is already where it should be.)
  if (townsWithMovedBuildings(rest).length === 0) return rest;
  return rest.towns.filter((t) => plotsIn(t).length > 0).reduce(withTownMoved, rest);
}

/**
 * Towns where an older save has someone living in, a gang based in, or a
 * business in a building that's no longer on the map, or that became a
 * warehouse or depot with no business in it yet.
 */
function townsWithMovedBuildings(world: WorldState): string[] {
  const kindOf = (id: string): BuildingKind | null => {
    try {
      return buildingById(id).kind;
    } catch {
      return null;
    }
  };
  const towns = new Set<string>();
  const check = (buildingId: string | null, fits: (kind: BuildingKind | null) => boolean) => {
    if (buildingId !== null && !fits(kindOf(buildingId))) towns.add(buildingId.split('/')[0]);
  };
  // (Towns generated by an earlier upgrade already have their warehouses and depots, with a business in each.)
  const businesses = new Set(Object.values(world.markets).map((m) => m.buildingId));
  const livable = (id: string | null) => id === null || businesses.has(id) || ['home', 'storefront', 'farm'].includes(kindOf(id) ?? 'gone');
  for (const p of Object.values(world.people)) check(p.homeId, () => livable(p.homeId));
  for (const g of Object.values(world.gangs)) check(g.homeId, () => livable(g.homeId));
  const buildingFor = { shop: 'storefront', farm: 'farm', distributor: 'warehouse', depot: 'depot', bank: 'storefront', luxury: 'storefront', mine: 'mine', factory: 'factory', builder: 'storefront', media: 'storefront', vet: 'storefront', creatureStore: 'storefront', breeder: 'storefront', kennel: 'storefront', trainer: 'storefront', pit: 'storefront', mill: 'storefront', workshop: 'storefront', clothing: 'storefront', brewery: 'storefront', tavern: 'storefront', barber: 'storefront', sawmill: 'storefront', joinery: 'storefront', furniture: 'storefront', papermill: 'storefront', press: 'storefront', newsstand: 'storefront', roaster: 'storefront', cafe: 'storefront' } as const;
  for (const m of Object.values(world.markets)) check(m.buildingId, (kind) => kind === buildingFor[m.kind ?? 'shop'] || (m.kind === 'pit' && kind === 'arena'));
  return [...towns].sort();
}

/** Random traits that always come out the same for the same id. */
function traitsFromId(id: string): Traits {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
  const random = new SeededRandom(seed >>> 0);
  const trait = () => Math.round(random.next() * 100) / 100;
  return { ambition: trait(), ruthlessness: trait(), nerve: trait() };
}

/**
 * Checks that some data (for example, parsed from localStorage or an
 * imported file) is a valid save, upgrading it from an older version if
 * needed. Never throws: problems are reported in the result.
 */
export function parseSave(raw: unknown): ParseResult {
  try {
    return { ok: true, save: validate(migrate(raw)) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function migrate(raw: unknown): Record<string, unknown> {
  let data = asObject(raw, 'save');
  let version = data.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new Error('Save has no valid version number');
  }
  if (version > SAVE_VERSION) {
    throw new Error(`Save is from a newer version of the game (v${version}; this game reads up to v${SAVE_VERSION})`);
  }
  while (version < SAVE_VERSION) {
    const upgrade = MIGRATIONS[version];
    if (!upgrade) throw new Error(`Don't know how to upgrade a v${version} save`);
    data = upgrade(data);
    version++;
  }
  return data;
}

function validate(data: Record<string, unknown>): SaveData {
  const savedAt = asString(data.savedAt, 'savedAt');
  const mapId = asString(data.mapId, 'mapId');
  const map = asArray(data.map, 'map').map((row, i) => asString(row, `map row ${i}`));
  parseAsciiMap(map); // Throws on uneven rows or unknown tiles.

  const player = asObject(data.player, 'player');
  const facing = player.facing;
  if (!DIRECTIONS.includes(facing as Direction)) throw new Error('player.facing is not a direction');

  let party: Creature[] | null = null;
  if (data.playerState !== undefined) {
    const playerState = asObject(data.playerState, 'playerState');
    party = asArray(playerState.party, 'party').map((c, i) => asCreature(c, `party[${i}]`));
    if (party.length > MAX_PARTY_SIZE) throw new Error(`party has more than ${MAX_PARTY_SIZE} creatures`);
  }

  const npcs: Record<string, NpcState> = {};
  for (const [id, state] of Object.entries(asObject(data.npcs, 'npcs'))) {
    const npc = asObject(state, `npcs.${id}`);
    npcs[id] = { timesTalkedTo: asWholeNumber(npc.timesTalkedTo, `npcs.${id}.timesTalkedTo`, 0) };
  }

  return {
    version: SAVE_VERSION,
    savedAt,
    mapId,
    map,
    player: { x: asFiniteNumber(player.x, 'player.x'), y: asFiniteNumber(player.y, 'player.y'), facing: facing as Direction },
    ...(party ? { playerState: { party } } : {}),
    npcs,
    world: asWorldState(data.world),
    ...(data.story !== undefined ? { story: withoutLostBuildings({ ...parseStory(data.story), ...asTaken(data.story) }) } : {}),
    ...(data.badges !== undefined ? { badges: parseBadges(data.badges) } : {}),
    ...(data.character !== undefined ? { character: parseCharacter(data.character, 'character') } : {}),
    ...(data.ground !== undefined ? { ground: asGround(data.ground) } : {}),
  };
}

/**
 * The story without its notes of buildings that are no longer on the map (a town's layout can change between versions:
 * the juice bar's did when the city became five boroughs, 2026-12-24). The story picks another when it needs one.
 */
function withoutLostBuildings(story: StoryState): StoryState {
  const isLost = (note: string) => {
    if (!/^[a-z-]+\/[a-z0-9/-]+$/.test(note)) return false; // Not a building's id.
    try {
      buildingById(note);
      return false;
    } catch {
      return true;
    }
  };
  return { ...story, choices: Object.fromEntries(Object.entries(story.choices).filter(([, note]) => !isLost(note))) };
}

/** The creature the men in suits kept (story/ranchPrice.ts), if they have one. */
function asTaken(story: unknown): Pick<StoryState, 'taken'> {
  const raw = asObject(story, 'story').taken;
  if (raw === undefined) return {};
  const taken = asObject(raw, 'story.taken');
  const hybridId = asString(taken.hybridId, 'story.taken.hybridId');
  if (!HYBRIDS.some((h) => h.id === hybridId)) throw new Error('story.taken.hybridId is not a hybrid');
  return { taken: { creature: asCreature(taken.creature, 'story.taken.creature'), hybridId } };
}

/** Scorched ground growing back: a list of [x, y, tile, day], all whole numbers, the tile a real one. */
function asGround(value: unknown): [number, number, number, number][] {
  if (!Array.isArray(value)) throw new Error('ground should be a list');
  return value.map((entry, i) => {
    if (!Array.isArray(entry) || entry.length !== 4 || !entry.every((n) => Number.isInteger(n) && n >= 0)) {
      throw new Error(`ground[${i}] should be four whole numbers: x, y, tile and day`);
    }
    if (entry[2] >= TILE_COUNT) throw new Error(`ground[${i}] names a tile that doesn't exist`);
    return [entry[0], entry[1], entry[2], entry[3]] as [number, number, number, number];
  });
}

/** Joke goods sold in an evening, in coins. */
function asGoodsSold(value: unknown, what: string): GoodsSold {
  const sold = asObject(value, what);
  return { 'cherry-leaves': asWholeNumber(sold['cherry-leaves'], `${what}.cherry-leaves`, 0), 'zoom-dust': asWholeNumber(sold['zoom-dust'], `${what}.zoom-dust`, 0) };
}

const WAR_SIDES = ['attack', 'defend'] as const;
const asSide = (value: unknown, what: string): WarSide => asOneOf(value, [...WAR_SIDES], what) as WarSide;
function asScore(value: unknown, what: string): Record<WarSide, number> {
  const score = asObject(value, what);
  return { attack: asWholeNumber(score.attack, `${what}.attack`, 0), defend: asWholeNumber(score.defend, `${what}.defend`, 0) };
}

/** A gang war, declared or being fought. */
function asWar(id: string, value: unknown, what: string): GangWar {
  const war = asObject(value, what);
  const allies = asObject(war.allies, `${what}.allies`);
  const alliesOn = (side: WarSide) =>
    asArray(allies[side], `${what}.allies.${side}`).map((raw, i) => {
      const ally = asObject(raw, `${what}.allies.${side}[${i}]`);
      return { gangId: asString(ally.gangId, `${what}.allies.${side}[${i}].gangId`), percent: asWholeNumber(ally.percent, `${what}.allies.${side}[${i}].percent`, 0) };
    });
  return {
    id,
    attackerId: asString(war.attackerId, `${what}.attackerId`),
    defenderId: asString(war.defenderId, `${what}.defenderId`),
    townId: asString(war.townId, `${what}.townId`),
    declaredDay: asWholeNumber(war.declaredDay, `${what}.declaredDay`, 0),
    startsDay: asWholeNumber(war.startsDay, `${what}.startsDay`, 0),
    allies: { attack: alliesOn('attack'), defend: alliesOn('defend') },
    score: asScore(war.score, `${what}.score`),
    begged: asArray(war.begged, `${what}.begged`).map((s, i) => asSide(s, `${what}.begged[${i}]`)),
    ...(war.spared === undefined ? {} : { spared: asBoolean(war.spared, `${what}.spared`) }),
    ...(war.playerFought === undefined ? {} : { playerFought: asWholeNumber(war.playerFought, `${what}.playerFought`, 0) }),
    ...(war.playerWon === undefined ? {} : { playerWon: asSide(war.playerWon, `${what}.playerWon`) }),
  };
}

/** War news. */
function asWarEvent(e: Record<string, unknown>, what: string): GangWarEvent {
  const text = (key: string) => (e[key] === undefined ? {} : { [key]: asString(e[key], `${what}.${key}`) });
  const count = (key: string) => (e[key] === undefined ? {} : { [key]: asWholeNumber(e[key], `${what}.${key}`, 0) });
  return {
    type: 'gang-war',
    day: asWholeNumber(e.day, `${what}.day`, 1),
    marketId: null,
    act: asOneOf(e.act, ['declared', 'joined', 'paid-off', 'night', 'won', 'called-off'], `${what}.act`) as GangWarEvent['act'],
    ownerId: e.ownerId === null ? null : asString(e.ownerId, `${what}.ownerId`),
    townId: asString(e.townId, `${what}.townId`),
    attackerId: asString(e.attackerId, `${what}.attackerId`),
    attackerName: asString(e.attackerName, `${what}.attackerName`),
    defenderId: asString(e.defenderId, `${what}.defenderId`),
    defenderName: asString(e.defenderName, `${what}.defenderName`),
    ...count('startsDay'),
    ...(e.side === undefined ? {} : { side: asSide(e.side, `${what}.side`) }),
    ...text('allyId'),
    ...text('allyName'),
    ...count('percent'),
    ...text('payerId'),
    ...count('coins'),
    ...(e.score === undefined ? {} : { score: asScore(e.score, `${what}.score`) }),
    ...(e.wrecked === undefined ? {} : { wrecked: asStringList(e.wrecked, `${what}.wrecked`) }),
    ...text('loserBossId'),
    ...count('joined'),
    ...count('turf'),
  };
}

/** The player's campaign to run their gang. */
function asGangCampaign(value: unknown, what: string): GangCampaign {
  const campaign = asObject(value, what);
  const leaned = Object.entries(asObject(campaign.leaned, `${what}.leaned`)).map(([id, gaveIn]) => [id, asBoolean(gaveIn, `${what}.leaned.${id}`)] as const);
  return { stands: asBoolean(campaign.stands, `${what}.stands`), leaned: Object.fromEntries(leaned) };
}

/** A gang boss's standing orders. */
function asOrders(value: unknown, what: string): GangOrders {
  const orders = asObject(value, what);
  return {
    squeeze: asOneOf(orders.squeeze, SQUEEZE_ORDERS, `${what}.squeeze`) as GangOrders['squeeze'],
    refusals: asOneOf(orders.refusals, REFUSAL_ORDERS, `${what}.refusals`) as GangOrders['refusals'],
    skim: asOneOf(orders.skim, SKIM_ORDERS, `${what}.skim`) as GangOrders['skim'],
  };
}

function asWorldState(value: unknown): WorldState {
  const world = asObject(value, 'world');
  const rngSeed = asWholeNumber(world.rngSeed, 'world.rngSeed', 0);
  if (rngSeed > 0xffffffff) throw new Error('world.rngSeed is too large');
  const msIntoDay = asFiniteNumber(world.msIntoDay, 'world.msIntoDay');
  if (msIntoDay < 0) throw new Error('world.msIntoDay is negative');

  const people: Record<string, PersonState> = {};
  for (const [id, raw] of Object.entries(asObject(world.people, 'world.people'))) {
    const person = asObject(raw, `world.people.${id}`);
    people[id] = {
      name: asString(person.name, `world.people.${id}.name`),
      role: asOneOf(person.role, ROLES, `world.people.${id}.role`) as Role,
      bank: asWholeInteger(person.bank, `world.people.${id}.bank`),
      homeless: asBoolean(person.homeless, `world.people.${id}.homeless`),
      homeId: person.homeId === null ? null : asBuildingId(person.homeId, `world.people.${id}.homeId`),
      townId: asTown(person.townId, `world.people.${id}.townId`),
      traits: asTraits(person.traits, `world.people.${id}.traits`),
      notoriety: asWholeNumber(person.notoriety, `world.people.${id}.notoriety`, 0),
      ...(person.hits === undefined ? {} : { hits: asWholeNumber(person.hits, `world.people.${id}.hits`, 1) }),
      ...(person.vampire === undefined ? {} : asBoolean(person.vampire, `world.people.${id}.vampire`) ? { vampire: true as const } : {}),
      ...(person.goods === undefined ? {} : { goods: asGoods(person.goods, `world.people.${id}.goods`) }),
      jailedUntil: person.jailedUntil === null ? null : asWholeNumber(person.jailedUntil, `world.people.${id}.jailedUntil`, 1),
      ...(person.threatenedDay === undefined ? {} : { threatenedDay: asWholeNumber(person.threatenedDay, `world.people.${id}.threatenedDay`, 1) }),
      ...(person.bankruptUntil === undefined ? {} : { bankruptUntil: asWholeNumber(person.bankruptUntil, `world.people.${id}.bankruptUntil`, 1) }),
      ...(person.timesThreatened === undefined ? {} : { timesThreatened: asWholeNumber(person.timesThreatened, `world.people.${id}.timesThreatened`, 0) }),
      ...(person.creatures === undefined
        ? {}
        : { creatures: asArray(person.creatures, `world.people.${id}.creatures`).map((c, i) => asCreature(c, `world.people.${id}.creatures[${i}]`)) }),
      ...(person.items === undefined ? {} : { items: asInventory(person.items, `world.people.${id}.items`) }),
      ...(person.pitStreak === undefined ? {} : { pitStreak: asInteger(person.pitStreak, `world.people.${id}.pitStreak`) }),
      ...(person.arrivedDay === undefined ? {} : { arrivedDay: asWholeNumber(person.arrivedDay, `world.people.${id}.arrivedDay`, 0) }),
      ...(person.pitRung === undefined ? {} : { pitRung: asWholeNumber(person.pitRung, `world.people.${id}.pitRung`, 0) }),
      ...(person.pitWins === undefined ? {} : { pitWins: asWholeNumber(person.pitWins, `world.people.${id}.pitWins`, 0) }),
      ...(person.pitLosses === undefined ? {} : { pitLosses: asWholeNumber(person.pitLosses, `world.people.${id}.pitLosses`, 0) }),
      ...(person.look === undefined ? {} : { look: parseLook(person.look, `world.people.${id}.look`) }),
      ...(person.kennel === undefined
        ? {}
        : {
            kennel: {
              at: asObject(person.kennel, `world.people.${id}.kennel`).at === null ? null : asString(asObject(person.kennel, `world.people.${id}.kennel`).at, `world.people.${id}.kennel.at`),
              creatures: asArray(asObject(person.kennel, `world.people.${id}.kennel`).creatures, `world.people.${id}.kennel.creatures`).map((c, i) =>
                asCreature(c, `world.people.${id}.kennel.creatures[${i}]`),
              ),
            },
          }),
    };
    if (id === PLAYER_ID && (people[id].creatures?.length ?? 0) > MAX_PARTY_SIZE) throw new Error(`the player has more than ${MAX_PARTY_SIZE} creatures`);
    if (people[id].notoriety > JUSTICE_RULES.maxNotoriety) throw new Error(`world.people.${id}.notoriety is above ${JUSTICE_RULES.maxNotoriety}`);
    if (people[id].homeless !== (people[id].homeId === null)) {
      throw new Error(`world.people.${id} must be homeless exactly when they have no home`);
    }
  }

  const markets: Record<string, FoodMarketState> = {};
  for (const [id, raw] of Object.entries(asObject(world.markets, 'world.markets'))) {
    const market = asObject(raw, `world.markets.${id}`);
    const what = `world.markets.${id}`;
    const kind = asOneOf(market.kind, ['shop', 'farm', 'distributor', 'depot', 'bank', 'luxury', 'mine', 'factory', 'builder', 'media', 'vet', 'creatureStore', 'kennel', 'trainer', 'pit', 'mill', 'workshop', 'clothing', 'brewery', 'tavern', 'barber', 'sawmill', 'joinery', 'furniture', 'papermill', 'press', 'newsstand', 'roaster', 'cafe'], `${what}.kind`) as BusinessKind;
    markets[id] = {
      id,
      kind,
      ownerId: asString(market.ownerId, `${what}.ownerId`),
      // (A council's clinic is a vet in the town hall: clinicSimulation.ts.)
      buildingId: asBuildingId(market.buildingId, `${what}.buildingId`, ({ shop: 'storefront', farm: 'farm', distributor: 'warehouse', depot: 'depot', bank: 'storefront', luxury: 'storefront', mine: 'mine', factory: 'factory', builder: 'storefront', media: 'storefront', vet: ['storefront', 'municipal'], creatureStore: 'storefront', breeder: 'storefront', kennel: 'storefront', trainer: 'storefront', pit: ['storefront', 'arena'], mill: 'storefront', workshop: 'storefront', clothing: 'storefront', brewery: 'storefront', tavern: 'storefront', barber: 'storefront', sawmill: 'storefront', joinery: 'storefront', furniture: 'storefront', papermill: 'storefront', press: 'storefront', newsstand: 'storefront', roaster: 'storefront', cafe: 'storefront' } as const)[kind]),
      basePrice: asWholeNumber(market.basePrice, `${what}.basePrice`, 1),
      price: asWholeNumber(market.price, `${what}.price`, 1),
      stock: asWholeNumber(market.stock, `${what}.stock`, 0),
      cash: asInteger(market.cash, `${what}.cash`),
      rent: asWholeNumber(market.rent, `${what}.rent`, 0),
      wrecked: asBoolean(market.wrecked, `${what}.wrecked`),
      workers: asArray(market.workers, `${what}.workers`).map((w, i) => asWorker(w, `${what}.workers[${i}]`)),
      profitHistory: asArray(market.profitHistory, `${what}.profitHistory`).map((p, i) =>
        asInteger(p, `${what}.profitHistory[${i}]`),
      ),
      regulars: asWholeNumber(market.regulars, `${what}.regulars`, 0),
      ...(market.material === undefined ? {} : { material: asOneOf(market.material, MATERIALS, `${what}.material`) as Material }),
      ...(market.crop === undefined ? {} : { crop: asOneOf(market.crop, CROPS, `${what}.crop`) as Crop }),
      ...(market.wageOffer === undefined ? {} : { wageOffer: asWholeNumber(market.wageOffer, `${what}.wageOffer`, 0) }),
      // The chain engine's smoothed items a day and drifting wage (2026-12-10, see chainEngine.ts).
      ...(market.handled === undefined ? {} : { handled: asNonNegative(market.handled, `${what}.handled`) }),
      ...(market.wageLevel === undefined ? {} : { wageLevel: asNonNegative(market.wageLevel, `${what}.wageLevel`) }),
      ...(market.usualRent === undefined ? {} : { usualRent: asWholeNumber(market.usualRent, `${what}.usualRent`, 0) }),
      ...(market.requested === undefined ? {} : { requested: asWholeNumber(market.requested, `${what}.requested`, 0) }),
      ...(market.setPrice === undefined ? {} : { setPrice: asWholeNumber(market.setPrice, `${what}.setPrice`, 1) }),
      ...(market.cutPercent === undefined ? {} : { cutPercent: asWholeNumber(market.cutPercent, `${what}.cutPercent`, 0) }),
      ...(market.setWage === undefined ? {} : { setWage: asWholeNumber(market.setWage, `${what}.setWage`, 1) }),
      ...(market.grudge === undefined ? {} : { grudge: asWholeNumber(market.grudge, `${what}.grudge`, 0) }),
      ...(market.dispute === undefined ? {} : { dispute: { kind: asOneOf(asObject(market.dispute, `${what}.dispute`).kind, ['strike', 'boycott'], `${what}.dispute.kind`) as 'strike' | 'boycott', untilDay: asWholeNumber(asObject(market.dispute, `${what}.dispute`).untilDay, `${what}.dispute.untilDay`, 0) } }),
      ...(market.terms === undefined
        ? {}
        : {
            terms: {
              kind: asOneOf(asObject(market.terms, `${what}.terms`).kind, ['strike', 'boycott'], `${what}.terms.kind`) as 'strike' | 'boycott',
              outcome: asOneOf(asObject(market.terms, `${what}.terms`).outcome, ['gave-in', 'held-out'], `${what}.terms.outcome`) as 'gave-in' | 'held-out',
              untilDay: asWholeNumber(asObject(market.terms, `${what}.terms`).untilDay, `${what}.terms.untilDay`, 0),
            },
          }),
      ...(market.staffByHand === undefined ? {} : { staffByHand: asBoolean(market.staffByHand, `${what}.staffByHand`) }),
      ...(market.bankruptcyDeclared === undefined ? {} : { bankruptcyDeclared: asBoolean(market.bankruptcyDeclared, `${what}.bankruptcyDeclared`) }),
      ...(market.closeDeclared === undefined ? {} : { closeDeclared: asBoolean(market.closeDeclared, `${what}.closeDeclared`) }),
      ...(market.repairDaysLeft === undefined ? {} : { repairDaysLeft: asWholeNumber(market.repairDaysLeft, `${what}.repairDaysLeft`, 1) }),
      ...(market.partners === undefined
        ? {}
        : {
            partners: Object.fromEntries(
              Object.entries(asObject(market.partners, `${what}.partners`)).map(([p, share]) => [p, asWholeNumber(share, `${what}.partners.${p}`, 1)]),
            ),
          }),
      ...(market.pens === undefined ? {} : { pens: asArray(market.pens, `${what}.pens`).map((c, i) => asCreature(c, `${what}.pens[${i}]`)) }),
      ...(market.consigned === undefined
        ? {}
        : {
            consigned: asArray(market.consigned, `${what}.consigned`).map((raw, i) => {
              const c = asObject(raw, `${what}.consigned[${i}]`);
              return { creature: asCreature(c.creature, `${what}.consigned[${i}].creature`), sellerId: asString(c.sellerId, `${what}.consigned[${i}].sellerId`), since: asWholeNumber(c.since, `${what}.consigned[${i}].since`, 0) };
            }),
          }),
      ...(market.guard === undefined ? {} : { guard: asCreature(market.guard, `${what}.guard`) }),
      ...(market.card === undefined ? {} : { card: asPitCard(market.card, `${what}.card`) }),
    };
    if (['mine', 'factory', 'luxury', 'builder'].includes(kind) && markets[id].material === undefined) throw new Error(`${what} has no line (material)`);
    if (Object.values(markets).some((m) => m.id !== id && m.buildingId === markets[id].buildingId)) {
      throw new Error(`${what} shares its building with another market`);
    }
    if (markets[id].profitHistory.length > WORK_RULES.profitDaysRemembered) {
      throw new Error(`${what}.profitHistory remembers more than ${WORK_RULES.profitDaysRemembered} days`);
    }
  }

  const gangs: Record<string, GangState> = {};
  for (const [id, raw] of Object.entries(asObject(world.gangs, 'world.gangs'))) {
    const gang = asObject(raw, `world.gangs.${id}`);
    const rackets: Record<string, RacketState> = {};
    for (const [marketId, rawRacket] of Object.entries(asObject(gang.rackets, `world.gangs.${id}.rackets`))) {
      const racket = asObject(rawRacket, `world.gangs.${id}.rackets.${marketId}`);
      const what = `world.gangs.${id}.rackets.${marketId}`;
      rackets[marketId] = {
        demand: asWholeNumber(racket.demand, `${what}.demand`, 0),
        nextCollectionDay: asWholeNumber(racket.nextCollectionDay, `${what}.nextCollectionDay`, 1),
        strikes: asWholeNumber(racket.strikes, `${what}.strikes`, 0),
        timesPunished: asWholeNumber(racket.timesPunished, `${what}.timesPunished`, 0),
        incomeSeen: asInteger(racket.incomeSeen, `${what}.incomeSeen`),
      };
    }
    gangs[id] = {
      id,
      name: asString(gang.name, `world.gangs.${id}.name`),
      bank: asWholeNumber(gang.bank, `world.gangs.${id}.bank`, 0),
      memberIds: asArray(gang.memberIds, `world.gangs.${id}.memberIds`).map((m, i) =>
        asString(m, `world.gangs.${id}.memberIds[${i}]`),
      ),
      homeId: gang.homeId === null ? null : asBuildingId(gang.homeId, `world.gangs.${id}.homeId`),
      lastProvided: Object.fromEntries(
        Object.entries(asObject(gang.lastProvided, `world.gangs.${id}.lastProvided`)).map(([member, provided]) => [
          member,
          asWholeNumber(provided, `world.gangs.${id}.lastProvided.${member}`, 0),
        ]),
      ),
      rackets,
      ...(gang.recentShare === undefined ? {} : { recentShare: asFiniteNumber(gang.recentShare, `world.gangs.${id}.recentShare`) }),
      ...(gang.goodsSold === undefined ? {} : { goodsSold: asGoodsSold(gang.goodsSold, `world.gangs.${id}.goodsSold`) }),
      ...(gang.stash === undefined ? {} : { stash: asGoods(gang.stash, `world.gangs.${id}.stash`) }),
      ...(gang.trade === undefined ? {} : { trade: Object.fromEntries(Object.entries(asObject(gang.trade, `world.gangs.${id}.trade`)).map(([town, n]) => [town, asFiniteNumber(n, `world.gangs.${id}.trade.${town}`)])) }),
      ...(gang.lastWarDay === undefined ? {} : { lastWarDay: asWholeNumber(gang.lastWarDay, `world.gangs.${id}.lastWarDay`, 0) }),
      ...(gang.clients === undefined
        ? {}
        : { clients: Object.fromEntries(Object.entries(asObject(gang.clients, `world.gangs.${id}.clients`)).map(([who, paid]) => [who, asWholeNumber(paid, `world.gangs.${id}.clients.${who}`, 0)])) }),
      ...(gang.campaign === undefined ? {} : { campaign: asGangCampaign(gang.campaign, `world.gangs.${id}.campaign`) }),
      ...(gang.orders === undefined ? {} : { orders: asOrders(gang.orders, `world.gangs.${id}.orders`) }),
      ...(gang.cutPercent === undefined ? {} : { cutPercent: asFiniteNumber(gang.cutPercent, `world.gangs.${id}.cutPercent`) }),
      // Missing in older saves: no leader yet, and a neutral mood.
      ...(gang.leaderId === undefined ? {} : { leaderId: gang.leaderId === null ? null : asString(gang.leaderId, `world.gangs.${id}.leaderId`) }),
      ...(gang.lastJudged === undefined
        ? {}
        : {
            lastJudged: {
              bank: asFiniteNumber(asObject(gang.lastJudged, `world.gangs.${id}.lastJudged`).bank, `world.gangs.${id}.lastJudged.bank`),
              members: asWholeNumber(asObject(gang.lastJudged, `world.gangs.${id}.lastJudged`).members, `world.gangs.${id}.lastJudged.members`, 0),
            },
          }),
      ...(gang.leaderMood === undefined ? {} : { leaderMood: asWholeNumber(gang.leaderMood, `world.gangs.${id}.leaderMood`, -1000) }),
    };
  }

  const officers: Record<string, OfficerState> = {};
  for (const [id, raw] of Object.entries(asObject(world.officers, 'world.officers'))) {
    const officer = asObject(raw, `world.officers.${id}`);
    const beats: Record<string, BeatState> = {};
    for (const [marketId, rawBeat] of Object.entries(asObject(officer.beats, `world.officers.${id}.beats`))) {
      const what = `world.officers.${id}.beats.${marketId}`;
      const beat = asObject(rawBeat, what);
      const trust = asFiniteNumber(beat.trust, `${what}.trust`);
      if (trust < 0 || trust > 1) throw new Error(`${what}.trust is not between 0 and 1`);
      let bribe: Bribe | null = null;
      if (beat.bribe !== null) {
        const b = asObject(beat.bribe, `${what}.bribe`);
        bribe = { payerId: asString(b.payerId, `${what}.bribe.payerId`), amount: asWholeNumber(b.amount, `${what}.bribe.amount`, 0) };
      }
      beats[marketId] = { fee: asWholeNumber(beat.fee, `${what}.fee`, 0), trust, bribe };
    }
    // Rank and bribes taken are missing in older saves: rank 0, no bribes.
    officers[id] = {
      id,
      beats,
      ...(officer.rank === undefined ? {} : { rank: asWholeNumber(officer.rank, `world.officers.${id}.rank`, 0) }),
      ...(officer.bribesTaken === undefined ? {} : { bribesTaken: asWholeNumber(officer.bribesTaken, `world.officers.${id}.bribesTaken`, 0) }),
    };
  }

  const relationships = parseRelationships(world.relationships);
  const reasons = parseReasons(world.reasons);
  const politicians: Record<string, PoliticianState> = {};
  for (const [id, raw] of Object.entries(asObject(world.politicians, 'world.politicians'))) {
    const politician = asObject(raw, `world.politicians.${id}`);
    const offers: Record<string, OfferHistory> = {};
    for (const [marketId, rawOffer] of Object.entries(asObject(politician.offers, `world.politicians.${id}.offers`))) {
      const what = `world.politicians.${id}.offers.${marketId}`;
      const offer = asObject(rawOffer, what);
      offers[marketId] = {
        lastOfferDay: asWholeNumber(offer.lastOfferDay, `${what}.lastOfferDay`, 1),
        refusals: asWholeNumber(offer.refusals, `${what}.refusals`, 0),
      };
    }
    politicians[id] = { id, offers };
  }

  // Everyone the simulation refers to must be a person.
  const mustBePerson = (personId: string, what: string) => {
    if (!people[personId]) throw new Error(`${what} (${personId}) is not one of world.people`);
  };
  for (const market of Object.values(markets)) {
    mustBePerson(market.ownerId, `world.markets.${market.id}.ownerId`);
    for (const w of market.workers) mustBePerson(w.personId, `a worker at world.markets.${market.id}`);
  }
  for (const gang of Object.values(gangs)) for (const m of gang.memberIds) mustBePerson(m, `a member of world.gangs.${gang.id}`);
  for (const id of Object.keys(officers)) mustBePerson(id, `world.officers.${id}`);
  for (const id of Object.keys(politicians)) mustBePerson(id, `world.politicians.${id}`);

  const towns = asStringList(world.towns, 'world.towns').map((t, i) => asTown(t, `world.towns[${i}]`));
  if (towns.length === 0) throw new Error('world.towns is empty');
  if (new Set(towns).size !== towns.length) throw new Error('world.towns names a town twice');
  for (const [id, person] of Object.entries(people)) {
    if (!towns.includes(person.townId)) throw new Error(`world.people.${id} belongs to ${person.townId}, which isn't one of world.towns`);
  }

  const spending: Record<string, number> = {};
  for (const [town, amount] of Object.entries(asObject(world.spending, 'world.spending'))) {
    spending[asTown(town, 'a town in world.spending')] = asWholeNumber(amount, `world.spending.${town}`, 0);
  }

  const departed: Record<string, DepartedPerson> = {};
  for (const [id, raw] of Object.entries(asObject(world.departed, 'world.departed'))) {
    const what = `world.departed.${id}`;
    const gone = asObject(raw, what);
    if (people[id]) throw new Error(`${what} has left, but is still one of world.people`);
    departed[id] = {
      name: asString(gone.name, `${what}.name`),
      day: asWholeNumber(gone.day, `${what}.day`, 1),
      townId: asTown(gone.townId, `${what}.townId`),
      fate: asOneOf(gone.fate, ['left', 'killed'], `${what}.fate`) as 'left' | 'killed',
    };
  }

  const councils: Record<string, CouncilState> = {};
  for (const [townId, raw] of Object.entries(asObject(world.councils, 'world.councils'))) {
    const what = `world.councils.${townId}`;
    asTown(townId, what);
    const council = asObject(raw, what);
    // Policies, councillors and mayor are missing in older saves: the defaults, no councillors elected yet.
    const policies = council.policies === undefined ? undefined : asObject(council.policies, `${what}.policies`);
    councils[townId] = {
      treasury: asFiniteNumber(council.treasury, `${what}.treasury`),
      staff: asArray(council.staff, `${what}.staff`).map((w, i) => asWorker(w, `${what}.staff[${i}]`)),
      income: asArray(council.income, `${what}.income`).map((n, i) => asWholeNumber(n, `${what}.income[${i}]`, 0)),
      ...(policies === undefined ? {} : { policies: parsePolicies(policies) }),
      ...(council.councillors === undefined ? {} : { councillors: asArray(council.councillors, `${what}.councillors`).map((id, i) => asString(id, `${what}.councillors[${i}]`)) }),
      ...(council.mayor === undefined ? {} : { mayor: council.mayor === null ? null : asString(council.mayor, `${what}.mayor`) }),
      // (A council's food stock and printing press, from 2026-12-08, went with the chain engine on 2026-12-10: old saves' are dropped.)
    };
  }
  const property: Record<string, PropertyState> = {};
  for (const [buildingId, raw] of Object.entries(asObject(world.property, 'world.property'))) {
    const what = `world.property.${buildingId}`;
    asBuildingId(buildingId, what);
    const owned = asObject(raw, what);
    property[buildingId] = {
      ownerId: asString(owned.ownerId, `${what}.ownerId`),
      owed: asWholeNumber(owned.owed, `${what}.owed`, 0),
      payment: asWholeNumber(owned.payment, `${what}.payment`, 0),
      missed: asWholeNumber(owned.missed, `${what}.missed`, 0),
      ...(owned.lenderId !== undefined ? { lenderId: asString(owned.lenderId, `${what}.lenderId`) } : {}),
      ...(owned.interest !== undefined ? { interest: asWholeNumber(owned.interest, `${what}.interest`, 0) } : {}),
      ...(owned.ratePercent !== undefined ? { ratePercent: asRate(owned.ratePercent, `${what}.ratePercent`) } : {}),
    };
  }
  const banks: Record<string, BankVault> = {};
  for (const [id, raw] of Object.entries(asObject(world.banks, 'world.banks'))) {
    const what = `world.banks.${id}`;
    if (markets[id]?.kind !== 'bank') throw new Error(`${what} is the vault of a business that isn't a bank`);
    const bank = asObject(raw, what);
    const accounts: Record<string, number> = {};
    for (const [personId, coins] of Object.entries(asObject(bank.accounts, `${what}.accounts`))) {
      accounts[personId] = asWholeNumber(coins, `${what}.accounts.${personId}`, 1);
    }
    banks[id] = { vault: asWholeNumber(bank.vault, `${what}.vault`, 0), accounts, income: asWholeNumber(bank.income, `${what}.income`, 0) };
  }
  for (const [id, m] of Object.entries(markets)) if (m.kind === 'bank' && !banks[id]) throw new Error(`world.markets.${id} is a bank with no vault in world.banks`);
  // Loans for businesses (none in worlds from before them).
  const loans: Record<string, BusinessLoan> = {};
  for (const [id, raw] of Object.entries(world.loans === undefined ? {} : asObject(world.loans, 'world.loans'))) {
    const what = `world.loans.${id}`;
    const loan = asObject(raw, what);
    loans[id] = {
      borrowerId: asString(loan.borrowerId, `${what}.borrowerId`),
      marketId: asString(loan.marketId, `${what}.marketId`),
      share: asBoolean(loan.share, `${what}.share`),
      lenderId: asString(loan.lenderId, `${what}.lenderId`),
      owed: asWholeNumber(loan.owed, `${what}.owed`, 1),
      interest: asWholeNumber(loan.interest, `${what}.interest`, 0),
      payment: asWholeNumber(loan.payment, `${what}.payment`, 1),
      missed: asWholeNumber(loan.missed, `${what}.missed`, 0),
      ...(loan.ratePercent !== undefined ? { ratePercent: asRate(loan.ratePercent, `${what}.ratePercent`) } : {}),
      ...(loan.sellerId !== undefined ? { sellerId: asString(loan.sellerId, `${what}.sellerId`) } : {}),
    };
    if (!banks[loans[id].lenderId]) throw new Error(`${what} was lent by ${loans[id].lenderId}, which isn't a bank`);
  }
  // Advertising campaigns running (none in worlds from before advertising).
  const campaigns: Record<string, AdCampaign> = {};
  for (const [id, raw] of Object.entries(world.campaigns === undefined ? {} : asObject(world.campaigns, 'world.campaigns'))) {
    const what = `world.campaigns.${id}`;
    const campaign = asObject(raw, what);
    campaigns[id] = {
      marketId: asString(campaign.marketId, `${what}.marketId`),
      townId: asString(campaign.townId, `${what}.townId`),
      until: asWholeNumber(campaign.until, `${what}.until`, 0),
    };
  }
  // The player's council plan (none in worlds from before elections could be played).
  let playerCampaign: PlayerCampaign | undefined;
  if (world.playerCampaign !== undefined) {
    const what = 'world.playerCampaign';
    const plan = asObject(world.playerCampaign, what);
    const bid = plan.bid === null ? null : asObject(plan.bid, `${what}.bid`);
    playerCampaign = {
      // (The town the plan is for: missing in saves from before the player could stand in any town.)
      ...(plan.townId !== undefined ? { townId: asString(plan.townId, `${what}.townId`) } : {}),
      stands: asBoolean(plan.stands, `${what}.stands`),
      bid: bid === null ? null : { gangId: asString(bid.gangId, `${what}.bid.gangId`), amount: asWholeNumber(bid.amount, `${what}.bid.amount`, 1) },
      ...(plan.ads === undefined ? {} : { ads: asWholeNumber(plan.ads, `${what}.ads`, 1) }),
    };
  }
  // The President, and the player's plan for the next presidential vote (none in worlds from before 2026-12-23).
  let president: PresidentState | undefined;
  if (world.president !== undefined) {
    const held = asObject(world.president, 'world.president');
    president = {
      id: asString(held.id, 'world.president.id'),
      since: asWholeNumber(held.since, 'world.president.since', 1),
      ...(held.taxes === undefined ? {} : { taxes: specialTaxesOf(held.taxes, 'world.president.taxes') }),
      ...(held.raised === undefined ? {} : { raised: asWholeNumber(held.raised, 'world.president.raised', 0) }),
      ...(held.kept === undefined ? {} : { kept: asWholeNumber(held.kept, 'world.president.kept', 0) }),
    };
  }
  let presidentialCampaign: PresidentialCampaign | undefined;
  if (world.presidentialCampaign !== undefined) {
    const what = 'world.presidentialCampaign';
    const plan = asObject(world.presidentialCampaign, what);
    const bids = Object.entries(asObject(plan.bids, `${what}.bids`)).map(([gangId, amount]) => [gangId, asWholeNumber(amount, `${what}.bids.${gangId}`, 1)] as const);
    presidentialCampaign = { stands: asBoolean(plan.stands, `${what}.stands`), bids: Object.fromEntries(bids), ...(plan.ads === undefined ? {} : { ads: asWholeNumber(plan.ads, `${what}.ads`, 1) }) };
  }
  // The councillor's bargains (none in worlds from before they existed).
  const bargains: Record<string, Bargain> = {};
  for (const [id, raw] of Object.entries(world.bargains === undefined ? {} : asObject(world.bargains, 'world.bargains'))) {
    const what = `world.bargains.${id}`;
    const bargain = asObject(raw, what);
    bargains[id] = {
      marketId: asString(bargain.marketId, `${what}.marketId`),
      ownerId: asString(bargain.ownerId, `${what}.ownerId`),
      price: asWholeNumber(bargain.price, `${what}.price`, 1),
      until: asWholeNumber(bargain.until, `${what}.until`, 0),
    };
  }
  // Repairs builder firms are doing (none in worlds from before they did them).
  const repairs: Record<string, RepairJob> = {};
  for (const [id, raw] of Object.entries(world.repairs === undefined ? {} : asObject(world.repairs, 'world.repairs'))) {
    const what = `world.repairs.${id}`;
    const job = asObject(raw, what);
    const builderId = job.builderId === null ? null : asString(job.builderId, `${what}.builderId`);
    repairs[id] = {
      builderId,
      loads: asWholeNumber(job.loads, `${what}.loads`, 1),
      laid: asWholeNumber(job.laid, `${what}.laid`, 0),
      pricePerLoad: asWholeNumber(job.pricePerLoad, `${what}.pricePerLoad`, 1),
      startedDay: asWholeNumber(job.startedDay, `${what}.startedDay`, 0),
    };
    if (!markets[id]) throw new Error(`${what} is for ${id}, which isn't one of world.markets`);
    if (repairs[id].laid > repairs[id].loads) throw new Error(`${what} has more loads laid than it takes`);
  }
  // When each kind of business last failed in each town (none in worlds from before 2026-12-10).
  const failedLately: Record<string, number> = {};
  for (const [key, day] of Object.entries(world.failedLately === undefined ? {} : asObject(world.failedLately, 'world.failedLately'))) {
    if (!/^[^|]+\|[A-Za-z]+$/.test(key)) throw new Error(`world.failedLately has a key that isn't "<town>|<kind>": ${key}`);
    failedLately[key] = asWholeNumber(day, `world.failedLately.${key}`, 0);
  }
  // Offers for the player's businesses (none in worlds from before them).
  const offers: Record<string, SaleOffer> = {};
  for (const [id, raw] of Object.entries(world.offers === undefined ? {} : asObject(world.offers, 'world.offers'))) {
    const what = `world.offers.${id}`;
    const offer = asObject(raw, what);
    offers[id] = {
      buyerId: asString(offer.buyerId, `${what}.buyerId`),
      marketId: asString(offer.marketId, `${what}.marketId`),
      price: asWholeNumber(offer.price, `${what}.price`, 1),
      day: asWholeNumber(offer.day, `${what}.day`, 1),
      untilDay: asWholeNumber(offer.untilDay, `${what}.untilDay`, 1),
    };
    if (!people[offers[id].buyerId]) throw new Error(`${what} is from ${offers[id].buyerId}, who isn't one of world.people`);
    if (!markets[offers[id].marketId]) throw new Error(`${what} is for ${offers[id].marketId}, which isn't one of world.markets`);
  }
  // Offers for the player's buildings (none in worlds from before them).
  const buildingOffers: Record<string, BuildingOffer> = {};
  for (const [id, raw] of Object.entries(world.buildingOffers === undefined ? {} : asObject(world.buildingOffers, 'world.buildingOffers'))) {
    const what = `world.buildingOffers.${id}`;
    const offer = asObject(raw, what);
    buildingOffers[id] = {
      buyerId: asString(offer.buyerId, `${what}.buyerId`),
      buildingId: asBuildingId(offer.buildingId, `${what}.buildingId`),
      price: asWholeNumber(offer.price, `${what}.price`, 1),
      day: asWholeNumber(offer.day, `${what}.day`, 1),
      untilDay: asWholeNumber(offer.untilDay, `${what}.untilDay`, 1),
    };
    if (!people[buildingOffers[id].buyerId]) throw new Error(`${what} is from ${buildingOffers[id].buyerId}, who isn't one of world.people`);
  }
  // Buildings put up on plots (none in worlds from before construction).
  const built: Record<string, BuiltBuilding> = {};
  for (const [id, raw] of Object.entries(world.built === undefined ? {} : asObject(world.built, 'world.built'))) {
    const what = `world.built.${id}`;
    // A floor of a high-rise (checked once every building is read, below).
    if (readFloorUnitId(id)) {
      if (!towns.includes(id.split('/')[0])) throw new Error(`${what} is in ${id.split('/')[0]}, which isn't one of world.towns`);
      built[id] = { day: asWholeNumber(asObject(raw, what).day, `${what}.day`, 0) };
      continue;
    }
    const where = readPlotBuildingId(id);
    if (!where) throw new Error(`${what} is not a building on one of a town's plots, or a floor of a high-rise`);
    if (!towns.includes(where.townId)) throw new Error(`${what} is in ${where.townId}, which isn't one of world.towns`);
    if (Object.keys(built).some((other) => readPlotBuildingId(other)?.townId === where.townId && readPlotBuildingId(other)?.plotIndex === where.plotIndex)) {
      throw new Error(`${what} is on a plot that already has a building`);
    }
    built[id] = { day: asWholeNumber(asObject(raw, what).day, `${what}.day`, 0) };
  }
  for (const id of Object.keys(built)) {
    const floor = readFloorUnitId(id);
    if (!floor) continue;
    if (readPlotBuildingId(floor.baseId) && !built[floor.baseId]) throw new Error(`world.built.${id} is a floor on ${floor.baseId}, which hasn't been built`);
    if (floorsOf(floor.baseId, built) < floor.floor) throw new Error(`world.built.${id} is a floor with a floor below it, or the rest of its own, not built`);
  }
  // Buildings going up (none in worlds from before construction).
  // Ports and railroads (2026-12-08): missing in older saves, so none yet.
  const shipping: Record<string, ShippingHub> = {};
  for (const [id, raw] of Object.entries(world.shipping === undefined ? {} : asObject(world.shipping, 'world.shipping'))) {
    const what = `world.shipping.${id}`;
    const hub = asObject(raw, what);
    if (hub.kind !== 'port' && hub.kind !== 'railroad') throw new Error(`${what}.kind is not a port or a railroad`);
    shipping[id] = {
      id: asString(hub.id, `${what}.id`),
      kind: hub.kind,
      ownerId: hub.ownerId === null ? null : asString(hub.ownerId, `${what}.ownerId`),
      townId: asString(hub.townId, `${what}.townId`),
      staff: asArray(hub.staff, `${what}.staff`).map((w, i) => asWorker(w, `${what}.staff[${i}]`)),
      income: asArray(hub.income, `${what}.income`).map((n, i) => asWholeNumber(n, `${what}.income[${i}]`, 0)),
    };
  }
  const sites: Record<string, BuildingSite> = {};
  for (const [id, raw] of Object.entries(world.sites === undefined ? {} : asObject(world.sites, 'world.sites'))) {
    const what = `world.sites.${id}`;
    const where = readPlotBuildingId(id);
    const floors = readFloorsSiteId(id);
    if (!where && !floors) throw new Error(`${what} is not on one of a town's plots, or floors on a high-rise`);
    const townId = where?.townId ?? id.split('/')[0];
    if (floors && floors.from !== floorsOf(floors.baseId, built) + 1) throw new Error(`${what} is not the building's next floors`);
    if (!towns.includes(townId)) throw new Error(`${what} is in ${townId}, which isn't one of world.towns`);
    const taken =
      where !== null &&
      [...Object.keys(built), ...Object.keys(sites)].some((other) => {
        const there = readPlotBuildingId(other);
        return there !== null && there.townId === where.townId && there.plotIndex === where.plotIndex;
      });
    if (taken) throw new Error(`${what} is on a plot that already has a building or a site`);
    const site = asObject(raw, what);
    const developerId = asString(site.developerId, `${what}.developerId`);
    if (!people[developerId]) throw new Error(`${what} is being built for ${developerId}, who isn't one of world.people`);
    const builderId = site.builderId === null ? null : asString(site.builderId, `${what}.builderId`);
    if (builderId !== null && markets[builderId]?.kind !== 'builder') throw new Error(`${what} is being built by ${builderId}, which isn't a builder`);
    const loads = asWholeNumber(site.loads, `${what}.loads`, 1);
    const laid = asWholeNumber(site.laid, `${what}.laid`, 0);
    if (laid >= loads) throw new Error(`${what} has every load laid, so it should be built`);
    sites[id] = {
      developerId,
      builderId,
      loads,
      laid,
      pricePerLoad: asWholeNumber(site.pricePerLoad, `${what}.pricePerLoad`, 1),
      startedDay: asWholeNumber(site.startedDay, `${what}.startedDay`, 0),
      ...(site.borrowed === undefined ? {} : { borrowed: asWholeNumber(site.borrowed, `${what}.borrowed`, 0) }),
      ...(site.lenderId === undefined ? {} : { lenderId: asString(site.lenderId, `${what}.lenderId`) }),
      ...(site.clearing === undefined ? {} : { clearing: asClearing(site.clearing, `${what}.clearing`, markets) }),
    };
  }

  return {
    day: asWholeNumber(world.day, 'world.day', 1),
    towns: [...towns].sort(),
    msIntoDay,
    rngSeed,
    people,
    spending,
    departed,
    // Each county's upkeep pot (2026-12-10, housing on the engine).
    ...(world.upkeep === undefined
      ? {}
      : { upkeep: Object.fromEntries(Object.entries(asObject(world.upkeep, 'world.upkeep')).map(([c, n]) => [c, asWholeNumber(n, `world.upkeep.${c}`, 0)])) }),
    ...(world.debtsForgiven === undefined ? {} : { debtsForgiven: asWholeNumber(world.debtsForgiven, 'world.debtsForgiven', 0) }),
    ...(world.moneyPrinted === undefined ? {} : { moneyPrinted: asWholeNumber(world.moneyPrinted, 'world.moneyPrinted', 0) }),
    ...(world.shopRents === undefined
      ? {}
      : { shopRents: Object.fromEntries(Object.entries(asObject(world.shopRents, 'world.shopRents')).map(([t, percent]) => [asTown(t, 'world.shopRents'), asWholeNumber(percent, `world.shopRents.${t}`, 1)])) }),
    ...(world.economy === undefined ? {} : { economy: asEconomy(world.economy) }),
    // Each industry's drifting price (2026-12-10, see chainEngine.ts).
    ...(world.prices === undefined ? {} : { prices: asPrices(world.prices) }),
    councils,
    property,
    banks,
    markets,
    gangs,
    officers,
    politicians,
    // (Relationships are missing in older saves: none yet.)
    ...(Object.keys(relationships).length > 0 ? { relationships } : {}),
    // (Missing in games from before 2026-12-29: nobody remembers why.)
    ...(Object.keys(reasons).length > 0 ? { reasons } : {}),
    ...(Object.keys(built).length > 0 ? { built } : {}),
    ...(Object.keys(sites).length > 0 ? { sites } : {}),
    ...(Object.keys(loans).length > 0 ? { loans } : {}),
    ...(Object.keys(campaigns).length > 0 ? { campaigns } : {}),
    ...(playerCampaign ? { playerCampaign } : {}),
    ...(president ? { president } : {}),
    ...(world.wars === undefined ? {} : { wars: Object.fromEntries(Object.entries(asObject(world.wars, 'world.wars')).map(([id, war]) => [id, asWar(id, war, `world.wars.${id}`)])) }),
    ...(world.stories === undefined
      ? {}
      : {
          stories: asArray(world.stories, 'world.stories').map((raw, i) => {
            const what = `world.stories[${i}]`;
            const s = asObject(raw, what);
            const kind = STORY_KINDS.find((k) => k === s.kind);
            if (!kind) throw new Error(`${what}.kind isn't a kind of story`);
            const words = Object.fromEntries((['buildingId', 'place', 'who', 'name', 'by', 'speciesId'] as const).filter((k) => s[k] !== undefined).map((k) => [k, asString(s[k], `${what}.${k}`)]));
            return { day: asWholeNumber(s.day, `${what}.day`, 1), townId: asString(s.townId, `${what}.townId`), kind, ...words };
          }),
        }),
    ...(world.stolenGuards === undefined
      ? {}
      : {
          stolenGuards: asArray(world.stolenGuards, 'world.stolenGuards').map((raw, i) => {
            const what = `world.stolenGuards[${i}]`;
            const s = asObject(raw, what);
            return {
              creature: asCreature(s.creature, `${what}.creature`),
              gangId: asString(s.gangId, `${what}.gangId`),
              holderId: asString(s.holderId, `${what}.holderId`),
              marketId: asString(s.marketId, `${what}.marketId`),
              day: asWholeNumber(s.day, `${what}.day`, 1),
            };
          }),
        }),
    ...(world.assassins === undefined ? {} : { assassins: asAssassins(world.assassins, 'world.assassins') }),
    ...(world.uprising === undefined ? {} : { uprising: asUprising(world.uprising, 'world.uprising') }),
    ...(world.resettling === undefined
      ? {}
      : {
          resettling: Object.fromEntries(
            Object.entries(asObject(world.resettling, 'world.resettling')).map(([town, raw]) => {
              const plan = asObject(raw, `world.resettling.${town}`);
              return [town, { from: asWholeNumber(plan.from, `world.resettling.${town}.from`, 1), people: asWholeNumber(plan.people, `world.resettling.${town}.people`, 0) }];
            }),
          ),
        }),
    ...(world.countyFund === undefined ? {} : { countyFund: asWholeNumber(world.countyFund, 'world.countyFund', 0) }),
    ...(presidentialCampaign ? { presidentialCampaign } : {}),
    ...(Object.keys(bargains).length > 0 ? { bargains } : {}),
    ...(Object.keys(offers).length > 0 ? { offers } : {}),
    ...(Object.keys(buildingOffers).length > 0 ? { buildingOffers } : {}),
    ...(Object.keys(repairs).length > 0 ? { repairs } : {}),
    ...(Object.keys(failedLately).length > 0 ? { failedLately } : {}),
    ...(world.seenToday === undefined ? {} : { seenToday: Object.fromEntries(Object.entries(asObject(world.seenToday, 'world.seenToday')).map(([id, who]) => [id, asString(who, `world.seenToday.${id}`)])) }),
    ...(Object.keys(shipping).length > 0 ? { shipping } : {}),
    // (Chapter 9 once froze the player's businesses. That's gone, 2026-12-30: old news of it is dropped, and a frozen business is theirs again.)
    events: asArray(world.events, 'world.events').filter((e) => (e as { type?: unknown } | null)?.type !== 'frozen-assets').map((e, i) => asWorldEvent(e, `world.events[${i}]`)),
  };
}

/** What people hold against each other, or like each other for, by pair. */
function parseReasons(raw: unknown): Reasons {
  if (raw === undefined) return {};
  return Object.fromEntries(
    Object.entries(asObject(raw, 'world.reasons')).map(([key, list]) => {
      const pair = key.split('|');
      if (pair.length !== 2 || pair[0] === pair[1] || key !== pairKey(pair[0], pair[1])) throw new Error(`world.reasons.${key} is not a pair of ids`);
      return [key, asArray(list, `world.reasons.${key}`).map((item, i): Reason => {
        const at = `world.reasons.${key}[${i}]`;
        const r = asObject(item, at);
        const what = CAUSES.find((c) => c === r.what);
        const by = pair.find((id) => id === r.by);
        if (!what || !by) throw new Error(`${at} is not a reason`);
        return { what, by, times: asWholeNumber(r.times, `${at}.times`, 1), points: asWholeNumber(r.points, `${at}.points`, Number.MIN_SAFE_INTEGER), day: asWholeNumber(r.day, `${at}.day`, 0) };
      })];
    }),
  );
}

/** The relationships store: each pair once, keyed by sorted ids, with a score in range. */
function parseRelationships(raw: unknown): Relationships {
  if (raw === undefined) return {};
  const relationships: Relationships = {};
  for (const [key, value] of Object.entries(asObject(raw, 'world.relationships'))) {
    const [a, b] = key.split('|');
    if (!a || !b || a === b || key !== pairKey(a, b)) throw new Error(`world.relationships.${key} is not a pair of ids`);
    const score = asWholeNumber(value, `world.relationships.${key}`, RELATIONSHIP_RULES.min);
    if (score > RELATIONSHIP_RULES.max) throw new Error(`world.relationships.${key} is out of range`);
    relationships[key] = score;
  }
  return relationships;
}

/** The loan on a purchase, in news from after the banks: the lender and what's owed. */
function loanOf(e: Record<string, unknown>, what: string): { lenderId?: string; owed?: number; sellerId?: string | null; value?: number; toLet?: boolean } {
  return {
    ...(e.lenderId === undefined ? {} : { lenderId: asString(e.lenderId, `${what}.lenderId`), owed: asWholeNumber(e.owed, `${what}.owed`, 0) }),
    // (Bought for cash: nothing owed, and no lender.)
    ...(e.lenderId === undefined && e.owed === 0 ? { owed: 0 } : {}),
    ...(e.sellerId === undefined ? {} : { sellerId: e.sellerId === null ? null : asString(e.sellerId, `${what}.sellerId`), value: asWholeNumber(e.value, `${what}.value`, 0) }),
    ...(e.toLet === undefined ? {} : { toLet: asBoolean(e.toLet, `${what}.toLet`) }),
  };
}

const MARKET_ACTIONS: readonly string[] = ['restock', 'lower-price', 'raise-price', 'repair', 'carry-on'];
const GANG_RESPONSES: readonly string[] = ['raise', 'keep', 'lower', 'punish'];
const PUNISHMENTS: readonly string[] = ['stole-half', 'stole-all', 'wrecked'];
const TURNED_AWAY_REACTIONS: readonly string[] = ['backed-off', 'bribe-refused', 'bribe-accepted'];
const BAD_NEWS: readonly string[] = ['wrecked', 'robbed', 'betrayed', 'in-debt'];
const JOB_CHANGES: readonly string[] = ['hired', 'fired', 'fired-by-new-owner', 'pay-cut', 'quit', 'left'];

function asWorldEvent(value: unknown, what: string): WorldEvent {
  const e = asObject(value, what);
  if (e.type === 'council-election') {
    const list = (key: string) => asArray(e[key], `${what}.${key}`).map((id, i) => asString(id, `${what}.${key}[${i}]`));
    return {
      type: 'council-election',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: null,
      townId: asTown(e.townId, `${what}.townId`),
      electors: asWholeNumber(e.electors, `${what}.electors`, 0),
      candidates: list('candidates'),
      winners: list('winners'),
      // (Saves from before gangs and police could stand have neither list.)
      leftGangs: e.leftGangs === undefined ? [] : list('leftGangs'),
      supervisor: e.supervisor === undefined || e.supervisor === null ? null : supervisorOf(e.supervisor, `${what}.supervisor`),
      lostFights: e.lostFights === undefined ? 0 : asWholeNumber(e.lostFights, `${what}.lostFights`, 0),
      leftForce: e.leftForce === undefined ? [] : list('leftForce'),
      mayor: e.mayor === null ? null : asString(e.mayor, `${what}.mayor`),
      unseated: list('unseated'),
      ...(e.exposed === undefined ? {} : { exposed: asWholeNumber(e.exposed, `${what}.exposed`, 0) }),
      ...adsIn(e.ads, `${what}.ads`),
    };
  }
  if (e.type === 'player-caught') {
    return { type: 'player-caught', day: asWholeNumber(e.day, `${what}.day`, 1), marketId: null, ownerId: asString(e.ownerId, `${what}.ownerId`), officerId: asString(e.officerId, `${what}.officerId`), act: asOneOf(e.act, ['fined', 'bribed', 'beaten'], `${what}.act`) as 'fined' | 'bribed' | 'beaten', amount: asWholeNumber(e.amount, `${what}.amount`, 0) };
  }
  if (e.type === 'avenger') {
    return { type: 'avenger', day: asWholeNumber(e.day, `${what}.day`, 1), marketId: null, ownerId: asString(e.ownerId, `${what}.ownerId`), killerId: asString(e.killerId, `${what}.killerId`), hirerId: asString(e.hirerId, `${what}.hirerId`), victim: asString(e.victim, `${what}.victim`), told: e.told === true };
  }
  if (e.type === 'assassination') {
    const optional = Object.fromEntries((['officerId', 'savedById', 'townId', 'buildingId'] as const).filter((k) => e[k] !== undefined).map((k) => [k, asString(e[k], `${what}.${k}`)]));
    return {
      type: 'assassination',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      hirerId: asString(e.hirerId, `${what}.hirerId`),
      assassinId: asString(e.assassinId, `${what}.assassinId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      why: asOneOf(e.why, ['paid', 'war', 'greed'], `${what}.why`) as 'paid' | 'war' | 'greed',
      outcome: asOneOf(e.outcome, ['killed', 'beaten', 'stopped', 'robbed'], `${what}.outcome`) as 'killed' | 'beaten' | 'stopped' | 'robbed',
      named: e.named === true,
      cut: asWholeNumber(e.cut, `${what}.cut`, 0),
      ...optional,
    };
  }
  if (e.type === 'uprising') {
    const acts = ['grumbling', 'calmed', 'beaten', 'signed', 'lost'] as const;
    const act = acts.find((a) => a === e.act);
    if (!act) throw new Error(`${what}.act is not part of an uprising`);
    return { type: 'uprising', day: asWholeNumber(e.day, `${what}.day`, 1), marketId: null, ownerId: asString(e.ownerId, `${what}.ownerId`), act, businesses: asWholeNumber(e.businesses, `${what}.businesses`, 0) };
  }
  if (e.type === 'toxic-cloud') {
    const count = (key: string) => asWholeNumber(e[key], `${what}.${key}`, 0);
    return {
      type: 'toxic-cloud',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townIds: asArray(e.townIds, `${what}.townIds`).map((t, i) => asString(t, `${what}.townIds[${i}]`)),
      dead: count('dead'),
      survivors: count('survivors'),
      businesses: count('businesses'),
      buildings: count('buildings'),
    };
  }
  if (e.type === 'special-taxes') {
    const taxes = asArray(e.taxes, `${what}.taxes`).map((raw, i) => {
      const t = asObject(raw, `${what}.taxes[${i}]`);
      return { kind: taxedKind(t.kind, `${what}.taxes[${i}].kind`), percent: asWholeNumber(t.percent, `${what}.taxes[${i}].percent`, 0) };
    });
    return {
      type: 'special-taxes',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      taxes,
      raised: asWholeNumber(e.raised, `${what}.raised`, 0),
      kept: asWholeNumber(e.kept, `${what}.kept`, 0),
    };
  }
  if (e.type === 'presidential-election') {
    const orNull = (key: string) => (e[key] === null ? null : asString(e[key], `${what}.${key}`));
    return {
      type: 'presidential-election',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: null,
      electors: asWholeNumber(e.electors, `${what}.electors`, 0),
      tally: asArray(e.tally, `${what}.tally`).map((raw, i) => {
        const c = asObject(raw, `${what}.tally[${i}]`);
        return { id: asString(c.id, `${what}.tally[${i}].id`), votes: asWholeNumber(c.votes, `${what}.tally[${i}].votes`, 0) };
      }),
      ...adsIn(e.ads, `${what}.ads`),
      winner: orNull('winner'),
      previous: orNull('previous'),
      backings: asArray(e.backings, `${what}.backings`).map((raw, i) => supervisorOf(raw, `${what}.backings[${i}]`)),
      lostFights: asWholeNumber(e.lostFights, `${what}.lostFights`, 0),
    };
  }
  if (e.type === 'election-day') {
    return {
      type: 'election-day',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: null,
      townId: e.townId === null ? null : asTown(e.townId, `${what}.townId`),
      electors: asWholeNumber(e.electors, `${what}.electors`, 0),
    };
  }
  if (e.type === 'share-bought') {
    return {
      type: 'share-bought',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      buyerId: asString(e.buyerId, `${what}.buyerId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      sharePercent: asWholeNumber(e.sharePercent, `${what}.sharePercent`, 1),
      ...(e.sellerId !== undefined ? { sellerId: asString(e.sellerId, `${what}.sellerId`) } : {}),
    };
  }
  if (e.type === 'repaired') {
    return {
      type: 'repaired',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      builderId: asString(e.builderId, `${what}.builderId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
    };
  }
  if (e.type === 'building-offer') {
    return {
      type: 'building-offer',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      buyerId: asString(e.buyerId, `${what}.buyerId`),
      buildingId: asBuildingId(e.buildingId, `${what}.buildingId`),
      price: asWholeNumber(e.price, `${what}.price`, 1),
      untilDay: asWholeNumber(e.untilDay, `${what}.untilDay`, 1),
    };
  }
  if (e.type === 'sale-offer') {
    return {
      type: 'sale-offer',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      buyerId: asString(e.buyerId, `${what}.buyerId`),
      price: asWholeNumber(e.price, `${what}.price`, 1),
      untilDay: asWholeNumber(e.untilDay, `${what}.untilDay`, 1),
    };
  }
  if (e.type === 'business-loan') {
    return {
      type: 'business-loan',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      lenderId: asString(e.lenderId, `${what}.lenderId`),
      act: asOneOf(e.act, ['taken', 'paid', 'missed', 'repaid', 'repossessed'], `${what}.act`) as 'taken' | 'paid' | 'missed' | 'repaid' | 'repossessed',
      amount: asWholeNumber(e.amount, `${what}.amount`, 0),
      share: asBoolean(e.share, `${what}.share`),
    };
  }
  if (e.type === 'dividend') {
    return {
      type: 'dividend',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      amount: asWholeNumber(e.amount, `${what}.amount`, 0),
    };
  }
  if (e.type === 'threat') {
    const act = asOneOf(e.act, ['robbed', 'extorted', 'demanded-job', 'demanded-cut', 'forced-sale', 'wrecked'], `${what}.act`) as ThreatEvent['act'];
    return {
      type: 'threat',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: e.marketId === null ? null : asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      byId: asString(e.byId, `${what}.byId`),
      act,
      amount: asWholeNumber(e.amount, `${what}.amount`, 0),
      ...(e.gangCut === undefined ? {} : { gangCut: asWholeNumber(e.gangCut, `${what}.gangCut`, 0) }),
      ...(e.gaveIn === undefined ? {} : { gaveIn: asBoolean(e.gaveIn, `${what}.gaveIn`) }),
      ...(e.seenOffBy === undefined ? {} : { seenOffBy: asString(e.seenOffBy, `${what}.seenOffBy`) }),
    };
  }
  if (e.type === 'rent-set') {
    return {
      type: 'rent-set',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      buildingId: asString(e.buildingId, `${what}.buildingId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      byId: asString(e.byId, `${what}.byId`),
      from: asWholeNumber(e.from, `${what}.from`, 0),
      to: asWholeNumber(e.to, `${what}.to`, 0),
    };
  }
  if (e.type === 'police-change') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    if (e.change !== 'joined' && e.change !== 'left' && e.change !== 'promoted') throw new Error(`${what}.change is not a known change`);
    return {
      type: 'police-change',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
      change: e.change,
      rank: asWholeNumber(e.rank, `${what}.rank`, 0),
    };
  }
  if (e.type === 'police-pay') {
    if (e.marketId !== null || e.ownerId !== null) throw new Error(`${what} should name no business or person`);
    const payments = asArray(e.payments, `${what}.payments`).map((p, i) => {
      const pay = asObject(p, `${what}.payments[${i}]`);
      return { personId: asString(pay.personId, `${what}.payments[${i}].personId`), amount: asWholeNumber(pay.amount, `${what}.payments[${i}].amount`, 0) };
    });
    return { type: 'police-pay', day: asWholeNumber(e.day, `${what}.day`, 1), marketId: null, ownerId: null, townId: asTown(e.townId, `${what}.townId`), payments };
  }
  if (e.type === 'gang-war') return asWarEvent(e, what);
  if (e.type === 'joke-goods') {
    return {
      type: 'joke-goods',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: e.ownerId === null ? null : asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      sold: asGoodsSold(e.sold, `${what}.sold`),
    };
  }
  if (e.type === 'smuggling') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const itemId = asString(e.itemId, `${what}.itemId`);
    blackMarketItem(itemId); // Throws for an unknown item.
    return {
      type: 'smuggling',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asString(e.townId, `${what}.townId`),
      itemId,
      quantity: asWholeNumber(e.quantity, `${what}.quantity`, 1),
      outcome: asOneOf(e.outcome, ['busted', 'robbed', 'looked-away'], `${what}.outcome`) as 'busted' | 'robbed' | 'looked-away',
      ...(e.officerId === undefined ? {} : { officerId: asString(e.officerId, `${what}.officerId`) }),
      ...(e.gangId === undefined ? {} : { gangId: asString(e.gangId, `${what}.gangId`), gangName: asString(e.gangName, `${what}.gangName`) }),
      coins: asWholeNumber(e.coins, `${what}.coins`, 0),
    };
  }
  if (e.type === 'gang-vote' || e.type === 'gang-coup') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
    };
    if (e.type === 'gang-coup') return { type: 'gang-coup', ...common, bossId: asString(e.bossId, `${what}.bossId`), won: asBoolean(e.won, `${what}.won`), robbed: asWholeNumber(e.robbed, `${what}.robbed`, 0) };
    const tally = asArray(e.tally, `${what}.tally`).map((raw, i) => {
      const line = asObject(raw, `${what}.tally[${i}]`);
      return { id: asString(line.id, `${what}.tally[${i}].id`), votes: asWholeNumber(line.votes, `${what}.tally[${i}].votes`, 0) };
    });
    if (tally.length === 0) throw new Error(`${what}.tally is empty`);
    const leaned = asArray(e.leaned, `${what}.leaned`).map((raw, i) => {
      const lean = asObject(raw, `${what}.leaned[${i}]`);
      return { byId: asString(lean.byId, `${what}.leaned[${i}].byId`), id: asString(lean.id, `${what}.leaned[${i}].id`) };
    });
    return { type: 'gang-vote', ...common, previousId: asString(e.previousId, `${what}.previousId`), tally, leaned };
  }
  if (e.type === 'gang-leader') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    if (e.reason !== 'elected' && e.reason !== 'overthrown') throw new Error(`${what}.reason is not a known reason`);
    return {
      type: 'gang-leader',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      previousId: e.previousId === null ? null : asString(e.previousId, `${what}.previousId`),
      reason: e.reason,
    };
  }
  if (e.type === 'killed' || e.type === 'gang-disbanded' || e.type === 'kicked-out' || e.type === 'left-gang') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
    };
    if (e.type === 'killed') return { type: 'killed', ...common, ...(e.heirId === undefined ? {} : { heirId: asString(e.heirId, `${what}.heirId`) }), ...(e.overthrown === true ? { overthrown: true } : {}), ...(e.townHall === true ? { townHall: true } : {}) };
    if (e.type === 'kicked-out' || e.type === 'left-gang') return { type: e.type, ...common, ...(e.type === 'left-gang' && e.retired === true ? { retired: true as const } : {}) };
    return { type: 'gang-disbanded', ...common, memberIds: asStringList(e.memberIds, `${what}.memberIds`) };
  }
  if (e.type === 'moved' || e.type === 'came-of-age' || e.type === 'born' || e.type === 'passed-away') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
    };
    if (e.type === 'came-of-age') return { type: 'came-of-age', ...common };
    if (e.type === 'born') return { type: 'born', ...common };
    if (e.type === 'passed-away') return { type: 'passed-away', ...common };
    const reason = asOneOf(e.reason, ['work', 'fresh-start', 'rent'], `${what}.reason`) as 'work' | 'fresh-start' | 'rent';
    return { type: 'moved', ...common, fromTownId: asTown(e.fromTownId, `${what}.fromTownId`), reason };
  }
  if (e.type === 'moved-away' || e.type === 'arrived') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
    };
    if (e.type === 'moved-away') return { type: 'moved-away', ...common };
    const reason = asOneOf(e.reason, ['work', 'fresh-start'], `${what}.reason`) as 'work' | 'fresh-start';
    return { type: 'arrived', ...common, reason };
  }
  if (e.type === 'allowance-paid') {
    if (e.marketId !== null || e.ownerId !== null) throw new Error(`${what} should name no business or person`);
    return {
      type: 'allowance-paid',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: null,
      townId: asTown(e.townId, `${what}.townId`),
      each: asWholeNumber(e.each, `${what}.each`, 0),
      recipientIds: asStringList(e.recipientIds, `${what}.recipientIds`),
    };
  }
  if (e.type === 'property-bought') {
    return {
      type: 'property-bought',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
      buildingId: asBuildingId(e.buildingId, `${what}.buildingId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      ownBusiness: asBoolean(e.ownBusiness, `${what}.ownBusiness`),
      ...loanOf(e, what),
    };
  }
  if (e.type === 'media-sales') {
    return {
      type: 'media-sales',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      buyerIds: asStringList(e.buyerIds, `${what}.buyerIds`),
    };
  }
  if (e.type === 'black-market-sales') {
    return {
      type: 'black-market-sales',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      townId: asTown(e.townId, `${what}.townId`),
      buyerId: asString(e.buyerId, `${what}.buyerId`),
      itemId: asString(e.itemId, `${what}.itemId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      quantity: asWholeNumber(e.quantity, `${what}.quantity`, 1),
    };
  }
  if (e.type === 'creature-sold') {
    return {
      type: 'creature-sold',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      buyerId: asString(e.buyerId, `${what}.buyerId`),
      speciesId: asString(e.speciesId, `${what}.speciesId`),
      level: asWholeNumber(e.level, `${what}.level`, 1),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      gets: asWholeNumber(e.gets, `${what}.gets`, 0),
    };
  }
  if (e.type === 'luxury-sales') {
    return {
      type: 'luxury-sales',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      buyerIds: asStringList(e.buyerIds, `${what}.buyerIds`),
      ...(e.items === undefined ? {} : { items: asStringList(e.items, `${what}.items`) }),
    };
  }
  if (e.type === 'bank-taken-over') {
    return {
      type: 'bank-taken-over',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      formerOwnerId: asString(e.formerOwnerId, `${what}.formerOwnerId`),
      cost: asWholeNumber(e.cost, `${what}.cost`, 0),
    };
  }
  if (e.type === 'home-bought' || e.type === 'home-lost' || e.type === 'council-job') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
    };
    if (e.type === 'home-bought') {
      return { type: 'home-bought', ...common, buildingId: asBuildingId(e.buildingId, `${what}.buildingId`), price: asWholeNumber(e.price, `${what}.price`, 0), ...loanOf(e, what) };
    }
    if (e.type === 'home-lost') {
      const lender = e.lenderId === undefined ? {} : { lenderId: e.lenderId === null ? null : asString(e.lenderId, `${what}.lenderId`) };
      return { type: 'home-lost', ...common, buildingId: asBuildingId(e.buildingId, `${what}.buildingId`), owed: asWholeNumber(e.owed, `${what}.owed`, 0), ...lender };
    }
    const change = asOneOf(e.change, ['hired', 'fired'], `${what}.change`) as 'hired' | 'fired';
    return { type: 'council-job', ...common, change, wage: asWholeNumber(e.wage, `${what}.wage`, 0) };
  }
  if (e.type === 'pit-night') {
    if (!Array.isArray(e.bouts)) throw new Error(`${what}.bouts should be a list`);
    return {
      type: 'pit-night',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      crowd: asWholeNumber(e.crowd, `${what}.crowd`, 0),
      takings: asWholeNumber(e.takings, `${what}.takings`, 0),
      bouts: e.bouts.map((raw: unknown, i: number) => {
        const b = asObject(raw, `${what}.bouts[${i}]`);
        return {
          aId: asString(b.aId, `${what}.bouts[${i}].aId`),
          a: asCreature(b.a, `${what}.bouts[${i}].a`),
          bId: asString(b.bId, `${what}.bouts[${i}].bId`),
          b: asCreature(b.b, `${what}.bouts[${i}].b`),
          winner: asOneOf(b.winner, ['a', 'b'], `${what}.bouts[${i}].winner`) as 'a' | 'b',
          pot: asWholeNumber(b.pot, `${what}.bouts[${i}].pot`, 0),
        };
      }),
    };
  }
  if (e.type === 'kennel') {
    return {
      type: 'kennel',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: e.marketId === null ? null : asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      turnedOut: asStringList(e.turnedOut, `${what}.turnedOut`),
    };
  }
  if (e.type === 'guard-fight') {
    return {
      type: 'guard-fight',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      guard: asCreature(e.guard, `${what}.guard`),
      winner: asOneOf(e.winner, ['guard', 'gang', 'no-beast'], `${what}.winner`) as 'guard' | 'gang' | 'no-beast',
      ...(e.memberId === undefined ? {} : { memberId: asString(e.memberId, `${what}.memberId`) }),
      ...(e.beast === undefined ? {} : { beast: asCreature(e.beast, `${what}.beast`) }),
      ...(e.paid === undefined ? {} : { paid: asWholeNumber(e.paid, `${what}.paid`, 0) }),
      ...(e.inPerson === undefined ? {} : { inPerson: true as const }),
      ...(e.atWar === undefined ? {} : { atWar: true as const }),
      ...(e.hired === undefined ? {} : { hired: true as const }),
    };
  }
  if (e.type === 'stolen-guard') {
    const speciesId = asString(e.speciesId, `${what}.speciesId`);
    getSpecies(speciesId);
    return {
      type: 'stolen-guard',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      act: asOneOf(e.act, ['passed-on', 'won-back', 'came-home'], `${what}.act`) as 'passed-on' | 'won-back' | 'came-home',
      speciesId,
      level: asWholeNumber(e.level, `${what}.level`, 1),
      holderId: asString(e.holderId, `${what}.holderId`),
    };
  }
  if (e.type === 'catcher') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    return {
      type: 'catcher',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
      change: asOneOf(e.change, ['started', 'gave-up'], `${what}.change`) as 'started' | 'gave-up',
      ...(e.quitJob === undefined ? {} : { quitJob: asBoolean(e.quitJob, `${what}.quitJob`) }),
    };
  }
  if (e.type === 'released') {
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    return {
      type: 'released',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      days: asWholeNumber(e.days, `${what}.days`, 0),
    };
  }
  if (e.type === 'joined-gang' || e.type === 'gang-formed') {
    // About a person and a gang, not a shop.
    if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: null,
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
    };
    if (e.type === 'joined-gang') {
      return { type: 'joined-gang', ...common, ...(e.invitedById === undefined ? {} : { invitedById: asString(e.invitedById, `${what}.invitedById`) }) };
    }
    const memberIds = asArray(e.memberIds, `${what}.memberIds`).map((m, i) => asString(m, `${what}.memberIds[${i}]`));
    return { type: 'gang-formed', ...common, memberIds };
  }
  if (e.type === 'building-started' || e.type === 'land-cleared' || e.type === 'building-finished' || e.type === 'building-abandoned') {
    const buildingId = asString(e.buildingId, `${what}.buildingId`);
    if (!readPlotBuildingId(buildingId) && !readFloorsSiteId(buildingId)) throw new Error(`${what}.buildingId is not a building on one of a town's plots, or floors on a high-rise`);
    const common = {
      day: asWholeNumber(e.day, `${what}.day`, 1),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      townId: asTown(e.townId, `${what}.townId`),
      buildingId,
    };
    if (e.type === 'building-finished') return { type: 'building-finished', ...common, marketId: asString(e.marketId, `${what}.marketId`) };
    if (e.type === 'land-cleared') return { type: 'land-cleared', ...common, marketId: asString(e.marketId, `${what}.marketId`), companyOwnerId: asString(e.companyOwnerId, `${what}.companyOwnerId`), price: asWholeNumber(e.price, `${what}.price`, 1) };
    if (e.type === 'building-abandoned') {
      if (e.marketId !== null) throw new Error(`${what}.marketId should be empty`);
      return { type: 'building-abandoned', ...common, marketId: null };
    }
    return {
      type: 'building-started',
      ...common,
      marketId: e.marketId === null ? null : asString(e.marketId, `${what}.marketId`),
      price: asWholeNumber(e.price, `${what}.price`, 1),
      ...(e.builderOwnerId !== undefined ? { builderOwnerId: asString(e.builderOwnerId, `${what}.builderOwnerId`) } : {}),
      ...(e.clearedById !== undefined ? { clearedById: asString(e.clearedById, `${what}.clearedById`) } : {}),
      ...(e.landSellerId !== undefined
        ? { landSellerId: asString(e.landSellerId, `${what}.landSellerId`), landPrice: asWholeNumber(e.landPrice, `${what}.landPrice`, 0) }
        : {}),
    };
  }
  const base = {
    day: asWholeNumber(e.day, `${what}.day`, 1),
    marketId: asString(e.marketId, `${what}.marketId`),
    ownerId: asString(e.ownerId, `${what}.ownerId`),
  };
  if (e.type === 'market-day') {
    return {
      type: 'market-day',
      ...base,
      sold: asWholeNumber(e.sold, `${what}.sold`, 0),
      turnedAway: asWholeNumber(e.turnedAway, `${what}.turnedAway`, 0),
      takings: asWholeNumber(e.takings, `${what}.takings`, 0),
      closed: asBoolean(e.closed, `${what}.closed`),
      action: asOneOf(e.action, MARKET_ACTIONS, `${what}.action`) as MarketActionKind,
      amount: asWholeNumber(e.amount, `${what}.amount`, 0),
      wages: asWholeNumber(e.wages, `${what}.wages`, 0),
      banked: asInteger(e.banked, `${what}.banked`),
      cash: asInteger(e.cash, `${what}.cash`),
      ownerBank: asWholeNumber(e.ownerBank, `${what}.ownerBank`, 0),
    };
  }
  if (e.type === 'protection') {
    return {
      type: 'protection',
      ...base,
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      demand: asWholeNumber(e.demand, `${what}.demand`, 0),
      recentIncome: asInteger(e.recentIncome, `${what}.recentIncome`),
      paid: asBoolean(e.paid, `${what}.paid`),
      response: asOneOf(e.response, GANG_RESPONSES, `${what}.response`) as GangResponse,
      punishment: e.punishment === null ? null : (asOneOf(e.punishment, PUNISHMENTS, `${what}.punishment`) as Punishment),
      stolen: asWholeNumber(e.stolen, `${what}.stolen`, 0),
      nextDemand: asWholeNumber(e.nextDemand, `${what}.nextDemand`, 0),
      collectorIds: asStringList(e.collectorIds, `${what}.collectorIds`),
    };
  }
  if (e.type === 'police-offer') {
    return {
      type: 'police-offer',
      ...base,
      officerId: asString(e.officerId, `${what}.officerId`),
      officerName: asString(e.officerName, `${what}.officerName`),
      gangName: asString(e.gangName, `${what}.gangName`),
      fee: asWholeNumber(e.fee, `${what}.fee`, 0),
    };
  }
  if (e.type === 'police-visit') {
    const trust = asFiniteNumber(e.trust, `${what}.trust`);
    if (trust < 0 || trust > 1) throw new Error(`${what}.trust is not between 0 and 1`);
    return {
      type: 'police-visit',
      ...base,
      officerId: asString(e.officerId, `${what}.officerId`),
      officerName: asString(e.officerName, `${what}.officerName`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      fee: asWholeNumber(e.fee, `${what}.fee`, 0),
      lookedAway: asBoolean(e.lookedAway, `${what}.lookedAway`),
      gangReaction:
        e.gangReaction === null ? null : (asOneOf(e.gangReaction, TURNED_AWAY_REACTIONS, `${what}.gangReaction`) as TurnedAwayReaction),
      bribe: asWholeNumber(e.bribe, `${what}.bribe`, 0),
      trust,
      collectorIds: asStringList(e.collectorIds, `${what}.collectorIds`),
    };
  }
  if (e.type === 'business-bought') {
    return {
      type: 'business-bought',
      day: asWholeNumber(e.day, `${what}.day`, 1),
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      buyerId: asString(e.buyerId, `${what}.buyerId`),
      price: asWholeNumber(e.price, `${what}.price`, 0),
      lostHome: asBoolean(e.lostHome, `${what}.lostHome`),
    };
  }
  if (e.type === 'buyout-offer') {
    return {
      type: 'buyout-offer',
      ...base,
      politicianId: asString(e.politicianId, `${what}.politicianId`),
      politicianName: asString(e.politicianName, `${what}.politicianName`),
      reason: asOneOf(e.reason, BAD_NEWS, `${what}.reason`) as BadNews,
      price: asWholeNumber(e.price, `${what}.price`, 0),
      accepted: asBoolean(e.accepted, `${what}.accepted`),
    };
  }
  if (e.type === 'bargain-offered') {
    return {
      type: 'bargain-offered',
      ...base,
      marketId: asString(e.marketId, `${what}.marketId`),
      ownerId: asString(e.ownerId, `${what}.ownerId`),
      price: asWholeNumber(e.price, `${what}.price`, 1),
      until: asWholeNumber(e.until, `${what}.until`, 0),
      reason: asOneOf(e.reason, ['robbed', 'wrecked'], `${what}.reason`) as 'robbed' | 'wrecked',
    };
  }
  if (e.type === 'investigation') {
    return {
      type: 'investigation',
      ...base,
      officerId: asString(e.officerId, `${what}.officerId`),
      officerName: asString(e.officerName, `${what}.officerName`),
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
      crime: asOneOf(e.crime, ['robbery', 'wrecking'], `${what}.crime`) as 'robbery' | 'wrecking',
      arrestedId: e.arrestedId === null ? null : asString(e.arrestedId, `${what}.arrestedId`),
      paidToLookAway: asBoolean(e.paidToLookAway, `${what}.paidToLookAway`),
      fine: asWholeNumber(e.fine, `${what}.fine`, 0),
      jailed: asBoolean(e.jailed, `${what}.jailed`),
    };
  }
  if (e.type === 'shop-closed') {
    return {
      type: 'shop-closed',
      ...base,
      // (Until 2026-12-30 a council clinic that closed with coins in its till was saved as owing less than nothing, and the save wouldn't load.)
      debt: Math.max(0, asWholeNumber(e.debt, `${what}.debt`, -Number.MAX_SAFE_INTEGER)),
      ...(typeof e.buildingId === 'string' ? { buildingId: e.buildingId } : {}),
      ...(e.bankrupt === true ? { bankrupt: true } : {}),
      ...(e.writtenOff === undefined ? {} : { writtenOff: asWholeNumber(e.writtenOff, `${what}.writtenOff`, 0) }),
    };
  }
  if (e.type === 'changed-trade') return { type: 'changed-trade', ...base, formerId: asString(e.formerId, `${what}.formerId`) };
  if (e.type === 'shop-opened') {
    return {
      type: 'shop-opened',
      ...base,
      cost: asWholeNumber(e.cost, `${what}.cost`, 0),
      formerRole: asOneOf(e.formerRole, ROLES, `${what}.formerRole`) as Role,
    };
  }
  if (e.type === 'shop-claimed') {
    return {
      type: 'shop-claimed',
      ...base,
      gangId: asString(e.gangId, `${what}.gangId`),
      gangName: asString(e.gangName, `${what}.gangName`),
    };
  }
  if (e.type === 'job') {
    return {
      type: 'job',
      ...base,
      workerId: asString(e.workerId, `${what}.workerId`),
      change: asOneOf(e.change, JOB_CHANGES, `${what}.change`) as JobChange,
      wage: asWholeNumber(e.wage, `${what}.wage`, 0),
      ...(e.duty === undefined ? {} : { duty: asOneOf(e.duty, ['driver'], `${what}.duty`) as 'driver' }),
    };
  }
  throw new Error(`${what}.type is not a known event type`);
}

/**
 * A council's policies (see councilSimulation.ts). A setting that is missing
 * or not a legal value (an older save's, say) falls back to its default.
 */
function parsePolicies(value: Record<string, unknown>): CouncilPolicies {
  const read = <K extends keyof CouncilPolicies>(key: K): CouncilPolicies[K] => {
    const v = value[key];
    return isPolicyValue(key, v) ? v : DEFAULT_POLICIES[key];
  };
  return { salesTaxPercent: read('salesTaxPercent'), allowancePerDay: read('allowancePerDay'), freeHealthcare: read('freeHealthcare') };
}

function asStringList(value: unknown, what: string): string[] {
  return asArray(value, what).map((item, i) => asString(item, `${what}[${i}]`));
}

/** A town on the map, by id. */
function asTown(value: unknown, what: string): string {
  const id = asString(value, what);
  if (!TOWNS[id]) throw new Error(`${what} is not a town on the map`);
  return id;
}

function asTraits(value: unknown, what: string): Traits {
  const traits = asObject(value, what);
  const trait = (key: keyof Traits) => {
    const n = asFiniteNumber(traits[key], `${what}.${key}`);
    if (n < 0 || n > 1) throw new Error(`${what}.${key} is not between 0 and 1`);
    return n;
  };
  return { ambition: trait('ambition'), ruthlessness: trait('ruthlessness'), nerve: trait('nerve') };
}

/** A building on the map, by id; optionally of one kind. */
function asBuildingId(value: unknown, what: string, kind?: BuildingKind | readonly BuildingKind[]): string {
  const id = asString(value, what);
  let building;
  try {
    building = buildingById(id);
  } catch {
    throw new Error(`${what} is not a building on the map`);
  }
  const allowed = typeof kind === 'string' ? [kind] : kind;
  if (allowed && !allowed.includes(building.kind)) throw new Error(`${what} is not a ${allowed.join(' or ')}`);
  return id;
}

function asWorker(value: unknown, what: string): Worker {
  const w = asObject(value, what);
  return {
    personId: asString(w.personId, `${what}.personId`),
    wage: asWholeNumber(w.wage, `${what}.wage`, WORK_RULES.minimumWage),
    hiredDay: asWholeNumber(w.hiredDay, `${what}.hiredDay`, 1),
    ...(w.duty === undefined ? {} : { duty: asOneOf(w.duty, ['driver'], `${what}.duty`) as 'driver' }),
  };
}

/** The adverts in an election's news (missing when nobody bought any). */
function adsIn(value: unknown, what: string): { ads?: ElectionAds[] } {
  if (value === undefined) return {};
  return {
    ads: asArray(value, what).map((raw, i) => {
      const ad = asObject(raw, `${what}[${i}]`);
      return { candidateId: asString(ad.candidateId, `${what}[${i}].candidateId`), companyId: asString(ad.companyId, `${what}[${i}].companyId`), coins: asWholeNumber(ad.coins, `${what}[${i}].coins`, 1) };
    }),
  };
}

/** A kind of business that can be taxed. */
function taxedKind(value: unknown, what: string): BusinessKind {
  return asOneOf(value, Object.keys(BUSINESS_NAMES), what) as BusinessKind;
}

/** The President's special taxes: a percentage for each kind of business. */
function specialTaxesOf(value: unknown, what: string): SpecialTaxes {
  return Object.fromEntries(Object.entries(asObject(value, what)).map(([kind, percent]) => [taxedKind(kind, what), asWholeNumber(percent, `${what}.${kind}`, 1)]));
}

function asOneOf(value: unknown, allowed: readonly string[], what: string): string {
  const text = asString(value, what);
  if (!allowed.includes(text)) throw new Error(`${what} is not one of: ${allowed.join(', ')}`);
  return text;
}

function asBoolean(value: unknown, what: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${what} is not true or false`);
  return value;
}

/** Black-market goods: known item ids, each with a whole number above zero. */
function asGoods(value: unknown, what: string): Record<string, number> {
  const goods: Record<string, number> = {};
  for (const [id, count] of Object.entries(asObject(value, what))) {
    blackMarketItem(id); // Throws for an unknown item.
    goods[id] = asWholeNumber(count, `${what}.${id}`, 1);
  }
  return goods;
}

function asCreature(value: unknown, what: string): Creature {
  const c = asObject(value, what);
  const speciesId = asString(c.speciesId, `${what}.speciesId`);
  getSpecies(speciesId); // Throws for a creature that no longer exists.
  const level = asWholeNumber(c.level, `${what}.level`, 1);
  const attack = asWholeNumber(c.attack, `${what}.attack`, 1);
  const health = asWholeNumber(c.health, `${what}.health`, 0);
  if (health > level) throw new Error(`${what}.health is more than its level`);
  if (level > EXPERIENCE_RULES.maxLevel) throw new Error(`${what}.level is above ${EXPERIENCE_RULES.maxLevel}`);
  const defeats = c.defeats === undefined ? undefined : asWholeNumber(c.defeats, `${what}.defeats`, 0);
  const moves = c.moves === undefined ? undefined : asArray(c.moves, `${what}.moves`).map((m, i) => asString(m, `${what}.moves[${i}]`));
  if (moves !== undefined) withMoves({ speciesId, level, attack, health }, moves); // Throws for an unknown, repeated or too many moves.
  const extra = { ...(defeats === undefined ? {} : { defeats }), ...(moves === undefined ? {} : { moves }) };
  if (c.exp === undefined) return { speciesId, level, attack, health, ...extra };
  const exp = asWholeNumber(c.exp, `${what}.exp`, 0);
  if (exp >= experienceToLevel(level) && level < EXPERIENCE_RULES.maxLevel) throw new Error(`${what}.exp is enough for the next level`);
  return { speciesId, level, attack, health, exp, ...extra };
}

/**
 * The saved map as a tile grid, if it still fits the game's current map.
 * Returns null when the save is for a different map or the map's size has
 * changed since (for example, after a town is added or moved), in which case the
 * game should use a fresh copy of the map instead.
 */
export function savedGrid(save: SaveData, mapId: string, current: readonly (readonly TileId[])[]): TileId[][] | null {
  if (save.mapId !== mapId) return null;
  const grid = parseAsciiMap(save.map);
  const sameSize = grid.length === current.length && grid.every((row, y) => row.length === current[y].length);
  return sameSize ? grid : null;
}

// --- small type checks that throw a readable error ---

/** The felling of a woodland lot (see treeCompanies.ts). */
function asClearing(value: unknown, what: string, markets: Readonly<Record<string, FoodMarketState>>): Clearing {
  const c = asObject(value, what);
  const companyId = c.companyId === null ? null : asString(c.companyId, `${what}.companyId`);
  const trees = asWholeNumber(c.trees, `${what}.trees`, 1);
  const cut = asWholeNumber(c.cut, `${what}.cut`, 0);
  if (cut > trees) throw new Error(`${what} has more trees felled than there were`);
  if (cut < trees && companyId !== null && !(markets[companyId] && isTreeCompany(markets[companyId]))) throw new Error(`${what} is done by ${companyId}, which isn't a tree company`);
  return { companyId, trees, cut, pricePerTree: asWholeNumber(c.pricePerTree, `${what}.pricePerTree`, 1) };
}

/** A pit's card for a fight night (see pitSimulation.ts). */
function asPitCard(value: unknown, what: string): PitCard {
  const fighter = (v: unknown, w: string): CardFighter => {
    const f = asObject(v, w);
    return {
      personId: asString(f.personId, `${w}.personId`),
      index: asWholeNumber(f.index, `${w}.index`, 0),
      speciesId: asString(f.speciesId, `${w}.speciesId`),
      level: asWholeNumber(f.level, `${w}.level`, 1),
    };
  };
  const card = asObject(value, what);
  return {
    night: asWholeNumber(card.night, `${what}.night`, 1),
    bouts: asArray(card.bouts, `${what}.bouts`).map((b, i) => {
      const bout = asObject(b, `${what}.bouts[${i}]`);
      return { a: fighter(bout.a, `${what}.bouts[${i}].a`), b: fighter(bout.b, `${what}.bouts[${i}].b`) };
    }),
    bets: asArray(card.bets, `${what}.bets`).map((b, i) => {
      const bet = asObject(b, `${what}.bets[${i}]`);
      return { bout: asWholeNumber(bet.bout, `${what}.bets[${i}].bout`, 0), side: asOneOf(bet.side, ['a', 'b'], `${what}.bets[${i}].side`) as 'a' | 'b', amount: asWholeNumber(bet.amount, `${what}.bets[${i}].amount`, 1) };
    }),
  };
}

/** What someone carries: known items only, each a count of at least 1. */
function asInventory(value: unknown, what: string): Inventory {
  const items: Inventory = {};
  for (const [id, count] of Object.entries(asObject(value, what))) {
    if (!isItemId(id)) throw new Error(`${what} has an unknown item, "${id}"`);
    items[id] = asWholeNumber(count, `${what}.${id}`, 1);
  }
  return items;
}

/** A council election's bribed supervisor: the gang, the candidate it backed, and the bid. */
function supervisorOf(value: unknown, what: string): { gangId: string; candidateId: string; amount: number } {
  const s = asObject(value, what);
  return { gangId: asString(s.gangId, `${what}.gangId`), candidateId: asString(s.candidateId, `${what}.candidateId`), amount: asWholeNumber(s.amount, `${what}.amount`, 0) };
}

function asAssassins(value: unknown, what: string) {
  const a = asObject(value, what);
  return {
    contracts: asArray(a.contracts, `${what}.contracts`).map((raw, i) => {
      const at = `${what}.contracts[${i}]`;
      const c = asObject(raw, at);
      return {
        hirerId: asString(c.hirerId, `${at}.hirerId`),
        targetId: asString(c.targetId, `${at}.targetId`),
        gangId: asString(c.gangId, `${at}.gangId`),
        assassinId: asString(c.assassinId, `${at}.assassinId`),
        fee: asWholeNumber(c.fee, `${at}.fee`, 0),
        why: asOneOf(c.why, ['paid', 'war', 'greed'], `${at}.why`) as 'paid' | 'war' | 'greed',
        dueDay: asWholeNumber(c.dueDay, `${at}.dueDay`, 1),
        waited: asWholeNumber(c.waited, `${at}.waited`, 0),
      };
    }),
    safeUntil: Object.fromEntries(Object.entries(asObject(a.safeUntil, `${what}.safeUntil`)).map(([id, day]) => [id, asWholeNumber(day, `${what}.safeUntil.${id}`, 1)])),
    ...(a.avengers === undefined
      ? {}
      : {
          avengers: asArray(a.avengers, `${what}.avengers`).map((raw, i) => {
            const at = `${what}.avengers[${i}]`;
            const v = asObject(raw, at);
            return { id: asString(v.id, `${at}.id`), victim: asString(v.victim, `${at}.victim`), killerId: asString(v.killerId, `${at}.killerId`), hirerId: asString(v.hirerId, `${at}.hirerId`), since: asWholeNumber(v.since, `${at}.since`, 1) };
          }),
        }),
  };
}

function asUprising(value: unknown, what: string) {
  const u = asObject(value, what);
  return { comesDay: asWholeNumber(u.comesDay, `${what}.comesDay`, 1), beaten: asWholeNumber(u.beaten, `${what}.beaten`, 0) };
}

function asObject(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${what} is not an object`);
  return value as Record<string, unknown>;
}

function asArray(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${what} is not a list`);
  return value;
}

function asString(value: unknown, what: string): string {
  if (typeof value !== 'string') throw new Error(`${what} is not text`);
  return value;
}

function asFiniteNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${what} is not a number`);
  return value;
}

function asInteger(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new Error(`${what} is not a whole number`);
  return value;
}

/** A whole number of any size and sign: a person's bank can be in debt (2026-12-08). */
function asWholeInteger(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new Error(`${what} is not a whole number`);
  return value;
}

function asNonNegative(value: unknown, what: string): number {
  const n = asFiniteNumber(value, what);
  if (n < 0) throw new Error(`${what} must not be below 0`);
  return n;
}

/** A mortgage's yearly interest, in percent. */
function asRate(raw: unknown, what: string): number {
  if (typeof raw !== 'number' || !(raw > 0 && raw < 100)) throw new Error(`${what} is not an interest rate`);
  return raw;
}

/** The economy a world was made with (config/realAmerica.ts). */
function asEconomy(raw: unknown): EconomyId {
  if (!isEconomyId(raw)) throw new Error(`world.economy is not one this game knows`);
  return raw;
}

function asPrices(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('world.prices is not a list of prices');
  const out: Record<string, number> = {};
  for (const [id, price] of Object.entries(value)) {
    const n = asNonNegative(price, `world.prices.${id}`);
    if (n <= 0) throw new Error(`world.prices.${id} must be above 0`);
    out[id] = n;
  }
  return out;
}

function asWholeNumber(value: unknown, what: string, min: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    throw new Error(`${what} is not a whole number of at least ${min}`);
  }
  return value;
}
