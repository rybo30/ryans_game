/** Story notes of buildings that have left the map, which stopped a finished game from loading (2026-12-24). */
import { describe, expect, it } from 'vitest';
import { createWorldState } from '../simulation/world';
import { withPlayer } from '../simulation/playerActions';
import { juiceBar } from '../story/juiceGang';
import { buildingById, WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { parseSave, SAVE_VERSION } from './saveData';

const BAR = 'ch6-juice-bar-building';

describe("a story that remembers a building", () => {
  const world = withPlayer(createWorldState(2));
  const load = (choices: Record<string, string>) => {
    const save = { version: SAVE_VERSION, savedAt: '2026-12-24', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world, story: { chapter: 10, done: [], choices } };
    const result = parseSave(JSON.parse(JSON.stringify(save)));
    if (!result.ok) throw new Error(result.error);
    return result.save;
  };

  it("forgets one that's no longer on the map, and finds another", () => {
    const { story, world: loaded } = load({ [BAR]: 'thornbury/building-117-32', 'ch10-votes': '12', rival: '{"name":"A/B"}' });
    expect(story!.choices).toEqual({ 'ch10-votes': '12', rival: '{"name":"A/B"}' });
    expect(buildingById(juiceBar(loaded, story!)!).kind).toBe('storefront');
  });

  it('keeps one that still is', () => {
    const bar = juiceBar(world, { chapter: 6, done: [], choices: {} })!;
    expect(load({ [BAR]: bar }).story!.choices[BAR]).toBe(bar);
  });
});
