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
import { isPlayer, townOfBuilding } from './people';
import { rentLevels } from './propertySimulation';
import { buildingById } from '../world/worldMap';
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
  petOwners: number;
  /** Creatures NPCs (not catchers) keep, carried or boarded. */
  pets: number;
  /** Kennels, the creatures boarded in them, and the towns that lack a vet, a breeder or a kennel. */
  kennels: number;
  boarded: number;
  townsMissing: number;
  /** Fighting pits; and over the period: fight nights held, the average crowd, coins bet, what the pits took, and pits that closed. */
  pits: number;
  fightNights: number;
  avgCrowd: number;
  coinsBet: number;
  pitTakings: number;
  pitsClosed: number;
  /** The highest level among NPCs' pets. */
  topPetLevel: number;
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
  /** Mines and factories open, their miners and makers, and everyone driving their trucks. */
  mines: number;
  factories: number;
  miners: number;
  makers: number;
  industryDrivers: number;
  /** Builder firms and their builders; buildings put up on plots so far, and going up. */
  builderFirms: number;
  builders: number;
  built: number;
  sites: number;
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
}

export interface WorldReport {
  /** Snapshots at the start and then every `snapshotEvery` days. */
  snapshots: WorldSnapshot[];
  /** Everything the health checks found, by day (empty for a healthy world). */
  problems: { day: number; problem: string }[];
  /** How long a day took to simulate, on average, in milliseconds (not counting the checks). */
  msPerDay: number;
  /** The world at the end. */
  world: WorldState;
}

/** Stop recording problems after this many; one bug usually repeats every day. */
const MAX_PROBLEMS = 20;

export function snapshot(world: WorldState): WorldSnapshot {
  const people = Object.values(world.people);
  const count = (test: (p: (typeof people)[number]) => boolean) => people.filter(test).length;
  const accounts = new Map<string, number>();
  for (const bank of Object.values(world.banks)) {
    for (const [id, coins] of Object.entries(bank.accounts)) accounts.set(id, (accounts.get(id) ?? 0) + coins);
  }
  const savingsOf = (id: string) => world.people[id].bank + (accounts.get(id) ?? 0);
  const savings = Object.keys(world.people)
    .map(savingsOf)
    .sort((a, b) => b - a);
  const allSavings = savings.reduce((sum, b) => sum + b, 0);
  const richestTenth = savings.slice(0, Math.max(1, Math.ceil(savings.length / 10))).reduce((sum, b) => sum + b, 0);
  const bankMarkets = Object.values(world.markets).filter((m) => m.kind === 'bank');
  return {
    opened: {},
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
    petOwners: Object.entries(world.people).filter(([id, p]) => !isPlayer(id) && p.role !== 'catcher' && (p.creatures?.length ?? 0) > 0).length,
    pets: Object.entries(world.people).filter(([id, p]) => !isPlayer(id) && p.role !== 'catcher').reduce((n, [, p]) => n + (p.creatures?.length ?? 0) + (p.kennel?.creatures.length ?? 0), 0),
    kennels: Object.values(world.markets).filter((m) => m.kind === 'kennel').length,
    pits: Object.values(world.markets).filter((m) => m.kind === 'pit').length,
    fightNights: 0,
    avgCrowd: 0,
    coinsBet: 0,
    pitTakings: 0,
    pitsClosed: 0,
    boarded: Object.values(world.people).reduce((n, p) => n + (p.kennel?.creatures.length ?? 0), 0),
    townsMissing: world.towns.filter((t) => !(['vet', 'breeder', 'kennel'] as const).every((k) => Object.values(world.markets).some((m) => m.kind === k && townOfBuilding(m.buildingId) === t))).length,
    topPetLevel: Math.max(0, ...Object.entries(world.people).filter(([id, p]) => !isPlayer(id) && p.role !== 'catcher').flatMap(([, p]) => (p.creatures ?? []).map((c) => c.level))),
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
    mines: Object.values(world.markets).filter((m) => m.kind === 'mine').length,
    factories: Object.values(world.markets).filter((m) => m.kind === 'factory').length,
    miners: Object.values(world.markets).filter((m) => m.kind === 'mine').reduce((sum, m) => sum + m.workers.filter((w) => w.duty !== 'driver').length, 0),
    makers: Object.values(world.markets).filter((m) => m.kind === 'factory').reduce((sum, m) => sum + m.workers.filter((w) => w.duty !== 'driver').length, 0),
    industryDrivers: Object.values(world.markets)
      .filter((m) => m.kind === 'mine' || m.kind === 'factory')
      .reduce((sum, m) => sum + m.workers.filter((w) => w.duty === 'driver').length, 0),
    builderFirms: Object.values(world.markets).filter((m) => m.kind === 'builder').length,
    builders: Object.values(world.markets).filter((m) => m.kind === 'builder').reduce((sum, m) => sum + m.workers.length, 0),
    built: Object.keys(world.built ?? {}).length,
    sites: Object.keys(world.sites ?? {}).length,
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
export function runWorld(start: WorldState, days: number, options: { snapshotEvery?: number; checks?: boolean } = {}): WorldReport {
  const { snapshotEvery = 365, checks = true } = options;
  let world = start;
  const snapshots = [snapshot(world)];
  const problems: { day: number; problem: string }[] = [];
  const note = (day: number, problem: string) => {
    if (problems.length < MAX_PROBLEMS) problems.push({ day, problem });
  };
  if (checks) for (const problem of checkWorld(world)) note(world.day, problem);

  let simulating = 0;
  let resales = 0;
  let luxurySold = 0;
  let namesCleaned = 0;
  let vetsClosed = 0;
  let storesClosed = 0;
  let opened: Record<string, number> = {};
  const guardFights = { guard: 0, gang: 0, 'no-beast': 0 };
  const pitStats = { nights: 0, crowd: 0, bet: 0, takings: 0, closed: 0 };
  for (let i = 1; i <= days; i++) {
    const started = performance.now();
    const ended = endDay(world);
    simulating += performance.now() - started;
    if (checks) {
      const money = checkMoney(world, ended.world, ended.money);
      if (money) note(world.day, money);
      for (const problem of checkWorld(ended.world)) note(world.day, problem);
    }
    for (const e of ended.events) if (e.type === 'luxury-sales') luxurySold += e.buyerIds.length;
    for (const e of ended.events) if (e.type === 'media-sales') namesCleaned += e.buyerIds.length;
    for (const e of ended.events) if (e.type === 'shop-closed' && e.marketId?.includes('-vet-')) vetsClosed++;
    for (const e of ended.events) if (e.type === 'shop-closed' && e.marketId?.includes('-creature-store-')) storesClosed++;
    for (const e of ended.events) {
      const kind = e.type === 'shop-opened' && e.marketId ? ended.world.markets[e.marketId]?.kind : undefined;
      if (kind) opened[kind] = (opened[kind] ?? 0) + 1;
    }
    for (const e of ended.events) if (e.type === 'guard-fight') guardFights[e.winner]++;
    for (const e of ended.events) {
      if (e.type === 'pit-night') {
        pitStats.nights++;
        pitStats.crowd += e.crowd;
        pitStats.bet += e.bouts.reduce((n, b) => n + b.pot, 0);
        pitStats.takings += e.takings;
      } else if (e.type === 'shop-closed' && e.marketId?.includes('-pit-')) pitStats.closed++;
    }
    for (const e of ended.events) if ((e.type === 'home-bought' || e.type === 'property-bought') && e.sellerId && world.people[e.sellerId]) resales++;
    world = ended.world;
    if (i % snapshotEvery === 0 || i === days) {
      snapshots.push({ ...snapshot(world), opened, campaignsRunning: Object.keys(runningCampaigns(world.campaigns ?? {}, world.day)).length, resales, luxurySold, namesCleaned, vetsClosed, storesClosed, guardWins: guardFights.guard, guardLosses: guardFights.gang, noBeast: guardFights['no-beast'],
        fightNights: pitStats.nights, avgCrowd: pitStats.nights === 0 ? 0 : pitStats.crowd / pitStats.nights, coinsBet: pitStats.bet, pitTakings: pitStats.takings, pitsClosed: pitStats.closed });
      pitStats.nights = pitStats.crowd = pitStats.bet = pitStats.takings = pitStats.closed = 0;
      guardFights.guard = guardFights.gang = guardFights['no-beast'] = 0;
      vetsClosed = 0;
      storesClosed = 0;
      opened = {};
      resales = 0;
      luxurySold = 0;
      namesCleaned = 0;
    }
  }
  return { snapshots, problems, msPerDay: days > 0 ? simulating / days : 0, world };
}
