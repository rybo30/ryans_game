import type { Creature } from './creature';

// (The EXPERIENCE_RULES settings are in config/economy.ts.)
import { EXPERIENCE_RULES } from '../config/economy';
export { EXPERIENCE_RULES };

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
