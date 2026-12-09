import { describe, expect, it } from 'vitest';
import { BARGAIN_RULES, councillorBargains, endDay, type Bargain, type WorldState } from './world';
import { checkWorld } from './healthChecks';
import { buyBargain } from './playerActions';
import { withPlayer } from './playerActions';
import { PLAYER_ID } from './people';
import { tutorialWorld } from './tutorialWorld';

/** A world where the player is a councillor of Tin Street, with one shop there that someone else owns. */
function councillorWorld(bank = 10_000): { world: WorldState; marketId: string; ownerId: string; townId: string } {
  const base = withPlayer(tutorialWorld(1));
  const market = Object.values(base.markets).find((m) => m.ownerId !== PLAYER_ID && m.buildingId.startsWith('tin-street/') && m.kind === 'shop');
  if (!market) throw new Error('the tutorial world has no shop in Tin Street to test with');
  const world: WorldState = {
    ...base,
    day: 60,
    politicians: { ...base.politicians, [PLAYER_ID]: { id: PLAYER_ID, offers: {} } },
    people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], bank, role: 'politician' } },
  };
  return { world, marketId: market.id, ownerId: market.ownerId, townId: 'tin-street' };
}

/** A robbery of the market today, as the daily step sees it. */
function robbed(marketId: string, day: number, punishment: 'stole-half' | 'wrecked' = 'stole-half') {
  return [{ type: 'protection', day, marketId, ownerId: 'x', punishment } as never];
}

describe('the councillor\'s bargains', () => {
  it('a business robbed in the councillor\'s town is offered at a discount for seven days', () => {
    const { world, marketId, ownerId, townId } = councillorWorld();
    const offered = councillorBargains(world.markets, {}, robbed(marketId, 60), 60, townId, world.politicians);
    expect(offered.events).toHaveLength(1);
    expect(offered.events[0]).toMatchObject({ type: 'bargain-offered', marketId, ownerId, reason: 'robbed', until: 60 + BARGAIN_RULES.days });
    expect(offered.bargains[marketId].price).toBeGreaterThanOrEqual(1);
  });

  it('nothing is offered outside the councillor\'s town, or without a councillor', () => {
    const { world, marketId } = councillorWorld();
    expect(councillorBargains(world.markets, {}, robbed(marketId, 60), 60, 'crestview', world.politicians).events).toEqual([]);
    expect(councillorBargains(world.markets, {}, robbed(marketId, 60), 60, null, world.politicians).events).toEqual([]);
  });

  it('a bargain runs out after its last day, and ends if the business changes hands', () => {
    const { world, marketId, ownerId } = councillorWorld();
    const bargain: Bargain = { marketId, ownerId, price: 500, until: 67 };
    expect(councillorBargains(world.markets, { [marketId]: bargain }, [], 67, 'tin-street', world.politicians).bargains[marketId]).toBeDefined();
    expect(councillorBargains(world.markets, { [marketId]: bargain }, [], 68, 'tin-street', world.politicians).bargains[marketId]).toBeUndefined();
    const sold = { ...world.markets, [marketId]: { ...world.markets[marketId], ownerId: PLAYER_ID } };
    expect(councillorBargains(sold, { [marketId]: bargain }, [], 60, 'tin-street', world.politicians).bargains[marketId]).toBeUndefined();
  });

  it('buying a bargain moves the business to the councillor at the locked-in price, and uses up the bargain', () => {
    const { world, marketId, ownerId } = councillorWorld(10_000);
    const withBargain: WorldState = { ...world, bargains: { [marketId]: { marketId, ownerId, price: 400, until: 67 } } };
    const bought = buyBargain(withBargain, marketId);
    expect(bought.outcome).toEqual({ done: true, price: 400 });
    expect(bought.world.markets[marketId].ownerId).toBe(PLAYER_ID);
    expect(bought.world.bargains?.[marketId]).toBeUndefined();
  });

  it('refuses with a reason: not a councillor, no bargain, expired, or too poor', () => {
    const { world, marketId, ownerId } = councillorWorld(100);
    const bargain = { marketId, ownerId, price: 400, until: 67 };
    expect(buyBargain({ ...world, politicians: {}, bargains: { [marketId]: bargain } }, marketId).outcome).toEqual({ done: false, reason: 'not-councillor' });
    expect(buyBargain(world, marketId).outcome).toEqual({ done: false, reason: 'no-bargain' });
    expect(buyBargain({ ...world, day: 68, bargains: { [marketId]: bargain } }, marketId).outcome).toEqual({ done: false, reason: 'expired' });
    expect(buyBargain({ ...world, bargains: { [marketId]: bargain } }, marketId).outcome).toEqual({ done: false, reason: 'cannot-afford' });
  });
});

describe('a councillor player in a running world', () => {
  it('runs 60 days with every check passing, and every bargain is for a business that is still theirs to sell', () => {
    let { world } = councillorWorld();
    for (let i = 0; i < 60; i++) {
      world = endDay(world).world;
      expect(checkWorld(world)).toEqual([]);
      for (const b of Object.values(world.bargains ?? {})) expect(world.markets[b.marketId]?.ownerId).toBe(b.ownerId);
    }
  }, 120_000);
});
