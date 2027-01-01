/**
 * Fighting pits (creatures step 7; the user, 2026-12-04; see
 * docs/CREATURES.md): an arena where people's creatures fight for money,
 * crowds pay to watch, and everyone bets.
 *
 * - **A business anyone can open**, in a storefront (kind 'pit'), in any
 *   town with enough creature owners (`ownersToOpen`); not one in every town.
 * - **A fight night once a week** (each pit its own day, `isFightNight`).
 * - **Anyone enters their own creature:** owners from the town and the
 *   nearest few may enter their strongest, paying `entryFee`; the bolder
 *   enter more readily. Entrants are paired by strength, up to
 *   `boutsPerNight` bouts. The winner takes both fees (the loser pays, as
 *   everywhere). The fights are real: hurt, knocked out, and the winner
 *   learns from it.
 * - **The crowd:** people with spare savings come to watch (`attendChancePercent`),
 *   paying the pit's admission (its `price`), and each bets on one bout,
 *   more often backing the stronger creature.
 * - **A pool, and the pit takes a cut:** every bout's bets go into one pot;
 *   the pit takes `cutPercent`, and those who backed the winner share the
 *   rest in proportion to their stakes (rounded down; the odd coins go to
 *   the pit). If nobody backed the winner, everyone gets their stake back,
 *   less the pit's cut (2026-12-31: the pit kept the lot, and with a few
 *   bets spread over 40 bouts that was most of what pits earned).
 * - The pit's takings are admissions and its cuts; it takes on hands by the
 *   size of its crowds.
 *
 * - **The card** (part 2): each night's bouts are paired the day before and
 *   kept on the pit (`PitCard`), so the player can see them and bet. Nothing
 *   is paid until a bout runs: the fees, the bets and the pools all move on the
 *   night itself. The player's own fight is run separately, on the battle screen.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { strength } from '../creatures/fight';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

// (The PIT_RULES settings are in config/economy.ts.)
import { PIT_RULES } from '../config/economy';
export { PIT_RULES };

// (The LADDER_RULES settings are in config/economy.ts.)
import { LADDER_RULES } from '../config/economy';
export { LADDER_RULES };

/** A fighter's place on the ladder: their rung, and their current run of wins or losses. */
export interface LadderRecord {
  rung: number;
  wins: number;
  losses: number;
}

/** The ladder record after a bout: a streak of wins may raise the rung, a streak of losses may drop it. */
export function ladderAfterBout(record: LadderRecord, won: boolean): LadderRecord {
  if (won) {
    const wins = record.wins + 1;
    if (wins < LADDER_RULES.winsToRise) return { rung: record.rung, wins, losses: 0 };
    return { rung: Math.min(LADDER_RULES.topRung, record.rung + 1), wins: 0, losses: 0 };
  }
  const losses = record.losses + 1;
  if (losses < LADDER_RULES.lossesToFall) return { rung: record.rung, wins: 0, losses };
  return { rung: Math.max(0, record.rung - 1), wins: 0, losses: 0 };
}

/** How many nearest towns a fighter on a rung draws from (Infinity: every town). */
export function ladderReach(rung: number): number {
  return LADDER_RULES.reachTowns[Math.min(rung, LADDER_RULES.reachTowns.length - 1)];
}

// (The PIT_SEATS settings are in config/economy.ts.)
import { PIT_SEATS } from '../config/economy';
export { PIT_SEATS };

/**
 * How many people a pit's crowd can hold. A suburb's number is fixed by its
 * name, so each suburb has its own size between the two limits.
 */
export function pitSeats(townId: string, townType: 'rural' | 'suburban' | 'urban'): number {
  if (townType === 'rural') return PIT_SEATS.rural;
  if (townType === 'urban') return PIT_SEATS.city;
  let hash = 0;
  for (let i = 0; i < townId.length; i++) hash = (hash * 31 + townId.charCodeAt(i)) >>> 0;
  return PIT_SEATS.suburbanMin + (hash % (PIT_SEATS.suburbanMax - PIT_SEATS.suburbanMin + 1));
}

/** How a pit staffs up and down: by the size of its crowds. */
export const PIT_STAFF: MovingStaff = {
  maxStaff: PIT_RULES.maxStaff,
  daysBetweenChanges: PIT_RULES.daysBetweenChanges,
  idleToLetGo: PIT_RULES.idleToLetGo,
};

/** A new pit. Its price is the admission. */
export function createPit(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'pit'), price: PIT_RULES.admission, stock: 0 };
}

// (The ARENA_RULES settings are in config/economy.ts.)
import { ARENA_RULES } from '../config/economy';
export { ARENA_RULES };

export type ArenaTier = keyof typeof ARENA_RULES.multiple;

/**
 * The tier a spectator with these savings takes: the richest tier they can
 * afford that has room, so a rich person takes a box before a seat. Null
 * when the arena is full.
 */
export function arenaTierFor(savings: number, taken: Record<ArenaTier, number>): ArenaTier | null {
  if (savings >= ARENA_RULES.boxSavings && taken.boxes < ARENA_RULES.boxes) return 'boxes';
  if (savings >= ARENA_RULES.seatSavings && taken.seats < ARENA_RULES.seats) return 'seats';
  if (taken.standing < ARENA_RULES.standing) return 'standing';
  return null;
}

/** Spectators a pit's people see to on a fight night before it wants help. */
export function pitHands(pit: FoodMarketState): number {
  return (pit.workers.length + 1) * PIT_RULES.crowdPerHand;
}

/** Whether today is this pit's fight night: once a week, each pit on its own day (from its id). */
export function isFightNight(pitId: string, day: number): boolean {
  let hash = 0;
  for (const ch of pitId) hash = (hash * 31 + ch.charCodeAt(0)) % 7;
  return (day + hash) % 7 === 0;
}

/**
 * A fighter on a card: whose creature, and which one. Its species and level
 * are kept too, so the creature can be found again on the night, if it's still there.
 */
export interface CardFighter {
  personId: string;
  index: number;
  speciesId: string;
  level: number;
}

/** A bout on a card: the two fighters, `a` and `b`. */
export interface CardBout {
  a: CardFighter;
  b: CardFighter;
}

/** A bet the player placed on a bout of tonight's card: the fighter they back (`a` or `b`) and the stake. */
export interface PlayerBet {
  bout: number;
  side: 'a' | 'b';
  amount: number;
}

/** A pit's card for one fight night: the bouts, and the player's bets on them. */
export interface PitCard {
  night: number;
  bouts: CardBout[];
  bets: PlayerBet[];
}

/**
 * Someone entering a pit: who, which of their carried creatures leads, and
 * that creature. Since 2026-12-22 the rest of their standing creatures fight
 * too (see `boutTeam`); `power` is the whole team's strength, for pairing.
 */
export interface Entrant {
  personId: string;
  index: number;
  creature: Creature;
  power?: number;
}

/** An entrant's team on the night: the lead first, then their other creatures on their feet, in the order they carry them. */
export function boutTeam(creatures: readonly Creature[] | undefined, lead: number): number[] {
  const list = creatures ?? [];
  return [lead, ...list.flatMap((c, i) => (i !== lead && c.health > 0 ? [i] : []))];
}

/** The card's record of an entrant. */
export function fighterOf(entrant: Entrant): CardFighter {
  return { personId: entrant.personId, index: entrant.index, speciesId: entrant.creature.speciesId, level: entrant.creature.level };
}

/**
 * Where a card's fighter's creature is now: its own slot if it's still the
 * same creature and standing, otherwise the first standing one of the same
 * species and level. -1 if it has gone (boarded, sold, knocked out).
 */
export function findFighter(creatures: readonly Creature[] | undefined, fighter: CardFighter): number {
  const list = creatures ?? [];
  const matches = (c: Creature | undefined) => c !== undefined && c.speciesId === fighter.speciesId && c.level === fighter.level && c.health > 0;
  if (matches(list[fighter.index])) return fighter.index;
  return list.findIndex(matches);
}

/** The night's bouts: entrants sorted strongest team first and paired off in turn (so evenly matched), up to `max`. */
export function pairBouts(entrants: readonly Entrant[], max: number = PIT_RULES.boutsPerNight): [Entrant, Entrant][] {
  const power = (e: Entrant) => e.power ?? strength(e.creature);
  const sorted = [...entrants].sort((a, b) => power(b) - power(a) || a.personId.localeCompare(b.personId));
  const bouts: [Entrant, Entrant][] = [];
  for (let i = 0; i + 1 < sorted.length && bouts.length < max; i += 2) bouts.push([sorted[i], sorted[i + 1]]);
  return bouts;
}

/** The chance a punter backs the first fighter: by level, so the stronger is the favourite. */
export function backingChance(a: Creature, b: Creature): number {
  return a.level / (a.level + b.level);
}

/** The chance a punter backs the first team: by their levels added up. */
export function teamBackingChance(a: readonly Creature[], b: readonly Creature[]): number {
  const levels = (team: readonly Creature[]) => team.reduce((sum, c) => sum + c.level, 0);
  return levels(a) / (levels(a) + levels(b));
}

// (The BET_RULES settings are in config/economy.ts.)
import { BET_RULES } from '../config/economy';
export { BET_RULES };

/** The most a person with these savings may stake. */
export function maxStake(savings: number): number {
  return Math.floor((savings * BET_RULES.maxSavingsPercent) / 100);
}

/** Why a stake isn't allowed for these savings, or null if it is. */
export function stakeProblem(savings: number, amount: number): 'too-small' | 'too-big' | null {
  if (amount < BET_RULES.minStake) return 'too-small';
  if (amount > maxStake(savings)) return 'too-big';
  return null;
}

/** The record after a bet: one more win or loss in a row (or a break), within the cap. */
export function nextStreak(streak: number, won: boolean): number {
  const next = won ? Math.max(0, streak) + 1 : Math.min(0, streak) - 1;
  return Math.max(-BET_RULES.maxStreak, Math.min(BET_RULES.maxStreak, next));
}

/**
 * What an NPC stakes, given their savings and their record: a share of
 * savings that rises with winning runs, but never less than the minimum.
 * Null if the minimum would be more than the cap allows.
 */
export function stakeFor(savings: number, streak: number): number | null {
  const percent = Math.max(BET_RULES.minSavingsPercent, Math.min(BET_RULES.maxSavingsPercent, BET_RULES.basePercent * BET_RULES.perResultFactor ** streak));
  const amount = Math.max(BET_RULES.minStake, Math.floor((savings * percent) / 100));
  return stakeProblem(savings, amount) === null ? amount : null;
}

/** How likely someone is to come and bet on a night: the reckless (high nerve) come more often. */
export function attendChance(nerve: number): number {
  return PIT_RULES.attendChancePercent * (0.5 + nerve);
}

/** One bet on a bout: who, on which side, how much. */
export interface Bet {
  personId: string;
  side: 'a' | 'b';
  amount: number;
}

/**
 * A bout's pool settled: the pit takes its cut; those who backed the winner
 * share the rest in proportion to their stakes, rounded down, and the odd
 * coins go to the pit. Nobody backed the winner: there's nobody to pay, so
 * the stakes go back, less the cut.
 * Every coin bet ends up in `payouts` or `house`.
 */
export function settlePool(bets: readonly Bet[], winner: 'a' | 'b', cutPercent: number = PIT_RULES.cutPercent): { payouts: Record<string, number>; house: number } {
  const pot = bets.reduce((n, b) => n + b.amount, 0);
  const won = bets.filter((b) => b.side === winner);
  const backers = won.length > 0 ? won : bets;
  const backed = backers.reduce((n, b) => n + b.amount, 0);
  if (backed === 0) return { payouts: {}, house: 0 };
  const prize = pot - Math.floor((pot * cutPercent) / 100);
  const payouts: Record<string, number> = {};
  let paid = 0;
  for (const bet of backers) {
    const share = Math.floor((prize * bet.amount) / backed);
    payouts[bet.personId] = (payouts[bet.personId] ?? 0) + share;
    paid += share;
  }
  return { payouts, house: pot - paid };
}

/** A pit owner's house stable (`PIT_RULES.houseStable`), every creature fresh and on its feet. */
export function houseStable(): Creature[] {
  return PIT_RULES.houseStable.map(({ speciesId, level }) => ({ ...createCreature(getSpecies(speciesId)), level, attack: level, health: level }));
}

/** Whether an NPC keeps a creature after its bouts: one that keeps losing goes back to the wild, unless it's strong enough to be worth keeping. */
export function staysAfterLosing(creature: { level: number; defeats?: number }): boolean {
  return creature.level >= PIT_RULES.leavesBelowLevel || (creature.defeats ?? 0) < PIT_RULES.defeatsToLeaveWild;
}
