import { describe, expect, it } from 'vitest';
import { TEST_MAP, TEST_MAP_SPAWN } from '../world/testMap';
import { parseAsciiMap, SOLID_TILES } from '../world/tiles';
import { NPCS } from './npcs';

// Guards against mistakes when NPCs are added or edited by hand.
describe('NPC definitions', () => {
  const grid = parseAsciiMap(TEST_MAP);

  it('have unique ids', () => {
    const ids = NPCS.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("don't use the player's id", () => {
    expect(NPCS.map((n) => n.id)).not.toContain('player');
  });

  for (const npc of NPCS) {
    describe(npc.id, () => {
      it('stands on a walkable tile inside the map', () => {
        const tile = grid[npc.home.y]?.[npc.home.x];
        expect(tile).toBeDefined();
        expect(SOLID_TILES).not.toContain(tile);
      });

      it("doesn't stand on the player's spawn point", () => {
        expect(npc.home).not.toEqual(TEST_MAP_SPAWN);
      });

      it('has something to say every time', () => {
        expect(npc.dialogue.firstMeeting.length).toBeGreaterThan(0);
        for (const lines of npc.dialogue.returning) expect(lines.length).toBeGreaterThan(0);
      });

      it('has no blank lines of dialogue', () => {
        const all = [...npc.dialogue.firstMeeting, ...npc.dialogue.returning.flat()];
        for (const line of all) expect(line.trim()).not.toBe('');
      });
    });
  }
});
