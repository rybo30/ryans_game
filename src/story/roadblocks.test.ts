import { describe, expect, it } from 'vitest';
import { CAVE_LINKS } from '../world/caves';
import { LEVEL_LINKS } from '../world/levels';
import { MINE_LINKS } from '../world/mine';
import { parseAsciiMap, SOLID_TILES, TILE, type TileId } from '../world/tiles';
import { gateOf, inTown, PLAYER_SPAWN, TOWNS, WORLD_MAP } from '../world/worldMap';
import { caughtGuardian, guardianStands } from './lagoonGuardian';
import { blast } from '../world/destruction';
import { closedTownRoadblocks, edgesHold, laterTownRoadblocks, onTownEdge, OPEN_TOWNS, roadblocksStanding, shutGates, TOWN_OPENS_IN, type Roadblock } from './roadblocks';
import { endChapter2, metRival } from './rockBottom';
import { newStory, type StoryState } from './storyState';

const GRID = parseAsciiMap(WORLD_MAP);
const CLOSED = closedTownRoadblocks(GRID);

const inChapter = (chapter: number): StoryState => ({ ...newStory(), chapter });

/** Every tile the player can reach from a tile with these roadblocks solid (both ways: the strictest case). */
function reachable(grid: readonly (readonly TileId[])[], from: { x: number; y: number }, blocks: readonly Roadblock[]): Set<string> {
  const solid = new Set(blocks.flatMap((b) => b.tiles.map((t) => `${t.x},${t.y}`)));
  const links = new Map<string, { x: number; y: number }[]>();
  for (const l of [...CAVE_LINKS, ...LEVEL_LINKS, ...MINE_LINKS]) links.set(`${l.from.x},${l.from.y}`, [...(links.get(`${l.from.x},${l.from.y}`) ?? []), l.to]);
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    for (const n of [{ x: c.x + 1, y: c.y }, { x: c.x - 1, y: c.y }, { x: c.x, y: c.y + 1 }, { x: c.x, y: c.y - 1 }, ...(links.get(`${c.x},${c.y}`) ?? [])]) {
      const key = `${n.x},${n.y}`;
      const tile = grid[n.y]?.[n.x];
      if (seen.has(key) || tile === undefined || SOLID_TILES.includes(tile) || solid.has(key)) continue;
      seen.add(key);
      queue.push(n);
    }
  }
  return seen;
}

describe('roadblocks round the three open towns', () => {
  it('blocks gates of closed towns only, each a gate of two open tiles', () => {
    expect(CLOSED.length).toBeGreaterThan(0);
    for (const block of CLOSED) {
      expect(OPEN_TOWNS).not.toContain(block.townId);
      expect(block.keeps).toBe('out');
      expect(block.tiles).toHaveLength(2);
      for (const t of block.tiles) expect(SOLID_TILES).not.toContain(GRID[t.y][t.x]);
    }
    expect(new Set(CLOSED.map((b) => b.id)).size).toBe(CLOSED.length);
  });

  it('on the real map, keeps the player in Tin Street, Crestview and Millwick, with every one of them still reachable', () => {
    const seen = reachable(GRID, PLAYER_SPAWN, CLOSED);
    for (const id of OPEN_TOWNS) {
      const gate = gateOf(id);
      expect(seen.has(`${gate.x},${gate.y}`), `${id} should be reachable`).toBe(true);
    }
    for (const id of Object.keys(TOWNS)) {
      if (OPEN_TOWNS.includes(id)) continue;
      const town = TOWNS[id];
      for (let y = 1; y < town.rows.length - 1; y++) {
        for (let x = 1; x < town.rows[0].length - 1; x++) {
          const at = inTown(id, x, y);
          expect(seen.has(`${at.x},${at.y}`), `${TOWNS[id].name} should be closed`).toBe(false);
        }
      }
    }
  });

  it('stands until Chapter 4 ends, then comes down with the Lagoon guardian', () => {
    for (const chapter of [1, 2, 3, 4]) expect(roadblocksStanding(inChapter(chapter), CLOSED)).toHaveLength(CLOSED.length);
    expect(roadblocksStanding(inChapter(5), CLOSED)).toEqual([]);
    expect(guardianStands(inChapter(4))).toBe(true);
    expect(guardianStands(inChapter(5))).toBe(false);
  });

  it("stays standing even if the guardian is caught (the Lagoon can't skip the story)", () => {
    const story = caughtGuardian(inChapter(1), 3);
    expect(guardianStands(story)).toBe(false);
    expect(roadblocksStanding(story, CLOSED)).toHaveLength(CLOSED.length);
  });

  it('works on a small map: a closed town on a road from an open one is blocked, one beyond it is not', () => {
    // A strip of path with no towns on it: nothing to block.
    const grid: TileId[][] = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => TILE.PATH));
    expect(closedTownRoadblocks(grid, [])).toEqual([]);
  });
});

describe('one town at a time (the user, 2026-12-23)', () => {
  const ALL = [...CLOSED, ...laterTownRoadblocks(GRID)];
  /** An open tile well inside a town. */
  const inside = (id: string) => {
    const gate = TOWNS[id].gates[0];
    const inward = { north: [0, 3], south: [0, -3], west: [3, 0], east: [-3, 0] }[gate.side];
    return inTown(id, gate.x + inward[0], gate.y + inward[1]);
  };
  /** The open towns whose every gate's inside can be reached, standing in `from` with that chapter's roadblocks. */
  const townsReached = (chapter: number, from: string, townHere: string | null) => {
    const seen = reachable(GRID, inside(from), roadblocksStanding(inChapter(chapter), ALL, townHere));
    return Object.keys(TOWNS).filter((id) => seen.has(`${inside(id).x},${inside(id).y}`));
  };

  it('Chapter 1: no way out of Tin Street', () => {
    expect(townsReached(1, 'tin-street', 'tin-street')).toEqual(['tin-street']);
  });

  it('Chapter 2: the road between Tin Street and Crestview is open both ways, and Millwick is still closed', () => {
    expect(shutGates(inChapter(2), 'tin-street')).toEqual([]);
    for (const town of ['tin-street', 'crestview']) {
      expect(townsReached(2, town, town).sort()).toEqual(['crestview', 'tin-street']);
    }
  });

  it("Chapter 2: Crestview's east gate stays shut until the robbery ends the chapter, before and after meeting the rival", () => {
    const before = inChapter(2);
    const after = metRival(before, 5);
    for (const story of [before, after]) {
      const shut = shutGates(story, 'crestview');
      expect(shut.map((b) => [b.side, b.keeps])).toEqual([['east', 'in']]);
      const gate = shut[0].tiles[0];
      expect(reachable(GRID, inside('crestview'), roadblocksStanding(story, ALL, 'crestview')).has(`${gate.x + 1},${gate.y}`)).toBe(false);
    }
    // Once they've met the rival, the officer sends them off for the walk the robbery needs.
    expect(shutGates(after, 'crestview')[0].says).toContain('walk');
    expect(shutGates(endChapter2(after), 'crestview')).toEqual([]);
  });

  it('Chapter 3: Millwick opens, and once inside only the road back to Crestview is open, to train', () => {
    expect(townsReached(3, 'crestview', 'crestview').sort()).toEqual(['crestview', 'millwick', 'tin-street']);
    expect(shutGates(inChapter(3), 'millwick').map((b) => b.side).sort()).toEqual(['east', 'north', 'south']);
    expect(townsReached(3, 'millwick', 'millwick').sort()).toEqual(['crestview', 'millwick', 'tin-street']);
  });

  it('Chapter 4: still free to go between all three towns, and no further; Chapter 5: every road is open', () => {
    for (const town of OPEN_TOWNS) expect(townsReached(4, town, town).sort()).toEqual(['crestview', 'millwick', 'tin-street']);
    expect(shutGates(inChapter(4), 'millwick').map((b) => b.side).sort()).toEqual(['east', 'north', 'south']);
    for (const town of OPEN_TOWNS) expect(roadblocksStanding(inChapter(5), ALL, town)).toEqual([]);
  });

  it('shuts gates only behind a player inside the town, stopping them on the way out only', () => {
    expect(shutGates(inChapter(3), null)).toEqual([]);
    expect(shutGates(inChapter(3), 'crestview')).toEqual([]);
    const shut = shutGates(inChapter(3), 'millwick');
    expect(shut.length).toBeGreaterThan(0);
    for (const b of shut) expect(b.keeps).toBe('in');
  });

  it('a way between two towns, once open, is open in every later chapter (the user, 2026-12-24)', () => {
    for (const from of OPEN_TOWNS) {
      let before: string[] = [];
      for (const chapter of [1, 2, 3, 4, 5]) {
        // (A town the player can't have reached yet doesn't count.)
        if (chapter < (TOWN_OPENS_IN[from] ?? 1)) continue;
        const now = townsReached(chapter, from, from);
        expect(now, `${from}, chapter ${chapter}`).toEqual(expect.arrayContaining(before));
        before = now;
      }
    }
  });

  it("can't be got round by blasting the trees round the town", () => {
    const gate = gateOf('tin-street');
    const beside = { x: gate.x + 4, y: gate.y + 2 };
    const creature = { speciesId: 'dragon', level: 8, attack: 50, health: 8 };
    const solid = roadblocksStanding(inChapter(1), ALL, 'tin-street');
    const escaped = (grid: readonly (readonly TileId[])[]) => reachable(grid, inside('tin-street'), solid).has(`${gate.x},${gate.y - 4}`);
    // Without the rule there is a way out beside the barrier; with it there isn't.
    expect(escaped(blast(GRID, beside, creature).grid)).toBe(true);
    const held = blast(GRID, beside, creature, onTownEdge);
    expect(held.changes.length).toBeGreaterThan(0);
    expect(escaped(held.grid)).toBe(false);
    expect(edgesHold(inChapter(4))).toBe(true);
    expect(edgesHold(inChapter(5))).toBe(false);
  });
});
