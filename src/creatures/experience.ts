import type { Creature } from './creature';

/**
 * How creatures grow (the user, 2026-12-03, "start simple"): the winner of
 * a fight gets 30% of the damage it did to the loser's health as
 * experience, and going from level L to L + 1 takes L experience. Two level
 * 50 creatures: the winner did 50 damage, gets 15, and needs 50 to reach
 * 51. Levels run from 1 to 99. A level is also a point of max health, so a
 * creature that levels up gains that point of health too, and a point of
 * attack (the user, 2026-12-03: attack goes up by 1 with each level, so the
 * two keep pace; something more dynamic can come later).
 */
export const EXPERIENCE_RULES = {
  /** The share of the damage done that the winner gets as experience, in percent. */
  sharePercent: 30,
  /** No creature goes above this level. */
  maxLevel: 99,
} as const;

/** The experience a winner gets for doing this much damage to the loser's health (rounded to a whole point). */
export function experienceFor(damageDone: number): number {
  return Math.round((Math.max(0, damageDone) * EXPERIENCE_RULES.sharePercent) / 100);
}

/** Experience needed to go from this level to the next. */
export function experienceToLevel(level: number): number {
  return level;
}

/** A creature after gaining experience: it levels up as often as the experience covers, up to the most there is. */
export function gainExperience(creature: Creature, amount: number): { creature: Creature; gained: number; levelsGained: number } {
  let { level, health, attack } = creature;
  let exp = (creature.exp ?? 0) + Math.max(0, amount);
  while (level < EXPERIENCE_RULES.maxLevel && exp >= experienceToLevel(level)) {
    exp -= experienceToLevel(level);
    level++;
    health++;
    attack++;
  }
  // At the top, there's nothing more to learn.
  if (level >= EXPERIENCE_RULES.maxLevel) exp = 0;
  return { creature: { ...creature, level, health, attack, exp }, gained: Math.max(0, amount), levelsGained: level - creature.level };
}
