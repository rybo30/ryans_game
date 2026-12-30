import { expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { parseSave, SAVE_VERSION } from './saveData';

it("opens a game saved while Chapter 9 still froze the player's businesses, and gives them back", () => {
  const world = withPlayer(createWorldState(7));
  const id = Object.keys(world.markets).find((m) => world.markets[m].kind !== 'bank')!;
  const old = {
    ...world,
    markets: { ...world.markets, [id]: { ...world.markets[id], ownerId: PLAYER_ID, frozen: 'crestview' } },
    events: [...world.events, { type: 'frozen-assets', day: 1, marketId: null, ownerId: PLAYER_ID, act: 'frozen', businesses: 1 }],
  };
  const save = { version: SAVE_VERSION, savedAt: '2026-12-27T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world: old };
  const loaded = parseSave(JSON.parse(JSON.stringify(save)));
  if (!loaded.ok) throw new Error(loaded.error);
  expect(loaded.save.world.markets[id]).toMatchObject({ ownerId: PLAYER_ID });
  expect(loaded.save.world.markets[id]).not.toHaveProperty('frozen');
  expect(loaded.save.world.events).toEqual(world.events);
});
