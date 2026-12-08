import { getSpecies, type CreatureSpecies } from './creatures';
import { AIR_EVASION_POINTS, typeEffectivenessPercent, type ElementType } from './elements';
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

/**
 * How much damage a move does if it hits: the move's damage percentage of
 * the attacker's attack skill, adjusted for type matchup, rounded up.
 *
 * Example: attack 10 using Flamethrower (60%) on a neutral target = 6.
 * The same move on an Earth creature (super effective, 200%) = 12.
 */
export function moveDamage(attacker: Creature, move: MoveDefinition, defender: Creature, minEffectivenessPercent = 0): number {
  const defenderType = getSpecies(defender.speciesId).type;
  const effectiveness = Math.max(typeEffectivenessPercent(move.type, defenderType), minEffectivenessPercent);
  // All whole numbers until the single division, so rounding is exact.
  return Math.ceil((attacker.attack * move.damagePercent * effectiveness) / 10_000);
}

/** Boosts for one move (black-market effects, see battle.ts). */
export interface MoveOptions {
  /** Never misses: it doesn't roll for the hit. */
  sure?: boolean;
  /** Damage is at least this type effectiveness, in percent (200 = super effective). */
  minEffectivenessPercent?: number;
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
  if (!getSpecies(attacker.speciesId).moveIds.includes(moveId)) {
    throw new Error(`${attacker.speciesId} doesn't know ${moveId}`);
  }
  const move = getMove(moveId);
  const hit = options.sure || random() * 100 < hitChancePercent(move.accuracyPercent, getSpecies(defender.speciesId).type);
  if (!hit) return { hit, damage: 0, defender };

  const damage = moveDamage(attacker, move, defender, options.minEffectivenessPercent);
  return {
    hit,
    damage,
    defender: { ...defender, health: Math.max(0, defender.health - damage) },
  };
}

/** The creature's move that also works out in the world, if it has one. */
export function outsideBattleMove(creature: Creature): MoveDefinition | null {
  const move = getSpecies(creature.speciesId).moveIds.map(getMove).find((m) => m.usableOutsideBattle);
  return move ?? null;
}
