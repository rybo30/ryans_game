import { spendToday } from './spending';
import { tillPrice } from './chainEngine';
import { BUILDING_INDUSTRY, FOOD_INDUSTRY, INDUSTRIES, LUXURY_INDUSTRY } from '../config/economy';
import { JUSTICE_RULES } from './justiceSimulation';
/**
 * The world runner: runs a world by itself, with no game attached, for as
 * long as asked, checking its health every day (see healthChecks.ts) and
 * noting how it changes. Used by `npm run world` to watch worlds over
 * years, and by the tests to prove the world never breaks.
 */

import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { allowanceLine, getsAllowance } from './councilSimulation';
import { endDay, type WorldState } from './world';
import { emptyFoodFlows, foodSnapshot, industrySnapshot, mergeFoodFlows, type FoodFlows, type FoodSnapshot, type LinkSnapshot } from './foodStats';
import { isPlayer, townOfBuilding } from './people';
import { rentLevels } from './propertySimulation';
import { buildingById, readFloorUnitId } from '../world/worldMap';
import { runningCampaigns } from './advertisingSimulation';

/** What a world looks like on one day. */
export interface WorldSnapshot {
  day: number;
  people: number;
  workers: number;
  unemployed: number;
  gangMembers: number;
  homeless: number;
  inTheCells: number;
  /** People with names too bad to be hired. */
  notorious: number;
  mediaCompanies: number;
  vets: number;
  /** Vets that closed for good since the last snapshot. */
  vetsClosed: number;
  creatureStores: number;
  breeders: number;
  catchers: number;
  /** Catchers' average savings. */
  catcherSavings: number;
  /** NPCs (not catchers) who own a creature. */
  creatureOwners: number;
  /** Creatures NPCs (not catchers) keep, carried or boarded. */
  creatures: number;
  /** Kennels, the creatures boarded in them, and the towns that lack a vet, a breeder or a kennel. */
  kennels: number;
  /** Training companies, and NPCs' creatures at level 50 or more (see trainingSimulation.ts). */
  trainers: number;
  highLevel: number;
  boarded: number;
  townsMissing: number;
  /** Fighting pits; and over the period: fight nights held, the average crowd, coins bet, what the pits took, and pits that closed. */
  pits: number;
  fightNights: number;
  avgCrowd: number;
  coinsBet: number;
  pitTakings: number;
  pitsClosed: number;
  /** The highest level among NPCs' creatures. */
  topNpcLevel: number;
  /** Creatures in breeders' pens. */
  penned: number;
  /** Creature stores that closed for good since the last snapshot. */
  storesClosed: number;
  /** Businesses opened since the last snapshot, by kind (see BusinessKind). */
  opened: Record<string, number>;
  /** Advertising campaigns running on the day of the snapshot. */
  campaignsRunning: number;
  /** Businesses with a guard creature. */
  guarded: number;
  /** Over the period: gang visits a guard won, lost, or that ended with the gang turned away with no beast. */
  guardWins: number;
  guardLosses: number;
  noBeast: number;
  /** The strongest creature any gang member owns. */
  topGangBeast: number;
  spinDoctors: number;
  /** Names cleaned at media companies since the last snapshot. */
  namesCleaned: number;
  shops: number;
  /** Farms, and the hands working on them (also counted among the workers). */
  farms: number;
  farmHands: number;
  /** Warehouses, and the truck drivers working for them and for the farms (also counted among the workers). */
  warehouses: number;
  drivers: number;
  /** City depots, and the hands working for them (also counted among the workers). */
  depots: number;
  depotHands: number;
  /** People working for a town council, and people who have bought a home. */
  councilWorkers: number;
  homeOwners: number;
  /** People with little enough saved to get the council's allowance (below their town's line). */
  onAllowance: number;
  /** The food price at the till today (see chainEngine.ts). */
  foodPrice: number;
  /** Food money waiting in the towns' pools, not yet spent at a shop. */
  foodMoneyWaiting: number;
  /** Coins waiting in the counties' upkeep pots for their builders (2026-12-10). */
  upkeepWaiting: number;
  /** Money the gangs hold. */
  gangBanks: number;
  /** Money in the businesses' tills. */
  businessTills: number;
  /** The average wage paid by businesses. */
  averageWage: number;
  /** What people spend at the shops in a day, all together, and the average per shop (see spending.ts). */
  foodMoney: number;
  foodMoneyPerShop: number;
  /** People with less cash in hand than a day's food costs them (they can't afford to eat), not in the cells. */
  cantAffordFood: number;
  /** A luxury piece's price, and a builder's price for a load laid, today (see chainEngine.ts). */
  luxuryPrice: number;
  loadPrice: number;
  /** All the money in councils' treasuries. */
  treasuries: number;
  /** Banks, their tellers, what's deposited in them, what's in their vaults, and what borrowers still owe them (with interest). */
  banks: number;
  tellers: number;
  deposits: number;
  vaults: number;
  loansOwed: number;
  /** Buildings banks have taken back and not yet sold. */
  repossessed: number;
  /** Buildings sold by one person to another since the last snapshot. */
  resales: number;
  /** Luxury stores, their shop assistants, and the fine things sold since the last snapshot. */
  luxuryStores: number;
  craftsmen: number;
  luxurySold: number;
  /** The black market: smugglers' deals with buyers (at creature stores), the goods bought, what buyers paid, the goods held by smugglers and on store shelves, and the port fees taken, since the last snapshot. */
  blackDeals: number;
  blackUnits: number;
  blackCoins: number;
  goodsHeld: number;
  goodsOnShelves: number;
  portFees: number;
  /** Mines and factories open, their miners and makers, and everyone driving their trucks. */
  mines: number;
  factories: number;
  miners: number;
  makers: number;
  /** Builder firms and their builders; buildings put up on plots so far, and going up. */
  builderFirms: number;
  builders: number;
  built: number;
  sites: number;
  /** Streets towns have grown by. */
  streets: number;
  /** Storefronts and homes on high-rises' floors, and the most floors any building has. */
  floorUnits: number;
  tallest: number;
  /** Homes owned by someone who doesn't live there (let out), and the most homes any one person owns. */
  homesLet: number;
  biggestLandlord: number;
  /** The average town's rent level, in percent of the usual. */
  rentPercent: number;
  gangs: number;
  /** All the money in the world. */
  money: number;
  /** The share of everyone's savings (cash and bank accounts) held by the richest tenth of people, from 0 to 1. */
  richestTenthShare: number;
  /** The highest-level creature anyone owns: in their party, a kennel, a breeder's pens, or as a guard. */
  topCreatureLevel: number;
  /** Owners of creatures (fighters, and anyone with a creature) by rung of the fighters' ladder: bottom, middle, top. */
  fighterRungs: number[];
  /** Over the period: bets placed at the pits, and the biggest single bet. */
  bets: number;
  biggestBet: number;
  /** Everyone who had bet at a pit by the end of the snapshot's period, in all (the run so far), and how many people there are who never have. */
  bettorsSoFar: number;
  neverBet: number;
  /** Businesses open on the day of the snapshot, by kind (see BusinessKind). */
  businesses: Record<string, number>;
  /** Businesses that closed for good since the last snapshot, by kind. */
  closed: Record<string, number>;
  /** The richest people by savings (cash plus bank account), with what they hold, and (in the run's snapshots) how their money came in. */
  ranking: RankedPerson[];
  /**
   * People and their savings by group: each role ("role: worker"), the owners of each kind of business ("owns: shop"),
   * and the workers at each kind ("works: vet"). Someone can be in several groups.
   */
  savingsBy: Record<string, { people: number; savings: number }>;
}

/** Where someone's money came from, since the start of the run, in coins. */
export interface IncomeLedger {
  /** Wages, at the rate they were paid each day (roughly what was paid). */
  wages: number;
  /** Gross takings of the fighting pits they own (before rent and wages). */
  pitTakings: number;
  /** Sales of businesses, buyouts, and buildings sold to them. */
  sales: number;
  /** Everything else on their savings, net: business profits, rents, interest, and spending (negative). */
  other: number;
}

/** Someone in the richest ranking. */
export interface RankedPerson {
  id: string;
  name: string;
  role: string;
  town: string;
  savings: number;
  /** The kinds of business they own, one entry each (e.g. "shop", "pit"). */
  businesses: string[];
  /** Buildings they own (homes, shops' buildings, and so on). */
  buildings: number;
  /** How their money came in since the start of the run. Missing in a snapshot taken without the runner's ledger. */
  ledger?: IncomeLedger;
}

export interface WorldReport {
  /** Snapshots at the start and then every `snapshotEvery` days. */
  snapshots: WorldSnapshot[];
  /** Food supply chain: the flows over each period between snapshots, and where each link stood at each snapshot (see foodStats.ts). */
  foodYears: FoodFlows[];
  foodSnapshots: FoodSnapshot[];
  /** The luxury and building chains at each snapshot, by link (see foodStats.ts). */
  chainSnapshots: Record<string, Record<string, LinkSnapshot>>[];
  /** Each industry's till price at each snapshot. */
  chainPrices: Record<string, number>[];
  /** Everything the health checks found, by day (empty for a healthy world). */
  problems: { day: number; problem: string }[];
  /** How long a day took to simulate, on average, in milliseconds (not counting the checks). */
  msPerDay: number;
  /** The world at the end. */
  world: WorldState;
}

/** Stop recording problems after this many; one bug usually repeats every day. */
const MAX_PROBLEMS = 20;

/** How many black-market goods a person or store holds, in all. */
function goodsCount(goods: Partial<Record<string, number>> | undefined): number {
  return Object.values(goods ?? {}).reduce<number>((n, c) => n + (c ?? 0), 0);
}

export function snapshot(world: WorldState): WorldSnapshot {
  const people = Object.values(world.people);
  const count = (test: (p: (typeof people)[number]) => boolean) => people.filter(test).length;
  const accounts = new Map<string, number>();
  for (const bank of Object.values(world.banks)) {
    for (const [id, coins] of Object.entries(bank.accounts)) accounts.set(id, (accounts.get(id) ?? 0) + coins);
  }
  const savingsOf = (id: string) => world.people[id].bank + (accounts.get(id) ?? 0);
  const meal = tillPrice(FOOD_INDUSTRY, world.prices?.food);
  // What everyone spends at the shops today (see spending.ts): a meal, and a share of their savings above a cushion.
  const foodMoney = () =>
    Object.entries(world.people)
      .filter(([, p]) => p.jailedUntil === null)
      .reduce((sum, [id, p]) => sum + spendToday(p, savingsOf(id), id === 'player', meal), 0);
  const savings = Object.keys(world.people)
    .map(savingsOf)
    .sort((a, b) => b - a);
  const allSavings = savings.reduce((sum, b) => sum + b, 0);
  const richestTenth = savings.slice(0, Math.max(1, Math.ceil(savings.length / 10))).reduce((sum, b) => sum + b, 0);
  const bankMarkets = Object.values(world.markets).filter((m) => m.kind === 'bank');
  const buildingsOf = new Map<string, number>();
  for (const [, p] of Object.entries(world.property)) if (world.people[p.ownerId]) buildingsOf.set(p.ownerId, (buildingsOf.get(p.ownerId) ?? 0) + 1);
  const ranking: RankedPerson[] = Object.keys(world.people)
    .sort((a, b) => savingsOf(b) - savingsOf(a) || a.localeCompare(b))
    .slice(0, 5)
    .map((id) => ({
      id,
      name: world.people[id].name,
      role: world.people[id].role,
      town: world.people[id].townId,
      savings: savingsOf(id),
      businesses: Object.values(world.markets).filter((m) => m.ownerId === id).map((m) => m.kind),
      buildings: buildingsOf.get(id) ?? 0,
    }));
  const groups = new Map<string, Set<string>>();
  const join = (group: string, id: string) => {
    if (!world.people[id]) return;
    groups.set(group, (groups.get(group) ?? new Set<string>()).add(id));
  };
  for (const [id, p] of Object.entries(world.people)) join(`role: ${p.role}`, id);
  for (const m of Object.values(world.markets)) {
    join(`owns: ${m.kind}`, m.ownerId);
    for (const w of m.workers) join(`works: ${m.kind}`, w.personId);
  }
  for (const council of Object.values(world.councils)) for (const w of council.staff) join('works: council', w.personId);
  return {
    opened: {},
    closed: {},
    bets: 0,
    biggestBet: 0,
    bettorsSoFar: 0,
    neverBet: Object.keys(world.people).length,
    fighterRungs: [0, 1, 2].map((rung) => Object.values(world.people).filter((p) => (p.creatures?.length ?? 0) > 0 && (p.pitRung ?? 0) === rung).length),
    topCreatureLevel: Math.max(
      0,
      ...Object.values(world.people).flatMap((p) => [...(p.creatures ?? []), ...(p.kennel?.creatures ?? [])].map((c) => c.level)),
      ...Object.values(world.markets).flatMap((m) => [...(m.pens ?? []), ...(m.guard ? [m.guard] : [])].map((c) => c.level)),
    ),
    businesses: Object.values(world.markets).reduce<Record<string, number>>((counts, m) => ({ ...counts, [m.kind]: (counts[m.kind] ?? 0) + 1 }), {}),
    ranking,
    savingsBy: Object.fromEntries(
      [...groups].map(([group, ids]) => [group, { people: ids.size, savings: [...ids].reduce((sum, id) => sum + savingsOf(id), 0) }]),
    ),
    campaignsRunning: 0,
    day: world.day,
    people: people.length,
    workers: count((p) => p.role === 'worker'),
    unemployed: count((p) => p.role === 'unemployed'),
    gangMembers: count((p) => p.role === 'gang-member'),
    homeless: count((p) => p.homeless),
    inTheCells: count((p) => p.jailedUntil !== null),
    notorious: count((p) => p.notoriety >= JUSTICE_RULES.unhireableFrom),
    mediaCompanies: Object.values(world.markets).filter((m) => m.kind === 'media').length,
    spinDoctors: Object.values(world.markets).filter((m) => m.kind === 'media').reduce((sum, m) => sum + m.workers.length, 0),
    namesCleaned: 0,
    vets: Object.values(world.markets).filter((m) => m.kind === 'vet').length,
    creatureStores: Object.values(world.markets).filter((m) => m.kind === 'creatureStore').length,
    breeders: Object.values(world.markets).filter((m) => m.kind === 'breeder').length,
    catchers: Object.values(world.people).filter((p) => p.role === 'catcher').length,
    catcherSavings: (() => {
      const catchers = Object.entries(world.people).filter(([, p]) => p.role === 'catcher');
      return catchers.length === 0 ? 0 : catchers.reduce((sum, [id]) => sum + savingsOf(id), 0) / catchers.length;
    })(),
    creatureOwners: Object.entries(world.people).filter(([id, p]) => !isPlayer(id) && p.role !== 'catcher' && (p.creatures?.length ?? 0) > 0).length,
    creatures: Object.entries(world.people).filter(([id, p]) => !isPlayer(id) && p.role !== 'catcher').reduce((n, [, p]) => n + (p.creatures?.length ?? 0) + (p.kennel?.creatures.length ?? 0), 0),
    kennels: Object.values(world.markets).filter((m) => m.kind === 'kennel').length,
    trainers: Object.values(world.markets).filter((m) => m.kind === 'trainer').length,
    highLevel: Object.entries(world.people).filter(([id]) => !isPlayer(id)).reduce((n, [, p]) => n + [...(p.creatures ?? []), ...(p.kennel?.creatures ?? [])].filter((c) => c.level >= 50).length, 0),
    pits: Object.values(world.markets).filter((m) => m.kind === 'pit').length,
    fightNights: 0,
    avgCrowd: 0,
    coinsBet: 0,
    pitTakings: 0,
    pitsClosed: 0,
    boarded: Object.values(world.people).reduce((n, p) => n + (p.kennel?.creatures.length ?? 0), 0),
    townsMissing: world.towns.filter((t) => !(['vet', 'breeder', 'kennel'] as const).every((k) => Object.values(world.markets).some((m) => m.kind === k && townOfBuilding(m.buildingId) === t))).length,
    topNpcLevel: Math.max(0, ...Object.entries(world.people).filter(([id, p]) => !isPlayer(id) && p.role !== 'catcher').flatMap(([, p]) => (p.creatures ?? []).map((c) => c.level))),
    penned: Object.values(world.markets).reduce((n, m) => n + (m.pens?.length ?? 0), 0),
    vetsClosed: 0,
    storesClosed: 0,
    guarded: Object.values(world.markets).filter((m) => m.guard).length,
    guardWins: 0,
    guardLosses: 0,
    noBeast: 0,
    topGangBeast: Math.max(0, ...Object.values(world.gangs).flatMap((g) => g.memberIds.flatMap((id) => (world.people[id]?.creatures ?? []).map((c) => c.level)))),
    shops: Object.values(world.markets).filter((m) => m.kind === 'shop').length,
    farms: Object.values(world.markets).filter((m) => m.kind === 'farm').length,
    farmHands: Object.values(world.markets)
      .filter((m) => m.kind === 'farm')
      .reduce((n, m) => n + m.workers.filter((w) => w.duty !== 'driver').length, 0),
    warehouses: Object.values(world.markets).filter((m) => m.kind === 'distributor').length,
    drivers: Object.values(world.markets)
      .filter((m) => m.kind === 'distributor' || m.kind === 'farm')
      .reduce((n, m) => n + m.workers.filter((w) => m.kind === 'distributor' || w.duty === 'driver').length, 0),
    depots: Object.values(world.markets).filter((m) => m.kind === 'depot').length,
    councilWorkers: Object.values(world.councils).reduce((n, c) => n + c.staff.length, 0),
    homeOwners: Object.values(world.property).filter((p) => world.people[p.ownerId]).length,
    onAllowance: (() => {
      const byTown = new Map<string, number[]>();
      for (const [id, p] of Object.entries(world.people)) byTown.set(p.townId, [...(byTown.get(p.townId) ?? []), savingsOf(id)]);
      const lines = new Map([...byTown].map(([t, s]) => [t, allowanceLine(s)]));
      return Object.entries(world.people).filter(([id, p]) => getsAllowance({ ...p, bank: savingsOf(id) }, lines.get(p.townId))).length;
    })(),
    foodMoney: foodMoney(),
    foodMoneyPerShop: (() => {
      const shops = Object.values(world.markets).filter((m) => m.kind === 'shop' && !m.wrecked).length;
      return shops === 0 ? 0 : foodMoney() / shops;
    })(),
    cantAffordFood: Object.entries(world.people).filter(([id, p]) => p.jailedUntil === null && savingsOf(id) < meal).length,
    foodPrice: meal,
    foodMoneyWaiting: Object.values(world.spending).reduce((a, b) => a + b, 0),
    upkeepWaiting: Object.values(world.upkeep ?? {}).reduce((a, b) => a + b, 0),
    gangBanks: Object.values(world.gangs).reduce((sum, g) => sum + g.bank, 0),
    businessTills: Object.values(world.markets).reduce((sum, m) => sum + m.cash, 0),
    averageWage: (() => {
      const wages = Object.values(world.markets).flatMap((m) => m.workers.map((w) => w.wage));
      return wages.length === 0 ? 0 : wages.reduce((a, b) => a + b, 0) / wages.length;
    })(),
    luxuryPrice: tillPrice(LUXURY_INDUSTRY, world.prices?.luxury),
    loadPrice: tillPrice(BUILDING_INDUSTRY, world.prices?.building),
    treasuries: Object.values(world.councils).reduce((sum, c) => sum + c.treasury, 0),
    banks: bankMarkets.length,
    tellers: bankMarkets.reduce((n, m) => n + m.workers.length, 0),
    deposits: [...accounts.values()].reduce((sum, c) => sum + c, 0),
    vaults: Object.values(world.banks).reduce((sum, b) => sum + b.vault, 0),
    loansOwed: Object.values(world.property).reduce((sum, p) => sum + (p.lenderId ? p.owed : 0), 0),
    repossessed: Object.values(world.property).filter((p) => world.banks[p.ownerId]).length,
    resales: 0,
    luxuryStores: Object.values(world.markets).filter((m) => m.kind === 'luxury').length,
    craftsmen: Object.values(world.markets).filter((m) => m.kind === 'luxury').reduce((sum, m) => sum + m.workers.length, 0),
    luxurySold: 0,
    blackDeals: 0,
    blackUnits: 0,
    blackCoins: 0,
    goodsHeld: Object.values(world.people).reduce((sum, p) => sum + goodsCount(p.goods), 0),
    goodsOnShelves: Object.values(world.markets).reduce((sum, m) => sum + goodsCount(m.goods), 0),
    portFees: 0,
    mines: Object.values(world.markets).filter((m) => m.kind === 'mine').length,
    factories: Object.values(world.markets).filter((m) => m.kind === 'factory').length,
    miners: Object.values(world.markets).filter((m) => m.kind === 'mine').reduce((sum, m) => sum + m.workers.length, 0),
    makers: Object.values(world.markets).filter((m) => m.kind === 'factory').reduce((sum, m) => sum + m.workers.length, 0),
    builderFirms: Object.values(world.markets).filter((m) => m.kind === 'builder').length,
    builders: Object.values(world.markets).filter((m) => m.kind === 'builder').reduce((sum, m) => sum + m.workers.length, 0),
    built: Object.keys(world.built ?? {}).length,
    sites: Object.keys(world.sites ?? {}).length,
    streets: Object.keys(world.streets ?? {}).length,
    floorUnits: Object.keys(world.built ?? {}).filter((id) => readFloorUnitId(id)).length,
    tallest: Math.max(1, ...Object.keys(world.built ?? {}).map((id) => readFloorUnitId(id)?.floor ?? 1)),
    ...(() => {
      const homesOf = new Map<string, number>();
      let homesLet = 0;
      for (const [b, p] of Object.entries(world.property)) {
        if (!world.people[p.ownerId] || buildingById(b).kind !== 'home') continue;
        homesOf.set(p.ownerId, (homesOf.get(p.ownerId) ?? 0) + 1);
        if (world.people[p.ownerId].homeId !== b) homesLet++;
      }
      return { homesLet, biggestLandlord: Math.max(0, ...homesOf.values()) };
    })(),
    rentPercent: (() => {
      const levels = [...rentLevels(world.towns, world.people, world.markets, world.gangs).values()];
      return levels.length === 0 ? 100 : levels.reduce((sum, l) => sum + l, 0) / levels.length;
    })(),
    depotHands: Object.values(world.markets)
      .filter((m) => m.kind === 'depot')
      .reduce((n, m) => n + m.workers.length, 0),
    gangs: Object.keys(world.gangs).length,
    money: totalMoney(world),
    richestTenthShare: allSavings > 0 ? richestTenth / allSavings : 0,
  };
}

/**
 * Runs a world for `days` days. With `checks` (the default), every day is
 * checked: the world's state, and that its money adds up.
 */
/** Everyone's savings (cash plus bank account), by person. */
function savingsByPerson(world: WorldState): Record<string, number> {
  const accounts = new Map<string, number>();
  for (const bank of Object.values(world.banks)) {
    for (const [id, coins] of Object.entries(bank.accounts)) accounts.set(id, (accounts.get(id) ?? 0) + coins);
  }
  return Object.fromEntries(Object.entries(world.people).map(([id, p]) => [id, p.bank + (accounts.get(id) ?? 0)]));
}

/** The wages each worker is paid a day, by person (markets and councils). */
function wagesOwed(world: WorldState): Record<string, number> {
  const owed: Record<string, number> = {};
  const staff = [...Object.values(world.markets).flatMap((m) => m.workers), ...Object.values(world.councils).flatMap((c) => c.staff)];
  for (const w of staff) owed[w.personId] = (owed[w.personId] ?? 0) + w.wage;
  return owed;
}

export function runWorld(start: WorldState, days: number, options: { snapshotEvery?: number; checks?: boolean } = {}): WorldReport {
  const { snapshotEvery = 365, checks = true } = options;
  let world = start;
  /** How each person's money came in, since the start of the run (see IncomeLedger). */
  const ledgers: Record<string, IncomeLedger> = {};
  const withLedgers = (s: WorldSnapshot): WorldSnapshot => ({
    ...s,
    ranking: s.ranking.map((r) => ({ ...r, ledger: ledgers[r.id] ?? { wages: 0, pitTakings: 0, sales: 0, other: 0 } })),
  });
  const snapshots = [withLedgers(snapshot(world))];
  const foodSnapshots: FoodSnapshot[] = [foodSnapshot(world)];
  const others = INDUSTRIES.filter((i) => i.id !== 'food');
  const chainsAt = (w: WorldState) => Object.fromEntries(others.map((i) => [i.id, industrySnapshot(w, i)]));
  const pricesAt = (w: WorldState) => Object.fromEntries(INDUSTRIES.map((i) => [i.id, tillPrice(i, w.prices?.[i.id])]));
  const chainSnapshots = [chainsAt(world)];
  const chainPrices = [pricesAt(world)];
  const foodYears: FoodFlows[] = [];
  let foodPeriod = emptyFoodFlows();
  const problems: { day: number; problem: string }[] = [];
  const note = (day: number, problem: string) => {
    if (problems.length < MAX_PROBLEMS) problems.push({ day, problem });
  };
  if (checks) for (const problem of checkWorld(world)) note(world.day, problem);

  let simulating = 0;
  let resales = 0;
  let luxurySold = 0;
  let namesCleaned = 0;
  let blackDeals = 0;
  let blackUnits = 0;
  let blackCoins = 0;
  let portFees = 0;
  let vetsClosed = 0;
  let storesClosed = 0;
  let opened: Record<string, number> = {};
  let closed: Record<string, number> = {};
  const guardFights = { guard: 0, gang: 0, 'no-beast': 0 };
  const pitStats = { nights: 0, crowd: 0, bet: 0, takings: 0, closed: 0, bets: 0, biggestBet: 0 };
  /** Everyone who has ever bet at a pit in this run (people who die or leave are never removed, so this only grows). */
  const everBet = new Set<string>();
  for (let i = 1; i <= days; i++) {
    const savingsBefore = savingsByPerson(world);
    const wagesBefore = wagesOwed(world);
    const started = performance.now();
    const ended = endDay(world);
    simulating += performance.now() - started;
    // Where today's savings came from: wages, pit takings and sales are known from the day's events and wage rates; the rest is net.
    const pitToday: Record<string, number> = {};
    const salesToday: Record<string, number> = {};
    for (const e of ended.events) {
      if (e.type === 'pit-night') pitToday[e.ownerId] = (pitToday[e.ownerId] ?? 0) + e.takings;
      else if (e.type === 'business-bought' || (e.type === 'buyout-offer' && e.accepted)) salesToday[e.ownerId] = (salesToday[e.ownerId] ?? 0) + e.price;
      else if (e.type === 'property-bought' || e.type === 'home-bought') {
        const seller = (e as { sellerId?: string | null }).sellerId;
        if (seller) salesToday[seller] = (salesToday[seller] ?? 0) + e.price;
      }
    }
    const savingsAfter = savingsByPerson(ended.world);
    const wagesToday = wagesBefore;
    for (const id of Object.keys(ended.world.people)) {
      if (savingsBefore[id] === undefined) continue;
      const delta = (savingsAfter[id] ?? savingsBefore[id]) - savingsBefore[id];
      const wages = wagesToday[id] ?? 0;
      const pit = pitToday[id] ?? 0;
      const sales = salesToday[id] ?? 0;
      const ledger = (ledgers[id] ??= { wages: 0, pitTakings: 0, sales: 0, other: 0 });
      ledger.wages += wages;
      ledger.pitTakings += pit;
      ledger.sales += sales;
      ledger.other += delta - wages - pit - sales;
    }
    if (checks) {
      const money = checkMoney(world, ended.world, ended.money);
      if (money) note(world.day, money);
      for (const problem of checkWorld(ended.world)) note(world.day, problem);
    }
    for (const e of ended.events) if (e.type === 'luxury-sales') luxurySold += e.buyerIds.length;
    for (const e of ended.events) if (e.type === 'media-sales') namesCleaned += e.buyerIds.length;
    for (const e of ended.events) {
      if (e.type !== 'black-market-sales') continue;
      blackDeals++;
      blackUnits += e.quantity;
      blackCoins += e.price * e.quantity;
    }
    for (const hub of Object.values(ended.world.shipping ?? {})) portFees += hub.income[hub.income.length - 1] ?? 0;
    for (const e of ended.events) if (e.type === 'shop-closed' && e.marketId?.includes('-vet-')) vetsClosed++;
    for (const e of ended.events) if (e.type === 'shop-closed' && e.marketId?.includes('-creature-store-')) storesClosed++;
    for (const e of ended.events) {
      const kind = e.type === 'shop-opened' && e.marketId ? ended.world.markets[e.marketId]?.kind : undefined;
      if (kind) opened[kind] = (opened[kind] ?? 0) + 1;
    }
    // A business that closed was still in the world before the day (`world`), so its kind is looked up there.
    for (const e of ended.events) {
      const kind = e.type === 'shop-closed' && e.marketId ? world.markets[e.marketId]?.kind : undefined;
      if (kind) closed[kind] = (closed[kind] ?? 0) + 1;
    }
    for (const e of ended.events) if (e.type === 'guard-fight') guardFights[e.winner]++;
    for (const e of ended.events) {
      if (e.type === 'pit-night') {
        pitStats.nights++;
        pitStats.crowd += e.crowd;
        pitStats.bet += e.bouts.reduce((n, b) => n + b.pot, 0);
        pitStats.takings += e.takings;
        pitStats.bets += e.bettors ?? 0;
        pitStats.biggestBet = Math.max(pitStats.biggestBet, e.biggestBet ?? 0);
        for (const id of e.bettorIds ?? []) everBet.add(id);
      } else if (e.type === 'shop-closed' && e.marketId?.includes('-pit-')) pitStats.closed++;
    }
    for (const e of ended.events) if ((e.type === 'home-bought' || e.type === 'property-bought') && e.sellerId && world.people[e.sellerId]) resales++;
    world = ended.world;
    mergeFoodFlows(foodPeriod, ended.food);
    if (i % snapshotEvery === 0 || i === days) {
      foodYears.push(foodPeriod);
      foodPeriod = emptyFoodFlows();
      foodSnapshots.push(foodSnapshot(world));
      chainSnapshots.push(chainsAt(world));
      chainPrices.push(pricesAt(world));
      snapshots.push(withLedgers({ ...snapshot(world), opened, closed, campaignsRunning: Object.keys(runningCampaigns(world.campaigns ?? {}, world.day)).length, resales, luxurySold, namesCleaned, blackDeals, blackUnits, blackCoins, portFees, vetsClosed, storesClosed, guardWins: guardFights.guard, guardLosses: guardFights.gang, noBeast: guardFights['no-beast'],
        bets: pitStats.bets, biggestBet: pitStats.biggestBet, bettorsSoFar: everBet.size, neverBet: Object.keys(world.people).filter((id) => !everBet.has(id)).length, fightNights: pitStats.nights, avgCrowd: pitStats.nights === 0 ? 0 : pitStats.crowd / pitStats.nights, coinsBet: pitStats.bet, pitTakings: pitStats.takings, pitsClosed: pitStats.closed }));
      pitStats.nights = pitStats.crowd = pitStats.bet = pitStats.takings = pitStats.closed = pitStats.bets = pitStats.biggestBet = 0;
      guardFights.guard = guardFights.gang = guardFights['no-beast'] = 0;
      vetsClosed = 0;
      storesClosed = 0;
      opened = {};
      closed = {};
      resales = 0;
      luxurySold = 0;
      namesCleaned = 0;
      blackDeals = blackUnits = blackCoins = portFees = 0;
    }
  }
  return { snapshots, foodYears, foodSnapshots, chainSnapshots, chainPrices, problems, msPerDay: days > 0 ? simulating / days : 0, world };
}
