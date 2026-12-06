import { describe, expect, it } from 'vitest';
import { buildTown } from './townBuilder';
import { findBuildings } from './buildings';
import { TOWNS } from './worldMap';
import { buildingArt, MUNICIPAL_EDGE_COLOUR, MUNICIPAL_EDGE_PX, MUNICIPAL_FACADE_COLOUR, ROOF_COLOURS, roofLook } from '../entities/buildingArt';

describe('the municipal building', () => {
  it('every generated town has exactly one, of every type, across the seeds', () => {
    for (const type of ['rural', 'suburban', 'urban'] as const) {
      for (let seed = 1; seed <= 30; seed++) {
        const town = buildTown(seed, type);
        const municipal = findBuildings(town.rows).filter((b) => b.kind === 'municipal');
        expect(municipal, `${type} town, seed ${seed}`).toHaveLength(1);
      }
    }
  });

  it('every hand-drawn town has exactly one', () => {
    for (const town of Object.values(TOWNS)) {
      expect(findBuildings(town.rows).filter((b) => b.kind === 'municipal'), town.name).toHaveLength(1);
    }
  });

  it('has a white roof with a thick gold outline and white brick', () => {
    expect(ROOF_COLOURS.municipal).toBe(0xffffff);
    const look = roofLook('municipal');
    expect(look).toEqual({ edge: MUNICIPAL_EDGE_COLOUR, edgePx: MUNICIPAL_EDGE_PX, facade: MUNICIPAL_FACADE_COLOUR });
    const rects = buildingArt({ x: 0, y: 0, width: 3, height: 3 }, () => true, ROOF_COLOURS.municipal, look);
    expect(rects.some((r) => r.colour === MUNICIPAL_EDGE_COLOUR && r.width === MUNICIPAL_EDGE_PX)).toBe(true);
    expect(rects.some((r) => r.colour === MUNICIPAL_FACADE_COLOUR)).toBe(true);
  });
});
