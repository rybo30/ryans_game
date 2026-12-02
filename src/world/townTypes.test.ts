import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILES, FARMLAND_RULES, townProfile, townTypeProblems, typeForBuildings } from './townTypes';
import { TOWNS } from './worldMap';

/** A small home: 3 tiles wide, 2 tall, door at the bottom. */
const HOME = ['###', '#h#'];

/** A map made of `count` small homes in a row, with `around` (a row of text) above and below, and a column of it either side. */
function village(count: number, ground: string, fieldsAround: boolean): string[] {
  const inner = Array.from({ length: count }, () => HOME);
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

  it('a town with too many or too few buildings for its type is caught', () => {
    expect(townTypeProblems('Bigton', 'rural', village(10, 'f', true))).toContain(
      'Bigton is rural, so it needs 1 to 9 buildings, but has 10 (that makes it suburban).',
    );
    expect(townTypeProblems('Smallton', 'suburban', village(3, '.', false))[0]).toBe(
      'Smallton is suburban, so it needs 10 to 99 buildings, but has 3 (that makes it rural).',
    );
  });

  it('a suburb needs some farmland, but less than a farm town', () => {
    const none = village(10, '.', false);
    expect(townTypeProblems('Lawnton', 'suburban', none)).toEqual(["Lawnton is suburban, so it needs some farmland ('f'), but has none."]);
    const some = none.map((row, y) => (y === 0 ? 'ff' + row.slice(2) : row));
    expect(townTypeProblems('Lawnton', 'suburban', some)).toEqual([]);
    const lots = village(10, 'f', true);
    expect(townTypeProblems('Fieldton', 'suburban', lots)[0]).toMatch(/^Fieldton is suburban, so its farmland must be under 25% of the town, but it's \d+%\.$/);
  });

  it('a city has no farmland', () => {
    // 100 small homes side by side, with one field tile in the corner.
    const city = ['f' + '.'.repeat(400), '###.'.repeat(100) + '.', '#h#.'.repeat(100) + '.'];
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
