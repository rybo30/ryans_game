import { describe, expect, it } from 'vitest';
import { checkWorld } from './healthChecks';
import { electLeader, leaderScore, LEADER_RULES, moodChange, replaceLostLeaders, clampMood } from './gangLeaders';
import { isPlayer, type PersonState } from './people';
import type { FoodMarketState } from './foodMarketSimulation';
import type { GangState } from './gangSimulation';
import { tutorialWorld } from './tutorialWorld';
import { endDay, type WorldEvent, type WorldState } from './world';

function person(bank: number, attacks: number[] = []): PersonState {
  return {
    name: 'x', role: 'gang-member', bank, homeless: false, homeId: null, townId: 'town',
    traits: { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 }, notoriety: 0, jailedUntil: null,
    creatures: attacks.map((attack) => ({ speciesId: 'rhino', level: attack, attack, health: attack })),
  };
}

function shop(ownerId: string): FoodMarketState {
  return { id: `${ownerId}-shop`, ownerId } as unknown as FoodMarketState;
}

describe('a leader score', () => {
  it('adds the attack of the creatures, the money (per 100 coins), and each business', () => {
    const people = { a: person(1000, [3, 4]) };
    const markets = { s1: shop('a'), s2: shop('a'), s3: shop('b') };
    expect(leaderScore('a', people, markets)).toBe(7 + 10 + 2 * LEADER_RULES.businessPoints);
  });
});

describe('electing a leader', () => {
  it('the highest scorer leads, and a tie goes to the earlier id', () => {
    const people = { a: person(0), b: person(500), c: person(500) };
    expect(electLeader(['a', 'b', 'c'], people, {})).toBe('b');
    expect(electLeader(['c', 'b'], people, {})).toBe('b');
  });

  it('a member no longer in the world is not elected, and no one left means no leader', () => {
    expect(electLeader(['gone'], {}, {})).toBeNull();
    expect(electLeader(['gone', 'a'], { a: person(0) }, {})).toBe('a');
  });
});

describe('the members mood toward the leader', () => {
  it('rises while the gang grows in money and members, falls while it shrinks in both, and holds otherwise', () => {
    expect(moodChange({ bank: 100, members: 3 }, { bank: 200, members: 4 })).toBe(1);
    expect(moodChange({ bank: 100, members: 3 }, { bank: 50, members: 2 })).toBe(-1);
    expect(moodChange({ bank: 100, members: 3 }, { bank: 200, members: 2 })).toBe(0);
    expect(moodChange({ bank: 100, members: 3 }, { bank: 100, members: 3 })).toBe(0);
    expect(clampMood(99)).toBe(LEADER_RULES.moodLimit);
    expect(clampMood(-99)).toBe(-LEADER_RULES.moodLimit);
  });
});

describe('a leader who has left', () => {
  it('is replaced at the end of the day by the highest scorer left, with a fresh mood', () => {
    const gang = { id: 'g', name: 'G', bank: 0, memberIds: ['a', 'b'], homeId: null, lastProvided: {}, rackets: {}, leaderId: 'gone', leaderMood: -4 } as unknown as GangState;
    const people = { a: person(0), b: person(900) };
    expect(replaceLostLeaders({ g: gang }, people, {}).g).toMatchObject({ leaderId: 'b', leaderMood: 0 });
    const fine = { ...gang, leaderId: 'a', leaderMood: -4 };
    expect(replaceLostLeaders({ g: fine }, people, {}).g).toEqual(fine);
  });
});

describe('gang leaders in the world', () => {
  it('every gang with members has a leader who is one of them, and the first election is in the news', () => {
    let world: WorldState = tutorialWorld(2);
    const events: WorldEvent[] = [];
    for (let day = 0; day < 40; day++) {
      const ended = endDay(world);
      events.push(...ended.events);
      world = ended.world;
      expect(checkWorld(world)).toEqual([]);
    }
    for (const gang of Object.values(world.gangs)) {
      expect(gang.leaderId ?? null).not.toBeNull();
      expect(gang.memberIds).toContain(gang.leaderId);
    }
    expect(events.some((e) => e.type === 'gang-leader' && e.reason === 'elected')).toBe(true);
  }, 120_000);

  it('a gang whose members have overthrown their leader kills them, and elects another', () => {
    let world: WorldState = tutorialWorld(2);
    world = endDay(world).world;
    const gangId = Object.keys(world.gangs).find((id) => world.gangs[id].memberIds.length > 1 && world.gangs[id].memberIds.every((m) => !world.people[m].jailedUntil));
    expect(gangId).toBeDefined();
    const gang = world.gangs[gangId!];
    const leader = gang.memberIds.find((m) => !isPlayer(m)) ?? gang.memberIds[0];
    const hated = { ...world, gangs: { ...world.gangs, [gangId!]: { ...gang, leaderId: leader, leaderMood: -LEADER_RULES.moodLimit } } };
    const ended = endDay(hated);
    const killed = ended.events.find((e) => e.type === 'killed' && e.ownerId === leader);
    expect(killed).toMatchObject({ overthrown: true, gangId });
    const after = ended.world.gangs[gangId!];
    if (after) {
      expect(after.memberIds).not.toContain(leader);
      expect(after.leaderId).not.toBe(leader);
    }
  }, 120_000);
});
