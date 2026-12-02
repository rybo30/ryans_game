import { describe, expect, it } from 'vitest';
import { findBuildings } from './buildings';
import { parseAsciiMap, SOLID_TILES } from './tiles';
import { rulesBroken } from './townBuilder';
import { CRESTVIEW } from './towns/crestview';
import { TIN_STREET } from './towns/tinStreet';
import { buildBoard, connected, COUNTY, planBoard, roadSides, sketchBoard, type BoardPlan } from './worldBoard';
import { composeWorld, edgeProblems } from './worldMap';

const STORY = { '0,1': CRESTVIEW, '0,2': TIN_STREET };

/** How many roads each square has. */
function roadCounts(plan: BoardPlan): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(Object.keys(plan.types).map((k) => [k, 0]));
  for (const r of plan.roads) {
    counts[`${r.a.col},${r.a.row}`]++;
    counts[`${r.b.col},${r.b.row}`]++;
  }
  return counts;
}

describe('planning the board', () => {
  const sizes = [
    { across: 1, down: 1 },
    { across: 2, down: 1 },
    { across: 3, down: 3 },
  ];

  it('repeats the county pattern, so the mix of farms, suburbs and cities is the same at any size', () => {
    const perCounty = { rural: 0, suburban: 0, urban: 0 };
    const letters: Record<string, keyof typeof perCounty> = { R: 'rural', S: 'suburban', U: 'urban' };
    for (const row of COUNTY) for (const ch of row) perCounty[letters[ch]]++;
    for (const counties of sizes) {
      const plan = planBoard(1, { counties });
      const n = counties.across * counties.down;
      const types = Object.values(plan.types);
      expect(types.filter((t) => t === 'rural')).toHaveLength(perCounty.rural * n);
      expect(types.filter((t) => t === 'suburban')).toHaveLength(perCounty.suburban * n);
      expect(types.filter((t) => t === 'urban')).toHaveLength(perCounty.urban * n);
    }
  });

  it('joins every town by road; farm towns have exactly one road, cities one on every side', () => {
    for (const counties of sizes) {
      for (let seed = 1; seed <= 10; seed++) {
        const plan = planBoard(seed, { counties });
        expect(connected(plan).size).toBe(plan.cols * plan.rows);
        const counts = roadCounts(plan);
        for (const [at, type] of Object.entries(plan.types)) {
          if (type === 'rural') expect(counts[at], `farm at ${at}`).toBe(1);
          if (type === 'urban') expect(counts[at], `city at ${at}`).toBe(4);
        }
        for (const r of plan.roads) {
          expect(Math.abs(r.a.col - r.b.col) + Math.abs(r.a.row - r.b.row)).toBe(1);
          expect(plan.types[`${r.a.col},${r.a.row}`] === 'rural' && plan.types[`${r.b.col},${r.b.row}`] === 'rural').toBe(false);
        }
      }
    }
  });

  it('gives the same plan for the same seed', () => {
    expect(planBoard(5, { counties: { across: 2, down: 2 } })).toEqual(planBoard(5, { counties: { across: 2, down: 2 } }));
  });

  it("places hand-drawn towns, keeping to the roads they were drawn with", () => {
    const plan = planBoard(1, { counties: { across: 1, down: 1 }, fixed: STORY });
    expect(roadSides(plan, { col: 0, row: 2 })).toEqual(['north']); // Tin Street: only north, to Crestview
    expect(roadSides(plan, { col: 0, row: 1 }).sort()).toEqual(['east', 'south']); // Crestview: the city, and Tin Street
  });

  it("refuses a hand-drawn town on the wrong kind of square", () => {
    expect(() => planBoard(1, { counties: { across: 1, down: 1 }, fixed: { '1,1': TIN_STREET } })).toThrow(/Tin Street is rural, but square 1,1 is for a urban town/);
  });

  it('sketches the board as letters and roads', () => {
    const sketch = sketchBoard(planBoard(1, { counties: { across: 1, down: 1 }, fixed: STORY }));
    expect(sketch).toHaveLength(5);
    expect(sketch[2]).toBe('S - U - S');
    expect(sketch[3][0]).toBe('|'); // Crestview down to Tin Street
  });
});

describe('building the board', () => {
  const board = buildBoard(1, { counties: { across: 1, down: 1 }, fixed: STORY });
  const world = composeWorld(board.pieces, board.roadTiles);

  it('builds every town to the rules, with its gates where its roads are', () => {
    for (const [at, town] of Object.entries(board.towns)) {
      const [col, row] = at.split(',').map(Number);
      expect(town.gates.map((g) => g.side).sort(), town.name).toEqual(roadSides(board.plan, { col, row }).sort());
      expect(edgeProblems(town), town.name).toEqual([]);
      if (town !== CRESTVIEW && town !== TIN_STREET) expect(rulesBroken(town), town.name).toEqual([]);
    }
    expect(board.towns['0,1']).toBe(CRESTVIEW);
    expect(board.towns['0,2']).toBe(TIN_STREET);
  });

  it('gives every town its own name and id', () => {
    const towns = Object.values(board.towns);
    expect(new Set(towns.map((t) => t.name)).size).toBe(towns.length);
    expect(new Set(towns.map((t) => t.id)).size).toBe(towns.length);
  });

  it('lays out towns and roads without overlapping, and you can walk from Tin Street to every door', () => {
    const grid = parseAsciiMap(world);
    const tin = board.pieces.find((p) => p.id === 'tin-street')!;
    const start = { x: tin.at.x + 19, y: tin.at.y + 13 };
    const seen = new Set([`${start.x},${start.y}`]);
    const stack = [start];
    while (stack.length > 0) {
      const { x, y } = stack.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tile = grid[y + dy]?.[x + dx];
        const k = `${x + dx},${y + dy}`;
        if (tile !== undefined && !SOLID_TILES.includes(tile) && !seen.has(k)) {
          seen.add(k);
          stack.push({ x: x + dx, y: y + dy });
        }
      }
    }
    const doors = findBuildings(world);
    expect(doors.length).toBe(Object.values(board.towns).reduce((n, t) => n + findBuildings(t.rows).length, 0));
    for (const b of doors) expect(seen.has(`${b.door.x},${b.door.y}`), `door at (${b.door.x}, ${b.door.y})`).toBe(true);
  });

  it('builds bigger boards too', () => {
    const big = buildBoard(2, { counties: { across: 2, down: 2 } });
    expect(Object.keys(big.towns)).toHaveLength(36);
    expect(() => composeWorld(big.pieces, big.roadTiles)).not.toThrow();
  });
});
