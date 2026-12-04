/**
 * Careers, starting with crime: broke people out of work weigh looking for
 * honest work against turning to crime, shaped by their personality. Those
 * who turn to crime join a gang that will have them, and if none will,
 * enough of them in one town band together as a new gang.
 *
 * Gangs share their takings among their members, house them for free, and
 * grow into new shops as they gain members, always going for the most
 * profitable shop no gang is squeezing yet. (See "Closing the cycle" in
 * docs/ROADMAP_HISTORY.md.)
 */

import type { FoodMarketState } from './foodMarketSimulation';
import { GANG_RULES, newRacket, type GangState } from './gangSimulation';
import { addNotoriety, isHireable, isJailed, JUSTICE_RULES } from './justiceSimulation';
import type { PersonState } from './people';
import { catchingScore } from './catcherSimulation';
import { WORK_RULES } from './workSimulation';

export const CAREER_RULES = {
  /** People out of work with less than this many days of living costs saved are struggling. */
  strugglingBelowDaysOfLiving: 3,
  /** The chance, in percent, that a struggling person stops to rethink their life on a given day. */
  rethinkChancePercent: 20,
  /** A gang can work one shop for every this many members. */
  membersPerRacket: 3,
  /** A gang takes on a recruit only if each member would still get at least this much a day, or the recruit lets it take on another shop. */
  minSharePerDay: 3,
  /** How many people it takes to start a new gang. */
  foundersNeeded: 3,
  /** Coins a gang keeps back (for bribes and lean days) before sharing out the rest. */
  reserve: 100,
  /** The chance, in percent, that someone in work weighs their wage against the gang life on a given day. */
  temptedChancePercent: 10,
  /** A gang's `recentShare` follows each day's share-out by this many percent of the difference. */
  recentSharePercent: 10,
} as const;

// --- the decision ---

/** Whether someone is out of work and nearly out of money. */
export function isStruggling(person: PersonState): boolean {
  if (isJailed(person)) return false;
  return person.role === 'unemployed' && person.bank < WORK_RULES.livingCost * CAREER_RULES.strugglingBelowDaysOfLiving;
}

export type CareerChoice = 'look-for-work' | 'turn-to-crime' | 'move-town' | 'go-catching';

/**
 * How appealing each path is to someone struggling. The ruthless lean
 * towards crime; the rest keep looking for honest work. Having nowhere to
 * sleep pushes anyone towards a gang, which puts a roof over its members,
 * and so does a bad name: nobody hires the notorious, and they know it.
 * The bold may pack up and move to another town to try their luck there,
 * or, where there's a breeder to sell to, go out catching wild creatures
 * (`canCatch`; see catcherSimulation.ts).
 */
export function scoreCareerChoice(person: PersonState, canCatch = false): Record<CareerChoice, number> {
  const { ruthlessness } = person.traits;
  const workChance = isHireable(person) ? 1 : 0.3;
  return {
    'look-for-work': (1 + 3 * (1 - ruthlessness)) * workChance,
    'turn-to-crime': 0.5 + 3 * ruthlessness + (person.homeless ? 1.5 : 0),
    'move-town': 0.3 + 1.5 * person.traits.nerve,
    'go-catching': canCatch ? catchingScore(person.traits.nerve) : 0,
  };
}

// --- the gang life against a low wage (the user's design, 2026-12-02) ---

/**
 * What someone could expect a day from starting a gang: what gang members
 * have been getting on average lately (nothing, if there are no gangs to
 * judge by).
 */
export function newGangShare(gangs: readonly GangState[]): number {
  const members = gangs.reduce((sum, g) => sum + g.memberIds.length, 0);
  const earned = gangs.reduce((sum, g) => sum + (g.recentShare ?? dailyTakings(g) / Math.max(1, g.memberIds.length)) * g.memberIds.length, 0);
  return members === 0 ? 0 : earned / members;
}

export type TemptedChoice = 'keep-the-job' | 'turn-to-crime';

/**
 * Someone in work weighing their wage against the gang life. The pack
 * feeds and houses its members, but the life is dangerous (a member who
 * doesn't provide is killed, and the police and a bad name close the way
 * back), so the free bed and meals only make up for the danger: the
 * gang's share has to beat the whole wage before anyone gives up a job
 * for it. Where it does, the ruthless and the bold are tempted, the more
 * so the bigger the gap (up to a minimum wage's worth); the honest and
 * timid mostly keep their job anyway.
 */
export function scoreTemptation(person: PersonState, wage: number, gangShare: number): Record<TemptedChoice, number> {
  const { ruthlessness, nerve } = person.traits;
  const gap = gangShare - wage;
  const pull = gap <= 0 ? 0 : Math.min(1, gap / WORK_RULES.minimumWage);
  return {
    'keep-the-job': 1 + 3 * (1 - ruthlessness),
    'turn-to-crime': (0.5 + 2.5 * ruthlessness + nerve) * pull,
  };
}

/** Whether someone struggling leans more towards crime than honest work: the people a new gang recruits from. */
export function leansToCrime(person: PersonState): boolean {
  if (!isStruggling(person)) return false;
  const scores = scoreCareerChoice(person);
  return scores['turn-to-crime'] > scores['look-for-work'];
}

// --- gangs taking people on ---

/** About what a gang takes in a day, going by its current demands. */
export function dailyTakings(gang: GangState): number {
  return Object.values(gang.rackets).reduce((sum, r) => sum + r.demand, 0) / GANG_RULES.collectEveryDays;
}

/** How many shops a gang of this size can work. */
export function racketsFor(members: number): number {
  return Math.floor(members / CAREER_RULES.membersPerRacket);
}

/**
 * Whether a gang will take on one more member: if the split would still
 * be worth having, or if the extra hands let it take on another shop (and
 * there's one to take).
 */
export function willTakeOn(gang: GangState, unclaimedShops: number): boolean {
  const members = gang.memberIds.length + 1;
  const racketsNow = Object.keys(gang.rackets).length;
  const extraShop = unclaimedShops > 0 && racketsFor(members) > racketsNow;
  return extraShop || dailyTakings(gang) / members >= CAREER_RULES.minSharePerDay;
}

/** Someone joins a gang on `day` and moves into its house. They have the usual time to prove themselves. */
export function joinGang(
  gang: GangState,
  person: PersonState,
  personId: string,
  day: number,
): { gang: GangState; person: PersonState } {
  const moved = gang.homeId ? { homeId: gang.homeId, homeless: false } : {};
  return {
    gang: { ...gang, memberIds: [...gang.memberIds, personId], lastProvided: { ...gang.lastProvided, [personId]: day } },
    person: { ...addNotoriety(person, JUSTICE_RULES.notorietyForJoining), role: 'gang-member', ...moved },
  };
}

// --- new gangs ---

const GANG_NAMES = [
  'the Ash Lane Mob',
  'the Low Road Lot',
  'the Copper Hands',
  'the Night Rakes',
  'the Gutter Kings',
  'the Brickyard Boys',
  'the Hollow Crowns',
  'the Lamplighters',
];

/** A name for a new gang that no gang has used. Falls back to numbering if the list runs out. */
export function newGangName(taken: readonly string[], random: () => number): string {
  const free = GANG_NAMES.filter((n) => !taken.includes(n));
  if (free.length > 0) return free[Math.min(free.length - 1, Math.floor(random() * free.length))];
  for (let n = 2; ; n++) if (!taken.includes(`the Crew No. ${n}`)) return `the Crew No. ${n}`;
}

/** A gang id from its name, e.g. "the Ash Lane Mob" → "ash-lane-mob". */
export function gangIdFor(name: string): string {
  return name.replace(/^the\s+/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * A new gang formed by people who turned to crime together. The most
 * ruthless of them leads (and is listed first), and the gang makes its
 * house in the first home any of them has, starting with the leader's.
 */
export function formGang(
  name: string,
  founders: readonly { id: string; person: PersonState }[],
  day: number,
): GangState {
  const byRuthlessness = [...founders].sort((a, b) => b.person.traits.ruthlessness - a.person.traits.ruthlessness);
  return {
    id: gangIdFor(name),
    name,
    bank: 0,
    memberIds: byRuthlessness.map((f) => f.id),
    lastProvided: Object.fromEntries(founders.map((f) => [f.id, day])),
    homeId: byRuthlessness.find((f) => f.person.homeId)?.person.homeId ?? null,
    rackets: {},
  };
}

// --- turf ---

/** The shop no gang squeezes yet that has been making the most money, or null if every shop is taken. */
export function richestUnclaimedShop(
  markets: Readonly<Record<string, FoodMarketState>>,
  gangs: Readonly<Record<string, GangState>>,
): string | null {
  const claimed = new Set(Object.values(gangs).flatMap((g) => Object.keys(g.rackets)));
  const average = (m: FoodMarketState) =>
    m.profitHistory.length === 0 ? 0 : m.profitHistory.reduce((sum, p) => sum + p, 0) / m.profitHistory.length;
  const free = Object.values(markets)
    .filter((m) => !claimed.has(m.id) && !isFront(m, gangs))
    .sort((a, b) => average(b) - average(a) || a.id.localeCompare(b.id));
  return free[0]?.id ?? null;
}

/**
 * Whether a business is a gang's front: its owner is in a gang. Their own
 * gang never squeezes it, and no other gang wants a war over it (the
 * user's design, 2026-12-02).
 */
export function isFront(market: FoodMarketState, gangs: Readonly<Record<string, GangState>>): boolean {
  return Object.values(gangs).some((g) => g.memberIds.includes(market.ownerId));
}

/** A gang sets its sights on a shop; the first visit comes a few days later. */
export function claimShop(gang: GangState, marketId: string, day: number): GangState {
  return { ...gang, rackets: { ...gang.rackets, [marketId]: newRacket(day) } };
}

// --- sharing out ---

/**
 * Shares out what the gang has beyond its reserve, equally among its
 * members, in whole coins. Returns what each member gets (0 if there isn't
 * enough to go round) and the gang afterwards.
 */
export function shareTakings(gang: GangState): { gang: GangState; each: number } {
  const members = gang.memberIds.length;
  if (members === 0) return { gang, each: 0 };
  const each = Math.floor(Math.max(0, gang.bank - CAREER_RULES.reserve) / members);
  return { gang: { ...gang, bank: gang.bank - each * members, recentShare: followShare(gang, each) }, each };
}

/** A gang's running average share after a day's share-out of `each`; it starts from what its demands would pay each member. */
function followShare(gang: GangState, each: number): number {
  const before = gang.recentShare ?? dailyTakings(gang) / Math.max(1, gang.memberIds.length);
  return before + ((each - before) * CAREER_RULES.recentSharePercent) / 100;
}

/** What one more member could expect from a gang a day: its recent share, split one more way. */
export function shareForRecruit(gang: GangState): number {
  const members = gang.memberIds.length;
  const recent = gang.recentShare ?? dailyTakings(gang) / Math.max(1, members);
  return (recent * members) / (members + 1);
}
