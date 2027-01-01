import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { chooseWildMove, describeEvent, flee, foesStanding, MAX_TEAM, mustSwitch, offerFood, startBattle, switchCreature, takeTurn, type BattleState } from './battle';
import { isKnockedOut } from '../creatures/creature';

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
    // 60% of 5 = 3, super effective x1.5 = 4.5, rounded up to Dragon's 5 health.
    expect(events).toEqual([
      { kind: 'attack', side: 'player', moveId: 'bubble-bazooka', hit: true, damage: 5, effectivenessPercent: 150 },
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
    // Level 4 with 3 health: well under 50% for scraps. Roll 0.5 refuses; wild picks Turf Stomp (last move) and hits.
    const state = startBattle(creature('dragon', 5, 5), creature('rhino', 4, 3));
    const { state: after, events } = offerFood(state, 'scraps', rolls(0.5, 0.9999, HIT));
    expect(events).toEqual([
      { kind: 'food', food: 'scraps', ate: false },
      { kind: 'attack', side: 'wild', moveId: 'turf-stomp', hit: true, damage: 2, effectivenessPercent: 75 },
    ]);
    expect(after.outcome).toBe('ongoing');
    expect(after.player.health).toBe(3);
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

  it('a level 5 creature facing a level 50 one eats at once, and nobody is hurt', () => {
    const state = startBattle(creature('dragon', 50, 50), creature('rhino', 5, 5));
    const { state: after, events } = offerFood(state, 'scraps', rolls(0.9999));
    expect(after.outcome).toBe('recruited');
    expect(after.wild.health).toBe(5);
    expect(after.player.health).toBe(50);
    expect(describeEvent(events[0], after)[1]).toBe('Wild Rhino took one look at your Dragon... and ate every bite!');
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

describe('switching creatures', () => {
  const lead = creature('dragon', 10, 10);
  const second = creature('sharky', 8, 8);
  const party = [lead, second];

  it('starts with the lead creature fighting, and the whole party kept', () => {
    const state = startBattle(lead, creature('rhino', 5, 5), party);
    expect(state.active).toBe(0);
    expect(state.party).toHaveLength(2);
  });

  it('sending out a creature still standing costs the turn: the wild creature attacks the new one', () => {
    const state = startBattle(lead, creature('rhino', 10, 10), party);
    const { state: after, events } = switchCreature(state, 1, rolls(0, MISS));
    expect(events[0]).toEqual({ kind: 'switch', from: 'Dragon', to: 'Sharky' });
    expect(events.some((e) => e.kind === 'attack' && e.side === 'wild')).toBe(true);
    expect(after.active).toBe(1);
    expect(after.player.speciesId).toBe('sharky');
    expect(after.party[1]).toBe(after.player);
  });

  it('after a knockout, the next creature comes in for free: the wild creature does not attack', () => {
    const knocked = { ...lead, health: 0 };
    const state: BattleState = { ...startBattle(lead, creature('rhino', 10, 10), party), player: knocked, party: [knocked, second] };
    expect(mustSwitch(state)).toBe(true);
    const { state: after, events } = switchCreature(state, 1, rolls(0));
    expect(events).toEqual([{ kind: 'switch', from: 'Dragon', to: 'Sharky' }]);
    expect(after.outcome).toBe('ongoing');
    expect(mustSwitch(after)).toBe(false);
  });

  it('a knockout with another creature standing does not end the fight', () => {
    // The player misses; the wild creature's strong attack lands and knocks the lead out.
    const weak = { ...lead, health: 1 };
    const { state } = takeTurn(startBattle(weak, creature('rhino', 50, 50), [weak, second]), 'fire-slice', rolls(MISS, 0, HIT));
    expect(isKnockedOut(state.player)).toBe(true);
    expect(state.outcome).toBe('ongoing');
    expect(mustSwitch(state)).toBe(true);
  });

  it('a knockout with no other creature standing loses the fight', () => {
    const weak = { ...lead, health: 1 };
    const { state } = takeTurn(startBattle(weak, creature('rhino', 50, 50)), 'fire-slice', rolls(MISS, 0, HIT));
    expect(state.outcome).toBe('lost');
  });

  it('cannot send out a creature that is knocked out, or the one already fighting', () => {
    const state = startBattle(lead, creature('rhino', 10, 10), [lead, { ...second, health: 0 }]);
    expect(() => switchCreature(state, 1, rolls(0))).toThrow();
    expect(() => switchCreature(state, 0, rolls(0))).toThrow();
  });

  it('keeps the health of each creature in the party as the fight goes on', () => {
    const state = startBattle(lead, creature('rhino', 10, 10), party);
    const { state: hit } = takeTurn(state, 'fire-slice', rolls(HIT, 0, MISS));
    expect(hit.party[0].health).toBe(hit.player.health);
    expect(hit.party[1].health).toBe(second.health);
  });
});

describe("a trainer's team", () => {
  // A strong dragon against weak foes: every hit knocks one out.
  const strong = () => creature('dragon', 20, 30);
  const weak = (species = 'rhino') => creature(species, 2, 1);

  it('sends out the next creature when one is knocked out, and the newcomer does not attack as it comes in', () => {
    const team = [weak('rhino'), weak('dragon')];
    const state = startBattle(strong(), team[0], undefined, undefined, team);
    expect(foesStanding(state)).toBe(2);
    const { state: after, events } = takeTurn(state, 'fire-slice', rolls(HIT));
    expect(after.outcome).toBe('ongoing');
    expect(events.map((e) => e.kind)).toEqual(['attack', 'knockout', 'send-out']);
    expect(events.at(-1)).toEqual({ kind: 'send-out', speciesId: 'dragon' });
    expect(after.wild).toEqual(team[1]);
    expect(after.foeActive).toBe(1);
    expect(isKnockedOut(after.foes[0])).toBe(true);
    expect(after.player.health).toBe(20);
    expect(foesStanding(after)).toBe(1);
  });

  it('is won only when every creature in the team is down', () => {
    const team = [weak(), weak(), weak()];
    let state = startBattle(strong(), team[0], undefined, undefined, team);
    for (let i = 0; i < 2; i++) state = takeTurn(state, 'fire-slice', rolls(HIT, 0, MISS)).state;
    expect(state.outcome).toBe('ongoing');
    state = takeTurn(state, 'fire-slice', rolls(HIT)).state;
    expect(state.outcome).toBe('won');
    expect(state.foes.every(isKnockedOut)).toBe(true);
  });

  it('keeps the team in step with the creature fighting as it takes damage', () => {
    const team = [creature('rhino', 30, 1), weak()];
    const state = startBattle(creature('dragon', 10, 10), team[0], undefined, undefined, team);
    const after = takeTurn(state, 'fire-slice', rolls(HIT, 0, MISS)).state;
    expect(after.foes[0]).toEqual(after.wild);
    expect(after.wild.health).toBeLessThan(30);
  });

  it('a wild creature is a team of one', () => {
    const state = startBattle(strong(), weak());
    expect(state.foes).toEqual([state.wild]);
    expect(takeTurn(state, 'fire-slice', rolls(HIT)).state.outcome).toBe('won');
  });

  it('allows at most six', () => {
    const team = Array.from({ length: MAX_TEAM + 1 }, () => weak());
    expect(() => startBattle(strong(), team[0], undefined, undefined, team)).toThrow();
  });

  it("names the creature sent out, as the trainer's", () => {
    const state = startBattle(strong(), weak());
    expect(describeEvent({ kind: 'send-out', speciesId: 'rhino' }, state, true)[0]).toMatch(/^They send out /);
  });
});
