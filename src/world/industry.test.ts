import { describe, expect, it } from 'vitest';
import { findBuildings } from './buildings';
import { MATERIALS } from './industry';
import { buildTown, rulesBroken } from './townBuilder';
import { CRESTVIEW } from './towns/crestview';
import { TIN_STREET } from './towns/tinStreet';
import { buildBoard, COUNTY } from './worldBoard';
import { TOWNS } from './worldMap';

const kinds = (rows: readonly string[]) => findBuildings(rows).map((b) => `${b.id}:${b.kind}`);

describe('mining towns and factories on the map', () => {
  it('a mining town is a farm town whose barns are mine heads and whose fields are quarry, laid out just the same', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const farm = buildTown(seed, 'rural', { name: 'Ashford' });
      const mine = buildTown(seed, 'rural', { name: 'Ashford', mine: 'gold' });
      expect(rulesBroken(mine)).toEqual([]);
      expect(mine.industry).toBe('gold');
      expect(mine.rows.join('')).not.toContain('f');
      expect(mine.rows.join('')).toContain('q');
      expect(kinds(mine.rows)).toEqual(kinds(farm.rows).map((k) => k.replace(':farm', ':mine')));
      expect(mine.rows.map((r) => r.replace(/q/g, 'f').replace(/m/g, 'b'))).toEqual(farm.rows);
    }
  });

  it('a factory suburb has one factory, in place of a home just past its warehouse, and is otherwise the same', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const plain = buildTown(seed, 'suburban', { name: 'Ashford' });
      const works = buildTown(seed, 'suburban', { name: 'Ashford', factory: 'silver' });
      expect(rulesBroken(works)).toEqual([]);
      expect(works.industry).toBe('silver');
      const before = findBuildings(plain.rows);
      const after = findBuildings(works.rows);
      expect(after.filter((b) => b.kind === 'factory')).toHaveLength(1);
      const doorsAndKinds = (list: typeof before) => list.map((b) => `${b.door.x},${b.door.y}:${b.kind}`).sort();
      const gone = doorsAndKinds(before).filter((k) => !doorsAndKinds(after).includes(k));
      const added = doorsAndKinds(after).filter((k) => !doorsAndKinds(before).includes(k));
      expect(gone).toHaveLength(1);
      expect(gone[0]).toMatch(/:home$/);
      expect(added).toEqual([gone[0].replace(':home', ':factory')]);
    }
  });

  it('the rules turn away mines outside farm towns, farms in mining towns, and quarry with no mine', () => {
    const farm = buildTown(1, 'rural', { name: 'Ashford' });
    expect(rulesBroken({ ...farm, rows: farm.rows.map((r) => r.replace('f', 'q')) }).join(' ')).toContain('quarry');
    expect(() => buildTown(1, 'suburban', { mine: 'gold' })).toThrow();
    expect(() => buildTown(1, 'rural', { factory: 'gold' })).toThrow();
  });

  it('every county has a mining town and a factory suburb for each material, the factories in its smallest suburbs, and never in a hand-drawn town', () => {
    for (const seed of [1, 2, 3]) {
      const board = buildBoard(seed, { counties: { across: 2, down: 2 }, fixed: { '1,3': CRESTVIEW, '1,4': TIN_STREET } });
      for (let cy = 0; cy < 2; cy++) {
        for (let cx = 0; cx < 2; cx++) {
          const inCounty = Object.entries(board.towns).filter(([at]) => {
            const [col, row] = at.split(',').map(Number);
            return Math.floor(col / COUNTY[0].length) === cx && Math.floor(row / COUNTY.length) === cy;
          });
          const mines = inCounty.filter(([, t]) => t.type === 'rural' && t.industry);
          const factories = inCounty.filter(([, t]) => t.type === 'suburban' && t.industry);
          expect(mines.map(([, t]) => t.industry).sort()).toEqual([...MATERIALS].sort());
          expect(factories.map(([, t]) => t.industry).sort()).toEqual([...MATERIALS].sort());
          for (const [, t] of [...mines, ...factories]) expect([CRESTVIEW.id, TIN_STREET.id]).not.toContain(t.id);
          const size = (rows: readonly string[]) => findBuildings(rows).length;
          const biggestFactoryTown = Math.max(...factories.map(([, t]) => size(t.rows)));
          const others = inCounty.filter(([, t]) => t.type === 'suburban' && !t.industry && t.id !== CRESTVIEW.id);
          for (const [, t] of others) expect(size(t.rows)).toBeGreaterThanOrEqual(biggestFactoryTown);
        }
      }
    }
  });

  it('the world has its mining towns and factories', () => {
    const industrial = Object.values(TOWNS).filter((t) => t.industry);
    expect(industrial.filter((t) => t.type === 'rural')).toHaveLength(MATERIALS.length);
    expect(industrial.filter((t) => t.type === 'suburban')).toHaveLength(MATERIALS.length);
  });
});
