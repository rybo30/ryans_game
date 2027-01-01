import { describe, expect, it } from 'vitest';
import { eatChancePercent } from '../creatures/recruit';
import { findPath } from '../npc/dailyLife';
import { RESERVES } from '../world/reserves';
import { parseAsciiMap, TILE, type TileId } from '../world/tiles';
import { gateOf, WORLD_MAP } from '../world/worldMap';
import { asCaught, caughtGuardian, GUARDIAN, guardianCreature, guardianStands, guardianTiles, openLagoon } from './lagoonGuardian';
import { newStory } from './storyState';

const grid = parseAsciiMap(WORLD_MAP);
const lagoon = RESERVES.find((r) => r.id === 'reserve-blue-lagoon')!;
const inLagoon = { x: lagoon.at.x + Math.floor(lagoon.width / 2), y: lagoon.at.y + lagoon.height - 4 };

/** The grid with these tiles walled off (as the guardian's body does in the game). */
function blocked(tiles: readonly { x: number; y: number }[]): TileId[][] {
  const copy = grid.map((row) => [...row]);
  for (const t of tiles) copy[t.y][t.x] = TILE.TREE;
  return copy;
}

describe("The Blue Lagoon's guardian", () => {
  it('is a level 75 Sharky that eats food 1 time in 100, however hurt', () => {
    const guardian = guardianCreature();
    expect(guardian).toMatchObject({ speciesId: 'sharky', level: 75, health: 75 });
    expect(eatChancePercent(guardian, 'scraps', 99)).toBe(1);
    expect(eatChancePercent({ ...guardian, health: 1 }, 'scraps', 99)).toBe(GUARDIAN.catchPercent);
    expect(asCaught(guardian)).not.toHaveProperty('catchPercent');
  });

  it('stands until caught, or until the story opens the Lagoon', () => {
    expect(guardianStands(newStory())).toBe(true);
    expect(guardianStands(caughtGuardian(newStory(), 4))).toBe(false);
    expect(guardianStands(openLagoon(newStory()))).toBe(false);
  });

  it('fills the whole way out to Stonegate, just outside the Lagoon', () => {
    const tiles = guardianTiles(grid);
    expect(tiles.length).toBeGreaterThan(0);
    for (const t of tiles) {
      const inside = t.x >= lagoon.at.x && t.x < lagoon.at.x + lagoon.width && t.y >= lagoon.at.y && t.y < lagoon.at.y + lagoon.height;
      expect(inside).toBe(false);
    }
    // Without it, Stonegate is a short walk from the Lagoon. With it, the only way is the long way round
    // by road (out to Tin Street, north through Crestview: the story's way).
    const shortcut = findPath(grid, inLagoon, gateOf('stonegate'))!;
    const longWay = findPath(blocked(tiles), inLagoon, gateOf('stonegate'));
    expect(shortcut.length).toBeLessThan(100);
    expect(longWay === null || longWay.length > 10 * shortcut.length).toBe(true);
    const crestview = gateOf('crestview', 'south');
    expect(longWay?.some((t) => Math.abs(t.x - crestview.x) <= 2 && Math.abs(t.y - crestview.y) <= 2) ?? true).toBe(true);
  });

  it('leaves the Lagoon open from Tin Street', () => {
    expect(findPath(blocked(guardianTiles(grid)), gateOf('tin-street'), inLagoon)).not.toBeNull();
  });
});
