/**
 * The player in the world: one more person, living by the same rules as
 * everyone else (see PLAYER_ID in people.ts). The simulation pays them,
 * feeds them, charges them rent and can let them go, but never chooses for
 * them; what they choose, they do through the actions here. Each action
 * takes the world and returns the world after it, with what happened
 * recorded as world events like any other. No Phaser code.
 *
 * Actions happen between the simulation's days. They move people, jobs
 * and money around, but money only ever changes hands: none is made or
 * lost, so the world's total stays what the daily money ledger expects.
 */

import { tenTimes } from '../config/realAmerica';
import { MEDIA_STAFF } from './mediaSimulation';
import { VET_STAFF } from './vetSimulation';
import { CREATURE_STORE_STAFF } from './creatureStoreSimulation';
import { KENNEL_STAFF } from './kennelSimulation';
import { TRAINER_STAFF } from './trainingSimulation';
import { PIT_STAFF } from './pitSimulation';
import { chainOf, livingWage, startingWage, tillPrice, wagePaid, workersNeeded } from './chainEngine';
import { FOOD_INDUSTRY } from '../config/economy';
import { FOOD_MARKET_RULES, repairBill, type FoodMarketState } from './foodMarketSimulation';
import { buildersWanted, crewPace } from './constructionSimulation';
import { addNotoriety, isHireable, isJailed } from './justiceSimulation';
import { canLend, lendInWorld, LOAN_RULES, loanId, loanTerms, savingsOf, withdraw, type BusinessLoan } from './bankSimulation';
import { askingPrice, bidFor, businessReturnPercent, businessWorth, hasTrackRecord, marketRisk } from './investmentSimulation';
import { SeededRandom } from './random';
import { formGang, gangIdFor, isStruggling, joinGang, newGangName } from './careerSimulation';
import { bearable, GANG_RULES, type GangState } from './gangSimulation';
import { homeWithRoom, nearestTowns } from './migrationSimulation';
import { AVERAGE_TRAITS, createPerson, isPlayer, PLAYER_ID, townOfBuilding, type PersonState } from './people';
import { averageProfit, hire, hiringLine, letGo, staffRoom, wageToOffer, WORK_RULES } from './workSimulation';
import { handOverBusiness, MAX_EVENTS, type JobEvent, type SaleOffer, type WorldEvent, type WorldState } from './world';
import { feltBy } from './reasons';
import { buildingById, countyOf } from '../world/worldMap';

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
export function hiringRules(market: FoodMarketState): { room: number; daysBetweenHires: number; workToDo: boolean; workerEarns?: number } {
  switch (market.kind) {
    case 'media':
      return { room: MEDIA_STAFF.maxStaff, daysBetweenHires: MEDIA_STAFF.daysBetweenChanges, workToDo: true };
    case 'vet':
      return { room: VET_STAFF.maxStaff, daysBetweenHires: VET_STAFF.daysBetweenChanges, workToDo: true };
    case 'creatureStore':
      return { room: CREATURE_STORE_STAFF.maxStaff, daysBetweenHires: CREATURE_STORE_STAFF.daysBetweenChanges, workToDo: true };
    case 'kennel':
      return { room: KENNEL_STAFF.maxStaff, daysBetweenHires: KENNEL_STAFF.daysBetweenChanges, workToDo: true };
    case 'trainer':
      return { room: TRAINER_STAFF.maxStaff, daysBetweenHires: TRAINER_STAFF.daysBetweenChanges, workToDo: true };
    case 'pit':
      return { room: PIT_STAFF.maxStaff, daysBetweenHires: PIT_STAFF.daysBetweenChanges, workToDo: true };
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
  // The chain engine (2026-12-10, see chainEngine.ts): a business takes someone on while it has fewer workers than the
  // items it handles need (a builder: the work it has booked), at its going wage.
  const chain = chainOf(market);
  if (chain) {
    const needed = market.kind === 'builder' ? buildersWanted(market.id, world.sites ?? {}, world.repairs ?? {}) : workersNeeded(chain.link, market.handled ?? 0);
    if (market.workers.length >= needed) return no('no-work');
    return { hired: true, wage: market.setWage ?? wagePaid(market.wageLevel ?? startingWage(market.kind), livingWage(tillPrice(FOOD_INDUSTRY, world.prices?.food))) };
  }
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
export function record(world: WorldState, events: readonly WorldEvent[]): WorldState {
  if (events.length === 0) return world;
  return { ...feltBy(world, events), events: [...world.events, ...events].slice(-MAX_EVENTS) };
}

/**
 * Someone walks out of whatever job they have (a business's or the
 * council's), recorded as `change` (`left` for the player, `quit` for
 * someone leaving for a gang). Returns the world unchanged if they had none.
 */
function walkOut(world: WorldState, personId: string, change: 'left' | 'quit'): { world: WorldState; events: JobEvent[] } {
  const person = world.people[personId];
  const market = workplaceOf(world, personId);
  if (market) {
    const { market: smaller, worker } = letGo(market, (w) => w.personId === personId);
    const event: JobEvent = { type: 'job', day: world.day, marketId: market.id, ownerId: market.ownerId, workerId: personId, change, wage: worker.wage, ...(worker.duty ? { duty: worker.duty } : {}) };
    const next: WorldState = {
      ...world,
      markets: { ...world.markets, [market.id]: smaller },
      people: { ...world.people, [personId]: { ...person, role: 'unemployed' } },
    };
    return { world: record(next, [event]), events: [event] };
  }
  const councilId = Object.keys(world.councils).find((t) => world.councils[t].staff.some((w) => w.personId === personId));
  if (councilId) {
    const council = world.councils[councilId];
    return {
      world: {
        ...world,
        councils: { ...world.councils, [councilId]: { ...council, staff: council.staff.filter((w) => w.personId !== personId) } },
        people: { ...world.people, [personId]: { ...person, role: 'unemployed' } },
      },
      events: [],
    };
  }
  return { world, events: [] };
}

/**
 * The player leaves their job, if they have one: they walk out of the
 * business and are out of work. Returns the world unchanged if they had none.
 */
export function leaveJob(world: WorldState): { world: WorldState; events: JobEvent[] } {
  playerOf(world);
  return walkOut(world, PLAYER_ID, 'left');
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

// --- threats ---

/** The player's rules for leaning on people. */
export const PLAYER_RULES = {
  /** Notoriety from robbing someone in the street, from extorting a business, and from forcing an owner to hand over a job. */
  notorietyForRobbery: 15,
  notorietyForExtortion: 15,
  notorietyForDemandingJob: 10,
  /** Someone the player has squeezed for money has nothing more to give for this many days (as long as between a gang's collections). */
  threatCooldownDays: GANG_RULES.collectEveryDays,
  /** In a gang, this share of what the player takes goes into the gang's kitty, in percent; it counts as providing. */
  gangCutPercent: 50,
  /** Notoriety from demanding a share of a business, and from forcing its sale (whether the owner gives in or not). */
  notorietyForDemandingCut: 10,
  notorietyForForcingSale: 15,
  /** The share of a business's daily profit, in percent, a silent partner gets (bought, or demanded). */
  partnerSharePercent: 25,
  /** Partners never hold more than this share of one business between them, in percent: the owner keeps the rest. */
  maxPartnersPercent: 50,
  /** The least an owner sells for, on top of the till that comes with it (for a business making little or nothing). */
  minBusinessPrice: 100,
  /** A wrecked business sells for this share of what's left of its worth after the repairs and the takings lost while it's shut, in percent: its owner is desperate. */
  wreckedPricePercent: 50,
  /** ...and never less than its till plus this. */
  minWreckedPrice: 25,
  /** Notoriety from wrecking a business with a creature's power. */
  notorietyForWrecking: 10,
  /** A forced sale pays this share of what the owner would ask, in percent. */
  forcedSalePercent: 50,
  /** The chance, in percent, an owner gives in to a demand for a share or a sale the first time... */
  giveInChancePercent: 15,
  /** ...plus this much for each time the player has threatened them before (for anything)... */
  giveInPerThreatPercent: 20,
  /** ...less up to this much for nerve (all of it for the boldest)... */
  giveInNervePercent: 20,
  /** ...and never more than this. */
  maxGiveInChancePercent: 90,
} as const;

// (Ten times as much in Real America.)
tenTimes(PLAYER_RULES, 'minBusinessPrice', 'minWreckedPrice');

/** The gang someone is in, or null. */
export function gangOf(world: WorldState, personId: string): GangState | null {
  return Object.values(world.gangs).find((g) => g.memberIds.includes(personId)) ?? null;
}

/**
 * Why a threat for money gets the player nothing:
 * - `same-gang`: they run with the player's own gang.
 * - `own-business`: it's the player's own.
 * - `too-soon`: the player squeezed them only lately, and they've nothing more to give yet.
 * - `nothing-to-take`: there's nothing on them, or in the till.
 */
export type ThreatRefusal = 'same-gang' | 'own-business' | 'too-soon' | 'nothing-to-take';

export type ThreatOutcome = { done: true; amount: number; gangCut: number } | { done: false; reason: ThreatRefusal };

/** Whether the player squeezed someone too lately for them to have more to give. */
function threatenedLately(world: WorldState, personId: string): boolean {
  const day = world.people[personId]?.threatenedDay;
  return day !== undefined && world.day - day < PLAYER_RULES.threatCooldownDays;
}

/** Someone the player has just threatened: they remember the day, and they've been leaned on once more. */
export function leanedOn(person: PersonState, day: number): PersonState {
  return { ...person, threatenedDay: day, timesThreatened: (person.timesThreatened ?? 0) + 1 };
}

/** Whether two people run with the same gang. */
function sameGang(world: WorldState, a: string, b: string): boolean {
  const gang = gangOf(world, a);
  return gang !== null && gang.memberIds.includes(b);
}

/**
 * The player pockets `amount` coins they took: in a gang, its cut goes to
 * the kitty, and bringing money in counts as providing. Their name for
 * crime grows by `notoriety`, and the victim remembers the day.
 */
function takeProceeds(world: WorldState, victimId: string, amount: number, notoriety: number): { world: WorldState; gangCut: number } {
  const gang = gangOf(world, PLAYER_ID);
  const gangCut = gang ? Math.floor((amount * PLAYER_RULES.gangCutPercent) / 100) : 0;
  const player = playerOf(world);
  const people = {
    ...world.people,
    [PLAYER_ID]: { ...addNotoriety(player, notoriety), bank: player.bank + amount - gangCut },
    [victimId]: leanedOn(world.people[victimId], world.day),
  };
  const gangs = gang && amount > 0 ? { ...world.gangs, [gang.id]: { ...gang, bank: gang.bank + gangCut, lastProvided: { ...gang.lastProvided, [PLAYER_ID]: world.day } } } : world.gangs;
  return { world: { ...world, people, gangs }, gangCut };
}

/**
 * The player threatens someone in the street and takes every coin they
 * have on them (what's in the bank is safe). They always hand it over.
 */
export function rob(world: WorldState, victimId: string): { world: WorldState; outcome: ThreatOutcome; events: WorldEvent[] } {
  const victim = world.people[victimId];
  if (!victim || victimId === PLAYER_ID) throw new Error(`The player can't rob ${victimId}`);
  const no = (reason: ThreatRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (sameGang(world, PLAYER_ID, victimId)) return no('same-gang');
  if (threatenedLately(world, victimId)) return no('too-soon');
  const amount = Math.max(0, victim.bank);
  if (amount === 0) return no('nothing-to-take');
  const robbed: WorldState = { ...world, people: { ...world.people, [victimId]: { ...victim, bank: victim.bank - amount } } };
  const taken = takeProceeds(robbed, victimId, amount, PLAYER_RULES.notorietyForRobbery);
  const event: WorldEvent = { type: 'threat', day: world.day, marketId: null, ownerId: victimId, byId: PLAYER_ID, act: 'robbed', amount, ...(taken.gangCut ? { gangCut: taken.gangCut } : {}) };
  return { world: record(taken.world, [event]), outcome: { done: true, amount, gangCut: taken.gangCut }, events: [event] };
}

/**
 * What the player can squeeze out of a business: what a gang would ask
 * (what it made over a collection's worth of days, plus a sliver of the
 * owner's fortune, and never less than a gang's smallest demand), as far
 * as the till and the owner's pocket go.
 */
export function extortionDemand(world: WorldState, marketId: string): number {
  const market = world.markets[marketId];
  const owner = world.people[market.ownerId];
  const recent = Math.max(0, averageProfit(market)) * GANG_RULES.collectEveryDays;
  const demand = Math.max(GANG_RULES.minDemand, Math.round(bearable(recent, savingsOf(world, market.ownerId))));
  return Math.min(demand, Math.max(0, market.cash) + Math.max(0, owner.bank));
}

/** The player leans on a business's owner for cash, which comes out of the till first, then the owner's pocket. They always pay. */
export function extort(world: WorldState, marketId: string): { world: WorldState; outcome: ThreatOutcome; events: WorldEvent[] } {
  const market = world.markets[marketId];
  if (!market) throw new Error(`Unknown business: ${marketId}`);
  const ownerId = market.ownerId;
  const no = (reason: ThreatRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (ownerId === PLAYER_ID) return no('own-business');
  if (sameGang(world, PLAYER_ID, ownerId)) return no('same-gang');
  if (threatenedLately(world, ownerId)) return no('too-soon');
  const amount = extortionDemand(world, marketId);
  if (amount <= 0) return no('nothing-to-take');
  const fromTill = Math.min(amount, Math.max(0, market.cash));
  const owner = world.people[ownerId];
  const paid: WorldState = {
    ...world,
    markets: { ...world.markets, [marketId]: { ...market, cash: market.cash - fromTill } },
    people: { ...world.people, [ownerId]: { ...owner, bank: owner.bank - (amount - fromTill) } },
  };
  const taken = takeProceeds(paid, ownerId, amount, PLAYER_RULES.notorietyForExtortion);
  const event: WorldEvent = { type: 'threat', day: world.day, marketId, ownerId, byId: PLAYER_ID, act: 'extorted', amount, ...(taken.gangCut ? { gangCut: taken.gangCut } : {}) };
  return { world: record(taken.world, [event]), outcome: { done: true, amount, gangCut: taken.gangCut }, events: [event] };
}

/** Why the player can't force their way into a job: they're not free to work (say, they run with a gang), they work there already, or it's their own. */
export type DemandRefusal = 'not-free' | 'works-here' | 'own-business';

/**
 * The player threatens a business's owner into giving them a job. The
 * owner always does, as one more on the staff (nobody else loses theirs),
 * at the wage they'd offer anyone today. Any other job is left behind.
 */
export function demandJob(world: WorldState, marketId: string): { world: WorldState; outcome: { hired: true; wage: number } | { hired: false; reason: DemandRefusal }; events: WorldEvent[] } {
  const market = world.markets[marketId];
  if (!market) throw new Error(`Unknown business: ${marketId}`);
  const player = playerOf(world);
  const no = (reason: DemandRefusal) => ({ world, outcome: { hired: false as const, reason }, events: [] });
  if (market.ownerId === PLAYER_ID) return no('own-business');
  if (market.workers.some((w) => w.personId === PLAYER_ID)) return no('works-here');
  if (player.role !== 'unemployed' && player.role !== 'worker') return no('not-free');
  // (A food-chain business pays its going wage; see chainEngine.ts.)
  const wage = chainOf(market) ? market.setWage ?? wagePaid(market.wageLevel ?? startingWage(market.kind), livingWage(tillPrice(FOOD_INDUSTRY, world.prices?.food))) : wageToOffer(market);
  const left = leaveJob(world);
  const hiredAt = left.world.markets[marketId];
  const job: JobEvent = { type: 'job', day: world.day, marketId, ownerId: market.ownerId, workerId: PLAYER_ID, change: 'hired', wage };
  const threat: WorldEvent = { type: 'threat', day: world.day, marketId, ownerId: market.ownerId, byId: PLAYER_ID, act: 'demanded-job', amount: wage };
  const next: WorldState = {
    ...left.world,
    markets: { ...left.world.markets, [marketId]: hire(hiredAt, PLAYER_ID, wage, world.day) },
    people: {
      ...left.world.people,
      [PLAYER_ID]: { ...addNotoriety(playerOf(left.world), PLAYER_RULES.notorietyForDemandingJob), role: 'worker' },
      [market.ownerId]: leanedOn(left.world.people[market.ownerId], world.day),
    },
  };
  return { world: record(next, [threat, job]), outcome: { hired: true, wage }, events: [...left.events, threat, job] };
}

// --- mobbing up ---

/**
 * What happens if the player asks someone to mob up with them:
 * - `join`: they're in a gang, and the player (in none) joins it.
 * - `recruit`: the player is in a gang, and they'll join it.
 * - `found`: neither is in a gang, and they'll start one with the player (who names it).
 * - otherwise, why not: `same-gang` (they're already together), `in-a-gang`
 *   (the player already runs with one and they with another), `not-free`
 *   (the player owns a business or holds office), `not-the-type` (officers,
 *   councillors and business owners have too much to lose), `unwilling`
 *   (they're not hard or desperate enough).
 */
export type MobUpAnswer =
  | { kind: 'join'; gangId: string }
  | { kind: 'recruit'; gangId: string }
  | { kind: 'found' }
  | { kind: 'no'; reason: 'same-gang' | 'in-a-gang' | 'not-free' | 'not-the-type' | 'unwilling' };

/**
 * Whether someone would take up the gang life if asked: the hard (ruthless)
 * and the desperate (out of work, nearly broke) say yes. The same person
 * gives the same answer until their circumstances change.
 */
export function willMobUp(person: PersonState): boolean {
  if (person.role !== 'unemployed' && person.role !== 'worker') return false;
  if (isJailed(person)) return false;
  const desperation = (isStruggling(person) ? 0.25 : 0) + (person.role === 'unemployed' ? 0.1 : 0);
  return person.traits.ruthlessness + desperation >= 0.6;
}

export function mobUpAnswer(world: WorldState, personId: string): MobUpAnswer {
  const person = world.people[personId];
  if (!person || personId === PLAYER_ID) throw new Error(`The player can't mob up with ${personId}`);
  const player = playerOf(world);
  const mine = gangOf(world, PLAYER_ID);
  const theirs = gangOf(world, personId);
  const no = (reason: Extract<MobUpAnswer, { kind: 'no' }>['reason']): MobUpAnswer => ({ kind: 'no', reason });
  if (mine && theirs) return no(mine.id === theirs.id ? 'same-gang' : 'in-a-gang');
  if (!mine && player.role !== 'unemployed' && player.role !== 'worker') return no('not-free');
  if (theirs) return { kind: 'join', gangId: theirs.id };
  if (person.role !== 'unemployed' && person.role !== 'worker') return no('not-the-type');
  // (Whether they'd have the player in their own savings counts too: what they've got in the bank keeps them honest.)
  if (!willMobUp({ ...person, bank: savingsOf(world, personId) })) return no('unwilling');
  return mine ? { kind: 'recruit', gangId: mine.id } : { kind: 'found' };
}

/** Someone joins a gang, walking out of any job (`invitedById`: who talked them into it). */
function enterGang(world: WorldState, personId: string, gangId: string, invitedById?: string): { world: WorldState; events: WorldEvent[] } {
  const left = walkOut(world, personId, isPlayer(personId) ? 'left' : 'quit');
  const joined = joinGang(left.world.gangs[gangId], left.world.people[personId], personId, world.day);
  const event: WorldEvent = { type: 'joined-gang', day: world.day, marketId: null, ownerId: personId, gangId, gangName: joined.gang.name, ...(invitedById ? { invitedById } : {}) };
  const next: WorldState = {
    ...left.world,
    gangs: { ...left.world.gangs, [gangId]: joined.gang },
    people: { ...left.world.people, [personId]: joined.person },
  };
  return { world: record(next, [event]), events: [...left.events, event] };
}

/** The player joins the gang of someone in one (see mobUpAnswer). */
export function joinTheirGang(world: WorldState, personId: string): { world: WorldState; events: WorldEvent[] } {
  const answer = mobUpAnswer(world, personId);
  if (answer.kind !== 'join') throw new Error(`The player can't join ${personId}'s gang (${answer.kind})`);
  return enterGang(world, PLAYER_ID, answer.gangId);
}

/** Someone joins the player's gang (see mobUpAnswer). */
export function recruit(world: WorldState, personId: string): { world: WorldState; events: WorldEvent[] } {
  const answer = mobUpAnswer(world, personId);
  if (answer.kind !== 'recruit') throw new Error(`${personId} won't join the player's gang (${answer.kind})`);
  return enterGang(world, personId, answer.gangId, PLAYER_ID);
}

/** The longest name the player can give a gang (not counting "the"). */
export const GANG_NAME_MAX = 24;

/** A gang's full name as the news gives it: "Night Rakes" is "the Night Rakes". */
export function fullGangName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  return /^the\s/i.test(trimmed) ? `the ${trimmed.slice(4)}` : `the ${trimmed}`;
}

/** What's wrong with a name the player wants for a new gang, or null if it will do. */
export function gangNameProblem(world: WorldState, name: string): string | null {
  const bare = fullGangName(name).slice(4);
  if (bare.length < 2) return 'The name needs at least two letters.';
  if (bare.length > GANG_NAME_MAX) return `Keep it to ${GANG_NAME_MAX} letters or fewer.`;
  if (!/^[A-Za-z0-9' -]+$/.test(bare)) return 'Only letters, numbers, spaces, hyphens and apostrophes.';
  const id = gangIdFor(fullGangName(name));
  if (!id) return 'The name needs some letters.';
  if (world.gangs[id] || Object.values(world.gangs).some((g) => g.name.toLowerCase() === fullGangName(name).toLowerCase())) return 'There is already a gang by that name.';
  return null;
}

/** A name the player could give a new gang, if they don't want to think of one. */
export function suggestedGangName(world: WorldState): string {
  return newGangName(Object.values(world.gangs).map((g) => g.name), () => (world.day * 7919) % 1000 / 1000).replace(/^the\s+/i, '');
}

/**
 * The player and someone willing (see mobUpAnswer) start a gang of their
 * own under the name the player gives it. Both walk out of any job; the
 * gang makes its house where the harder of them lives.
 */
export function foundGang(world: WorldState, personId: string, name: string): { world: WorldState; events: WorldEvent[] } {
  const answer = mobUpAnswer(world, personId);
  if (answer.kind !== 'found') throw new Error(`${personId} won't start a gang with the player (${answer.kind})`);
  const problem = gangNameProblem(world, name);
  if (problem) throw new Error(problem);
  let next = world;
  const events: WorldEvent[] = [];
  for (const id of [PLAYER_ID, personId]) {
    const left = walkOut(next, id, isPlayer(id) ? 'left' : 'quit');
    next = left.world;
    events.push(...left.events);
  }
  const founders = [PLAYER_ID, personId].map((id) => ({ id, person: next.people[id] }));
  // It was the player's idea, so they're its first boss (2026-12-24).
  const gang = { ...formGang(fullGangName(name), founders, world.day), leaderId: PLAYER_ID };
  const people = { ...next.people };
  for (const id of gang.memberIds) people[id] = joinGang({ ...gang, memberIds: [] }, people[id], id, world.day).person;
  const formed: WorldEvent = { type: 'gang-formed', day: world.day, marketId: null, ownerId: gang.memberIds[0], gangId: gang.id, gangName: gang.name, memberIds: gang.memberIds };
  next = record({ ...next, people, gangs: { ...next.gangs, [gang.id]: gang } }, [formed]);
  return { world: next, events: [...events, formed] };
}

// --- owning businesses ---

/**
 * Why the player can't buy into a business (outright, or a share):
 * - `own-business`: it's theirs already.
 * - `not-for-sale`: it's a bank.
 * - `too-new`: it hasn't a week's takings to put a price on it.
 * - `wrecked`: it's been smashed up.
 * - `not-earning`: (a share) it isn't making money, so nobody sells shares in it.
 * - `already-partner`: (a share) the player has one already.
 * - `shares-full`: (a share) its partners hold all the owner will let go.
 * - `cannot-afford`: the player hasn't the savings.
 */
export type BuyRefusal = 'own-business' | 'not-for-sale' | 'too-new' | 'wrecked' | 'not-earning' | 'already-partner' | 'shares-full' | 'cannot-afford';

/**
 * What the owner of a business would sell it for today: what any buyer
 * would pay (see investmentSimulation.ts), and never less than the till
 * plus a little. A wrecked one goes cheap (the user's idea): what it's
 * worth to its owner, less the repairs still to pay for and the takings
 * lost while it's shut, and half that again, because they're desperate.
 */
export function priceOf(world: WorldState, marketId: string, buyerId: string = PLAYER_ID): number {
  const market = world.markets[marketId];
  const owner = world.people[market.ownerId];
  const risk = marketRisk(Object.values(world.markets));
  if (!market.wrecked) return Math.max(Math.max(0, market.cash) + PLAYER_RULES.minBusinessPrice, askingPrice(market, owner, risk, buyerId, world.relationships ?? {}));
  return Math.max(Math.max(0, market.cash) + PLAYER_RULES.minWreckedPrice, distressedPrice(market, owner, risk, damageOf(world, marketId)!));
}

/** What's left of a wrecked business's worth, after its repairs and the days it'll be shut, halved. */
function distressedPrice(market: FoodMarketState, owner: PersonState, risk: number, damage: { repairs: number; daysShut: number }): number {
  const worth = businessWorth(market, businessReturnPercent(owner.traits, risk));
  const lost = Math.max(0, averageProfit(market)) * damage.daysShut;
  return Math.round(((worth - damage.repairs - lost) * PLAYER_RULES.wreckedPricePercent) / 100);
}

/**
 * What still needs doing to a wrecked business: what's left to pay the
 * builders (all of the estimate if none are booked yet), and roughly the
 * days until it opens (at its builder firm's pace; `waiting` when there's
 * no firm in the county to do it yet). Null if it isn't wrecked.
 */
export function damageOf(world: WorldState, marketId: string): { repairs: number; daysShut: number; waiting: boolean } | null {
  const market = world.markets[marketId];
  if (!market?.wrecked) return null;
  // (A repair by the council's crews, from before builder firms did them: already paid for.)
  if (market.repairDaysLeft) return { repairs: 0, daysShut: market.repairDaysLeft, waiting: false };
  const job = world.repairs?.[marketId];
  if (!job) return { repairs: repairBill(market), daysShut: FOOD_MARKET_RULES.repairTakesDays, waiting: false };
  const left = job.loads - job.laid;
  const firm = job.builderId ? world.markets[job.builderId] : undefined;
  const pace = firm ? crewPace(firm) : 0;
  return { repairs: left * job.pricePerLoad, daysShut: pace > 0 ? Math.ceil(left / pace) + 1 : FOOD_MARKET_RULES.repairTakesDays, waiting: pace === 0 && left > 0 };
}

/** What a share of a business's profit costs: that share of the whole business's price. */
export function sharePrice(world: WorldState, marketId: string): number {
  return Math.round((priceOf(world, marketId) * PLAYER_RULES.partnerSharePercent) / 100);
}

/** What the player pays if they force the owner to sell. */
export function forcedPrice(world: WorldState, marketId: string): number {
  return Math.round((priceOf(world, marketId) * PLAYER_RULES.forcedSalePercent) / 100);
}

/** Why the business can't be bought at all (by anyone), or null. */
export function unsellable(world: WorldState, marketId: string): BuyRefusal | null {
  const market = world.markets[marketId];
  if (!market) throw new Error(`Unknown business: ${marketId}`);
  if (market.ownerId === PLAYER_ID) return 'own-business';
  if (market.kind === 'bank') return 'not-for-sale';
  if (!hasTrackRecord(market)) return 'too-new';
  return null;
}

/** Why the player can't take a share of a business (bought or demanded), or null. */
export function noShare(world: WorldState, marketId: string): BuyRefusal | null {
  const refusal = unsellable(world, marketId);
  if (refusal) return refusal;
  const market = world.markets[marketId];
  if (market.wrecked) return 'wrecked';
  if (averageProfit(market) <= 0) return 'not-earning';
  const partners = market.partners ?? {};
  if (partners[PLAYER_ID]) return 'already-partner';
  const held = Object.values(partners).reduce((sum, share) => sum + share, 0);
  if (held + PLAYER_RULES.partnerSharePercent > PLAYER_RULES.maxPartnersPercent) return 'shares-full';
  return null;
}

/** Someone's (the player's, unless said) savings drawn from the banks into their pocket until it holds `amount` (it must, between the two). */
/** What someone could lay their hands on today: their pocket, and as much of their savings as the banks have in their vaults. */
export function cashFor(world: WorldState, personId: string = PLAYER_ID): number {
  return Object.values(world.banks).reduce((sum, b) => sum + Math.max(0, Math.min(b.accounts[personId] ?? 0, b.vault)), world.people[personId]?.bank ?? 0);
}

export function intoPocket(world: WorldState, amount: number, personId: string = PLAYER_ID): WorldState {
  let pocket = world.people[personId].bank;
  if (pocket >= amount) return world;
  const banks = { ...world.banks };
  for (const id of Object.keys(banks).sort()) {
    if (pocket >= amount) break;
    const taken = withdraw(banks[id], personId, amount - pocket);
    banks[id] = taken.bank;
    pocket += taken.got;
  }
  if (pocket < amount) throw new Error(`${personId} can't pay ${amount}`);
  return { ...world, banks, people: { ...world.people, [personId]: { ...world.people[personId], bank: pocket } } };
}

/** The player pays `amount` out of their savings (their pocket first, then the banks) into someone else's pocket. */
export function payFromSavings(world: WorldState, toId: string, amount: number): WorldState {
  const ready = intoPocket(world, amount);
  const people: Record<string, PersonState> = { ...ready.people, [PLAYER_ID]: { ...ready.people[PLAYER_ID], bank: ready.people[PLAYER_ID].bank - amount } };
  people[toId] = { ...people[toId], bank: people[toId].bank + amount };
  return { ...ready, people };
}

/** The player becomes a silent partner in a business, with the usual share of each day's profit. */
function addPartner(world: WorldState, marketId: string): WorldState {
  const market = world.markets[marketId];
  return { ...world, markets: { ...world.markets, [marketId]: { ...market, partners: { ...market.partners, [PLAYER_ID]: PLAYER_RULES.partnerSharePercent } } } };
}

/** Someone who now owns a business leaves the council's staff, if they were on it (the day's council run would let them go anyway). */
export function offCouncilStaff(world: WorldState, personId: string): WorldState {
  const townId = Object.keys(world.councils).find((t) => world.councils[t].staff.some((w) => w.personId === personId));
  if (!townId) return world;
  const council = world.councils[townId];
  return { ...world, councils: { ...world.councils, [townId]: { ...council, staff: council.staff.filter((w) => w.personId !== personId) } } };
}

/** The player takes a business over for `price`, paid from their savings to the owner. */
function takeOver(world: WorldState, marketId: string, price: number): { world: WorldState; events: WorldEvent[] } {
  const ready = offCouncilStaff(intoPocket(world, price), PLAYER_ID);
  const records = { people: { ...ready.people }, markets: { ...ready.markets }, gangs: { ...ready.gangs }, officers: { ...ready.officers }, councils: { ...ready.councils } };
  const events = handOverBusiness(records, marketId, PLAYER_ID, price, world.day);
  return { world: { ...ready, ...records }, events };
}

export type BuyOutcome = { done: true; price: number } | { done: false; reason: BuyRefusal };

/** The player buys a business outright, at the owner's asking price. The owner always sells if the player can pay. */
export function buyBusiness(world: WorldState, marketId: string): { world: WorldState; outcome: BuyOutcome; events: WorldEvent[] } {
  const refusal = unsellable(world, marketId);
  const no = (reason: BuyRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (refusal) return no(refusal);
  const price = priceOf(world, marketId);
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford');
  const bought = takeOver(world, marketId, price);
  return { world: record(bought.world, bought.events), outcome: { done: true, price }, events: bought.events };
}

export type BargainRefusal = 'not-councillor' | 'no-bargain' | 'expired' | 'cannot-afford';

/**
 * The councillor buys a business from a bargain (2026-12-08): at the price locked in when the gang robbed or wrecked it, until
 * the bargain runs out. The bargain ends with the sale.
 */
export function buyBargain(world: WorldState, marketId: string): { world: WorldState; outcome: { done: true; price: number } | { done: false; reason: BargainRefusal }; events: WorldEvent[] } {
  const no = (reason: BargainRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (!world.politicians?.[PLAYER_ID]) return no('not-councillor');
  const bargain = world.bargains?.[marketId];
  const market = world.markets[marketId];
  if (!bargain || !market || market.ownerId !== bargain.ownerId) return no('no-bargain');
  if (bargain.until < world.day) return no('expired');
  if (savingsOf(world, PLAYER_ID) < bargain.price) return no('cannot-afford');
  const bought = takeOver(world, marketId, bargain.price);
  const { [marketId]: _sold, ...bargains } = world.bargains ?? {};
  const after = { ...bought.world, bargains: Object.keys(bargains).length > 0 ? bargains : undefined };
  return { world: record(after, bought.events), outcome: { done: true, price: bargain.price }, events: bought.events };
}

/** The player buys a share of a business: from then on, a part of each day's profit is theirs. The owner always sells if the player can pay. */
export function buyShare(world: WorldState, marketId: string): { world: WorldState; outcome: BuyOutcome; events: WorldEvent[] } {
  const refusal = noShare(world, marketId);
  const no = (reason: BuyRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (refusal) return no(refusal);
  const price = sharePrice(world, marketId);
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford');
  const market = world.markets[marketId];
  const event: WorldEvent = { type: 'share-bought', day: world.day, marketId, ownerId: market.ownerId, buyerId: PLAYER_ID, price, sharePercent: PLAYER_RULES.partnerSharePercent };
  const next = addPartner(payFromSavings(world, market.ownerId, price), marketId);
  return { world: record(next, [event]), outcome: { done: true, price }, events: [event] };
}

/**
 * The chance an owner gives in when the player demands a share of their
 * business or forces them to sell: small the first time, larger each time
 * the player has leaned on them before (for anything), smaller for the bold.
 */
export function giveInChance(person: PersonState): number {
  const R = PLAYER_RULES;
  const percent = R.giveInChancePercent + R.giveInPerThreatPercent * (person.timesThreatened ?? 0) - R.giveInNervePercent * person.traits.nerve;
  return Math.max(0, Math.min(R.maxGiveInChancePercent, percent)) / 100;
}

/** A roll of the world's dice, for the player's actions: the number and the world with its dice moved on. */
export function rollDice(world: WorldState): { roll: number; world: WorldState } {
  const random = new SeededRandom(world.rngSeed);
  const roll = random.next();
  return { roll, world: { ...world, rngSeed: random.seed } };
}

/** `same-day`: the player already leaned on them today; they'll answer again tomorrow. */
export type PressureRefusal = BuyRefusal | 'same-gang' | 'same-day';
export type PressureOutcome = { gaveIn: true; price: number } | { gaveIn: false; chance: number } | { refused: true; reason: PressureRefusal };

/**
 * The player leans on an owner, who gives in (`yes`) or holds out, with
 * the chance above; an owner whose creature the player has just beaten
 * (`beaten`) always gives in (the user, 2026-12-04: the loser pays). Either
 * way the threat is remembered (next time they're likelier to give in) and
 * the player's notoriety grows.
 */
function pressure(
  world: WorldState,
  marketId: string,
  act: 'demanded-cut' | 'forced-sale',
  notoriety: number,
  amount: number,
  yes: (world: WorldState) => { world: WorldState; events: WorldEvent[] },
  beaten = false,
): { world: WorldState; gaveIn: boolean; chance: number; events: WorldEvent[] } {
  const ownerId = world.markets[marketId].ownerId;
  const chance = beaten ? 1 : giveInChance(world.people[ownerId]);
  const dice = rollDice(world);
  const gaveIn = dice.roll < chance;
  const leaned: WorldState = {
    ...dice.world,
    people: { ...dice.world.people, [PLAYER_ID]: addNotoriety(dice.world.people[PLAYER_ID], notoriety), [ownerId]: leanedOn(dice.world.people[ownerId], world.day) },
  };
  const threat: WorldEvent = { type: 'threat', day: world.day, marketId, ownerId, byId: PLAYER_ID, act, amount, gaveIn };
  if (!gaveIn) return { world: record(leaned, [threat]), gaveIn, chance, events: [threat] };
  const done = yes(leaned);
  return { world: record(done.world, [threat, ...done.events]), gaveIn, chance, events: [threat, ...done.events] };
}

/** The player demands a silent partner's share of a business, for nothing. The owner may give in, or hold out (never once the player has beaten their creature: `beaten`). */
export function demandCut(world: WorldState, marketId: string, beaten = false): { world: WorldState; outcome: PressureOutcome; events: WorldEvent[] } {
  const refusal = noShare(world, marketId);
  const no = (reason: PressureRefusal) => ({ world, outcome: { refused: true as const, reason }, events: [] });
  if (refusal) return no(refusal);
  if (sameGang(world, PLAYER_ID, world.markets[marketId].ownerId)) return no('same-gang');
  if (world.people[world.markets[marketId].ownerId].threatenedDay === world.day) return no('same-day');
  const share = PLAYER_RULES.partnerSharePercent;
  const done = pressure(world, marketId, 'demanded-cut', PLAYER_RULES.notorietyForDemandingCut, share, (w) => ({ world: addPartner(w, marketId), events: [] }), beaten);
  return { world: done.world, outcome: done.gaveIn ? { gaveIn: true, price: 0 } : { gaveIn: false, chance: done.chance }, events: done.events };
}

/** The player forces an owner to sell their business, cheap. The owner may give in, or hold out (never once the player has beaten their creature: `beaten`). */
export function forceSale(world: WorldState, marketId: string, beaten = false): { world: WorldState; outcome: PressureOutcome; events: WorldEvent[] } {
  const refusal = unsellable(world, marketId);
  const no = (reason: PressureRefusal) => ({ world, outcome: { refused: true as const, reason }, events: [] });
  if (refusal) return no(refusal);
  if (sameGang(world, PLAYER_ID, world.markets[marketId].ownerId)) return no('same-gang');
  if (world.people[world.markets[marketId].ownerId].threatenedDay === world.day) return no('same-day');
  const price = forcedPrice(world, marketId);
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford');
  const done = pressure(world, marketId, 'forced-sale', PLAYER_RULES.notorietyForForcingSale, price, (w) => takeOver(w, marketId, price), beaten);
  return { world: done.world, outcome: done.gaveIn ? { gaveIn: true, price } : { gaveIn: false, chance: done.chance }, events: done.events };
}

// --- buying on a loan ---

/** The bank that lends to people in a town: the one in town, or else the nearest by road (as in endDay). With `amount`, the nearest with that much to lend, if any has. */
export function lenderFor(world: WorldState, townId: string, amount = 0): string | null {
  const bankIn = (town: string) =>
    Object.keys(world.markets)
      .sort()
      .find((id) => world.markets[id].kind === 'bank' && townOfBuilding(world.markets[id].buildingId) === town) ?? null;
  const banks = [townId, ...nearestTowns(townId, world.towns)].map(bankIn).filter((b): b is string => b !== null);
  return banks.find((b) => world.banks[b] && canLend(world.banks[b], amount)) ?? banks[0] ?? null;
}

/**
 * Why the bank won't lend (on top of the reasons a business can't be
 * bought at all):
 * - `no-bank`: there's no bank within reach.
 * - `bank-short`: no bank has that much to lend.
 * - `not-covered`: what the player would earn from it each day (its
 *   profit, or their share of it) wouldn't cover the daily payment: the
 *   business isn't "cash flowing" enough.
 * - `has-loan`: the player already has a loan on this business.
 */
export type LoanRefusal = BuyRefusal | 'no-bank' | 'bank-short' | 'not-covered' | 'has-loan';

/** A loan the bank would offer: the price, the down payment, what's borrowed, and the daily payment against what the player would earn a day. */
export interface LoanOffer {
  price: number;
  down: number;
  borrowed: number;
  /** Paid back in all, interest included. */
  owed: number;
  payment: number;
  termDays: number;
  /** What the business (or the share) earns a day, on its average over the last week. */
  earns: number;
  lenderId: string | null;
}

/** What the business, or a share of it, earns a day on its recent average. */
export function earningsOf(world: WorldState, marketId: string, share: boolean): number {
  const profit = Math.max(0, averageProfit(world.markets[marketId]));
  return Math.floor(share ? (profit * PLAYER_RULES.partnerSharePercent) / 100 : profit);
}

/** The terms of buying a business (or a share) with `downPercent` down, over `termDays`. */
export function loanOffer(world: WorldState, marketId: string, share: boolean, downPercent: number, termDays: number): LoanOffer {
  const price = share ? sharePrice(world, marketId) : priceOf(world, marketId);
  const down = Math.ceil((price * downPercent) / 100);
  const borrowed = price - down;
  const terms = loanTerms(borrowed, termDays);
  return { price, down, borrowed, owed: terms.owed, payment: terms.payment, termDays, earns: earningsOf(world, marketId, share), lenderId: lenderFor(world, playerOf(world).townId, borrowed) };
}

/** Why the bank won't lend on these terms, or null if it will. */
export function loanRefusal(world: WorldState, marketId: string, share: boolean, offer: LoanOffer): LoanRefusal | null {
  const refusal = share ? noShare(world, marketId) : unsellable(world, marketId);
  if (refusal) return refusal;
  if (world.loans?.[loanId(PLAYER_ID, marketId)]) return 'has-loan';
  if (!offer.lenderId || !world.banks[offer.lenderId]) return 'no-bank';
  if (savingsOf(world, PLAYER_ID) < offer.down) return 'cannot-afford';
  if (offer.earns < offer.payment) return 'not-covered';
  if (!canLend(world.banks[offer.lenderId], offer.borrowed)) return 'bank-short';
  return null;
}

export type LoanOutcome = { done: true; offer: LoanOffer } | { done: false; reason: LoanRefusal };

/**
 * The player buys a business, or a share of one, putting `downPercent` of
 * the price down and borrowing the rest from the bank, to pay back with
 * interest over `termDays` (see BusinessLoan). The bank pays the owner at
 * once; from tomorrow the payment comes out of the player's savings each
 * day, whatever the business makes.
 */
export function buyOnLoan(
  world: WorldState,
  marketId: string,
  share: boolean,
  downPercent: number,
  termDays: number,
): { world: WorldState; outcome: LoanOutcome; events: WorldEvent[] } {
  const offer = loanOffer(world, marketId, share, downPercent, termDays);
  const refusal = loanRefusal(world, marketId, share, offer);
  if (refusal) return { world, outcome: { done: false, reason: refusal }, events: [] };
  const lenderId = offer.lenderId!;
  // The bank's money goes into the player's pocket, and on to the owner with the down payment.
  const lent: WorldState = {
    ...lendInWorld(world, lenderId, offer.borrowed),
    people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: world.people[PLAYER_ID].bank + offer.borrowed } },
  };
  const terms = loanTerms(offer.borrowed, termDays);
  const loan: BusinessLoan = { borrowerId: PLAYER_ID, marketId, share, lenderId, owed: terms.owed, interest: terms.interest, payment: terms.payment, missed: 0, ...(terms.ratePercent === undefined ? {} : { ratePercent: terms.ratePercent }) };
  const taken: WorldEvent = { type: 'business-loan', day: world.day, marketId, ownerId: PLAYER_ID, lenderId, act: 'taken', amount: offer.borrowed, share };
  const ownerId = world.markets[marketId].ownerId;
  let events: WorldEvent[];
  let next: WorldState;
  if (share) {
    events = [taken, { type: 'share-bought', day: world.day, marketId, ownerId, buyerId: PLAYER_ID, price: offer.price, sharePercent: PLAYER_RULES.partnerSharePercent }];
    next = addPartner(payFromSavings(lent, ownerId, offer.price), marketId);
  } else {
    const bought = takeOver(lent, marketId, offer.price);
    events = [taken, ...bought.events];
    next = bought.world;
  }
  next = { ...next, loans: { ...next.loans, [loanId(PLAYER_ID, marketId)]: loan } };
  return { world: record(next, events), outcome: { done: true, offer }, events };
}

/** The player's loans, with what they still owe. */
export function loansOf(world: WorldState, personId: string = PLAYER_ID): BusinessLoan[] {
  return Object.values(world.loans ?? {}).filter((l) => l.borrowerId === personId);
}

export { LOAN_RULES };

// --- selling ---

/** Someone who'd buy what the player is selling, and what they'd pay. */
export interface Bid {
  buyerId: string;
  price: number;
}

/** How many of the best bids the player is shown when they put something up for sale. */
export const SELL_RULES = { bidsShown: 3 } as const;

/**
 * Why a sale doesn't go through:
 * - `not-yours`: the player doesn't own it (or hold a share in it) any more.
 * - `no-buyer`: that buyer wouldn't bid for it now (they've spent their money, say).
 * - `loan-too-big`: the bank must be paid off in full first, and the price
 *   and the player's savings together don't cover it.
 * - `offer-lapsed`: (an offer) it was good only until a day that's gone.
 */
export type SellRefusal = 'not-yours' | 'no-buyer' | 'loan-too-big' | 'offer-lapsed';

export type SellOutcome = { done: true; buyerId: string; price: number; loanPaid: number } | { done: false; reason: SellRefusal };

/** The share of a business the player holds: 100 if they own it, their partner's share, or 0. */
export function playerStake(world: WorldState, marketId: string): number {
  const market = world.markets[marketId];
  if (!market) return 0;
  if (market.ownerId === PLAYER_ID) return 100;
  return market.partners?.[PLAYER_ID] ?? 0;
}

/**
 * Who'd buy the player's business (or their share of one), best first:
 * everyone in its county with money to invest, each bidding what it's worth
 * to them less a bargain (see bidFor). For a share, its owner may buy it back.
 */
export function bidsFor(world: WorldState, marketId: string): Bid[] {
  const market = world.markets[marketId];
  const stake = playerStake(world, marketId);
  if (!market || stake === 0 || market.kind === 'bank') return [];
  const county = countyOf(townOfBuilding(market.buildingId));
  const risk = marketRisk(Object.values(world.markets));
  const damage = damageOf(world, marketId) ?? undefined;
  const bids: Bid[] = [];
  for (const id of Object.keys(world.people)) {
    const person = world.people[id];
    if (isPlayer(id) || countyOf(person.townId) !== county) continue;
    const price = bidFor(market, person, savingsOf(world, id), risk, stake, damage, id, world.relationships ?? {});
    if (price > 0) bids.push({ buyerId: id, price });
  }
  return bids.sort((a, b) => b.price - a.price || a.buyerId.localeCompare(b.buyerId)).slice(0, SELL_RULES.bidsShown);
}

/** The offers for the player's businesses that are still good today, best first. */
export function offersFor(world: WorldState): SaleOffer[] {
  return Object.values(world.offers ?? {})
    .filter((o) => o.untilDay >= world.day && world.markets[o.marketId]?.ownerId === PLAYER_ID && world.people[o.buyerId])
    .sort((a, b) => b.price - a.price || a.marketId.localeCompare(b.marketId));
}

/** The player pays off their loan on a business in full, interest and all: what's still owed goes back to the bank. */
function payOffLoan(world: WorldState, marketId: string): { world: WorldState; paid: number; events: WorldEvent[] } {
  const id = loanId(PLAYER_ID, marketId);
  const loan = world.loans?.[id];
  if (!loan) return { world, paid: 0, events: [] };
  const { [id]: _paid, ...others } = world.loans!;
  const { loans: _all, ...rest } = world;
  const cleared: WorldState = Object.keys(others).length > 0 ? { ...rest, loans: others } : rest;
  if (!world.banks[loan.lenderId]) return { world: cleared, paid: 0, events: [] };
  const ready = intoPocket(cleared, loan.owed);
  const bank = ready.banks[loan.lenderId];
  const next: WorldState = {
    ...ready,
    banks: { ...ready.banks, [loan.lenderId]: { ...bank, vault: bank.vault + loan.owed - loan.interest, income: bank.income + loan.interest } },
    people: { ...ready.people, [PLAYER_ID]: { ...ready.people[PLAYER_ID], bank: ready.people[PLAYER_ID].bank - loan.owed } },
  };
  const event: WorldEvent = { type: 'business-loan', day: world.day, marketId, ownerId: PLAYER_ID, lenderId: loan.lenderId, act: 'repaid', amount: loan.owed, share: loan.share };
  return { world: next, paid: loan.owed, events: [event] };
}

/** A business has been taken off the player: their loan on it is paid off if they can manage it, and otherwise written off, like a repossession's. */
export function clearLoan(world: WorldState, marketId: string): WorldState {
  const id = loanId(PLAYER_ID, marketId);
  const loan = world.loans?.[id];
  if (!loan) return world;
  if (savingsOf(world, PLAYER_ID) >= loan.owed) return payOffLoan(world, marketId).world;
  const { [id]: _off, ...others } = world.loans!;
  const { loans: _all, ...rest } = world;
  return Object.keys(others).length > 0 ? { ...rest, loans: others } : rest;
}

/**
 * The player sells their business (or their share of one) to `buyerId` for
 * `price`, paid from the buyer's savings. Any loan on it is paid off first,
 * in full. Offers for it lapse.
 */
function sell(world: WorldState, marketId: string, buyerId: string, price: number): { world: WorldState; outcome: SellOutcome; events: WorldEvent[] } {
  const no = (reason: SellRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  const stake = playerStake(world, marketId);
  if (stake === 0) return no('not-yours');
  if (!world.people[buyerId] || savingsOf(world, buyerId) < price) return no('no-buyer');
  const owed = world.loans?.[loanId(PLAYER_ID, marketId)]?.owed ?? 0;
  if (savingsOf(world, PLAYER_ID) + price < owed) return no('loan-too-big');

  let next = intoPocket(world, price, buyerId);
  let events: WorldEvent[];
  const market = next.markets[marketId];
  if (stake === 100) {
    const records = { people: { ...next.people }, markets: { ...next.markets }, gangs: { ...next.gangs }, officers: { ...next.officers }, councils: { ...next.councils } };
    events = handOverBusiness(records, marketId, buyerId, price, world.day);
    next = offCouncilStaff({ ...next, ...records }, buyerId);
  } else {
    const { [PLAYER_ID]: _mine, ...others } = market.partners ?? {};
    const partners = buyerId === market.ownerId ? others : { ...others, [buyerId]: (others[buyerId] ?? 0) + stake };
    const { partners: _all, ...rest } = market;
    const buyer = next.people[buyerId];
    const player = next.people[PLAYER_ID];
    next = {
      ...next,
      markets: { ...next.markets, [marketId]: Object.keys(partners).length > 0 ? { ...rest, partners } : rest },
      people: { ...next.people, [buyerId]: { ...buyer, bank: buyer.bank - price }, [PLAYER_ID]: { ...player, bank: player.bank + price } },
    };
    events = [{ type: 'share-bought', day: world.day, marketId, ownerId: market.ownerId, buyerId, price, sharePercent: stake, sellerId: PLAYER_ID }];
  }
  const paidOff = payOffLoan(next, marketId);
  next = paidOff.world;
  const offers = Object.fromEntries(Object.entries(next.offers ?? {}).filter(([, o]) => o.marketId !== marketId));
  const { offers: _offers, ...rest } = next;
  next = Object.keys(offers).length > 0 ? { ...rest, offers } : rest;
  const all = [...events, ...paidOff.events];
  return { world: record(next, all), outcome: { done: true, buyerId, price, loanPaid: paidOff.paid }, events: all };
}

/** The player sells to one of the bidders (see bidsFor), at what they'd bid right now. */
export function sellTo(world: WorldState, marketId: string, buyerId: string): { world: WorldState; outcome: SellOutcome; events: WorldEvent[] } {
  if (playerStake(world, marketId) === 0) return { world, outcome: { done: false, reason: 'not-yours' }, events: [] };
  const market = world.markets[marketId];
  const buyer = world.people[buyerId];
  const price = buyer && !isPlayer(buyerId) ? bidFor(market, buyer, savingsOf(world, buyerId), marketRisk(Object.values(world.markets)), playerStake(world, marketId), damageOf(world, marketId) ?? undefined, buyerId, world.relationships ?? {}) : 0;
  if (price <= 0) return { world, outcome: { done: false, reason: 'no-buyer' }, events: [] };
  return sell(world, marketId, buyerId, price);
}

/** The player takes an offer someone made for their business, if it's still good today (and the buyer can still pay). */
export function takeOffer(world: WorldState, id: string): { world: WorldState; outcome: SellOutcome; events: WorldEvent[] } {
  const offer = world.offers?.[id];
  if (!offer || offer.untilDay < world.day) return { world, outcome: { done: false, reason: 'offer-lapsed' }, events: [] };
  if (world.markets[offer.marketId]?.ownerId !== PLAYER_ID) return { world, outcome: { done: false, reason: 'not-yours' }, events: [] };
  return sell(world, offer.marketId, offer.buyerId, offer.price);
}

// --- creature powers ---

/**
 * The player's creature tore up the street around these businesses: each is
 * wrecked (its shelves emptied, any repair already under way undone), shut
 * until its owner pays for repairs and the crews finish. The player's name
 * for crime grows, once.
 */
export function wreckBusinesses(world: WorldState, marketIds: readonly string[]): { world: WorldState; events: WorldEvent[] } {
  if (marketIds.length === 0) return { world, events: [] };
  const markets = { ...world.markets };
  const repairs = { ...(world.repairs ?? {}) };
  const events: WorldEvent[] = [];
  for (const id of marketIds) {
    const { repairDaysLeft: _undone, ...market } = markets[id];
    markets[id] = { ...market, wrecked: true, stock: 0 };
    // Any repair under way starts over: the new brickwork is rubble too (the builders get paid twice).
    if (repairs[id]) repairs[id] = { ...repairs[id], laid: 0 };
    events.push({ type: 'threat', day: world.day, marketId: id, ownerId: market.ownerId, byId: PLAYER_ID, act: 'wrecked', amount: 0 });
  }
  const people = { ...world.people, [PLAYER_ID]: addNotoriety(world.people[PLAYER_ID], PLAYER_RULES.notorietyForWrecking) };
  return { world: record({ ...world, markets, people, ...(Object.keys(repairs).length > 0 ? { repairs } : {}) }, events), events };
}

