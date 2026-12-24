import { ballotFor, preferencesOf } from './platforms';
import { DEFAULT_POLICIES } from './councilSimulation';
import type { PersonState } from './people';
import { describe, expect, it } from 'vitest';
import {
  applyFairWages,
  applyInteractions,
  changePair,
  goodwillOf,
  priceForTownsfolk,
  salePrice,
  acceptanceBoost,
  voteGapAdjustment,
  interactionOf,
  loveScale,
  pairKey,
  pruneGone,
  RELATIONSHIP_RULES,
  scoreBetween,
  type Relationships,
} from './relationships';
import { WORK_RULES } from './workSimulation';
import { tutorialWorld } from './tutorialWorld';
import { endDay, type WorldEvent, type WorldState } from './world';

describe('the store', () => {
  it('a pair has one key whatever order the ids come in', () => {
    expect(pairKey('ann', 'bob')).toBe(pairKey('bob', 'ann'));
    expect(scoreBetween({ [pairKey('ann', 'bob')]: 30 }, 'bob', 'ann')).toBe(30);
    expect(scoreBetween({}, 'ann', 'bob')).toBe(0);
  });

  it('a change keeps the score in range, and a pair back at zero is removed', () => {
    expect(changePair({}, 'ann', 'bob', 500)[pairKey('ann', 'bob')]).toBe(RELATIONSHIP_RULES.max);
    expect(changePair({}, 'ann', 'bob', -500)[pairKey('ann', 'bob')]).toBe(RELATIONSHIP_RULES.min);
    const rel: Relationships = { [pairKey('ann', 'bob')]: 10 };
    expect(changePair(rel, 'bob', 'ann', -10)).toEqual({});
    expect(changePair(rel, 'ann', 'ann', 5)).toEqual(rel);
  });
});

describe('the Love Scale', () => {
  it('runs from 0 at hate to 10 at love, with 5 at neutral', () => {
    expect(loveScale(-100)).toBe(0);
    expect(loveScale(0)).toBe(5);
    expect(loveScale(100)).toBe(10);
    expect(loveScale(-999)).toBe(0);
    expect(loveScale(999)).toBe(10);
  });
});

describe('the five interactions', () => {
  it('a firing sours the worker on the employer, and a pay cut less so', () => {
    const fired = { type: 'job', day: 1, marketId: 'm', ownerId: 'boss', workerId: 'ann', change: 'fired', wage: 6 } as WorldEvent;
    expect(interactionOf(fired)).toEqual({ a: 'ann', b: 'boss', delta: RELATIONSHIP_RULES.fired });
    const cut = { ...fired, change: 'pay-cut' } as WorldEvent;
    expect(interactionOf(cut)?.delta).toBe(RELATIONSHIP_RULES.payCut);
    const quit = { ...fired, change: 'quit' } as WorldEvent;
    expect(interactionOf(quit)).toBeNull();
  });

  it('each threat sours the victim on the one who made it', () => {
    const robbed = { type: 'threat', day: 1, marketId: null, ownerId: 'marta', byId: 'gus', act: 'robbed', amount: 50 } as WorldEvent;
    expect(interactionOf(robbed)).toEqual({ a: 'marta', b: 'gus', delta: RELATIONSHIP_RULES.threat.robbed });
  });

  it('a day adds up: applying events changes the pairs they name, and nothing else', () => {
    const events = [
      { type: 'threat', day: 1, marketId: null, ownerId: 'marta', byId: 'gus', act: 'robbed', amount: 50 },
      { type: 'threat', day: 1, marketId: null, ownerId: 'marta', byId: 'gus', act: 'extorted', amount: 10 },
    ] as WorldEvent[];
    const rel = applyInteractions({}, events);
    expect(scoreBetween(rel, 'marta', 'gus')).toBe(RELATIONSHIP_RULES.threat.robbed + RELATIONSHIP_RULES.threat.extorted);
    expect(Object.keys(rel)).toEqual([pairKey('marta', 'gus')]);
  });

  it('a worker paid at least the living cost likes the employer a little more each day, and one paid less does not', () => {
    const markets = {
      fair: { ownerId: 'boss', workers: [{ personId: 'ann', wage: WORK_RULES.livingCost }] },
      poor: { ownerId: 'cheap', workers: [{ personId: 'bob', wage: WORK_RULES.livingCost - 1 }] },
    };
    const rel = applyFairWages({}, markets);
    expect(scoreBetween(rel, 'ann', 'boss')).toBe(RELATIONSHIP_RULES.fairWagePerDay);
    expect(scoreBetween(rel, 'bob', 'cheap')).toBe(0);
  });

  it('pairs with someone who has gone are dropped', () => {
    const rel: Relationships = { [pairKey('ann', 'bob')]: 5, [pairKey('ann', 'gone')]: 7 };
    expect(pruneGone(rel, (id) => id !== 'gone')).toEqual({ [pairKey('ann', 'bob')]: 5 });
  });
});

describe('relationships in a running world', () => {
  it('a few weeks in the tutorial world leave valid pairs, and the store stays small', () => {
    let world: WorldState = tutorialWorld(1);
    for (let day = 0; day < 40; day++) world = endDay(world).world;
    const rel = world.relationships ?? {};
    for (const [key, score] of Object.entries(rel)) {
      const [a, b] = key.split('|');
      expect(a < b).toBe(true);
      expect(score).toBeGreaterThanOrEqual(RELATIONSHIP_RULES.min);
      expect(score).toBeLessThanOrEqual(RELATIONSHIP_RULES.max);
      expect(score).not.toBe(0);
      expect(world.people[a]).toBeDefined();
      expect(world.people[b]).toBeDefined();
    }
    expect(Object.keys(rel).length).toBeLessThan(world.people && Object.keys(world.people).length * 10);
  }, 120_000);
});

describe('prices move with relationships', () => {
  it('goodwill is the average score over the townsfolk who know the owner, and 0 when none do', () => {
    const rel: Relationships = { [pairKey('ann', 'boss')]: 40, [pairKey('bob', 'boss')]: -20 };
    expect(goodwillOf(rel, 'boss', ['ann', 'bob', 'cy'])).toBe(10);
    expect(goodwillOf({}, 'boss', ['ann', 'bob'])).toBe(0);
  });

  it('love takes up to 25% off, hate adds up to 25%, and neutral pays the posted price', () => {
    expect(priceForTownsfolk(100, 100)).toBe(75);
    expect(priceForTownsfolk(100, -100)).toBe(125);
    expect(priceForTownsfolk(100, 0)).toBe(100);
    expect(priceForTownsfolk(100, 999)).toBe(75);
    expect(priceForTownsfolk(1, 100)).toBe(1);
    // Rounded to the nearest whole coin: 25% off 6 is 4.5, which rounds up to 5; 25% off 5 is 3.75, which rounds to 4.
    expect(priceForTownsfolk(6, 100)).toBe(5);
    expect(priceForTownsfolk(5, 100)).toBe(4);
    expect(priceForTownsfolk(5, -100)).toBe(6);
  });
});

describe('sale prices follow the seller\'s feelings for the buyer', () => {
  it('a seller who loves the buyer takes up to the shift less, one who hates them asks up to the shift more', () => {
    const love: Relationships = { [pairKey('owner', 'buyer')]: 100 };
    const hate: Relationships = { [pairKey('owner', 'buyer')]: -100 };
    expect(salePrice(1000, love, 'owner', 'buyer')).toBe(750);
    expect(salePrice(1000, hate, 'owner', 'buyer')).toBe(1250);
    expect(salePrice(1000, {}, 'owner', 'buyer')).toBe(1000);
  });

  it('the pair is the same both ways, and nothing for sale stays at 0', () => {
    const love: Relationships = { [pairKey('owner', 'buyer')]: 100 };
    expect(salePrice(1000, love, 'buyer', 'owner')).toBe(750);
    expect(salePrice(0, love, 'owner', 'buyer')).toBe(0);
    expect(salePrice(1000, love, 'owner', 'owner')).toBe(1000);
  });
});

describe('love helps a deal go through, hate only makes it dearer', () => {
  it('love boosts acceptance up to 25%; neutral and hate change nothing', () => {
    expect(acceptanceBoost({ [pairKey('owner', 'buyer')]: 100 }, 'owner', 'buyer')).toBeCloseTo(1.25);
    expect(acceptanceBoost({ [pairKey('owner', 'buyer')]: 50 }, 'owner', 'buyer')).toBeCloseTo(1.125);
    expect(acceptanceBoost({ [pairKey('owner', 'buyer')]: -100 }, 'owner', 'buyer')).toBe(1);
    expect(acceptanceBoost({}, 'owner', 'buyer')).toBe(1);
  });

  it('a voter who loves a candidate sees them as closer; one who hates them sees them as further', () => {
    expect(voteGapAdjustment(100)).toBeLessThan(0);
    expect(voteGapAdjustment(-100)).toBeGreaterThan(0);
    expect(voteGapAdjustment(0)).toBe(0);
  });
});

describe('votes follow relationships, and a hated candidate can still win', () => {
  const voter = { traits: { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 } } as unknown as PersonState;
  // The voter's own platform (closest to them), and one as far from it as the rules allow.
  const own = preferencesOf(voter);
  const far = { salesTaxPercent: own.salesTaxPercent > 5 ? 1 : 10, allowancePerDay: own.allowancePerDay > 10 ? 0 : 20, freeHealthcare: !own.freeHealthcare };

  it('with the same platforms, a loved candidate wins the vote whatever their appeal', () => {
    const candidates = [
      { id: 'a', platform: DEFAULT_POLICIES, appeal: 10 },
      { id: 'b', platform: DEFAULT_POLICIES, appeal: 1 },
    ];
    expect(ballotFor(voter, candidates, 0)).toBe('a');
    expect(ballotFor(voter, candidates, 0, 'v', { [pairKey('v', 'b')]: 100 })).toBe('b');
  });

  it('a hated candidate with the closest platform still wins against one whose platform is far away', () => {
    const candidates = [
      { id: 'a', platform: own, appeal: 1 },
      { id: 'b', platform: far, appeal: 10 },
    ];
    expect(ballotFor(voter, candidates, 0, 'v', { [pairKey('v', 'a')]: -100 })).toBe('a');
  });
});

describe('rent', () => {
  it('a rise sours the tenant on the landlord; a cut does not', () => {
    const rise = { type: 'rent-set', day: 1, marketId: 'm', buildingId: 'b', ownerId: 'tenant', byId: 'player', from: 8, to: 10 } as WorldEvent;
    expect(interactionOf(rise)).toEqual({ a: 'tenant', b: 'player', delta: RELATIONSHIP_RULES.rentRise });
    expect(interactionOf({ ...rise, from: 10, to: 8 } as WorldEvent)).toBeNull();
  });
});
