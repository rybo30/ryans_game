/**
 * The world board: towns laid out like a chessboard, joined by roads.
 *
 * The board is made of counties side by side, and every county is the same
 * pattern of squares (COUNTY, below): a city in the middle, a ring of
 * suburbs around it, and a ring of farm towns around those, like a real
 * city and its countryside. So however big the board is, the mix of farms,
 * suburbs and cities stays the same, and a world of 25 towns works like a
 * world of 1,000.
 *
 * Roads join neighbouring squares (north, south, east and west, never
 * diagonally):
 * - cities and suburbs are joined to every neighbouring city and suburb, so
 *   a city always has a road out on every side;
 * - a farm town has one road of its own, to a neighbouring suburb or city
 *   (picked at random), so nothing passes through its fields. A farm with
 *   no suburb or city next to it (a corner of the ring) joins a
 *   neighbouring farm that has a road, which then carries two;
 * - highways join neighbouring counties: across the middle of the edge
 *   they share, from the farm town on one side to the farm town on the
 *   other, so you can drive from one city to the next.
 *
 * Hand-drawn towns (Tin Street, Crestview) can be placed on chosen squares;
 * their roads are the gates they were drawn with. Every other square gets a
 * town from the town builder, with roads out on the sides it needs.
 *
 * Each row and column of the board is as wide as its biggest town, with a
 * gap between them for the roads, so towns never overlap.
 */

import { SeededRandom } from '../simulation/random';
import type { Gate, Side } from './gates';
import { buildTown, townIdFor, townName } from './townBuilder';
import type { TownType } from './townTypes';
import { findBuildings } from './buildings';
import { MATERIALS, type Material } from './industry';
import type { MapPiece, Town } from './worldMap';

/**
 * One county, as text: R a farm town (rural), S a suburb, U a city (urban).
 * The board repeats it. Edit it to change the mix of the whole world.
 */
export const COUNTY: readonly string[] = [
  'RRRRR',
  'RSSSR',
  'RSUSR',
  'RSSSR',
  'RRRRR',
];

const LETTERS: Readonly<Record<string, TownType>> = { R: 'rural', S: 'suburban', U: 'urban' };

export const BOARD_RULES = {
  /** Tiles of forest between neighbouring rows and columns of towns, where the roads run. */
  gap: 10,
} as const;

export interface Square {
  col: number;
  row: number;
}

const key = (s: Square) => `${s.col},${s.row}`;

/** A road between two neighbouring squares; `a` is north or west of `b`. */
export interface BoardRoad {
  a: Square;
  b: Square;
}

/** Which squares hold which kind of town, and where the roads go. */
export interface BoardPlan {
  cols: number;
  rows: number;
  /** Each square's type, by "col,row". */
  types: Readonly<Record<string, TownType>>;
  roads: readonly BoardRoad[];
}

/** A built board: its towns, where they go, and the roads between them as tiles. */
export interface Board {
  plan: BoardPlan;
  /** Every town, by "col,row". */
  towns: Readonly<Record<string, Town>>;
  /** Where each town goes, in world tiles. */
  pieces: readonly MapPiece[];
  /** Every road tile, in world tiles. */
  roadTiles: readonly { x: number; y: number }[];
  /** Where each column and row of squares starts, and how wide or tall it is, in world tiles. */
  colStart: readonly number[];
  colWidth: readonly number[];
  rowStart: readonly number[];
  rowHeight: readonly number[];
}

export interface BoardOptions {
  /** Counties across and down. */
  counties: { across: number; down: number };
  /** Hand-drawn towns on chosen squares, by "col,row". Their types must match the county pattern. */
  fixed?: Readonly<Record<string, Town>>;
}

/** The side of `from` that faces its neighbour `to`. */
export function sideFacing(from: Square, to: Square): Side {
  if (to.col > from.col) return 'east';
  if (to.col < from.col) return 'west';
  return to.row > from.row ? 'south' : 'north';
}

/** A board's own random stream. */
function boardRandom(seed: number): SeededRandom {
  return new SeededRandom((Math.imul(seed ^ 0x9e3779b9, 2654435761) >>> 0) ^ 0x5bd1e995);
}

/**
 * Decides which kind of town goes on every square and where the roads go.
 * Throws if the towns can't all be joined up (which the tests make sure
 * never happens with the county pattern).
 */
export function planBoard(seed: number, options: BoardOptions): BoardPlan {
  const random = boardRandom(seed);
  const cols = COUNTY[0].length * options.counties.across;
  const rows = COUNTY.length * options.counties.down;
  const fixed = options.fixed ?? {};
  const types: Record<string, TownType> = {};
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const type = LETTERS[COUNTY[row % COUNTY.length][col % COUNTY[0].length]];
      if (!type) throw new Error(`The county pattern has an unknown letter at (${col % COUNTY[0].length}, ${row % COUNTY.length}).`);
      types[key({ col, row })] = type;
    }
  }
  for (const [at, town] of Object.entries(fixed)) {
    if (types[at] !== town.type) throw new Error(`${town.name} is ${town.type}, but square ${at} is for a ${types[at] ?? 'nothing (off the board)'} town.`);
  }

  const neighbours = (s: Square): Square[] =>
    [
      { col: s.col, row: s.row - 1 },
      { col: s.col + 1, row: s.row },
      { col: s.col, row: s.row + 1 },
      { col: s.col - 1, row: s.row },
    ].filter((n) => n.col >= 0 && n.row >= 0 && n.col < cols && n.row < rows);
  /** Whether a square can have a road on a side: any generated town can; a hand-drawn one only where it has a gate. */
  const canOpen = (s: Square, side: Side) => {
    const town = fixed[key(s)];
    return !town || town.gates.some((g) => g.side === side);
  };
  /** Whether two squares are in the same county. */
  const sameCounty = (a: Square, b: Square) =>
    Math.floor(a.col / COUNTY[0].length) === Math.floor(b.col / COUNTY[0].length) && Math.floor(a.row / COUNTY.length) === Math.floor(b.row / COUNTY.length);
  /** Whether two neighbouring squares can be joined by a road (hand-drawn towns only where they have gates). */
  const canJoin = (a: Square, b: Square) => canOpen(a, sideFacing(a, b)) && canOpen(b, sideFacing(b, a));
  const roads: BoardRoad[] = [];
  const withRoads = new Set<string>();
  const hasRoad = (s: Square) => withRoads.has(key(s));
  const squareAt = (k: string): Square => {
    const [col, row] = k.split(',').map(Number);
    return { col, row };
  };
  const addRoad = (x: Square, y: Square) => {
    const [a, b] = x.row < y.row || (x.row === y.row && x.col < y.col) ? [x, y] : [y, x];
    roads.push({ a, b });
    withRoads.add(key(a));
    withRoads.add(key(b));
  };

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const here = { col, row };
      const type = types[key(here)];
      if (type === 'rural') {
        // A farm town's one road: to a neighbouring suburb or city, at random (a hand-drawn one only the way its gate faces).
        const options = neighbours(here).filter((n) => types[key(n)] !== 'rural' && canJoin(here, n));
        if (options.length > 0) addRoad(here, options[Math.floor(random.next() * options.length)]);
      } else {
        // Cities and suburbs: joined to every city or suburb to the east and south (the rest join them from their side).
        for (const n of neighbours(here)) {
          const forward = n.row > row || n.col > col;
          if (forward && types[key(n)] !== 'rural' && canJoin(here, n)) addRoad(here, n);
        }
      }
    }
  }

  // Farms with no suburb or city to join join a neighbouring farm in their county that has a road, until every farm has one.
  for (let changed = true; changed; ) {
    changed = false;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const here = { col, row };
        if (types[key(here)] !== 'rural' || hasRoad(here)) continue;
        const options = neighbours(here).filter((n) => hasRoad(n) && sameCounty(here, n) && canJoin(here, n));
        if (options.length === 0) continue;
        addRoad(here, options[Math.floor(random.next() * options.length)]);
        changed = true;
      }
    }
  }
  const stranded = Object.keys(types).filter((k) => !hasRoad(squareAt(k)));
  if (stranded.length > 0) throw new Error(`Some towns have no road they can take: squares ${stranded.join('; ')}.`);

  // Highways between neighbouring counties, across the middle of the edge they share.
  const countyWidth = COUNTY[0].length;
  const countyHeight = COUNTY.length;
  for (let cy = 0; cy < options.counties.down; cy++) {
    for (let cx = 0; cx < options.counties.across; cx++) {
      const middle = { col: cx * countyWidth + Math.floor(countyWidth / 2), row: cy * countyHeight + Math.floor(countyHeight / 2) };
      if (cx + 1 < options.counties.across) {
        const a = { col: (cx + 1) * countyWidth - 1, row: middle.row };
        const b = { col: (cx + 1) * countyWidth, row: middle.row };
        if (canJoin(a, b)) addRoad(a, b);
      }
      if (cy + 1 < options.counties.down) {
        const a = { col: middle.col, row: (cy + 1) * countyHeight - 1 };
        const b = { col: middle.col, row: (cy + 1) * countyHeight };
        if (canJoin(a, b)) addRoad(a, b);
      }
    }
  }

  const plan: BoardPlan = { cols, rows, types, roads };
  for (const [at, town] of Object.entries(fixed)) {
    const [col, row] = at.split(',').map(Number);
    const sides = roadSides(plan, { col, row });
    for (const gate of town.gates) {
      if (!sides.includes(gate.side)) throw new Error(`${town.name}'s road out to the ${gate.side} doesn't lead to a town that can take it.`);
    }
  }
  const reached = connected(plan);
  const unreached = Object.keys(types).filter((k) => !reached.has(k));
  if (unreached.length > 0) throw new Error(`Some towns can't be reached by road: squares ${unreached.join('; ')}.`);
  return plan;
}

/** The sides of a square that have roads, the most important neighbour first (cities, then suburbs, then farms). */
export function roadSides(plan: BoardPlan, s: Square): Side[] {
  const rank: Record<TownType, number> = { urban: 0, suburban: 1, rural: 2 };
  return plan.roads
    .flatMap((r) => (key(r.a) === key(s) ? [r.b] : key(r.b) === key(s) ? [r.a] : []))
    .sort((x, y) => rank[plan.types[key(x)]] - rank[plan.types[key(y)]] || key(x).localeCompare(key(y)))
    .map((n) => sideFacing(s, n));
}

/** Every square reachable by road from the first one. */
export function connected(plan: BoardPlan): Set<string> {
  const links = new Map<string, string[]>();
  for (const r of plan.roads) {
    links.set(key(r.a), [...(links.get(key(r.a)) ?? []), key(r.b)]);
    links.set(key(r.b), [...(links.get(key(r.b)) ?? []), key(r.a)]);
  }
  const seen = new Set(['0,0']);
  const stack = ['0,0'];
  while (stack.length > 0) {
    for (const other of links.get(stack.pop()!) ?? []) {
      if (!seen.has(other)) {
        seen.add(other);
        stack.push(other);
      }
    }
  }
  return seen;
}

/** Plans the board, builds every town on it, and lays out the towns and roads in world tiles. */
export function buildBoard(seed: number, options: BoardOptions): Board {
  const plan = planBoard(seed, options);
  const fixed = options.fixed ?? {};
  const random = boardRandom(seed + 1);

  // Industry: in each county, one generated farm town for each material
  // becomes a mining town, at random (from a stream of its own, so the
  // towns' names and layouts stay as they were).
  const industryRandom = boardRandom(seed + 2);
  const countyOfSquare = (at: string) => {
    const [col, row] = at.split(',').map(Number);
    return `${Math.floor(col / COUNTY[0].length)},${Math.floor(row / COUNTY.length)}`;
  };
  const generatedOfType = (type: TownType) => {
    const byCounty = new Map<string, string[]>();
    for (let row = 0; row < plan.rows; row++) {
      for (let col = 0; col < plan.cols; col++) {
        const at = key({ col, row });
        if (fixed[at] || plan.types[at] !== type) continue;
        byCounty.set(countyOfSquare(at), [...(byCounty.get(countyOfSquare(at)) ?? []), at]);
      }
    }
    return byCounty;
  };
  const mineOf = new Map<string, Material>();
  for (const farmTowns of generatedOfType('rural').values()) {
    const left = [...farmTowns];
    for (const material of MATERIALS) {
      if (left.length === 0) break;
      const [at] = left.splice(Math.floor(industryRandom.next() * left.length), 1);
      mineOf.set(at, material);
    }
  }

  // Build the towns, each with roads out on the sides it needs, and a name of its own.
  const usedNames = new Set(Object.values(fixed).map((t) => t.name));
  const usedIds = new Set(Object.values(fixed).map((t) => t.id));
  const towns: Record<string, Town> = {};
  const build = (at: string, name: string, factory?: Material, arena?: boolean) => {
    const [col, row] = at.split(',').map(Number);
    const townSeed = Math.imul(seed + 1, 73856093) ^ Math.imul(col + 1, 19349663) ^ Math.imul(row + 1, 83492791);
    return buildTown(townSeed >>> 0, plan.types[at], { name, exits: roadSides(plan, { col, row }), mine: mineOf.get(at), factory, civic: arena });
  };
  for (let row = 0; row < plan.rows; row++) {
    for (let col = 0; col < plan.cols; col++) {
      const at = key({ col, row });
      if (fixed[at]) {
        towns[at] = fixed[at];
        continue;
      }
      let name = townName(() => random.next());
      for (let n = 2; usedNames.has(name) || usedIds.has(townIdFor(name)); n++) name = `${townName(() => random.next())}${n > 20 ? ` ${n}` : ''}`;
      usedNames.add(name);
      usedIds.add(townIdFor(name));
      towns[at] = build(at, name);
    }
  }
  // The biggest city (most buildings) gets the colosseum: rebuilt with it, from the same seed.
  const cities = Object.keys(towns).filter((at) => !fixed[at] && plan.types[at] === 'urban');
  if (cities.length > 0) {
    const size = (at: string) => findBuildings(towns[at].rows).length;
    const biggest = [...cities].sort((a, b) => size(b) - size(a) || a.localeCompare(b))[0];
    towns[biggest] = build(biggest, towns[biggest].name, undefined, true);
  }
  // The smallest generated suburbs of each county (fewest buildings), one
  // for each material, get a factory, built in place of a home.
  for (const suburbs of generatedOfType('suburban').values()) {
    const size = (at: string) => findBuildings(towns[at].rows).length;
    const smallest = [...suburbs].sort((a, b) => size(a) - size(b) || a.localeCompare(b)).slice(0, MATERIALS.length);
    smallest.forEach((at, i) => (towns[at] = build(at, towns[at].name, MATERIALS[i])));
  }

  // Columns and rows as wide as their biggest town, with a gap between.
  const size = (t: Town) => ({ w: t.rows[0].length, h: t.rows.length });
  const colWidth = Array.from({ length: plan.cols }, (_, c) => Math.max(...Array.from({ length: plan.rows }, (_, r) => size(towns[`${c},${r}`]).w)));
  const rowHeight = Array.from({ length: plan.rows }, (_, r) => Math.max(...Array.from({ length: plan.cols }, (_, c) => size(towns[`${c},${r}`]).h)));
  const starts = (sizes: number[]) => sizes.map((_, i) => sizes.slice(0, i).reduce((sum, s) => sum + s + BOARD_RULES.gap, 0));
  const colStart = starts(colWidth);
  const rowStart = starts(rowHeight);
  const pieces: MapPiece[] = [];
  const origin: Record<string, { x: number; y: number }> = {};
  for (const [at, town] of Object.entries(towns)) {
    const [c, r] = at.split(',').map(Number);
    const { w, h } = size(town);
    origin[at] = { x: colStart[c] + Math.floor((colWidth[c] - w) / 2), y: rowStart[r] + Math.floor((rowHeight[r] - h) / 2) };
    pieces.push({ id: town.id, rows: town.rows, at: origin[at] });
  }

  // Roads: out of one town's gate to the middle of the gap, across to line up with the other town's gate, and in.
  const tiles = new Map<string, { x: number; y: number }>();
  const lay = (x: number, y: number) => tiles.set(`${x},${y}`, { x, y });
  const gateAt = (at: string, side: Side) => {
    const gate: Gate | undefined = towns[at].gates.find((g) => g.side === side);
    if (!gate) throw new Error(`${towns[at].name} has no gate to the ${side}.`);
    return { x: origin[at].x + gate.x, y: origin[at].y + gate.y };
  };
  const half = Math.ceil(BOARD_RULES.gap / 2);
  for (const road of plan.roads) {
    const a = key(road.a);
    const b = key(road.b);
    if (road.a.row === road.b.row) {
      const from = gateAt(a, 'east');
      const to = gateAt(b, 'west');
      const middle = colStart[road.b.col] - half;
      for (let x = from.x + 1; x <= middle + 1; x++) for (const dy of [0, 1]) lay(x, from.y + dy);
      for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y) + 1; y++) for (const dx of [0, 1]) lay(middle + dx, y);
      for (let x = middle; x < to.x; x++) for (const dy of [0, 1]) lay(x, to.y + dy);
    } else {
      const from = gateAt(a, 'south');
      const to = gateAt(b, 'north');
      const middle = rowStart[road.b.row] - half;
      for (let y = from.y + 1; y <= middle + 1; y++) for (const dx of [0, 1]) lay(from.x + dx, y);
      for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x) + 1; x++) for (const dy of [0, 1]) lay(x, middle + dy);
      for (let y = middle; y < to.y; y++) for (const dx of [0, 1]) lay(to.x + dx, y);
    }
  }
  return { plan, towns, pieces, roadTiles: [...tiles.values()], colStart, colWidth, rowStart, rowHeight };
}

/**
 * The board as a small sketch: one letter per town (R farm, S suburb, U
 * city), with - and | for the roads between them.
 */
export function sketchBoard(plan: BoardPlan): string[] {
  const letter: Record<TownType, string> = { rural: 'R', suburban: 'S', urban: 'U' };
  const has = (a: Square, b: Square) => plan.roads.some((r) => key(r.a) === key(a) && key(r.b) === key(b));
  const lines: string[] = [];
  for (let row = 0; row < plan.rows; row++) {
    let line = '';
    let below = '';
    for (let col = 0; col < plan.cols; col++) {
      const here = { col, row };
      line += letter[plan.types[key(here)]] + (col < plan.cols - 1 ? (has(here, { col: col + 1, row }) ? ' - ' : '   ') : '');
      below += (has(here, { col, row: row + 1 }) ? '|' : ' ') + (col < plan.cols - 1 ? '   ' : '');
    }
    lines.push(line);
    if (row < plan.rows - 1) lines.push(below);
  }
  return lines;
}
