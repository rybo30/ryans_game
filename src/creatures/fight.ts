/**
 * A fight between two creatures that nobody steers, settled in an instant
 * (the user, 2026-12-03: "fights between NPCs are real battles, with the
 * same moves and type matchups"). Each side picks one of its moves at
 * random, as wild creatures do; a coin toss decides who goes first; they
 * trade blows until one is knocked out. The winner learns from it (see
 * experience.ts). Used for shop guards against gang beasts.
 */

import { chooseWildMove } from '../battle/battle';
import { isKnockedOut, useMove, type Creature } from './creature';
import { experienceFor, gainExperience } from './experience';
import { helpOptions } from './helps';
import type { HelpId } from './items';

/** After this many rounds with nobody down (a long run of misses), the one with more of its health left wins. */
const MAX_ROUNDS = 200;

export interface FightResult {
  /** Which side won. */
  winner: 'a' | 'b';
  /** Both creatures afterwards: hurt, and the winner wiser. */
  a: Creature;
  b: Creature;
  /** The experience the winner gained. */
  gained: number;
}

/** What each side's creature has taken for the fight (helps.ts). Missing: nothing. */
export type FightHelps = { a?: readonly HelpId[]; b?: readonly HelpId[] };

/** Two creatures fight; neither may be knocked out to begin with. `random` works like Math.random. */
export function fight(a: Creature, b: Creature, random: () => number, helps: FightHelps = {}): FightResult {
  if (isKnockedOut(a) || isKnockedOut(b)) throw new Error('A knocked-out creature cannot fight');
  const sides = { a, b };
  const dealt = { a: 0, b: 0 };
  let turn: 'a' | 'b' = random() < 0.5 ? 'a' : 'b';
  for (let round = 0; round < MAX_ROUNDS * 2; round++) {
    const other = turn === 'a' ? 'b' : 'a';
    const result = useMove(sides[turn], chooseWildMove(sides[turn], random), sides[other], random, helpOptions(helps[turn], helps[other]));
    // Experience counts the health taken, as in the player's battles: a blow past the last point teaches nothing.
    dealt[turn] += sides[other].health - result.defender.health;
    sides[other] = result.defender;
    if (isKnockedOut(sides[other])) break;
    turn = other;
  }
  const winner: 'a' | 'b' = isKnockedOut(sides.b)
    ? 'a'
    : isKnockedOut(sides.a)
      ? 'b'
      : sides.a.health / sides.a.level >= sides.b.health / sides.b.level
        ? 'a'
        : 'b';
  const grown = gainExperience(sides[winner], experienceFor(dealt[winner]));
  sides[winner] = grown.creature;
  return { winner, a: sides.a, b: sides.b, gained: grown.gained };
}

/** How strong a creature is, for choosing which to send into a fight: level, then health left. */
export function strength(creature: Creature): number {
  return creature.level * 1000 + creature.health;
}

/** How strong a team is: its standing creatures' strength, added up. */
export function teamStrength(team: readonly Creature[]): number {
  return team.filter((c) => !isKnockedOut(c)).reduce((sum, c) => sum + strength(c), 0);
}

export interface TeamFightResult {
  /** Which team won. */
  winner: 'a' | 'b';
  /** Both teams afterwards, in the order they came. */
  a: Creature[];
  b: Creature[];
}

/**
 * Two teams fight (the user, 2026-12-22: pit bouts use every creature each
 * side carries): each sends out its first standing creature, they fight
 * (see `fight`), the loser's side sends out its next, and the winner fights
 * on as it is, hurt. The team with a creature left wins. Each team needs one
 * standing creature to begin with. `helps` is what each side's first creature
 * out has taken, which lasts until it's beaten.
 */
export function teamFight(a: readonly Creature[], b: readonly Creature[], random: () => number, helps: FightHelps = {}): TeamFightResult {
  const sides = { a: [...a], b: [...b] };
  // A creature that has lost is out, even if a long run of misses left it standing.
  const out = { a: new Set<number>(), b: new Set<number>() };
  const next = (side: 'a' | 'b') => sides[side].findIndex((c, i) => !out[side].has(i) && !isKnockedOut(c));
  let i = next('a');
  let j = next('b');
  if (i < 0 || j < 0) throw new Error('Each team needs a creature on its feet');
  const first = { a: i, b: j };
  while (i >= 0 && j >= 0) {
    const result = fight(sides.a[i], sides.b[j], random, { a: i === first.a ? helps.a : undefined, b: j === first.b ? helps.b : undefined });
    sides.a[i] = result.a;
    sides.b[j] = result.b;
    if (result.winner === 'a') {
      out.b.add(j);
      j = next('b');
    } else {
      out.a.add(i);
      i = next('a');
    }
  }
  return { winner: i >= 0 ? 'a' : 'b', a: sides.a, b: sides.b };
}
