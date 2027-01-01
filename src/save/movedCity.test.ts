/** Moving a city's people and businesses into its new buildings, for older saves (2026-12-23). */
import { describe, expect, it } from 'vitest';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { withPlayer } from '../simulation/playerActions';
import { PLAYER_ID } from '../simulation/people';
import { buildingById, TOWNS } from '../world/worldMap';
import { withTownMoved } from './movedCity';

const city = Object.values(TOWNS).find((t) => t.type === 'urban')!.id;

/** The world as if the city's buildings had stood elsewhere: every id in it renamed to one that's not on the map. */
const elsewhere = (world: WorldState): WorldState => JSON.parse(JSON.stringify(world).replaceAll(`"${city}/building-`, `"${city}/building-9`));

describe('a city whose buildings have moved', () => {
  const start = withPlayer(createWorldState(2));
  const shop = Object.values(start.markets).find((m) => m.kind === 'shop' && m.buildingId.startsWith(`${city}/`) && start.people[m.ownerId].role === 'shop-owner')!;
  // The player owns a shop there and lives above it, and a hundred more households than there are homes live there too.
  const seller = shop.ownerId;
  const people: WorldState['people'] = { ...start.people, [PLAYER_ID]: { ...start.people[PLAYER_ID], townId: city, homeId: shop.buildingId, homeless: false, role: 'shop-owner' as const } };
  people[seller] = { ...people[seller], role: 'unemployed', homeId: null, homeless: true };
  let lodging = 0;
  for (const id of Object.keys(people)) {
    if (people[id].role === 'unemployed' && id !== seller && id !== PLAYER_ID && people[id].townId !== city && lodging < 100) people[id] = { ...people[id], townId: city, homeId: `${city}/building-extra-${lodging++}`, homeless: false };
  }
  const old = elsewhere({ ...start, people, markets: { ...start.markets, [shop.id]: { ...shop, ownerId: PLAYER_ID } } });
  const moved = withTownMoved(old, city);

  it('keeps everyone, every business and every coin, and passes every check', () => {
    expect(Object.keys(moved.people)).toEqual(Object.keys(old.people));
    expect(Object.keys(moved.markets)).toEqual(Object.keys(old.markets));
    expect(totalMoney(moved)).toBe(totalMoney(old));
    expect(checkWorld(moved)).toEqual([]);
  });

  it('gives each household and business a building of its own, putting up what the city lacks', () => {
    const homeOf = (w: WorldState) => new Set(Object.values(w.people).flatMap((p) => (p.homeId ? [p.homeId] : []))).size;
    expect(homeOf(moved)).toBe(homeOf(old));
    expect(Object.keys(moved.built ?? {}).length).toBeGreaterThan(0);
    expect(moved.markets[shop.id]).toMatchObject({ ownerId: PLAYER_ID });
    expect(moved.people[PLAYER_ID].homeId).toBe(moved.markets[shop.id].buildingId);
    const colosseum = Object.values(moved.markets).find((m) => /-colosseum-/.test(m.id))!;
    expect(buildingById(colosseum.buildingId).kind).toBe('arena');
  });

  it('carries on from there', () => {
    let now = moved;
    for (let i = 0; i < 5; i++) now = endDay(now).world;
    expect(checkWorld(now)).toEqual([]);
  });
});
