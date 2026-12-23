import { describe, expect, it } from 'vitest';
import { savingsOf } from './bankSimulation';
import { checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { CLOUD_RULES, toxicCloud } from './toxicCloud';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from './world';

const TOWNS = ['crestview', 'millwick'];
/** A world a few weeks in, with the player owning a business in the cloud's way, and a penniless buyer in Tin Street. */
function before(): { world: WorldState; mine: string } {
  let world = withPlayer(createWorldState(3));
  for (let i = 0; i < 20; i++) world = endDay(world).world;
  const mine = Object.values(world.markets).find((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === 'millwick')!.id;
  const seller = world.markets[mine].ownerId;
  const markets = { ...world.markets, [mine]: { ...world.markets[mine], ownerId: PLAYER_ID } };
  const people: WorldState['people'] = { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], role: 'shop-owner' as const }, buyer: { ...world.people[PLAYER_ID], name: 'Rich Ruin', bank: 0, townId: 'tin-street', homeId: null, homeless: true, role: 'unemployed' as const } };
  if (!Object.values(markets).some((m) => m.ownerId === seller) && people[seller].role === 'shop-owner') people[seller] = { ...people[seller], role: 'unemployed' };
  return { world: { ...world, markets, people }, mine };
}

describe('the toxic cloud', () => {
  const { world, mine } = before();
  const { world: after, event } = toxicCloud(world, TOWNS, 'buyer');

  it('kills nearly everyone in the towns, and leaves nobody living there', () => {
    const lived = Object.keys(world.people).filter((id) => TOWNS.includes(world.people[id].townId));
    const left = lived.filter((id) => after.people[id]);
    expect(event.dead + event.survivors).toBe(lived.length);
    expect(left).toHaveLength(event.survivors);
    expect(event.survivors).toBeGreaterThanOrEqual(2 * CLOUD_RULES.leastSurvivors);
    expect(event.survivors).toBeLessThan(lived.length / 5);
    expect(Object.values(after.people).some((p) => TOWNS.includes(p.townId))).toBe(false);
    for (const id of left) expect(after.people[id]).toMatchObject({ homeless: true, homeId: null });
    // Nobody anywhere else was hurt.
    expect(Object.keys(after.people)).toHaveLength(Object.keys(world.people).length - event.dead);
  });

  it('wrecks every business there, and makes the buyer rich without making a coin', () => {
    const there = Object.values(after.markets).filter((m) => TOWNS.includes(townOfBuilding(m.buildingId)));
    expect(there.length).toBeGreaterThan(5);
    expect(there.every((m) => m.wrecked && m.stock === 0 && m.workers.length === 0)).toBe(true);
    expect(there.filter((m) => m.ownerId === 'buyer').length / there.length).toBeGreaterThan(0.7);
    expect(event.buildings).toBeGreaterThan(20);
    expect(savingsOf(after, 'buyer')).toBeGreaterThan(1000);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(describeWorldEvent(event, () => 'Sid')).toMatch(/rolled over Crestview and Millwick: \d+ people are dead/);
  });

  it('leaves the player alive and their own business theirs, in ruins', () => {
    expect(after.people[PLAYER_ID]).toBeDefined();
    expect(after.markets[mine]).toMatchObject({ ownerId: PLAYER_ID, wrecked: true });
  });

  it('leaves a sound world, which carries on, and the towns fill up again', () => {
    expect(checkWorld(after)).toEqual(checkWorld(world));
    let now = after;
    for (let i = 0; i < 40; i++) now = endDay(now).world;
    expect(checkWorld(now)).toEqual([]);
    const living = Object.values(now.people).filter((p) => TOWNS.includes(p.townId)).length;
    expect(living).toBeGreaterThan(25);
    const open = Object.values(now.markets).filter((m) => TOWNS.includes(townOfBuilding(m.buildingId)) && !m.wrecked).length;
    expect(open).toBeGreaterThan(3);
  });
});
