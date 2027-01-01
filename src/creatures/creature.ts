import { getSpecies, type CreatureSpecies } from './creatures';
import { AIR_EVASION_POINTS, GLOW_PERCENT, typeEffectivenessPercent, type ElementType } from './elements';
import { getMove, type MoveDefinition } from './moves';

/**
 * One individual creature, such as the player's Dragon. Contains no Phaser
 * code so it can later be shared with the world simulation and a server.
 */
export interface Creature {
  speciesId: string;
  /** Also the creature's max health. */
  level: number;
  /** How much damage the creature can do with a 100% move. */
  attack: number;
  /** Current health, from 0 (knocked out) up to `level`. */
  health: number;
  /** Experience towards the next level, below `level` (see experience.ts). Missing means none. */
  exp?: number;
  /** Bouts lost in a row in the pits (2026-12-08). Missing means none. Too many, and the owner lets it go back to the wild. */
  defeats?: number;
  /** The moves it knows, when they differ from its species' starting moves (black-market items can teach or make it forget one). Missing means the species' moves. */
  moves?: string[];
  /**
   * A fixed chance, as a percentage, that it eats any food put out,
   * however hurt it is (the Blue Lagoon's guardian, 2026-12-20). Missing
   * means the usual rules (recruit.ts). Never kept on a creature that joins.
   */
  catchPercent?: number;
  /** A hybrid's glow is lit (see GLOW_PERCENT). Only the Council's five have one, so it's never saved. */
  glow?: boolean;
}

/** A creature knows at most this many moves at once. */
export const MAX_MOVES = 4;

/** The moves a creature knows right now. */
export function movesOf(creature: Creature): readonly string[] {
  return creature.moves ?? getSpecies(creature.speciesId).moveIds;
}

/**
 * The creature with its moves replaced. Each move must exist and appear once, and there must be 1 to MAX_MOVES of them.
 * A list matching the species' own moves is dropped, so an unchanged creature saves without one.
 */
export function withMoves(creature: Creature, moves: readonly string[]): Creature {
  if (moves.length < 1 || moves.length > MAX_MOVES) throw new Error(`A creature knows 1 to ${MAX_MOVES} moves`);
  if (new Set(moves).size !== moves.length) throw new Error("A creature can't know the same move twice");
  for (const id of moves) getMove(id);
  const { moveIds } = getSpecies(creature.speciesId);
  const same = moves.length === moveIds.length && moves.every((m, i) => m === moveIds[i]);
  const { moves: _previous, ...rest } = creature;
  return same ? rest : { ...rest, moves: [...moves] };
}

/** A fresh creature of the given kind, at full health. */
export function createCreature(species: CreatureSpecies): Creature {
  return {
    speciesId: species.id,
    level: species.startingLevel,
    attack: species.startingAttack,
    health: species.startingLevel,
  };
}

export function isKnockedOut(creature: Creature): boolean {
  return creature.health <= 0;
}

/** How much of a move's damage lands on this creature, as a percentage: its glow, or its type. A hybrid has two types, so nothing is strong or weak against it. */
export function effectivenessOn(move: MoveDefinition, defender: Creature, minEffectivenessPercent = 0, maxEffectivenessPercent = Infinity): number {
  if (defender.glow) return GLOW_PERCENT;
  const { type, secondType } = getSpecies(defender.speciesId);
  return Math.min(maxEffectivenessPercent, Math.max(secondType ? 100 : typeEffectivenessPercent(move.type, type), minEffectivenessPercent));
}

/** The creature after being hit by this move: a gust blows its glow out for good. */
function glowAfter(move: MoveDefinition, creature: Creature): Creature {
  if (!creature.glow || move.type !== 'air') return creature;
  const { glow: _out, ...rest } = creature;
  return rest;
}

/**
 * How much damage a move does if it hits: the move's damage percentage of
 * the attacker's attack skill, adjusted for type matchup, rounded up.
 *
 * Example: attack 10 using Flamethrower (60%) on a neutral target = 6.
 * The same move on an Earth creature (super effective, 150%) = 9.
 */
export function moveDamage(attacker: Creature, move: MoveDefinition, defender: Creature, options: MoveOptions = {}): number {
  const effectiveness = effectivenessOn(move, defender, options.minEffectivenessPercent, options.maxEffectivenessPercent);
  // All whole numbers until the single division, so rounding is exact.
  return Math.ceil((attacker.attack * move.damagePercent * effectiveness * (100 + (options.strongerPercent ?? 0))) / 1_000_000);
}

/** What changes one move: black-market effects (battle.ts), and battle helps (helps.ts). */
export interface MoveOptions {
  /** Never misses: it doesn't roll for the hit. */
  sure?: boolean;
  /** Damage is at least this type effectiveness, in percent (150 = super effective). */
  minEffectivenessPercent?: number;
  /** Damage is at most this type effectiveness, in percent (100: never super effective). */
  maxEffectivenessPercent?: number;
  /** It does this much more damage, in percent. */
  strongerPercent?: number;
  /** The defender dodges this share of the attacks that would have hit, in percent (even sure ones). */
  dodgePercent?: number;
  /** The defender can't be hurt by it. */
  blocked?: boolean;
}

export interface MoveResult {
  hit: boolean;
  /** Damage dealt; 0 on a miss. */
  damage: number;
  /** The defender after the move. */
  defender: Creature;
}

/** How likely a move is to hit, as a percentage: its accuracy, less Air's evasion if the defender is Air (see elements.ts). */
export function hitChancePercent(accuracyPercent: number, defenderType: ElementType): number {
  const evasion = defenderType === 'air' ? AIR_EVASION_POINTS : 0;
  return Math.max(0, accuracyPercent - evasion);
}

/**
 * Has `attacker` use one of its moves on `defender`.
 *
 * `random` returns a number from 0 (inclusive) to 1 (exclusive), like
 * Math.random. It's passed in so tests and, later, the seeded world
 * simulation can control the outcome.
 */
export function useMove(
  attacker: Creature,
  moveId: string,
  defender: Creature,
  random: () => number = Math.random,
  options: MoveOptions = {},
): MoveResult {
  if (!movesOf(attacker).includes(moveId)) {
    throw new Error(`${attacker.speciesId} doesn't know ${moveId}`);
  }
  const move = getMove(moveId);
  const aimed = options.sure || random() * 100 < hitChancePercent(move.accuracyPercent, getSpecies(defender.speciesId).type);
  const hit = aimed && !(options.dodgePercent && random() * 100 < options.dodgePercent);
  if (!hit) return { hit, damage: 0, defender };

  const damage = options.blocked ? 0 : moveDamage(attacker, move, defender, options);
  return {
    hit,
    damage,
    defender: { ...glowAfter(move, defender), health: Math.max(0, defender.health - damage) },
  };
}

/** The creature's move that also works out in the world, if it has one. */
export function outsideBattleMove(creature: Creature): MoveDefinition | null {
  const move = movesOf(creature).map(getMove).find((m) => m.usableOutsideBattle);
  return move ?? null;
}
