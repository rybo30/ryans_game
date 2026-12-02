/**
 * The world runner: runs a world by itself, with no game attached, for as
 * long as asked, checking its health every day (see healthChecks.ts) and
 * noting how it changes. Used by `npm run world` to watch worlds over
 * years, and by the tests to prove the world never breaks.
 */

import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { allowanceLine, getsAllowance } from './councilSimulation';
import { endDay, type WorldState } from './world';

/** What a world looks like on one day. */
export interface WorldSnapshot {
  day: number;
  people: number;
  workers: number;
  unemployed: number;
  gangMembers: number;
  homeless: number;
  inTheCells: number;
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
  gangs: number;
  /** All the money in the world. */
  money: number;
  /** The share of everyone's savings held by the richest tenth of people, from 0 to 1. */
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
  const banks = people.map((p) => p.bank).sort((a, b) => b - a);
  const allSavings = banks.reduce((sum, b) => sum + b, 0);
  const richestTenth = banks.slice(0, Math.max(1, Math.ceil(banks.length / 10))).reduce((sum, b) => sum + b, 0);
  return {
    day: world.day,
    people: people.length,
    workers: count((p) => p.role === 'worker'),
    unemployed: count((p) => p.role === 'unemployed'),
    gangMembers: count((p) => p.role === 'gang-member'),
    homeless: count((p) => p.homeless),
    inTheCells: count((p) => p.jailedUntil !== null),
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
    homeOwners: Object.keys(world.property).length,
    onAllowance: (() => {
      const byTown = new Map<string, number[]>();
      for (const p of people) byTown.set(p.townId, [...(byTown.get(p.townId) ?? []), p.bank]);
      const lines = new Map([...byTown].map(([t, s]) => [t, allowanceLine(s)]));
      return people.filter((p) => getsAllowance(p, lines.get(p.townId))).length;
    })(),
    treasuries: Object.values(world.councils).reduce((sum, c) => sum + c.treasury, 0),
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
  for (let i = 1; i <= days; i++) {
    const started = performance.now();
    const ended = endDay(world);
    simulating += performance.now() - started;
    if (checks) {
      const money = checkMoney(world, ended.world, ended.money);
      if (money) note(world.day, money);
      for (const problem of checkWorld(ended.world)) note(world.day, problem);
    }
    world = ended.world;
    if (i % snapshotEvery === 0 || i === days) snapshots.push(snapshot(world));
  }
  return { snapshots, problems, msPerDay: days > 0 ? simulating / days : 0, world };
}
