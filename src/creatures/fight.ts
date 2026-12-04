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

/** Two creatures fight; neither may be knocked out to begin with. `random` works like Math.random. */
export function fight(a: Creature, b: Creature, random: () => number): FightResult {
  if (isKnockedOut(a) || isKnockedOut(b)) throw new Error('A knocked-out creature cannot fight');
  const sides = { a, b };
  const dealt = { a: 0, b: 0 };
  let turn: 'a' | 'b' = random() < 0.5 ? 'a' : 'b';
  for (let round = 0; round < MAX_ROUNDS * 2; round++) {
    const other = turn === 'a' ? 'b' : 'a';
    const result = useMove(sides[turn], chooseWildMove(sides[turn], random), sides[other], random);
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
