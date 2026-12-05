import { describe, expect, it } from 'vitest';
import { createCreature, hitChancePercent, isKnockedOut, moveDamage, outsideBattleMove, useMove, type Creature } from './creature';
import { getSpecies } from './creatures';
import { AIR_EVASION_POINTS, typeEffectivenessPercent } from './elements';
import { getMove } from './moves';

function creature(speciesId: string, level: number, attack: number): Creature {
  return { speciesId, level, attack, health: level };
}

const ALWAYS_HIT = () => 0;
const ALWAYS_MISS = () => 0.9999;

describe('type matchups', () => {
  it('water beats fire, fire beats earth, earth beats water', () => {
    expect(typeEffectivenessPercent('water', 'fire')).toBe(200);
    expect(typeEffectivenessPercent('fire', 'earth')).toBe(200);
    expect(typeEffectivenessPercent('earth', 'water')).toBe(200);
  });

  it('the reverse matchups are weak', () => {
    expect(typeEffectivenessPercent('fire', 'water')).toBe(50);
    expect(typeEffectivenessPercent('earth', 'fire')).toBe(50);
    expect(typeEffectivenessPercent('water', 'earth')).toBe(50);
  });

  it('same type and air are neutral', () => {
    expect(typeEffectivenessPercent('fire', 'fire')).toBe(100);
    expect(typeEffectivenessPercent('air', 'fire')).toBe(100);
    expect(typeEffectivenessPercent('water', 'air')).toBe(100);
  });
});

describe('createCreature', () => {
  it('starts at full health with the species stats', () => {
    const dragon = createCreature(getSpecies('dragon'));
    expect(dragon).toEqual({ speciesId: 'dragon', level: 5, attack: 5, health: 5 });
    expect(isKnockedOut(dragon)).toBe(false);
  });
});

describe('moveDamage', () => {
  it('is the move percentage of attack, rounded up', () => {
    const dragon = creature('dragon', 10, 10);
    const target = creature('dragon', 10, 10); // same type: neutral
    expect(moveDamage(dragon, getMove('baby-nuke'), target)).toBe(10);
    expect(moveDamage(dragon, getMove('flamethrower'), target)).toBe(6);
    expect(moveDamage(dragon, getMove('fire-slice'), target)).toBe(5);
    expect(moveDamage(dragon, getMove('flare-gun'), target)).toBe(2);
  });

  it('rounds partial damage up', () => {
    const dragon = creature('dragon', 7, 7);
    const target = creature('dragon', 7, 7);
    expect(moveDamage(dragon, getMove('flamethrower'), target)).toBe(5); // 4.2
    expect(moveDamage(dragon, getMove('flare-gun'), target)).toBe(2); // 1.4
  });

  it('doubles on a super effective hit and halves on a weak one', () => {
    const sharky = creature('sharky', 10, 10);
    const dragon = creature('dragon', 10, 10);
    const rhino = creature('rhino', 10, 10);
    expect(moveDamage(sharky, getMove('water-blast'), dragon)).toBe(12); // 6 x 2
    expect(moveDamage(sharky, getMove('water-blast'), rhino)).toBe(3); // 6 / 2
  });

  it('always does at least 1 damage', () => {
    const weak = creature('sharky', 1, 1);
    expect(moveDamage(weak, getMove('sudz'), creature('rhino', 5, 5))).toBe(1); // 0.1
  });
});

describe('useMove', () => {
  it('a 100% move from attack 10 knocks out a level 10 creature', () => {
    const result = useMove(creature('dragon', 10, 10), 'baby-nuke', creature('dragon', 10, 10), ALWAYS_HIT);
    expect(result.hit).toBe(true);
    expect(result.damage).toBe(10);
    expect(isKnockedOut(result.defender)).toBe(true);
  });

  it("doesn't knock out a higher-level creature", () => {
    const result = useMove(creature('dragon', 10, 10), 'baby-nuke', creature('dragon', 12, 10), ALWAYS_HIT);
    expect(result.defender.health).toBe(2);
  });

  it('does nothing on a miss', () => {
    const target = creature('dragon', 10, 10);
    const result = useMove(creature('dragon', 10, 10), 'baby-nuke', target, ALWAYS_MISS);
    expect(result).toEqual({ hit: false, damage: 0, defender: target });
  });

  it('hits based on accuracy', () => {
    const a = creature('dragon', 10, 10);
    // Baby Nuke is 50% accurate: rolls below 0.5 hit, 0.5 and above miss.
    expect(useMove(a, 'baby-nuke', a, () => 0.49).hit).toBe(true);
    expect(useMove(a, 'baby-nuke', a, () => 0.5).hit).toBe(false);
  });

  it("never takes health below zero", () => {
    const result = useMove(creature('sharky', 10, 10), 'tsunami', creature('dragon', 3, 3), ALWAYS_HIT);
    expect(result.defender.health).toBe(0);
  });

  it("doesn't change the original creature", () => {
    const target = creature('dragon', 10, 10);
    useMove(creature('dragon', 10, 10), 'flare-gun', target, ALWAYS_HIT);
    expect(target.health).toBe(10);
  });

  it("refuses a move the creature doesn't know", () => {
    expect(() => useMove(creature('dragon', 5, 5), 'tsunami', creature('rhino', 5, 5))).toThrow();
  });
});

describe('outsideBattleMove', () => {
  it("is each starter's big move", () => {
    expect(outsideBattleMove(creature('dragon', 5, 5))?.id).toBe('baby-nuke');
    expect(outsideBattleMove(creature('sharky', 5, 5))?.id).toBe('tsunami');
    expect(outsideBattleMove(creature('rhino', 5, 5))?.id).toBe('earthquake');
  });
});

describe('hitChancePercent (Air evasion)', () => {
  it('leaves accuracy alone against other elements', () => {
    expect(hitChancePercent(75, 'fire')).toBe(75);
    expect(hitChancePercent(75, 'earth')).toBe(75);
  });

  it('takes Air evasion off against an Air creature, and never below zero', () => {
    expect(hitChancePercent(75, 'air')).toBe(75 - AIR_EVASION_POINTS);
    expect(hitChancePercent(5, 'air')).toBe(0);
  });
});
