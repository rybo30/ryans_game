import { describe, expect, it } from 'vitest';
import { buyoutPrice, gangWrecks, politicianOffers, takeEverything } from './directedActions';
import { checkWorld, totalMoney } from './healthChecks';
import { savingsOf } from './bankSimulation';
import { PLAYER_ID } from './people';
import { withPlayer } from './playerActions';
import { openBusiness } from './storefrontOpening';
import { endDay } from './world';
import { buildingsInWorld } from '../world/worldMap';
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

describe('a group takes everything someone has', () => {
  /** The player in Tin Street with coins in their pocket, a shop of their own, a share of Marta's and a building. */
  function richPlayer() {
    let world = withPlayer(tutorialWorld(7), 'tin-street');
    world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 500 } } };
    const used = new Set(Object.values(world.markets).map((m) => m.buildingId));
    const empty = buildingsInWorld('tin-street', world.built ?? {}).filter((b) => b.kind === 'storefront' && !used.has(b.id));
    const opened = openBusiness(world, empty[0].id, 'shop');
    if (!opened.outcome.done) throw new Error(opened.outcome.reason);
    world = opened.world;
    world = { ...world, markets: { ...world.markets, [SHOP]: { ...world.markets[SHOP], partners: { [PLAYER_ID]: 25 } } } };
    world = { ...world, property: { ...world.property, [empty[1].id]: { ownerId: PLAYER_ID, owed: 0, payment: 0, missed: 0 } } };
    return { world, shopId: opened.outcome.marketId, buildingId: empty[1].id };
  }
  const takers = ['marta', 'councillor-voss'];

  it('takes every pocket coin, shared out, and every business, share and building, moving no money', () => {
    const { world, shopId, buildingId } = richPlayer();
    const pocket = world.people[PLAYER_ID].bank;
    const done = takeEverything(world, PLAYER_ID, takers)!;
    const after = done.world;
    expect(after.people[PLAYER_ID].bank).toBe(0);
    expect(done.taken.coins).toBe(pocket);
    expect(after.people.marta.bank + after.people['councillor-voss'].bank).toBe(world.people.marta.bank + world.people['councillor-voss'].bank + pocket);
    expect(takers).toContain(after.markets[shopId].ownerId);
    expect(after.markets[SHOP].partners?.[PLAYER_ID]).toBeUndefined();
    expect(takers).toContain(after.property[buildingId].ownerId);
    expect(Object.values(after.markets).some((m) => m.ownerId === PLAYER_ID)).toBe(false);
    expect(totalMoney(after)).toBe(totalMoney(world));
  });

  it('leaves the bank account and the creatures alone, and the world runs on', () => {
    const { world } = richPlayer();
    const after = takeEverything(world, PLAYER_ID, takers)!.world;
    // (Savings count the pocket too: what's left is the money in the bank, untouched.)
    expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - world.people[PLAYER_ID].bank);
    expect(after.people[PLAYER_ID].creatures).toEqual(world.people[PLAYER_ID].creatures);
    expect(checkWorld(after)).toEqual(checkWorld(world));
    expect(checkWorld(endDay(after).world)).toEqual([]);
  });

  it("a share of a taker's own business goes back to them", () => {
    const { world } = richPlayer();
    const after = takeEverything(world, PLAYER_ID, ['marta'])!.world;
    expect(after.markets[SHOP].partners).toBeUndefined();
  });

  it('does nothing without takers in the world', () => {
    const { world } = richPlayer();
    expect(takeEverything(world, PLAYER_ID, ['nobody', PLAYER_ID])).toBeNull();
  });
});
