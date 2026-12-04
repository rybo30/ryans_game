import { describe, expect, it } from 'vitest';
import { canSetCut, canSetPrice, priceOptions, PIT_CUT_CHOICES, setCut, setPrice } from './management';
import { PLAYER_ID } from './people';
import { buyBusiness, withPlayer } from './playerActions';
import { PIT_RULES, settlePool } from './pitSimulation';
import { tutorialWorld } from './tutorialWorld';
import { WORK_RULES } from './workSimulation';
import type { WorldState } from './world';

/** The player owning a pit in the tutorial world (a shop turned into one, then bought). */
function ownPit(): { world: WorldState; id: string } {
  let world = withPlayer(tutorialWorld(1));
  const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
  world = {
    ...world,
    markets: { ...world.markets, [id]: { ...world.markets[id], kind: 'pit', wrecked: false, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(0) } },
    people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100_000 } },
  };
  return { world: buyBusiness(world, id).world, id };
}

describe("the player's pit", () => {
  it('sets its admission like a kennel fee, from the choices', () => {
    const { world, id } = ownPit();
    expect(canSetPrice(world.markets[id])).toBe(true);
    expect(priceOptions(world.markets[id])).toContain(1);
    const set = setPrice(world, id, 5);
    expect(set.world.markets[id].price).toBe(5);
  });

  it('sets its cut of the betting, and only a pit has one', () => {
    const { world, id } = ownPit();
    expect(canSetCut(world.markets[id])).toBe(true);
    const cut = setCut(world, id, 20);
    expect(cut.world.markets[id].cutPercent).toBe(20);
    expect(setCut(cut.world, id, null).world.markets[id].cutPercent).toBeUndefined();
    expect(PIT_CUT_CHOICES).toContain(PIT_RULES.cutPercent);
  });

  it('refuses a cut for a business that is not a pit', () => {
    let world = withPlayer(tutorialWorld(1));
    const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
    world = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], wrecked: false, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(0) } }, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100_000 } } };
    world = buyBusiness(world, id).world;
    expect(setCut(world, id, 20).outcome).toEqual({ done: false, reason: 'not-a-pit' });
  });

  it("takes the owner's cut from the pools: a bigger cut leaves less for the backers", () => {
    const bets = [{ personId: 'x', side: 'a' as const, amount: 100 }];
    expect(settlePool(bets, 'a', 10).house).toBe(10);
    expect(settlePool(bets, 'a', 20).house).toBe(20);
    expect(settlePool(bets, 'a', 20).payouts.x).toBe(80);
  });
});
