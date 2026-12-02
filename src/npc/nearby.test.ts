import { describe, expect, it } from 'vitest';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { inTown, PLAYER_SPAWN } from '../world/worldMap';
import { dayDoorOf, NEARBY_RULES, peopleToShow, tooFarToDraw, townsNear } from './nearby';
import { NPCS } from './npcs';

const authored = new Set(NPCS.map((def) => def.id));

describe('who is drawn near the player', () => {
  const world = tutorialWorld(1);

  it('a town is in view from inside it or close by, and not from far away', () => {
    expect(townsNear(PLAYER_SPAWN, world.towns)).toContain('tin-street');
    expect(townsNear(inTown('crestview', 28, 10), world.towns)).toContain('crestview');
    expect(townsNear({ x: 5000, y: 5000 }, world.towns)).toEqual([]);
  });

  it('draws the people who spend their day in view, except the hand-written NPCs, who are always drawn', () => {
    const ids = peopleToShow(world, PLAYER_SPAWN, new Set(), authored);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(authored.has(id)).toBe(false);
      const door = dayDoorOf(id, world)!;
      expect(Math.hypot(door.x - PLAYER_SPAWN.x, door.y - PLAYER_SPAWN.y)).toBeLessThanOrEqual(NEARBY_RULES.showWithinTiles);
    }
  });

  it("doesn't draw anyone twice, or anyone when the player is far from every town", () => {
    const first = peopleToShow(world, PLAYER_SPAWN, new Set(), authored);
    expect(peopleToShow(world, PLAYER_SPAWN, new Set(first), authored)).toEqual([]);
    expect(peopleToShow(world, { x: 5000, y: 5000 }, new Set(), authored)).toEqual([]);
  });

  it('stops drawing people only once they are well past where they would start being drawn', () => {
    expect(NEARBY_RULES.hideBeyondTiles).toBeGreaterThan(NEARBY_RULES.showWithinTiles);
    expect(tooFarToDraw({ x: 0, y: 0 }, { x: NEARBY_RULES.showWithinTiles, y: 0 })).toBe(false);
    expect(tooFarToDraw({ x: 0, y: 0 }, { x: NEARBY_RULES.hideBeyondTiles + 1, y: 0 })).toBe(true);
  });
});
