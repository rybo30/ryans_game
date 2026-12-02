import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILES, FARMLAND_RULES, townProfile, townTypeProblems, typeForBuildings } from './townTypes';
import { TOWNS } from './worldMap';

/** A small home: 3 tiles wide, 2 tall, door at the bottom. */
const HOME = ['###', '#h#'];

/** A small farm: the same shape as a home, with a barn door. */
const FARM = ['###', '#b#'];

/** A small warehouse: the same shape again, with a warehouse door. */
const WAREHOUSE = ['###', '#w#'];

/**
 * A map of `count` small buildings in a row (the last `farms` of them farms,
 * the first `warehouses` warehouses), on `ground`, with a ring of fields or
 * of `ground` around them.
 */
function village(count: number, ground: string, fieldsAround: boolean, farms = 1, warehouses = 0): string[] {
  const inner = Array.from({ length: count }, (_, i) => (i >= count - farms ? FARM : i < warehouses ? WAREHOUSE : HOME));
  const width = count * 4 + 1;
  const edge = fieldsAround ? 'f' : ground;
  const line = (cells: string) => edge + cells.padEnd(width - 2, ground) + edge;
  const rows = [edge.repeat(width)];
  for (let r = 0; r < 2; r++) rows.push(line(inner.map((h) => h[r] + ground).join('').slice(0, width - 2)));
  rows.push(edge.repeat(width));
  return rows;
}

describe('town types', () => {
  for (const town of Object.values(TOWNS)) {
    it(`${town.name} (${town.type}) follows its type's rules`, () => {
      expect(townTypeProblems(town.name, town.type, town.rows)).toEqual([]);
    });
  }

  it('Tin Street is a rural farming hamlet, and Crestview a suburb', () => {
    expect(TOWNS['tin-street'].type).toBe('rural');
    expect(TOWNS['crestview'].type).toBe('suburban');
  });

  it('the type follows from the number of buildings: under 10 rural, 10 to 99 suburban, 100 or more urban', () => {
    expect(typeForBuildings(1)).toBe('rural');
    expect(typeForBuildings(9)).toBe('rural');
    expect(typeForBuildings(10)).toBe('suburban');
    expect(typeForBuildings(99)).toBe('suburban');
    expect(typeForBuildings(100)).toBe('urban');
    expect(typeForBuildings(2000)).toBe('urban');
  });

  it('a rural town ringed by fields passes', () => {
    const rows = village(3, 'f', true);
    expect(townTypeProblems('Farmton', 'rural', rows)).toEqual([]);
  });

  it('a rural town must have farmland on every side, and enough of it', () => {
    const bare = village(3, '.', false);
    const problems = townTypeProblems('Bareton', 'rural', bare);
    expect(problems).toContain(`Bareton is rural, so at least ${FARMLAND_RULES.ruralMinPercent}% of it must be farmland ('f'), but only 0% is.`);
    expect(problems).toContain("Bareton is rural, so farmland must surround it, but there's none north of its buildings.");
    expect(problems).toContain("Bareton is rural, so farmland must surround it, but there's none east of its buildings.");

    // Fields everywhere except the west side.
    const noWest = village(3, 'f', true).map((row) => '.' + row.slice(1));
    expect(townTypeProblems('Halfton', 'rural', noWest)).toEqual(["Halfton is rural, so farmland must surround it, but there's none west of its buildings."]);
  });

  it('farm towns and suburbs have a farm or more, and a farm town without one is caught', () => {
    expect(townTypeProblems('Farmless', 'rural', village(3, 'f', true, 0))).toEqual([
      "Farmless is rural, so it needs 1 to 3 farms (buildings with a barn door, 'b'), but has 0.",
    ]);
    expect(townTypeProblems('Farmton', 'rural', village(3, 'f', true, 1))).toEqual([]);
  });

  it('a town with too many or too few buildings for its type is caught', () => {
    expect(townTypeProblems('Bigton', 'rural', village(10, 'f', true))).toContain(
      'Bigton is rural, so it needs 1 to 9 buildings, but has 10 (that makes it suburban).',
    );
    expect(townTypeProblems('Smallton', 'suburban', village(3, '.', false))[0]).toBe(
      'Smallton is suburban, so it needs 10 to 99 buildings, but has 3 (that makes it rural).',
    );
  });

  it('a suburb needs some farmland, but less than a farm town', () => {
    const none = village(10, '.', false, 1, 1);
    expect(townTypeProblems('Lawnton', 'suburban', none)).toEqual(["Lawnton is suburban, so it needs some farmland ('f'), but has none."]);
    const some = none.map((row, y) => (y === 0 ? 'ff' + row.slice(2) : row));
    expect(townTypeProblems('Lawnton', 'suburban', some)).toEqual([]);
    const lots = village(10, 'f', true, 1, 1);
    expect(townTypeProblems('Fieldton', 'suburban', lots)[0]).toMatch(/^Fieldton is suburban, so its farmland must be under 25% of the town, but it's \d+%\.$/);
  });

  it('every suburb has a warehouse, and farm towns and cities none (yet)', () => {
    const suburb = (warehouses: number) => village(10, '.', false, 1, warehouses).map((row, y) => (y === 0 ? 'ff' + row.slice(2) : row));
    expect(townTypeProblems('Lawnton', 'suburban', suburb(0))).toEqual([
      "Lawnton is suburban, so it needs 1 to 2 warehouses (buildings with a warehouse door, 'w'), but has 0.",
    ]);
    expect(townTypeProblems('Lawnton', 'suburban', suburb(2))).toEqual([]);
    expect(townTypeProblems('Lawnton', 'suburban', suburb(3))[0]).toMatch(/needs 1 to 2 warehouses/);
    expect(townTypeProblems('Farmton', 'rural', village(3, 'f', true, 1, 1))).toEqual([
      "Farmton is rural, so it needs 0 warehouses (buildings with a warehouse door, 'w'), but has 1.",
    ]);
  });

  it('a city has depots, and other towns none', () => {
    const city = ['.'.repeat(401), '###.'.repeat(100) + '.', '#h#.'.repeat(100) + '.'];
    expect(townTypeProblems('Bigcity', 'urban', city)).toEqual(["Bigcity is urban, so it needs at least 1 depots (buildings with a depot door, 'd'), but has 0."]);
    const suburb = village(10, '.', false, 1, 1).map((row, y) => (y === 0 ? 'ff' + row.slice(2) : y === 2 ? row.replace('#h#', '#d#') : row));
    expect(townTypeProblems('Lawnton', 'suburban', suburb)).toEqual(["Lawnton is suburban, so it needs 0 depots (buildings with a depot door, 'd'), but has 1."]);
  });

  it('a city has no farmland', () => {
    // 100 small buildings side by side (99 homes and a depot), with one field tile in the corner.
    const city = ['f' + '.'.repeat(400), '###.'.repeat(100) + '.', '#d#.' + '#h#.'.repeat(99) + '.'];
    expect(townTypeProblems('Farmcity', 'urban', [city[0].replace('f', '.'), city[1], '#d#.#b#.' + city[2].slice(8)])).toEqual([
      "Farmcity is urban, so it needs 0 farms (buildings with a barn door, 'b'), but has 1.",
    ]);
    expect(townTypeProblems('Bigcity', 'urban', city)).toEqual(["Bigcity is urban, so it can't have farmland, but has 1 tiles of it (first at (0, 0))."]);
    expect(townTypeProblems('Bigcity', 'urban', city.map((r) => r.replace('f', '.')))).toEqual([]);
  });

  it("a town's profile is its type's defaults with the town's own changes", () => {
    expect(townProfile('urban')).toEqual(DEFAULT_PROFILES.urban);
    expect(townProfile('rural', { startingGangs: 1 })).toEqual({ ...DEFAULT_PROFILES.rural, startingGangs: 1 });
    expect(TOWNS['tin-street'].profile.startingGangs).toBe(1);
    expect(TOWNS['crestview'].profile.emptyStorefronts).toBe(1);
  });
});
