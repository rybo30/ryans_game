/**
 * The player in the world: one more person, living by the same rules as
 * everyone else (see PLAYER_ID in people.ts). The simulation pays them,
 * feeds them, charges them rent and can let them go, but never chooses for
 * them; what they choose, they do through the actions here. Each action
 * takes the world and returns the world after it, with what happened
 * recorded as world events like any other. No Phaser code.
 *
 * Actions happen between the simulation's days, so they only move people
 * and jobs around, never money (the daily money ledger checks endDay).
 */

import { BUILDER_STAFF } from './constructionSimulation';
import { DEPOT_STAFF } from './depotSimulation';
import { driversOf, WAREHOUSE_STAFF } from './distributorSimulation';
import { FARM_RULES, farmHandRoom, sellingOut } from './farmSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import { FACTORY_RULES, wantsMaker, workerEarns } from './industrySimulation';
import { isHireable, isJailed } from './justiceSimulation';
import { homeWithRoom } from './migrationSimulation';
import { AVERAGE_TRAITS, createPerson, PLAYER_ID, type PersonState } from './people';
import { averageProfit, hire, hiringLine, letGo, staffRoom, wageToOffer, WORK_RULES } from './workSimulation';
import { MAX_EVENTS, type JobEvent, type WorldEvent, type WorldState } from './world';
import { buildingById } from '../world/worldMap';

/** The town a new player starts in: Tin Street, the tutorial's farming hamlet. */
export const PLAYER_START_TOWN = 'tin-street';

/** What the player is called in the world's records (the news calls them "you"). */
export const PLAYER_NAME = 'You';

/**
 * The world with the player in it. A new player arrives the way anyone
 * comes of age: with no money and no job, in a room in their town if one
 * has space, or else sleeping rough. A world that has the player already
 * is returned as it is.
 */
export function withPlayer(world: WorldState, townId: string = PLAYER_START_TOWN): WorldState {
  if (world.people[PLAYER_ID]) return world;
  if (!world.towns.includes(townId)) throw new Error(`The player can't start in ${townId}: it isn't in this world`);
  const homeId = homeWithRoom(townId, world.people, world.built ?? {});
  const player = createPerson(PLAYER_NAME, 'unemployed', 0, homeId, AVERAGE_TRAITS, townId);
  return { ...world, people: { ...world.people, [PLAYER_ID]: player } };
}

/** The player as the world sees them. Throws if they aren't in it (see withPlayer). */
export function playerOf(world: WorldState): PersonState {
  const player = world.people[PLAYER_ID];
  if (!player) throw new Error('The player is not in this world');
  return player;
}

/** The business someone works at, or null. */
export function workplaceOf(world: WorldState, personId: string): FoodMarketState | null {
  return Object.values(world.markets).find((m) => m.workers.some((w) => w.personId === personId)) ?? null;
}

/** The businesses someone owns, in id order. */
export function businessesOwnedBy(world: WorldState, personId: string): FoodMarketState[] {
  return Object.values(world.markets)
    .filter((m) => m.ownerId === personId)
    .sort((a, b) => a.id.localeCompare(b.id));
}

// --- asking for work ---

/**
 * Why an owner won't take someone on:
 * - `works-here`: they already do.
 * - `owns-it`: it's their own business.
 * - `jailed`, `notorious`: nobody hires someone in the cells, or with a name for crime.
 * - `wrecked`: it's closed until it's repaired.
 * - `no-room`: it has all the hands it has room for.
 * - `no-work`: a farm with food left over, or a factory with nothing to work or goods piling up.
 * - `too-new`: it hasn't been open a week, so the owner can't tell if it can pay anyone.
 * - `just-hired`: the owner took someone on too recently.
 * - `not-earning`: it isn't making enough to pay another wage.
 */
export type JobRefusal = 'works-here' | 'owns-it' | 'jailed' | 'notorious' | 'wrecked' | 'no-room' | 'no-work' | 'too-new' | 'just-hired' | 'not-earning';

export type JobAnswer = { hired: true; wage: number } | { hired: false; reason: JobRefusal };

/**
 * How a business takes people on: how many workers it has room for, how
 * long the owner waits between hires, whether there's work for another
 * pair of hands today, and, where each hand's output has a price (mines and
 * factories), what a day of their work brings in. The same limits the
 * owner goes by at the end of each day (runStaffing in world.ts). The
 * player always does the business's usual work, never driving.
 */
function hiringRules(market: FoodMarketState): { room: number; daysBetweenHires: number; workToDo: boolean; workerEarns?: number } {
  switch (market.kind) {
    case 'farm':
    case 'mine':
      return {
        room: farmHandRoom(market) + driversOf(market).length,
        daysBetweenHires: FARM_RULES.daysBetweenChanges,
        workToDo: sellingOut(market),
        ...(market.kind === 'mine' ? { workerEarns: workerEarns(market) } : {}),
      };
    case 'factory':
      return {
        room: FACTORY_RULES.maxMakers + driversOf(market).length,
        daysBetweenHires: FACTORY_RULES.daysBetweenChanges,
        workToDo: wantsMaker(market),
        workerEarns: workerEarns(market),
      };
    case 'distributor':
      return { room: WAREHOUSE_STAFF.maxStaff, daysBetweenHires: WAREHOUSE_STAFF.daysBetweenChanges, workToDo: true };
    case 'depot':
      return { room: DEPOT_STAFF.maxStaff, daysBetweenHires: DEPOT_STAFF.daysBetweenChanges, workToDo: true };
    case 'builder':
      return { room: BUILDER_STAFF.maxStaff, daysBetweenHires: BUILDER_STAFF.daysBetweenChanges, workToDo: true };
    default:
      return { room: staffRoom(buildingById(market.buildingId)), daysBetweenHires: WORK_RULES.daysBetweenHires, workToDo: true };
  }
}

/**
 * What a business's owner says if someone asks them for work today. They
 * take someone on by the same rules as at the end of the day: there's
 * room, there's work, the business has been open a week, they haven't just
 * hired, and it earns enough to pay another wage. The wage is what they'd
 * offer anyone today.
 */
export function jobAnswer(world: WorldState, marketId: string, personId: string = PLAYER_ID): JobAnswer {
  const market = world.markets[marketId];
  if (!market) throw new Error(`Unknown business: ${marketId}`);
  const person = world.people[personId];
  if (!person) throw new Error(`Unknown person: ${personId}`);
  const no = (reason: JobRefusal): JobAnswer => ({ hired: false, reason });

  if (market.workers.some((w) => w.personId === personId)) return no('works-here');
  if (market.ownerId === personId) return no('owns-it');
  if (isJailed(person)) return no('jailed');
  if (!isHireable(person)) return no('notorious');
  if (market.wrecked) return no('wrecked');
  const rules = hiringRules(market);
  if (market.workers.length >= rules.room) return no('no-room');
  if (!rules.workToDo) return no('no-work');
  if (market.profitHistory.length < WORK_RULES.profitDaysRemembered) return no('too-new');
  const lastHire = Math.max(-Infinity, ...market.workers.map((w) => w.hiredDay));
  if (world.day - lastHire < rules.daysBetweenHires) return no('just-hired');
  const wage = wageToOffer(market);
  const earns = rules.workerEarns !== undefined ? rules.workerEarns > wage : averageProfit(market) >= hiringLine();
  if (!earns) return no('not-earning');
  return { hired: true, wage };
}

/** Adds events to the world's history, keeping only the most recent. */
function record(world: WorldState, events: readonly WorldEvent[]): WorldState {
  return events.length === 0 ? world : { ...world, events: [...world.events, ...events].slice(-MAX_EVENTS) };
}

/**
 * The player leaves their job, if they have one: they walk out of the
 * business and are out of work. Returns the world unchanged if they had none.
 */
export function leaveJob(world: WorldState): { world: WorldState; events: JobEvent[] } {
  const player = playerOf(world);
  const market = workplaceOf(world, PLAYER_ID);
  if (!market) return { world, events: [] };
  const { market: smaller, worker } = letGo(market, (w) => w.personId === PLAYER_ID);
  const event: JobEvent = {
    type: 'job',
    day: world.day,
    marketId: market.id,
    ownerId: market.ownerId,
    workerId: PLAYER_ID,
    change: 'left',
    wage: worker.wage,
  };
  const next: WorldState = {
    ...world,
    markets: { ...world.markets, [market.id]: smaller },
    people: { ...world.people, [PLAYER_ID]: { ...player, role: 'unemployed' } },
  };
  return { world: record(next, [event]), events: [event] };
}

/**
 * The player asks a business's owner for work. If the owner takes them on
 * (see jobAnswer), they leave any job they had and start at once, paid at
 * the end of each day like everyone else.
 */
export function askForJob(world: WorldState, marketId: string): { world: WorldState; answer: JobAnswer; events: JobEvent[] } {
  const player = playerOf(world);
  if (player.role !== 'unemployed' && player.role !== 'worker') throw new Error(`The player can't take a job while a ${player.role}`);
  const answer = jobAnswer(world, marketId);
  if (!answer.hired) return { world, answer, events: [] };
  const left = leaveJob(world);
  const market = left.world.markets[marketId];
  const event: JobEvent = {
    type: 'job',
    day: world.day,
    marketId,
    ownerId: market.ownerId,
    workerId: PLAYER_ID,
    change: 'hired',
    wage: answer.wage,
  };
  const next: WorldState = {
    ...left.world,
    markets: { ...left.world.markets, [marketId]: hire(market, PLAYER_ID, answer.wage, world.day) },
    people: { ...left.world.people, [PLAYER_ID]: { ...playerOf(left.world), role: 'worker' } },
  };
  return { world: record(next, [event]), answer, events: [...left.events, event] };
}
