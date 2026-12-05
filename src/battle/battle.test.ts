import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { chooseWildMove, describeEvent, flee, offerFood, startBattle, takeTurn, type BattleState } from './battle';

function creature(speciesId: string, level: number, attack: number, health = level): Creature {
  return { speciesId, level, attack, health };
}

/** Returns the given rolls in order, then repeats the last one. */
function rolls(...values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

const HIT = 0;
const MISS = 0.99;

describe('startBattle', () => {
  it('starts an ongoing battle', () => {
    const state = startBattle(creature('dragon', 5, 5), creature('rhino', 4, 3));
    expect(state.outcome).toBe('ongoing');
  });

  it("won't start with a knocked-out creature", () => {
    expect(() => startBattle(creature('dragon', 5, 5, 0), creature('rhino', 4, 3))).toThrow();
  });
});

describe('takeTurn', () => {
  it('the player attacks first, then the wild creature answers', () => {
    const state = startBattle(creature('dragon', 10, 10), creature('dragon', 10, 10));
    // Player Fire Slice hits (6 dmg: 55% of 10 is 5.5, rounded up); wild picks its first move (Baby Nuke, 80% accurate) and misses.
    const { state: after, events } = takeTurn(state, 'fire-slice', rolls(HIT, 0, MISS));
    expect(events).toEqual([
      { kind: 'attack', side: 'player', moveId: 'fire-slice', hit: true, damage: 6, effectivenessPercent: 100 },
      { kind: 'attack', side: 'wild', moveId: 'baby-nuke', hit: false, damage: 0, effectivenessPercent: 100 },
    ]);
    expect(after.wild.health).toBe(4);
    expect(after.player.health).toBe(10);
    expect(after.outcome).toBe('ongoing');
  });

  it('is won when the wild creature is knocked out, and it does not attack back', () => {
    const state = startBattle(creature('sharky', 5, 5), creature('dragon', 5, 5));
    const { state: after, events } = takeTurn(state, 'bubble-bazooka', rolls(HIT));
    // 60% of 5 = 3, super effective x2 = 6, more than Dragon's 5 health.
    expect(events).toEqual([
      { kind: 'attack', side: 'player', moveId: 'bubble-bazooka', hit: true, damage: 6, effectivenessPercent: 200 },
      { kind: 'knockout', side: 'wild' },
    ]);
    expect(after.wild.health).toBe(0);
    expect(after.outcome).toBe('won');
  });

  it('is lost when the player creature is knocked out', () => {
    const state = startBattle(creature('dragon', 5, 5, 1), creature('sharky', 5, 5));
    // Player's Baby Nuke (80% accurate) misses; wild uses Sudz (last move) and hits.
    const { state: after, events } = takeTurn(state, 'baby-nuke', rolls(MISS, 0.99, HIT));
    expect(events.at(-1)).toEqual({ kind: 'knockout', side: 'player' });
    expect(after.player.health).toBe(0);
    expect(after.outcome).toBe('lost');
  });

  it("refuses moves once the battle is over", () => {
    const over: BattleState = { ...startBattle(creature('dragon', 5, 5), creature('rhino', 5, 5)), outcome: 'won' };
    expect(() => takeTurn(over, 'fire-slice')).toThrow();
  });
});

describe('flee', () => {
  it('ends the battle without changing health', () => {
    const state = startBattle(creature('dragon', 5, 5, 3), creature('rhino', 5, 5));
    const { state: after, events } = flee(state);
    expect(after.outcome).toBe('fled');
    expect(after.player.health).toBe(3);
    expect(events).toEqual([{ kind: 'fled' }]);
  });
});

describe('offerFood', () => {
  it('recruits the wild creature when it eats, ending the battle with no attack', () => {
    // Below 3 health: always eats.
    const state = startBattle(creature('dragon', 5, 5, 4), creature('rhino', 4, 3, 2));
    const { state: after, events } = offerFood(state, 'scraps', rolls(0.9999));
    expect(events).toEqual([{ kind: 'food', food: 'scraps', ate: true }]);
    expect(after.outcome).toBe('recruited');
    expect(after.player.health).toBe(4);
  });

  it('lets the wild creature attack when it refuses', () => {
    // Full health: 10% chance. Roll 0.5 refuses; wild picks Turf Stomp (last move) and hits.
    const state = startBattle(creature('dragon', 5, 5), creature('rhino', 4, 3));
    const { state: after, events } = offerFood(state, 'scraps', rolls(0.5, 0.9999, HIT));
    expect(events).toEqual([
      { kind: 'food', food: 'scraps', ate: false },
      { kind: 'attack', side: 'wild', moveId: 'turf-stomp', hit: true, damage: 1, effectivenessPercent: 50 },
    ]);
    expect(after.outcome).toBe('ongoing');
    expect(after.player.health).toBe(4);
  });

  it('can lose the battle if the refused creature knocks you out', () => {
    const state = startBattle(creature('dragon', 5, 5, 1), creature('sharky', 4, 3));
    const { state: after } = offerFood(state, 'scraps', rolls(0.5, 0.9999, HIT));
    expect(after.outcome).toBe('lost');
  });

  it('uses the food it is given: earth food on a full-health rhino is 20%, not 5%', () => {
    const state = startBattle(creature('dragon', 5, 5), creature('rhino', 4, 4));
    expect(offerFood(state, 'earth-food', rolls(0.19)).state.outcome).toBe('recruited');
    expect(offerFood(state, 'scraps', rolls(0.19, 0.9999, HIT)).state.outcome).toBe('ongoing');
  });

  it('describes the food that was put out', () => {
    const state = startBattle(creature('dragon', 5, 5), creature('rhino', 4, 4));
    expect(describeEvent({ kind: 'food', food: 'earth-food', ate: false }, state)[0]).toBe('You put out some earth food.');
  });

  it("refuses once the battle is over", () => {
    const over: BattleState = { ...startBattle(creature('dragon', 5, 5), creature('rhino', 5, 5)), outcome: 'fled' };
    expect(() => offerFood(over)).toThrow();
  });
});

describe('chooseWildMove', () => {
  it('can pick each of the creature’s moves', () => {
    const rhino = creature('rhino', 5, 5);
    expect(chooseWildMove(rhino, () => 0)).toBe('earthquake');
    expect(chooseWildMove(rhino, () => 0.3)).toBe('horn-charge');
    expect(chooseWildMove(rhino, () => 0.6)).toBe('pebble-barrage');
    expect(chooseWildMove(rhino, () => 0.9999)).toBe('turf-stomp');
  });
});

describe('describeEvent', () => {
  const state = startBattle(creature('sharky', 5, 5), creature('rhino', 5, 5));

  it('describes a normal hit', () => {
    expect(
      describeEvent({ kind: 'attack', side: 'wild', moveId: 'turf-stomp', hit: true, damage: 1, effectivenessPercent: 100 }, state),
    ).toEqual(['Wild Rhino used Turf Stomp!', 'Sharky took 1 damage.']);
  });

  it('mentions super and weak effectiveness', () => {
    expect(
      describeEvent({ kind: 'attack', side: 'wild', moveId: 'horn-charge', hit: true, damage: 6, effectivenessPercent: 200 }, state),
    ).toContain("It's super effective!");
    expect(
      describeEvent({ kind: 'attack', side: 'player', moveId: 'sudz', hit: true, damage: 1, effectivenessPercent: 50 }, state),
    ).toContain("It's not very effective...");
  });

  it('describes a miss', () => {
    expect(
      describeEvent({ kind: 'attack', side: 'player', moveId: 'tsunami', hit: false, damage: 0, effectivenessPercent: 50 }, state),
    ).toEqual(['Sharky used Tsunami!', 'It missed!']);
  });

  it('describes food being eaten or refused', () => {
    expect(describeEvent({ kind: 'food', food: 'scraps', ate: true }, state)).toContain('Wild Rhino joined your party!');
    expect(describeEvent({ kind: 'food', food: 'scraps', ate: false }, state)).toContain('Wild Rhino turned its nose up at it!');
  });

  it('describes knockouts and fleeing', () => {
    expect(describeEvent({ kind: 'knockout', side: 'wild' }, state)).toEqual(['Wild Rhino was knocked out!']);
    expect(describeEvent({ kind: 'fled' }, state)).toEqual(['You got away safely.']);
  });
});
