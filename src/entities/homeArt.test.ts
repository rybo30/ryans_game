import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../world/tiles';
import { WORLD_BUILDINGS } from '../world/worldMap';
import { homeArt, homeArtKey, homeVariant, isTenement, onlyStanding, ruinedHomeArt } from './homeArt';

const HOMES = WORLD_BUILDINGS.filter((b) => b.kind === 'home');

describe('how homes look', () => {
  it('keeps every piece of every home in the world inside its own walls', () => {
    expect(HOMES.length).toBeGreaterThan(100);
    for (const home of HOMES) {
      for (const r of homeArt(home)) {
        const inside = r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.x + r.width <= home.width * TILE_SIZE && r.y + r.height <= home.height * TILE_SIZE;
        expect(inside, `${home.id} ${JSON.stringify(r)}`).toBe(true);
      }
    }
  });

  it('shares a picture only between homes that look alike, and there are few enough to draw once each', () => {
    const pictures = new Map<string, string>();
    for (const home of HOMES) {
      const art = JSON.stringify(homeArt(home));
      expect(pictures.get(homeArtKey(home)) ?? art).toBe(art);
      pictures.set(homeArtKey(home), art);
    }
    expect(pictures.size).toBeLessThan(100);
  });

  it('paints neighbours differently, every colour somewhere', () => {
    expect(new Set(HOMES.filter((h) => !isTenement(h)).map(homeVariant)).size).toBe(6);
    expect(new Set(HOMES.filter(isTenement).map(homeVariant)).size).toBe(3);
  });

  it('draws only what still stands when part of a home is gone, and nothing once it all is', () => {
    const home = HOMES[0];
    const left = onlyStanding(home, homeArt(home), (x) => x < 2);
    expect(left.length).toBeGreaterThan(0);
    for (const r of left) expect(r.x + r.width).toBeLessThanOrEqual(2 * TILE_SIZE);
    expect(onlyStanding(home, homeArt(home), () => false)).toEqual([]);
  });

  it('makes a ruin darker, in the same shape', () => {
    const home = HOMES[0];
    const shape = (r: { x: number; y: number; width: number; height: number }) => [r.x, r.y, r.width, r.height];
    expect(ruinedHomeArt(home).map(shape)).toEqual(homeArt(home).map(shape));
    expect(ruinedHomeArt(home)).not.toEqual(homeArt(home));
  });
});
