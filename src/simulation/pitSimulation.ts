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
 *   the pit). If nobody backed the winner, the pit keeps the lot.
 * - The pit's takings are admissions and its cuts; it takes on hands by the
 *   size of its crowds.
 *
 * - **The card** (part 2): each night's bouts are paired the day before and
 *   kept on the pit (`PitCard`), so the player can see them and bet. Nothing
 *   is paid until a bout runs: the fees, the bets and the pools all move on the
 *   night itself. The player's own fight is run separately, on the battle screen.
 */

import type { Creature } from '../creatures/creature';
import { strength } from '../creatures/fight';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

export const PIT_RULES = {
  /** What a seat costs on fight night (the pit's price). */
  admission: 3,
  /** What each fighter puts in; the winner takes both. */
  entryFee: 10,
  /** An owner enters only with savings of at least this many entry fees. */
  entrySavingsTimes: 5,
  /** The chance, in percent, an owner who could enter does (scaled by nerve: half for the timid, one and a half times for the bold). */
  enterChancePercent: 30,
  /** The most bouts on one fight night. */
  boutsPerNight: 4,
  /** The pit's cut of every betting pool, in percent. */
  cutPercent: 10,
  /** The chance, in percent, someone with spare savings comes to watch. */
  attendChancePercent: 25,
  /** A spectator bets this share of their savings, in percent (at least 1 coin, at most `maxBet`). */
  betSavingsPercent: 2,
  maxBet: 50,
  /** What the player stakes on a bout they back, in coins (taken from savings when they bet). */
  playerBet: 10,
  /** Fighters and crowds come from the pit's town and this many nearest. */
  nearbyTowns: 2,
  /** A town gets a pit only with at least this many people owning a creature. */
  ownersToOpen: 30,
  /** Spectators one pair of hands sees to on a fight night before the pit wants help. */
  crowdPerHand: 30,
  maxStaff: 3,
  daysBetweenChanges: 7,
  idleToLetGo: 45,
} as const;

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

/** Someone entering a creature: who, which of their carried creatures, and the creature. */
export interface Entrant {
  personId: string;
  index: number;
  creature: Creature;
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

/** The night's bouts: entrants sorted strongest first and paired off in turn (so evenly matched), up to `max`. */
export function pairBouts(entrants: readonly Entrant[], max: number = PIT_RULES.boutsPerNight): [Entrant, Entrant][] {
  const sorted = [...entrants].sort((a, b) => strength(b.creature) - strength(a.creature) || a.personId.localeCompare(b.personId));
  const bouts: [Entrant, Entrant][] = [];
  for (let i = 0; i + 1 < sorted.length && bouts.length < max; i += 2) bouts.push([sorted[i], sorted[i + 1]]);
  return bouts;
}

/** The chance a punter backs the first fighter: by level, so the stronger is the favourite. */
export function backingChance(a: Creature, b: Creature): number {
  return a.level / (a.level + b.level);
}

/** What a spectator with these savings bets on a bout. */
export function betFor(savings: number): number {
  return Math.max(1, Math.min(PIT_RULES.maxBet, Math.floor((savings * PIT_RULES.betSavingsPercent) / 100)));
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
 * coins go to the pit. Nobody backed the winner: the pit keeps the lot.
 * Every coin bet ends up in `payouts` or `house`.
 */
export function settlePool(bets: readonly Bet[], winner: 'a' | 'b', cutPercent: number = PIT_RULES.cutPercent): { payouts: Record<string, number>; house: number } {
  const pot = bets.reduce((n, b) => n + b.amount, 0);
  const backers = bets.filter((b) => b.side === winner);
  const backed = backers.reduce((n, b) => n + b.amount, 0);
  if (backed === 0) return { payouts: {}, house: pot };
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
