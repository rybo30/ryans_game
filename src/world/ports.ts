/**
 * Ports and railroads on the map (the user's decisions, 2026-12-08).
 *
 * - Two ports: one on the east coast by the Skyreach Cliffs (a quay and a pier cut into the sea, with open water in
 *   front for a ship to dock), and one on a new south coast (a strip of sea below the bottom towns, with a pier coming
 *   off the land). Each port is joined to the nearest town by a road found through the forest.
 * - Two railroads: tracks that come in from off the map, from the west edge and from the north edge, and run through
 *   the forest to the nearest town's road. Railroad track is laid as path for now.
 *
 * Each shipper is returned with the town it joins, which is the town its fees and jobs belong to (see
 * shippingSimulation.ts).
 */

import { COAST_EAST } from './reserves';
import { SOUTH_SEA } from './worldSquares';
import type { MapPiece } from './worldMap';

type Cell = { x: number; y: number };
const keyOf = (c: Cell) => `${c.x},${c.y}`;
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Tiles a new road may run over: forest, a verge of grass or flowers, or another road (a junction). */
const CROSSABLE = new Set(['T', '.', ',', '=']);

/** The south coast: a strip of sea this many tiles tall, below the lowest town, with a gap of forest for the road. */
export const SOUTH_COAST = { id: 'coast-south', gap: SOUTH_SEA.gap, height: SOUTH_SEA.height } as const;

/** Where a ship docks at a port: its centre in tiles, the off-map point it sails from, and which way it's laid (ships are 9 tiles long). */
export interface Dock {
  id: string;
  at: { x: number; y: number };
  from: { x: number; y: number };
  heading: 'horizontal' | 'vertical';
}

/** A port or railroad on the map, and the town its road joins. */
export interface Shipper {
  id: string;
  kind: 'port' | 'railroad';
  townId: string;
}

/** Rectangle of tiles, by top-left corner and size. */
interface Rect {
  at: Cell;
  width: number;
  height: number;
}

const inRect = (c: Cell, r: Rect) => c.x >= r.at.x && c.x < r.at.x + r.width && c.y >= r.at.y && c.y < r.at.y + r.height;

/** How far a cell is from a town's block, in tiles (0 inside it). */
function distanceTo(c: Cell, town: MapPiece): number {
  const width = town.rows[0]?.length ?? 0;
  const dx = Math.max(town.at.x - c.x, 0, c.x - (town.at.x + width - 1));
  const dy = Math.max(town.at.y - c.y, 0, c.y - (town.at.y + town.rows.length - 1));
  return Math.max(dx, dy);
}

/** Replaces the tiles of a piece's rows inside a rectangle (given in the piece's own coordinates). */
function paint(rows: string[][], x0: number, y0: number, width: number, height: number, ch: string): void {
  for (let y = y0; y < y0 + height; y++) for (let x = x0; x < x0 + width; x++) if (rows[y]?.[x] !== undefined) rows[y][x] = ch;
}

/**
 * The east coast with a pier coming off its north shore, out over the sea: ships dock along it, with open water on either
 * side. (The cliffs wall the coast on its west side, so the port is reached from the forest above its north end.)
 */
function eastCoastWithPort(rows: readonly string[]): string[] {
  const grid = rows.map((r) => [...r]);
  paint(grid, EAST_PIER.x, 0, EAST_PIER.width, EAST_PIER.length, '=');
  return grid.map((r) => r.join(''));
}

/** The east port's pier, in the east coast's own coordinates: from its north shore, six tiles wide, fourteen long. */
const EAST_PIER = { x: 4, width: 6, length: 14 } as const;

/** The south coast: sea, with a pier coming off its north shore. */
function southCoastWithPort(width: number): string[] {
  const grid = Array.from({ length: SOUTH_COAST.height }, () => Array<string>(width).fill('~'));
  const first = Math.max(0, Math.floor(width / 2) - 3);
  paint(grid, first, 0, 6, 8, '=');
  return grid.map((r) => r.join(''));
}

/**
 * Breadth-first search from any of `sources` through forest and roads until it reaches a town's road (`targets`). Lays
 * the path into `added` and returns it from the source end, with the town it reached. Throws if none can be laid.
 */
function connect(
  grid: readonly string[],
  blocked: readonly Rect[],
  sources: readonly Cell[],
  targets: ReadonlyMap<string, string>,
  added: Set<string>,
  what: string,
): { path: Cell[]; townId: string } {
  const H = grid.length;
  const W = grid[0].length;
  const free = (c: Cell) => c.x >= 0 && c.y >= 0 && c.x < W && c.y < H && CROSSABLE.has(grid[c.y][c.x]) && !blocked.some((r) => inRect(c, r)) && !added.has(keyOf(c));
  const came = new Map<string, { from: string | null; cell: Cell }>();
  const queue: string[] = [];
  for (const s of sources) {
    if (!free(s) || came.has(keyOf(s))) continue;
    came.set(keyOf(s), { from: null, cell: s });
    queue.push(keyOf(s));
  }
  let found: { last: string; townId: string } | null = null;
  for (let i = 0; i < queue.length && !found; i++) {
    const here = came.get(queue[i])!.cell;
    for (const [dx, dy] of DIRECTIONS) {
      const next = { x: here.x + dx, y: here.y + dy };
      const townId = targets.get(keyOf(next));
      if (townId !== undefined) {
        found = { last: queue[i], townId };
        break;
      }
      if (!free(next) || came.has(keyOf(next))) continue;
      came.set(keyOf(next), { from: queue[i], cell: next });
      queue.push(keyOf(next));
    }
  }
  if (!found) throw new Error(`No road can be laid for ${what}.`);
  const path: Cell[] = [];
  let step: string | null = found.last;
  while (step !== null) {
    const node: { from: string | null; cell: Cell } = came.get(step)!;
    path.push(node.cell);
    added.add(step);
    step = node.from;
  }
  return { path: path.reverse(), townId: found.townId };
}

/** The road tiles that join a town: those within three tiles of its block, each keyed to its town. */
function townTargets(towns: readonly MapPiece[], townRoads: readonly Cell[]): Map<string, string> {
  const targets = new Map<string, string>();
  for (const road of townRoads) for (const town of towns) if (distanceTo(road, town) <= 3) targets.set(keyOf(road), town.id);
  return targets;
}

/**
 * Lays the two ports and the two railroads into the map. `pieces` are the towns and the reserves (with the east coast);
 * `roads` every road so far; `townRoads` the towns' own gate roads; `towns` the town pieces; `compose` turns pieces and
 * roads into the map text. Returns the new pieces (the east coast with its quay and pier, and the south coast), the new
 * road tiles, and the shippers. Throws if a road can't be laid, so a bad layout fails loudly.
 */
export function placeShipping(
  pieces: readonly MapPiece[],
  roads: readonly Cell[],
  townRoads: readonly Cell[],
  towns: readonly MapPiece[],
  compose: (pieces: readonly MapPiece[], roads: readonly Cell[]) => string[],
): { pieces: MapPiece[]; roadTiles: Cell[]; shippers: Shipper[]; docks: Dock[] } {
  const eastCoast = pieces.find((p) => p.id === COAST_EAST.id);
  if (!eastCoast) throw new Error('The east coast is missing from the map.');
  const withPort = pieces.map((p) => (p.id === COAST_EAST.id ? { ...p, rows: eastCoastWithPort(p.rows) } : p));
  // The south coast lies below everything, across the whole width of the map.
  const width = Math.max(...pieces.map((p) => p.at.x + (p.rows[0]?.length ?? 0)));
  const height = Math.max(...pieces.map((p) => p.at.y + p.rows.length), ...roads.map((r) => r.y + 2));
  const south: MapPiece = { id: SOUTH_COAST.id, at: { x: 0, y: height + SOUTH_COAST.gap }, rows: southCoastWithPort(width) };
  const all = [...withPort, south];
  const grid = compose(all, roads);
  const blocked = all.map((p) => ({ at: p.at, width: p.rows[0].length, height: p.rows.length }));
  const targets = townTargets(towns, townRoads);
  const added = new Set<string>();
  const shippers: Shipper[] = [];
  const roadTiles: Cell[] = [];

  // Each shipper lays its road from its own sources; the road it lays is kept, so later roads don't cross it.
  const lay = (id: string, kind: Shipper['kind'], sources: Cell[]) => {
    const { path, townId } = connect(grid, blocked, sources, targets, added, id);
    shippers.push({ id, kind, townId });
    roadTiles.push(...path);
  };

  lay('port-east', 'port', Array.from({ length: EAST_PIER.width }, (_, i) => ({ x: COAST_EAST.at.x + EAST_PIER.x + i, y: COAST_EAST.at.y - 1 })));
  const pierX = Math.max(0, Math.floor(width / 2) - 3);
  lay('port-south', 'port', Array.from({ length: 6 }, (_, i) => ({ x: pierX + i, y: south.at.y - 1 })));
  lay('railroad-west', 'railroad', Array.from({ length: grid.length }, (_, y) => ({ x: 0, y })));
  lay('railroad-north', 'railroad', Array.from({ length: width }, (_, x) => ({ x, y: 0 })));

  // Where a ship docks at each port (its centre, in tiles), and the point off the map it sails in from and out to.
  // The east ship sails in from the east edge, beside the pier's end; the south ship from the bottom edge, bow to the pier.
  const docks: Dock[] = [
    {
      id: 'port-east',
      at: { x: COAST_EAST.at.x + EAST_PIER.x + 4, y: COAST_EAST.at.y + EAST_PIER.length + 2 },
      from: { x: width + 4, y: COAST_EAST.at.y + EAST_PIER.length + 2 },
      heading: 'horizontal',
    },
    {
      id: 'port-south',
      at: { x: pierX + 3, y: south.at.y + 12 },
      from: { x: pierX + 3, y: south.at.y + SOUTH_COAST.height - 5 },
      heading: 'vertical',
    },
  ];
  return { pieces: all, roadTiles, shippers, docks };
}
