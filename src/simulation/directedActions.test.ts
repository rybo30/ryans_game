import { describe, expect, it } from 'vitest';
import { buyoutPrice, gangWrecks, politicianOffers } from './directedActions';
import { totalMoney } from './healthChecks';
import { tutorialWorld } from './tutorialWorld';

const SHOP = 'marta-shop';
const CREW = 'tin-street-crew';
const VOSS = 'councillor-voss';

describe('a gang wrecks a business on cue', () => {
  it('wrecks it, empties the shelves, counts the punishment and moves no money', () => {
    const world = tutorialWorld(7);
    const crew = world.gangs[CREW].memberIds;
    const result = gangWrecks(world, CREW, SHOP, crew.slice(0, 2));
    expect(result).not.toBeNull();
    const after = result!.world;
    expect(after.markets[SHOP].wrecked).toBe(true);
    expect(after.markets[SHOP].stock).toBe(0);
    expect(after.gangs[CREW].rackets[SHOP].timesPunished).toBe((world.gangs[CREW].rackets[SHOP]?.timesPunished ?? 0) + 1);
    expect(result!.event).toMatchObject({ type: 'protection', paid: false, punishment: 'wrecked', collectorIds: crew.slice(0, 2) });
    expect(after.events.at(-1)).toEqual(result!.event);
    expect(totalMoney(after)).toBe(totalMoney(world));
  });

  it('does nothing for a gang or business that is gone', () => {
    const world = tutorialWorld(7);
    expect(gangWrecks(world, 'no-gang', SHOP, [])).toBeNull();
    expect(gangWrecks(world, CREW, 'no-shop', [])).toBeNull();
  });
});

describe('a politician buys a wrecked business on cue', () => {
  const wrecked = () => gangWrecks(tutorialWorld(7), CREW, SHOP, [])!.world;

  it('buys it cheap when the owner says yes: the seller is paid and loses the home above the shop, and no money is made', () => {
    const world = wrecked();
    const marta = world.markets[SHOP].ownerId;
    const price = buyoutPrice(world, VOSS, SHOP);
    expect(price).toBeGreaterThan(0);
    const result = politicianOffers(world, VOSS, SHOP, 'sell');
    expect(result).not.toBeNull();
    const after = result!.world;
    expect(result!.event).toMatchObject({ type: 'buyout-offer', accepted: true, politicianId: VOSS, ownerId: marta, price });
    expect(after.markets[SHOP].ownerId).toBe(VOSS);
    expect(after.people[marta].homeless).toBe(true);
    expect(after.people[marta].role).not.toBe('shop-owner');
    expect(totalMoney(after)).toBe(totalMoney(world));
  });

  it('leaves the business with its owner when they say no', () => {
    const world = wrecked();
    const result = politicianOffers(world, VOSS, SHOP, 'keep');
    expect(result!.event.accepted).toBe(false);
    expect(result!.world.markets[SHOP].ownerId).toBe(world.markets[SHOP].ownerId);
  });

  it('makes no second offer within the week', () => {
    const once = politicianOffers(wrecked(), VOSS, SHOP, 'keep')!.world;
    expect(politicianOffers(once, VOSS, SHOP, 'sell')).toBeNull();
  });
});
