import { describe, expect, it } from 'vitest';
import { AD_RULES, campaignCost } from './advertisingSimulation';
import { advertise, canAdvertise } from './management';
import { savingsOf } from './bankSimulation';
import { countyOf } from '../world/worldMap';
import { townOfBuilding, PLAYER_ID } from './people';
import { withPlayer } from './playerActions';
import { tutorialWorld } from './tutorialWorld';
import type { WorldState } from './world';

/** The player owning a shop, with a media company in the same county and savings to spare. */
function ownShop(savings = 100_000): { world: WorldState; id: string } {
  let world = withPlayer(tutorialWorld(1));
  const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
  world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: savings } } };
  world = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], ownerId: PLAYER_ID } } };
  const county = countyOf(townOfBuilding(world.markets[id].buildingId));
  const media = Object.keys(world.markets).sort().find(
    (m) => m !== id && world.markets[m].kind === 'shop' && countyOf(townOfBuilding(world.markets[m].buildingId)) === county,
  )!;
  world = { ...world, markets: { ...world.markets, [media]: { ...world.markets[media], kind: 'media', wrecked: false, cash: 0 } } };
  return { world, id };
}

describe("the player's advertising", () => {
  it('buys a week of campaigns for a shop from the cheapest media company in the county', () => {
    const { world, id } = ownShop();
    const county = countyOf(townOfBuilding(world.markets[id].buildingId));
    const company = Object.values(world.markets).filter((m) => m.kind === 'media' && countyOf(townOfBuilding(m.buildingId)) === county)[0];
    const cost = campaignCost(world.markets[id]);
    const before = savingsOf(world, PLAYER_ID);
    const result = advertise(world, id);
    expect(result.outcome).toEqual({ done: true, cost, until: world.day + AD_RULES.days - 1 });
    expect(savingsOf(result.world, PLAYER_ID)).toBe(before - cost);
    expect(result.world.markets[company.id].cash).toBe(company.cash + cost);
    expect(result.world.campaigns?.[id]?.until).toBe(world.day + AD_RULES.days - 1);
  });

  it('refuses a second campaign while one is running', () => {
    const { world, id } = ownShop();
    const once = advertise(world, id).world;
    expect(advertise(once, id).outcome).toEqual({ done: false, reason: 'already-running' });
  });

  it('refuses when the player cannot cover the cost, or is not the owner', () => {
    const { world, id } = ownShop(1);
    expect(advertise(world, id).outcome).toEqual({ done: false, reason: 'cannot-afford' });
    const notMine = Object.keys(world.markets).find((m) => world.markets[m].ownerId !== PLAYER_ID && world.markets[m].kind === 'shop')!;
    expect(advertise(world, notMine).outcome).toEqual({ done: false, reason: 'not-yours' });
  });

  it('is for shops only, for now', () => {
    const { world, id } = ownShop();
    const asPit = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], kind: 'pit' as const } } };
    expect(canAdvertise(asPit.markets[id])).toBe(false);
    expect(advertise(asPit, id).outcome).toEqual({ done: false, reason: 'not-a-shop' });
  });
});
