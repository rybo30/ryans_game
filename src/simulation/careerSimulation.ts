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

import { skimPercent } from './gangBoss';
import type { FoodMarketState } from './foodMarketSimulation';
import { expectedTake, GANG_RULES, newRacket, type GangState } from './gangSimulation';
import { addNotoriety, isHireable, isJailed, JUSTICE_RULES } from './justiceSimulation';
import type { PersonState } from './people';
import { catchingScore } from './catcherSimulation';
import { averageProfit, WORK_RULES } from './workSimulation';
import { CAREER_RULES } from '../config/economy';
export { CAREER_RULES };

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
 * or, where there's a creature store to sell to, go out catching wild creatures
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
 * What each founder of a new gang could expect a day in a town (2026-12-23): `markets` are the town's businesses, and the
 * founders would squeeze the richest ones nobody is squeezing yet, as many as they have the hands for. So a town whose
 * businesses do well and which no gang has found yet tempts people into starting one, and a poor or well-squeezed town
 * doesn't. Nothing if there's nobody left to squeeze.
 */
export function crewProspect(markets: Readonly<Record<string, FoodMarketState>>, gangs: Readonly<Record<string, GangState>>): number {
  const claimed = new Set(Object.values(gangs).flatMap((g) => Object.keys(g.rackets)));
  const targets = Object.values(markets)
    .filter((m) => !m.wrecked && !claimed.has(m.id) && !isFront(m, gangs))
    .map(averageProfit)
    .sort((a, b) => b - a)
    .slice(0, racketsFor(CAREER_RULES.foundersNeeded));
  return (targets.reduce((sum, p) => sum + Math.max(0, p), 0) * expectedTake) / CAREER_RULES.foundersNeeded;
}

export type MemberChoice = 'stay' | 'go-straight';

/**
 * A gang member weighing their share against the least honest work pays where they live (the living wage), the other side of
 * scoreTemptation (2026-12-23). While the gang pays that or better, nobody leaves. Where it doesn't, the honest and the
 * timid go first, the more so the bigger the gap, so a gang shrinks to what its turf can feed.
 */
export function scoreGoingStraight(person: PersonState, wage: number, gangShare: number): Record<MemberChoice, number> {
  const { ruthlessness, nerve } = person.traits;
  const gap = wage - gangShare;
  const pull = gap <= 0 ? 0 : Math.min(1, gap / WORK_RULES.minimumWage);
  return { stay: 1 + 3 * ruthlessness, 'go-straight': (0.5 + 2.5 * (1 - ruthlessness) + (1 - nerve)) * pull };
}

/** Whether someone in work leans more to a gang paying `gangShare` than to their job: whom a gang's founder can talk round. */
export function leansToGang(person: PersonState, wage: number, gangShare: number): boolean {
  const scores = scoreTemptation(person, wage, gangShare);
  return scores['turn-to-crime'] > scores['keep-the-job'];
}

export type TemptedChoice = 'keep-the-job' | 'turn-to-crime';

/**
 * Someone in work weighing their wage against the gang life. The pack
 * houses its members, but the life is dangerous (a member who
 * doesn't provide is killed, and the police and a bad name close the way
 * back), so the free bed only makes up for the danger: the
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
  return Math.floor(members * CAREER_RULES.racketsPerMember);
}

/**
 * Whether a gang will take on one more member: if the extra hands let it
 * take on shops that would pay their way, bringing in at least what each
 * member gets now (2026-12-23, like any employer: before, any shop at all
 * was reason enough, and gangs took on members they couldn't feed), or if
 * it's short of hands for the shops it already squeezes and the split
 * would still be worth having. `unclaimedProfits` are what the
 * shops on its turf nobody is squeezing make in a day.
 */
export function willTakeOn(gang: GangState, unclaimedProfits: readonly number[]): boolean {
  if (gang.memberIds.length >= GANG_RULES.maxMembers) return false;
  const members = gang.memberIds.length + 1;
  const rackets = Object.keys(gang.rackets).length;
  if (rackets > racketsFor(members - 1)) return dailyTakings(gang) / members >= CAREER_RULES.minSharePerDay;
  const spare = Math.max(0, racketsFor(members) - rackets);
  const share = gang.recentShare ?? dailyTakings(gang) / Math.max(1, gang.memberIds.length);
  const newShops = [...unclaimedProfits].sort((a, b) => b - a).slice(0, spare);
  const bringsIn = newShops.reduce((sum, p) => sum + Math.max(0, p), 0) * expectedTake;
  return bringsIn > 0 && bringsIn >= share;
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
  // (2026-12-23: every town can have a gang now, so there are enough to go round.)
  'the Polite Society',
  'the Overdue Library Club',
  'the Second Breakfast Boys',
  'the Knitting Circle',
  'the Unpaid Interns',
  'the Concerned Citizens',
  'the Neighbourhood Botch',
  'the Loose Change Gang',
  'the Rusty Spoons',
  'the Midnight Accountants',
  'the Free Market',
  'the Invisible Hands',
  'the Trickle Downs',
  'the Petty Cash Crew',
  'the Late Fees',
  'the Hostile Takeovers',
  'the Rounding Errors',
  'the Small Print',
  'the Wet Socks',
  'the Mild Threats',
  'the Tuesday Club',
  'the Broken Umbrellas',
  'the Suspicious Picnic',
  'the Extra Pickles',
  'the Creaky Floorboards',
  'the Union of Uninvited Guests',
  'the Backhanders',
  'the Friendly Reminders',
  'the Bin Day Bandits',
  'the Leaky Taps',
  'the Terms and Conditions',
  'the Burnt Toast Mob',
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

/** The shop no gang squeezes yet that has been making the most money, or null if every shop is taken. Pass only the gang's own town's: its turf. */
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
 * Shares out what the gang has beyond its reserve, in whole coins: the
 * boss takes their cut off the top (see gangBoss.ts), and the rest is split
 * equally among the members, the boss included. Returns what each member
 * gets (0 if there isn't enough to go round), what the boss takes on top,
 * and the gang afterwards.
 */
export function shareTakings(gang: GangState): { gang: GangState; each: number; skimmed: number } {
  const members = gang.memberIds.length;
  if (members === 0) return { gang, each: 0, skimmed: 0 };
  const pot = Math.max(0, gang.bank - CAREER_RULES.reserve);
  const cut = Math.floor((pot * skimPercent(gang)) / 100);
  const each = Math.floor((pot - cut) / members);
  const skimmed = each > 0 ? cut : 0;
  return { gang: { ...gang, bank: gang.bank - each * members - skimmed, recentShare: followShare(gang, each) }, each, skimmed };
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
