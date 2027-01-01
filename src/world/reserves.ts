/**
 * The natural reserves: wild places in the forest where creatures roam, one
 * per element (plus one big reserve for every creature), and the coast on
 * the county's east edge where the Skyreach Cliffs stand.
 *
 * Each reserve sits in the forest between two towns that were dead ends
 * (one road only), and is joined to both by a road it finds for itself
 * through the trees, so those towns get a second way round. Reserves are
 * not towns: they are kept out of the town layout (WORLD_LAYOUT).
 */

import type { ElementType } from '../creatures/elements';
import type { MapPiece } from './worldMap';
import { onSquare, pastSquare } from './worldSquares';

export interface ReserveDef {
  /** Stable unique id, e.g. "reserve-volcano"; also the map piece's id. */
  id: string;
  name: string;
  /** Which creatures live here: one element, or every creature. */
  element: ElementType | 'all';
  /** Its top-left corner in world tiles, and its size. */
  at: { x: number; y: number };
  width: number;
  height: number;
  /** The two towns it is joined to by road (each by its own road). */
  links: readonly [string, string];
  /** How many wild creatures are out at once: one at each spawn point (its zones' included). */
  spawnPoints: number;
  /**
   * Spots inside the reserve with creatures of another element, each kept
   * to its spot: the Blue Lagoon's hot spring, boulders and meadow. Their
   * creatures come out of `spawnPoints`; the reserve's own element has the rest.
   */
  zones?: readonly ReserveZone[];
  /** Seconds after one is beaten before a new one appears. Left out: the usual reserve time (wildCreatures.ts). */
  respawnSeconds?: number;
  /** The tile character at (x, y) inside the reserve, counted from its top-left corner. */
  tile: (x: number, y: number, width: number, height: number) => string;
}

/** A spot inside a reserve with its own creatures (see ReserveDef.zones). */
export interface ReserveZone {
  /** Stable unique id, also the wild spawn's id. */
  id: string;
  element: ElementType;
  spawnPoints: number;
  /** Whether a tile inside the reserve (counted from its top-left corner) is part of the spot. */
  contains: (x: number, y: number) => boolean;
}

/** How far, in tiles, a point is from the nearest of some tiles (counting diagonal steps as one). */
function nearestOf(tiles: readonly (readonly [number, number])[], x: number, y: number): number {
  return Math.min(...tiles.map(([tx, ty]) => Math.max(Math.abs(tx - x), Math.abs(ty - y))));
}

/** Where a point sits in an oval filling the reserve: 0 at the middle, 1 at the edge, 2 at the corners. */
function ovalDistance(x: number, y: number, width: number, height: number): number {
  const nx = ((x + 0.5) / width) * 2 - 1;
  const ny = ((y + 0.5) / height) * 2 - 1;
  return nx * nx + ny * ny;
}

/** A fixed pseudo-random number for a grid cell, so the forest looks the same every time. */
function clumpHash(cx: number, cy: number): number {
  return Math.abs(Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663));
}

/** Characters that a road cannot be cut through (lava, lakes and the waterfall's fall). */
const IMPASSABLE_INSIDE = new Set(['L', '~', 'W']);

/** The Blue Lagoon's hot spring, above the waterfall: its pool's tiles, counted from the reserve's top-left corner. */
export const LAGOON_SPRING: readonly (readonly [number, number])[] = [
  [16, 1], [17, 1], [18, 1], [19, 1],
  [15, 2], [16, 2], [17, 2], [18, 2], [19, 2], [20, 2],
];

/** The boulders on the Blue Lagoon's south beach, counted from the reserve's top-left corner. */
export const LAGOON_BOULDERS: readonly (readonly [number, number])[] = [
  [11, 26], [12, 26], [12, 27],
  [16, 27], [17, 27], [17, 28], [20, 26],
  [25, 25], [26, 25], [26, 26],
];

/** The Blue Lagoon's size, in tiles. */
const LAGOON_SIZE = { width: 36, height: 30 } as const;

/** The Blue Lagoon's tiles: deep water, shallows, a beach, the waterfall's rim, the hot spring and boulders. */
function lagoonTile(x: number, y: number, w: number, h: number): string {
  const d = ovalDistance(x, y, w, h);
  const nx = ((x + 0.5) / w) * 2 - 1;
  const ny = ((y + 0.5) / h) * 2 - 1;
  // The mouth of the cave below the south shore (caves.ts).
  if (x === 10 && y === 24) return '=';
  // A hot spring above the waterfall, feeding it (2026-12-13): fire creatures gather round it.
  if (LAGOON_SPRING.some(([sx, sy]) => sx === x && sy === y)) return 'H';
  // Boulders on the south beach: earth creatures gather round them.
  if (LAGOON_BOULDERS.some(([bx, by]) => bx === x && by === y)) return 'O';
  // Deep water in the middle (the player can't wade in), shallows round it, a beach on the south side,
  // and a rock rim on the north side where the waterfall falls in.
  if (d < 0.25) return '~';
  if (d < 0.45) return 'U';
  if (d < 0.6) {
    if (ny < -0.2 && Math.abs(nx) < 0.3) return 'W';
    return ny > 0 ? 'N' : 'C';
  }
  if (d <= 1) return ny > 0 && d < 0.85 ? 'N' : '.';
  return 'T';
}

/** Whether a tile of the Blue Lagoon (counted from its top-left corner) is open grass. */
function isLagoonGrass(x: number, y: number): boolean {
  return lagoonTile(x, y, LAGOON_SIZE.width, LAGOON_SIZE.height) === '.';
}

/** The coast east of the Skyreach Cliffs: sea from the cliffs to the county's east edge. */
export const COAST_EAST = { id: 'coast-east', at: { x: pastSquare(4, 2).x - 13, y: onSquare(4, 2).y - 16 }, width: 13, height: 66 };

export const RESERVES: readonly ReserveDef[] = [
  {
    id: 'reserve-volcano',
    name: 'The Volcano',
    element: 'fire',
    // North-west of the city, in the forest between Blackwell and Harwick.
    at: onSquare(2, 0, 16, 10),
    width: 40,
    height: 36,
    links: ['harwick', 'blackwell'],
    spawnPoints: 6,
    tile: (x, y, w, h) => {
      // The foot stair of the volcano's climb (levels.ts).
      if (x === 1 && y === 18) return '=';
      const d = ovalDistance(x, y, w, h);
      if (d < 0.08) return 'L';
      if (d < 0.4) return 'C';
      return d <= 1 ? '.' : 'T';
    },
  },
  {
    id: 'reserve-skyreach-cliffs',
    name: 'The Skyreach Cliffs',
    element: 'air',
    // Against the coast, between the two farm towns there.
    at: { x: COAST_EAST.at.x - 44, y: COAST_EAST.at.y },
    width: 44,
    height: 66,
    links: ['blackley', 'colddale'],
    spawnPoints: 6,
    tile: (x, y, w, h) => {
      if (x < 2 || y < 2 || y >= h - 2) return 'T';
      return x >= w - 8 ? 'C' : '.';
    },
  },
  {
    id: 'reserve-blue-lagoon',
    name: 'The Blue Lagoon',
    element: 'water',
    // Just east of Tin Street.
    at: { x: pastSquare(1, 4).x + 12, y: onSquare(1, 4).y },
    ...LAGOON_SIZE,
    links: ['copperton', 'tin-street'],
    // The user's 2026-12-09 choice: a quick lagoon to train in (40 creatures, halved to 20 on 2026-12-11).
    spawnPoints: 20,
    respawnSeconds: 3,
    // The training ground nearest Tin Street, so every element lives here (2026-12-13): fire round the hot
    // spring, earth round the beach's boulders, air on the grass round the edge, and water everywhere else.
    zones: [
      { id: 'lagoon-hot-spring', element: 'fire', spawnPoints: 3, contains: (x, y) => nearestOf(LAGOON_SPRING, x, y) <= 3 && y <= 4 },
      { id: 'lagoon-boulders', element: 'earth', spawnPoints: 3, contains: (x, y) => nearestOf(LAGOON_BOULDERS, x, y) <= 2 },
      {
        id: 'lagoon-meadow',
        element: 'air',
        spawnPoints: 3,
        contains: (x, y) => isLagoonGrass(x, y) && !(nearestOf(LAGOON_SPRING, x, y) <= 3 && y <= 4) && nearestOf(LAGOON_BOULDERS, x, y) > 2,
      },
    ],
    tile: lagoonTile,
  },
  {
    id: 'reserve-abandoned-mine',
    name: 'The Abandoned Mine',
    element: 'earth',
    // Between the two towns on the south side.
    at: { x: pastSquare(2, 4).x - 54, y: onSquare(2, 4).y },
    width: 36,
    height: 26,
    links: ['copperton', 'westbury'],
    spawnPoints: 6,
    tile: (x, y, w, h) => {
      // The mouth of the mine's shafts (mine.ts).
      if (x === 18 && y === 1) return '=';
      const d = ovalDistance(x, y, w, h);
      if (d < 0.3) return 'C';
      if (d < 0.75) return 'q';
      return d <= 1 ? '.' : 'T';
    },
  },
  {
    id: 'reserve-big',
    name: 'The Great Forest Reserve',
    element: 'all',
    at: onSquare(2, 0, 138, 1),
    width: 84,
    height: 56,
    links: ['stonefield', 'larkford'],
    // Raised from 10 to 30 (the user, 2026-12-11).
    spawnPoints: 30,
    tile: (x, y, w, h) => {
      if (ovalDistance(x, y, w, h) > 1) return 'T';
      // Tree clumps: 2x2 trees on a grid of 5 tiles, some of them left out. The rows and columns between
      // the clumps stay open, so you can always walk straight through the forest.
      const cx = Math.floor(x / 5);
      const cy = Math.floor(y / 5);
      const clumpHere = clumpHash(cx, cy) % 3 !== 0;
      if (x % 5 < 2 && y % 5 < 2 && clumpHere) return 'T';
      // A boulder (solid, drawn as rock) on the odd open crossings.
      if (x % 5 === 3 && y % 5 === 3 && clumpHash(cx, cy) % 4 === 0) return 'C';
      return (x + y) % 9 === 0 ? ',' : '.';
    },
  },
];

const CARVE_DEPTH = (def: ReserveDef) => Math.round(Math.min(def.width, def.height) / 3);

type Cell = { x: number; y: number };
const keyOf = (c: Cell) => `${c.x},${c.y}`;

function inRect(c: Cell, r: { at: Cell; width: number; height: number }): boolean {
  return c.x >= r.at.x && c.x < r.at.x + r.width && c.y >= r.at.y && c.y < r.at.y + r.height;
}

/** How far a cell is from a town's block, in tiles (0 inside it). */
function distanceTo(c: Cell, town: MapPiece): number {
  const width = town.rows[0]?.length ?? 0;
  const dx = Math.max(town.at.x - c.x, 0, c.x - (town.at.x + width - 1));
  const dy = Math.max(town.at.y - c.y, 0, c.y - (town.at.y + town.rows.length - 1));
  return Math.max(dx, dy);
}

/**
 * Lays the reserves and the coast into the world: each reserve gets two roads
 * found by search through the forest, one to each town it links. `base` is
 * the map of the towns and their roads alone. Throws if a road can't be found,
 * so a bad placement fails loudly.
 */
export function placeReserves(
  base: readonly string[],
  towns: readonly MapPiece[],
  townRoads: readonly Cell[],
): { pieces: MapPiece[]; roadTiles: Cell[] } {
  const H = base.length;
  const W = base[0].length;
  const shapes = RESERVES.map((def) => ({
    def,
    grid: Array.from({ length: def.height }, (_, y) =>
      Array.from({ length: def.width }, (_, x) => def.tile(x, y, def.width, def.height)).join('')
        .split(''),
    ),
  }));
  const areas = [...towns.map((t) => ({ at: t.at, width: t.rows[0].length, height: t.rows.length })), ...shapes.map((s) => ({ at: s.def.at, width: s.def.width, height: s.def.height })), { at: COAST_EAST.at, width: COAST_EAST.width, height: COAST_EAST.height }];
  const added = new Set<string>();

  // A road may cross forest, a verge of grass, flowers or another road (a junction), but not a town or a reserve.
  const CROSSABLE = new Set(['T', '.', ',', '=']);
  const free = (c: Cell) => c.x >= 0 && c.y >= 0 && c.x < W && c.y < H && CROSSABLE.has(base[c.y][c.x]) && !areas.some((a) => inRect(c, a)) && !added.has(keyOf(c));

  for (const { def, grid } of shapes) {
    const entrances = new Set<string>();
    for (const link of def.links) {
      const town = towns.find((t) => t.id === link);
      if (!town) throw new Error(`${def.name} links to ${link}, which is not a town.`);
      const targets = new Set(townRoads.filter((r) => distanceTo(r, town) <= 3).map(keyOf));
      // Every free tile beside the reserve's edge, each remembered as the edge tile it leaves from.
      const sources: { cell: Cell; entrance: Cell; outward: Cell }[] = [];
      for (let y = def.at.y; y < def.at.y + def.height; y++) {
        for (let x = def.at.x; x < def.at.x + def.width; x++) {
          // Entrances sit in the middle third of an edge, so the road runs straight in toward the reserve's middle.
          const lx = x - def.at.x;
          const ly = y - def.at.y;
          const middleOfTop = ly === 0 && lx >= def.width / 3 && lx < (2 * def.width) / 3;
          const middleOfBottom = ly === def.height - 1 && lx >= def.width / 3 && lx < (2 * def.width) / 3;
          const middleOfLeft = lx === 0 && ly >= def.height / 3 && ly < (2 * def.height) / 3;
          const middleOfRight = lx === def.width - 1 && ly >= def.height / 3 && ly < (2 * def.height) / 3;
          if (!(middleOfTop || middleOfBottom || middleOfLeft || middleOfRight)) continue;
          const entrance = { x, y };
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const outward = { x: x + dx, y: y + dy };
            if (inRect(outward, { at: def.at, width: def.width, height: def.height })) continue;
            if (entrances.has(keyOf(entrance)) || !free(outward)) continue;
            sources.push({ cell: outward, entrance, outward: { x: dx, y: dy } as Cell });
          }
        }
      }
      // Breadth-first search through the forest to the nearest road of the linked town.
      const came = new Map<string, { from: string | null; cell: Cell; entrance: Cell; outward: Cell }>();
      const queue: string[] = [];
      for (const s of sources) {
        if (came.has(keyOf(s.cell))) continue;
        came.set(keyOf(s.cell), { from: null, cell: s.cell, entrance: s.entrance, outward: s.outward });
        queue.push(keyOf(s.cell));
      }
      let found: string | null = null;
      for (let i = 0; i < queue.length && !found; i++) {
        const here = came.get(queue[i])!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = { x: here.cell.x + dx, y: here.cell.y + dy };
          if (targets.has(keyOf(next))) {
            found = queue[i];
            break;
          }
          if (!free(next) || came.has(keyOf(next))) continue;
          came.set(keyOf(next), { from: queue[i], cell: next, entrance: here.entrance, outward: here.outward });
          queue.push(keyOf(next));
        }
      }
      if (!found) throw new Error(`No road can be cut from ${def.name} to ${town.id}.`);
      // Lay the road back from the search's end, then cut the entrance into the reserve.
      let step: string | null = found as string | null;
      let entrance: Cell | null = null;
      let outward: Cell | null = null;
      while (step !== null) {
        const node: { from: string | null; cell: Cell; entrance: Cell; outward: Cell } = came.get(step)!;
        added.add(keyOf(node.cell));
        entrance = node.entrance;
        outward = node.outward;
        step = node.from;
      }
      const edge = entrance!;
      entrances.add(keyOf(edge));
      grid[edge.y - def.at.y][edge.x - def.at.x] = '=';
      const inward = { x: -outward!.x, y: -outward!.y };
      let p = { x: edge.x + inward.x, y: edge.y + inward.y };
      for (let i = 0; i < CARVE_DEPTH(def); i++) {
        const local = grid[p.y - def.at.y]?.[p.x - def.at.x];
        if (local === undefined || IMPASSABLE_INSIDE.has(local)) break;
        grid[p.y - def.at.y][p.x - def.at.x] = '=';
        p = { x: p.x + inward.x, y: p.y + inward.y };
      }
    }
  }

  const coast = Array.from({ length: COAST_EAST.height }, () => '~'.repeat(COAST_EAST.width));
  const pieces: MapPiece[] = [
    ...shapes.map(({ def, grid }) => ({ id: def.id, at: def.at, rows: grid.map((row) => row.join('')) })),
    { id: COAST_EAST.id, at: COAST_EAST.at, rows: coast },
  ];
  const roadTiles = [...added].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { x, y };
  });
  return { pieces, roadTiles };
}
