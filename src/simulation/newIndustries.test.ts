/** Furniture, newspapers and coffee (2026-12-23): the chains' data, their farms, and what papers and coffee do. */
import { describe, expect, it } from 'vitest';
import { COFFEE_RULES, INDUSTRIES, NEWS_RULES, SPENDING_RULES, STOREFRONT_INDUSTRIES, WORK_RULES } from '../config/economy';
import { chainOf, coffeeBoost, tillLink, workersNeeded } from './chainEngine';
import { readersShare } from './councilElections';
import { withNewCrops } from './farmSimulation';
import { createFoodMarket, CROPS } from './foodMarketSimulation';
import { canOpenHere, STOREFRONT_CHAIN_KINDS, supplyNeed } from './openingRules';
import { PLAYER_ID } from './people';
import { createWorldState } from './world';

describe("every industry's data", () => {
  it('shares out every coin, and each worker brings in at least the minimum wage at the starting price', () => {
    for (const industry of INDUSTRIES) {
      expect(industry.links.reduce((sum, l) => sum + l.sharePercent, 0), industry.id).toBe(100);
      for (const l of industry.links) expect((industry.price * l.sharePercent * l.itemsPerWorker) / 100, `${industry.id} ${l.kind}`).toBeGreaterThanOrEqual(WORK_RULES.minimumWage);
    }
  });

  it("people's wants add up to 100%, and every storefront kind belongs to one industry", () => {
    expect(Object.values(SPENDING_RULES.wantsSplitPercent).reduce((a, b) => a + b, 0)).toBe(100);
    expect(new Set(STOREFRONT_CHAIN_KINDS).size).toBe(STOREFRONT_CHAIN_KINDS.length);
    const crops = STOREFRONT_INDUSTRIES.flatMap((i) => (i.crop ? [i.crop] : []));
    expect([...crops].sort()).toEqual([...CROPS].sort());
  });
});

describe('the new chains in a world', () => {
  const world = createWorldState(1);
  const farms = Object.values(world.markets).filter((m) => m.kind === 'farm');

  it('starts with farms growing every crop, and most still growing food', () => {
    for (const crop of CROPS) expect(farms.some((m) => m.crop === crop), crop).toBe(true);
    expect(farms.filter((m) => !m.crop).length).toBeGreaterThan(farms.length / 3);
    expect(chainOf(farms.find((m) => m.crop === 'coffee')!)?.industry.id).toBe('coffee');
  });

  it("never turns the player's farm over, nor a farm that already has a crop", () => {
    const bare = Object.fromEntries(farms.map((m) => [m.id, { ...m, crop: undefined, ownerId: PLAYER_ID }]));
    expect(Object.values(withNewCrops(bare)).every((m) => m.crop === undefined)).toBe(true);
    expect(withNewCrops(world.markets)).toEqual(world.markets);
  });

  it('opens from the bottom up: a roaster needs a coffee farm, and a café a roaster', () => {
    const town = world.towns[0];
    expect(supplyNeed('roaster', town, world.markets)).toMatchObject({ kind: 'farm' });
    expect(canOpenHere('roaster', town, world.markets)).toBe(true);
    expect(canOpenHere('cafe', town, world.markets)).toBe(false);
    const roaster = createFoodMarket('r', 'x', 3, farms[0].buildingId, 'roaster');
    expect(canOpenHere('cafe', town, { ...world.markets, r: roaster })).toBe(true);
  });
});

describe('coffee', () => {
  it('gets more done with the same hands, up to a cup each', () => {
    const cafe = tillLink(STOREFRONT_INDUSTRIES.find((i) => i.id === 'coffee')!);
    expect(coffeeBoost(0, 50)).toBe(0);
    expect(coffeeBoost(25, 50)).toBeCloseTo(COFFEE_RULES.mostExtraWorkPercent / 200);
    expect(coffeeBoost(500, 50)).toBeCloseTo(COFFEE_RULES.mostExtraWorkPercent / 100);
    expect(workersNeeded(cafe, 1000, 0.15)).toBeLessThan(workersNeeded(cafe, 1000));
  });
});

describe('newspapers and rigged votes', () => {
  const stand = { ...createFoodMarket('n', 'editor', 3, 'tin-street/building-26-8', 'newsstand'), handled: 10 };
  const gang = (memberIds: string[]) => ({ g: { memberIds } }) as unknown as Parameters<typeof readersShare>[4];

  it('reach the share of the town that buys one, up to a limit', () => {
    expect(readersShare('tin-street', 40, 'crook', { n: stand }, {})).toBeCloseTo(0.25);
    expect(readersShare('tin-street', 5, 'crook', { n: stand }, {})).toBe(NEWS_RULES.mostReadersPercent / 100);
    expect(readersShare('crestview', 40, 'crook', { n: stand }, {})).toBe(0);
  });

  it("keep quiet when the stand is a gang member's, or the briber's own", () => {
    expect(readersShare('tin-street', 40, 'crook', { n: stand }, gang(['editor']))).toBe(0);
    expect(readersShare('tin-street', 40, 'editor', { n: stand }, {})).toBe(0);
  });
});
