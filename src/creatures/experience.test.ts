import { describe, expect, it } from 'vitest';
import type { Creature } from './creature';
import { EXPERIENCE_RULES, experienceFor, experienceToLevel, gainExperience } from './experience';

const dragon = (level: number, exp = 0, health = level): Creature => ({ speciesId: 'dragon', level, attack: 5, health, exp });

describe('experience', () => {
  it("the user's example: a level 50 beats a level 50 for 15, and needs 50 to reach 51", () => {
    expect(experienceFor(50)).toBe(15);
    expect(experienceToLevel(50)).toBe(50);
  });

  it('gives 30% of the damage, rounded to whole points', () => {
    expect(experienceFor(4)).toBe(1);
    expect(experienceFor(5)).toBe(2);
    expect(experienceFor(0)).toBe(0);
    expect(experienceFor(-3)).toBe(0);
  });

  it('builds up below the next level', () => {
    const { creature, levelsGained } = gainExperience(dragon(5, 2), 2);
    expect(levelsGained).toBe(0);
    expect(creature).toMatchObject({ level: 5, exp: 4, health: 5 });
  });

  it('levels up, carrying over what is left, and gains a point of health and of attack with each level', () => {
    const { creature, levelsGained } = gainExperience(dragon(5, 4, 3), 8);
    // 12 experience: 5 to reach 6, 6 to reach 7, 1 left over.
    expect(levelsGained).toBe(2);
    expect(creature).toMatchObject({ level: 7, exp: 1, health: 5, attack: 7 });
  });

  it('counts a creature with no experience recorded as having none', () => {
    const { creature } = gainExperience({ speciesId: 'rhino', level: 4, attack: 5, health: 4 }, 3);
    expect(creature.exp).toBe(3);
  });

  it(`never goes above level ${EXPERIENCE_RULES.maxLevel}`, () => {
    const { creature } = gainExperience(dragon(98, 90), 1000);
    expect(creature.level).toBe(EXPERIENCE_RULES.maxLevel);
    expect(creature.exp).toBe(0);
  });
});
