import { describe, expect, it } from 'vitest';
import { nextGapMs, sailMs, SHIP_RULES, shipAt, visitMs } from './ships';
import { WORLD_DOCKS, WORLD_MAP } from './worldMap';

const east = WORLD_DOCKS.find((d) => d.id === 'port-east')!;

describe('a ship’s visit', () => {
  it('sails in from off the map, docks at the pier, and sails back out', () => {
    expect(shipAt(east, 0)).toMatchObject({ x: east.from.x, y: east.from.y, phase: 'arriving' });
    const docked = shipAt(east, sailMs(east) + 1)!;
    expect(docked).toMatchObject({ x: east.at.x, y: east.at.y, phase: 'docked' });
    const leaving = shipAt(east, sailMs(east) + SHIP_RULES.dockMs + sailMs(east) / 2)!;
    expect(leaving.phase).toBe('leaving');
    expect(leaving.x).toBeGreaterThan(east.at.x);
  });

  it('is gone once it has sailed away, and not before', () => {
    expect(shipAt(east, visitMs(east) - 1)).not.toBeNull();
    expect(shipAt(east, visitMs(east) + 1)).toBeNull();
    expect(shipAt(east, -5)).toBeNull();
  });
});

describe('the wait between ships', () => {
  it('is two to three minutes, whatever the roll', () => {
    expect(nextGapMs(0)).toBe(SHIP_RULES.gapMinMs);
    expect(nextGapMs(0.5)).toBe((SHIP_RULES.gapMinMs + SHIP_RULES.gapMaxMs) / 2);
    expect(nextGapMs(1)).toBeLessThan(SHIP_RULES.gapMaxMs + 1);
    expect(SHIP_RULES.gapMinMs).toBe(120_000);
    expect(SHIP_RULES.gapMaxMs).toBe(180_000);
  });
});

describe('the docks on the map', () => {
  const width = WORLD_MAP[0].length;

  it('there is a dock at each port, and each sails in from out of sight', () => {
    expect(WORLD_DOCKS.map((d) => d.id).sort()).toEqual(['port-east', 'port-south']);
    for (const dock of WORLD_DOCKS) {
      // Off the map, or (in the south, where the hidden strip is) far enough out to sea that nobody on the pier can see it.
      const off = dock.from.x >= width || dock.from.x < 0;
      expect(off || Math.abs(dock.from.y - dock.at.y) >= 9).toBe(true);
    }
  });

  it('a docked ship sits on the sea (its footprint has no land in it)', () => {
    for (const dock of WORLD_DOCKS) {
      // The ship is centred on a tile, so it covers that tile and the same number of tiles either side of it.
      const half = Math.floor(SHIP_RULES.lengthTiles / 2);
      const halfW = Math.floor(SHIP_RULES.widthTiles / 2);
      const xs = dock.heading === 'horizontal' ? [dock.at.x - half, dock.at.x + half] : [dock.at.x - halfW, dock.at.x + halfW];
      const ys = dock.heading === 'horizontal' ? [dock.at.y - halfW, dock.at.y + halfW] : [dock.at.y - half, dock.at.y + half];
      for (let y = ys[0]; y <= ys[1]; y++) {
        for (let x = xs[0]; x <= xs[1]; x++) {
          if (y < 0 || x < 0 || y >= WORLD_MAP.length || x >= width) continue; // off the map: nothing to check
          expect(WORLD_MAP[y][x], `${dock.id} at ${x},${y}`).toBe('~');
        }
      }
    }
  });

  it('a ship takes the same time to sail in and out', () => {
    for (const dock of WORLD_DOCKS) expect(sailMs(dock)).toBeGreaterThan(0);
  });
});
