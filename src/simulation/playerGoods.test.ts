import { describe, expect, it } from 'vitest';
import { withPlayer } from './playerActions';
import { buyBlackMarketGood, goodsHeld } from './playerStore';
import { PLAYER_ID } from './people';
import { totalMoney } from './healthChecks';
import { tutorialWorld } from './tutorialWorld';
import type { WorldState } from './world';

const CREW = 'tin-street-crew';

/** The tutorial world with the player able to pay, and a crew member holding two glow serums. */
function setup(bank = 500): { world: WorldState; seller: string } {
  const base = withPlayer(tutorialWorld(1));
  const seller = base.gangs[CREW].memberIds.find((id) => id !== PLAYER_ID)!;
  const world: WorldState = {
    ...base,
    people: {
      ...base.people,
      [PLAYER_ID]: { ...base.people[PLAYER_ID], bank },
      [seller]: { ...base.people[seller], goods: { 'glow-serum': 2 } },
    },
  };
  return { world, seller };
}

describe('buying black-market goods from a gang member', () => {
  it('the player gets the good, the seller loses one, and the price goes into the gang\'s bank (no money made)', () => {
    const { world, seller } = setup(500);
    const before = totalMoney(world);
    const { world: after, outcome } = buyBlackMarketGood(world, seller, 'glow-serum');
    expect(outcome).toEqual({ done: true, goodId: 'glow-serum', price: 80, gangId: CREW });
    expect(after.people[PLAYER_ID].goods).toEqual({ 'glow-serum': 1 });
    expect(after.people[PLAYER_ID].bank).toBe(420);
    expect(after.people[seller].goods).toEqual({ 'glow-serum': 1 });
    expect(after.gangs[CREW].bank).toBe(world.gangs[CREW].bank + 80);
    expect(totalMoney(after)).toBe(before);
  });

  it('refuses a seller who is not in a gang, a good they do not have, and a player who cannot pay', () => {
    const { world, seller } = setup(500);
    const outsider = Object.keys(world.people).find((id) => id !== PLAYER_ID && !Object.values(world.gangs).some((g) => g.memberIds.includes(id)))!;
    expect(buyBlackMarketGood(world, outsider, 'glow-serum').outcome).toEqual({ done: false, goodId: 'glow-serum', reason: 'not-a-gang-member' });
    expect(buyBlackMarketGood(world, seller, 'rambo-rage-cookie').outcome).toEqual({ done: false, goodId: 'rambo-rage-cookie', reason: 'none-left' });
    expect(buyBlackMarketGood(setup(50).world, seller, 'glow-serum').outcome).toEqual({ done: false, goodId: 'glow-serum', reason: 'cannot-afford' });
  });

  it('the last of a good leaves the seller\'s goods, and goodsHeld lists what is left', () => {
    const { world, seller } = setup(500);
    const once = buyBlackMarketGood(world, seller, 'glow-serum').world;
    const twice = buyBlackMarketGood(once, seller, 'glow-serum').world;
    expect(twice.people[seller].goods).toEqual({});
    expect(goodsHeld(twice.people[PLAYER_ID])).toEqual([{ id: 'glow-serum', name: 'Glow Serum', count: 2 }]);
  });
});
