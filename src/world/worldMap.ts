/**
 * The world map: one continuous map, so the player walks from one town to
 * the next.
 *
 * The towns are laid out on the world board (worldBoard.ts): counties of
 * farm towns, suburbs and a city, joined by roads. Hand-drawn towns (each a
 * block of text in `src/world/towns/`) sit on chosen squares; the town
 * builder makes the rest. `WORLD_LAYOUT` is where each town ended up, in
 * world tiles (x to the right, y down, from the world's top-left corner).
 * Anything no town or road covers is forest.
 */

import { findBuildings, type Building } from './buildings';
import type { Gate, Side } from './gates';
import type { TownProfile, TownType } from './townTypes';
import type { Material } from './industry';
import { COUNTY } from './worldBoard';
import { underground, UNDERGROUND, WORLD_BOARD } from './worldSquares';
import type { Borough } from './townBuilder';
import { plotWithBuilding, type BuildPlot, type PlotUse } from './townBuilder';
import { BUILDING_TEMPLATES, type BuildingTemplateName } from './templates/buildingTemplates';
import { placeReserves } from './reserves';
import { findWoodland, lotRows, WOODLAND_RULES, type WoodLot } from './woodland';
import { CAVE_PIECE } from './caves';
import { LEVEL_PIECES } from './levels';
import { MINE_PIECES } from './mine';
import { placeShipping, type Dock, type Shipper } from './ports';

export interface Town {
  /** Stable unique id, e.g. "tin-street". */
  id: string;
  /** Shown to the player, e.g. "Tin Street". */
  name: string;
  /** Rural, suburban or urban: sets the rules its map must follow and its default profile (see townTypes.ts). */
  type: TownType;
  /** The town's tiles as text, one character per tile. */
  rows: readonly string[];
  /**
   * Where roads leave the town, at most one on each side: the gaps in its
   * tree border (each 2 tiles wide; this is the top or left tile). The
   * first is its main road: newcomers walk in there, and leavers walk out.
   */
  gates: readonly Gate[];
  /** How the town's people and businesses start out (see worldGenerator.ts): its type's defaults, with its own changes. */
  profile: TownProfile;
  /** The material its mines dig (a mining town) or its factory works (a factory suburb), if either. */
  industry?: Material;
  /**
   * Its empty plots (gardens), where buildings can go up (generated towns only).
   */
  plots?: readonly BuildPlot[];
  /** A city's five boroughs, in town tiles: together they cover it, and none overlap. */
  boroughs?: readonly Borough[];
}

export type { TownProfile, TownType } from './townTypes';

export type { Gate, Side } from './gates';
export { edgeProblems, gateTiles } from './gates';

/** A block of map text placed somewhere in the world. */
export interface MapPiece {
  /** A town's id, or a road's name. */
  id: string;
  rows: readonly string[];
  /** Where the piece's top-left corner goes, in world tiles. */
  at: { x: number; y: number };
}

/** Fills every tile that no piece covers. */
const FOREST = 'T';

export { WORLD_SEED, WORLD_COUNTIES, WORLD_BOARD } from './worldSquares';

/** Every town in the world, by id. */
export const TOWNS: Readonly<Record<string, Town>> = Object.fromEntries(Object.values(WORLD_BOARD.towns).map((t) => [t.id, t]));

/** Where every town goes, in world tiles. */
export const WORLD_LAYOUT: readonly MapPiece[] = WORLD_BOARD.pieces;

const COUNTY_OF_TOWN = new Map(
  Object.entries(WORLD_BOARD.towns).map(([square, town]) => {
    const [col, row] = square.split(',').map(Number);
    return [town.id, `${Math.floor(col / COUNTY[0].length)},${Math.floor(row / COUNTY.length)}`];
  }),
);

/** The county a town is in, e.g. "0,0" for the first. */
export function countyOf(townId: string): string {
  const county = COUNTY_OF_TOWN.get(townId);
  if (county === undefined) throw new Error(`Unknown town: ${townId}`);
  return county;
}

const FARMLAND_IN_TOWN = new Map(Object.values(TOWNS).map((t) => [t.id, t.rows.join('').split('f').length - 1]));

/** How many tiles of farmland a town has. */
export function farmlandIn(townId: string): number {
  return FARMLAND_IN_TOWN.get(townId) ?? 0;
}

const QUARRY_IN_TOWN = new Map(Object.values(TOWNS).map((t) => [t.id, t.rows.join('').split('q').length - 1]));

/** How many tiles of quarry a town has (a mining town's, worked by its mines). */
export function quarryIn(townId: string): number {
  return QUARRY_IN_TOWN.get(townId) ?? 0;
}



/**
 * Puts the pieces together into one map, then lays the roads between them
 * (path, with a verge of grass either side where there would be forest).
 * Throws if a piece has uneven rows or overlaps another, or a road runs
 * through a piece, so layout mistakes fail loudly.
 */
export function composeWorld(pieces: readonly MapPiece[], roadTiles: readonly { x: number; y: number }[] = []): string[] {
  const width = Math.max(...pieces.map((p) => p.at.x + (p.rows[0]?.length ?? 0)), ...roadTiles.map((t) => t.x + 2));
  const height = Math.max(...pieces.map((p) => p.at.y + p.rows.length), ...roadTiles.map((t) => t.y + 2));
  const grid = Array.from({ length: height }, () => Array<string>(width).fill(FOREST));
  const owner = Array.from({ length: height }, () => Array<string | null>(width).fill(null));
  for (const piece of pieces) {
    const pieceWidth = piece.rows[0]?.length ?? 0;
    piece.rows.forEach((row, y) => {
      if (row.length !== pieceWidth) {
        throw new Error(`Row ${y} of ${piece.id} has length ${row.length}, expected ${pieceWidth}`);
      }
      [...row].forEach((ch, x) => {
        const wx = piece.at.x + x;
        const wy = piece.at.y + y;
        const other = owner[wy][wx];
        if (other) throw new Error(`${piece.id} overlaps ${other} at world tile (${wx}, ${wy})`);
        owner[wy][wx] = piece.id;
        grid[wy][wx] = ch;
      });
    });
  }
  for (const { x, y } of roadTiles) {
    const other = owner[y]?.[x];
    if (other) throw new Error(`A road runs through ${other} at world tile (${x}, ${y})`);
    grid[y][x] = '=';
  }
  for (const { x, y } of roadTiles) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const vx = x + dx;
      const vy = y + dy;
      if (grid[vy]?.[vx] === FOREST && !owner[vy][vx]) grid[vy][vx] = '.';
    }
  }
  return grid.map((row) => row.join(''));
}

/**
 * The reserves and the east coast, laid into the forest between the towns
 * (see reserves.ts). They are not towns, so they are kept out of WORLD_LAYOUT.
 */
const RESERVED = placeReserves(composeWorld(WORLD_LAYOUT, WORLD_BOARD.roadTiles), WORLD_LAYOUT, WORLD_BOARD.roadTiles);
/**
 * The ports and railroads (2026-12-08): the east coast's quay and pier, a south coast with its own port, and two railroads
 * coming in from the west and north edges. Laid after the reserves, so they keep clear of them.
 */
const SHIPPING = placeShipping(
  [...WORLD_LAYOUT, ...RESERVED.pieces],
  [...WORLD_BOARD.roadTiles, ...RESERVED.roadTiles],
  WORLD_BOARD.roadTiles,
  WORLD_LAYOUT,
  composeWorld,
);
const TOWN_IDS = new Set(WORLD_LAYOUT.map((p) => p.id));
/** The reserves, the coasts and the ports: everything on the map that isn't a town. */
export const RESERVE_LAYOUT: readonly MapPiece[] = SHIPPING.pieces.filter((p) => !TOWN_IDS.has(p.id));
/** Every port and railroad, and the town each one's road joins (see ports.ts). */
export const WORLD_SHIPPERS: readonly Shipper[] = SHIPPING.shippers;
/** Where a ship docks at each port, and the off-map point it sails from (see ports.ts). */
export const WORLD_DOCKS: readonly Dock[] = SHIPPING.docks;

/** The last row of the hidden strip, which keeps the map tall enough for the rooms laid over it as the game loads. */
const UNDERGROUND_FLOOR: MapPiece = { id: 'underground', at: underground(0, UNDERGROUND.height), rows: [FOREST] };

/** The whole world as text. */
export const WORLD_MAP: readonly string[] = composeWorld(
  [...WORLD_LAYOUT, ...RESERVE_LAYOUT, CAVE_PIECE, ...LEVEL_PIECES, ...MINE_PIECES, UNDERGROUND_FLOOR],
  [...WORLD_BOARD.roadTiles, ...RESERVED.roadTiles, ...SHIPPING.roadTiles],
);

/** A short fingerprint of a map's text: any change to the map changes it. */
export function mapFingerprint(rows: readonly string[]): string {
  let h = 2166136261;
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) h = Math.imul(h ^ row.charCodeAt(i), 16777619);
    h = Math.imul(h ^ 10, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Identifies this map in save files. It includes the map's fingerprint, so
 * a saved game made before the map was edited (a building added, a town
 * moved) switches to the new map instead of keeping its old copy.
 */
export const WORLD_MAP_ID = `world-${mapFingerprint(WORLD_MAP)}`;

/** Turns a position inside a town into a world position (both in tiles). */
export function inTown(townId: string, x: number, y: number): { x: number; y: number } {
  const piece = WORLD_LAYOUT.find((p) => p.id === townId);
  if (!piece || !TOWNS[townId]) throw new Error(`Unknown town: ${townId}`);
  return { x: piece.at.x + x, y: piece.at.y + y };
}

/** A building somewhere in the world, with its position in world tiles. */
export interface WorldBuilding extends Building {
  /** The town it's in. */
  townId: string;
  /** For a unit on a high-rise's floor (2 or higher): the floor. It shares the building's walls and door. */
  floor?: number;
}

/**
 * Every building in every town, in world tiles. Ids are the town's id plus
 * the building's id within the town (e.g. "tin-street/building-26-8"), so
 * they stay the same when a town is moved.
 */
export const WORLD_BUILDINGS: readonly WorldBuilding[] = Object.values(TOWNS).flatMap((town) => {
  const origin = inTown(town.id, 0, 0);
  return findBuildings(town.rows).map((b) => ({
    ...b,
    id: `${town.id}/${b.id}`,
    townId: town.id,
    x: b.x + origin.x,
    y: b.y + origin.y,
    door: { x: b.door.x + origin.x, y: b.door.y + origin.y },
  }));
});

const BUILDINGS_BY_ID = new Map(WORLD_BUILDINGS.map((b) => [b.id, b]));
const BUILDINGS_BY_TOWN = new Map<string, WorldBuilding[]>();
for (const b of WORLD_BUILDINGS) BUILDINGS_BY_TOWN.set(b.townId, [...(BUILDINGS_BY_TOWN.get(b.townId) ?? []), b]);

/** Every building in a town, in world tiles. */
export function buildingsIn(townId: string): readonly WorldBuilding[] {
  return BUILDINGS_BY_TOWN.get(townId) ?? [];
}

// --- buildings put up on empty plots (construction) ---

/** A town's empty plots, where buildings can go up (none in the hand-drawn towns). */
export function plotsIn(townId: string): readonly BuildPlot[] {
  return TOWNS[townId]?.plots ?? [];
}

/** What can be built on a plot: homes and storefronts, from the town's own kinds. */
export type PlotBuildingUse = Extract<PlotUse, 'home' | 'shop'>;

// --- woodland lots, cleared by tree companies (see woodland.ts) ---

/** The woods north of Hollowford, where the sewage museum's lane is laid as the game loads (see ranchMap.ts). */
const MUSEUM_GROUNDS = (({ at }) => ({ x: at.x + 14, y: at.y - 12, width: 24, height: 12 }))(WORLD_LAYOUT.find((p) => p.id === 'hollowford')!);

/** Each farm town's woodland lots. (Not the hand-drawn towns': the story needs their woods as they are.) */
const WOODLAND = findWoodland(
  WORLD_MAP,
  WORLD_LAYOUT.filter((p) => TOWNS[p.id].type === 'rural' && plotsIn(p.id).length > 0).map((p) => ({ id: p.id, middle: { x: p.at.x + Math.floor(p.rows[0].length / 2), y: p.at.y + Math.floor(p.rows.length / 2) } })),
  WORLD_BOARD.roadTiles,
  // (Clear of every piece with room round it: the story lays lanes and hollows by some of them as the game loads.)
  [...WORLD_LAYOUT, ...RESERVE_LAYOUT].map((p) => ({ x: p.at.x - 1, y: p.at.y - 1, width: p.rows[0].length + 2, height: p.rows.length + 2 })).concat([MUSEUM_GROUNDS]),
);

/** A town's woodland lots: forest beside the roads that can be cleared for a farm or a mine. */
export function woodlandIn(townId: string): readonly WoodLot[] {
  return WOODLAND[townId] ?? [];
}

/** Woodland lots are numbered on from here among a town's plots, so the two never mix. */
const FIRST_WOOD_LOT = 1000;

/** The id of a farm or mine on a cleared lot, e.g. "ashford/wood-2-farm". */
export function woodBuildingId(townId: string, lot: number, use: 'farm' | 'mine'): string {
  return `${townId}/wood-${lot}-${use}`;
}

/** The town and lot a cleared lot's building id names, or null if it isn't one. */
export function readWoodBuildingId(id: string): { townId: string; lot: number; use: 'farm' | 'mine' } | null {
  const match = /^([^/]+)\/wood-(\d+)-(farm|mine)$/.exec(id);
  if (!match || !woodlandIn(match[1])[Number(match[2])]) return null;
  return { townId: match[1], lot: Number(match[2]), use: match[3] as 'farm' | 'mine' };
}

/**
 * The id of a building put up on a plot, e.g.
 * "ashford/plot-3-shop-stall". It says where it is and what it is, so the
 * building can be worked out from its id alone, like any building on the
 * map; and so the same plot built on differently in another world is a
 * different building.
 */
export function plotBuildingId(townId: string, plotIndex: number, use: PlotBuildingUse, template: BuildingTemplateName): string {
  return `${townId}/plot-${plotIndex}-${use}-${template}`;
}

/** Where and what the id of a building on a plot or a cleared lot says, or null if it isn't one (or names no plot, lot or template). */
export function readPlotBuildingId(id: string): { townId: string; plotIndex: number; use: PlotBuildingUse | 'farm' | 'mine'; template: BuildingTemplateName } | null {
  const wood = readWoodBuildingId(id);
  if (wood) return { townId: wood.townId, plotIndex: FIRST_WOOD_LOT + wood.lot, use: wood.use, template: 'barn' };
  const match = /^([^/]+)\/plot-(\d+)-(home|shop)-([a-z]+)$/.exec(id);
  if (!match) return null;
  const [, townId, index, use, template] = match;
  const plotIndex = Number(index);
  if (!plotsIn(townId)[plotIndex] || !(template in BUILDING_TEMPLATES)) return null;
  return { townId, plotIndex, use: use as PlotBuildingUse, template: template as BuildingTemplateName };
}

/** The tiles of a plot building: where its plot's top-left corner is in the world, and the plot's rows with it built. */
export function plotBuildingTiles(id: string): { x: number; y: number; rows: string[] } {
  const where = readPlotBuildingId(id);
  if (!where) throw new Error(`Not a building on a plot: ${id}`);
  const wood = readWoodBuildingId(id);
  if (wood) {
    const { x, y, road } = woodlandIn(wood.townId)[wood.lot];
    return { x, y, rows: lotRows(road, wood.use) };
  }
  const plot = plotsIn(where.townId)[where.plotIndex];
  return { ...inTown(where.townId, plot.x, plot.y), rows: plotWithBuilding(plot, where.template, where.use) };
}

/**
 * The tiles of a building site on a plot: where the building will stand,
 * a fence round dug ground; the path to the street already laid. Same
 * shape as plotBuildingTiles.
 */
export function plotSiteTiles(id: string): { x: number; y: number; rows: string[] } {
  const tiles = plotBuildingTiles(id);
  const isPart = (x: number, y: number) => /[#hsbwdmk]/.test(tiles.rows[y]?.[x] ?? '');
  const rows = tiles.rows.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (!isPart(x, y)) return ch;
        // Where the door will be, the fence is left open as a gate, so anyone inside (the player who just ordered it,
        // standing on the plot) can walk out, and in again.
        if (ch !== '#') return 'q';
        const edge = !isPart(x - 1, y) || !isPart(x + 1, y) || !isPart(x, y - 1) || !isPart(x, y + 1);
        return edge ? 'F' : 'q';
      })
      .join(''),
  );
  return { ...tiles, rows };
}

/** The tiles of a woodland lot with this many of its trees felled, the ones by the road first. */
export function clearingTiles(id: string, cut: number): { x: number; y: number; rows: string[] } {
  const lot = woodlandIn(readWoodBuildingId(id)!.townId)[readWoodBuildingId(id)!.lot];
  const { width, height } = WOODLAND_RULES;
  const fromRoad = (x: number, y: number) => (lot.road === 'north' ? y * width + x : lot.road === 'south' ? (height - 1 - y) * width + x : lot.road === 'west' ? x * height + y : (width - 1 - x) * height + y);
  return { x: lot.x, y: lot.y, rows: Array.from({ length: height }, (_, y) => Array.from({ length: width }, (__, x) => (fromRoad(x, y) < cut ? '.' : 'T')).join('')) };
}

/** The tiles of an empty plot as the map first had it (for a site abandoned before it was built). */
export function emptyPlotTiles(id: string): { x: number; y: number; rows: string[] } {
  const tiles = plotBuildingTiles(id);
  const rows = tiles.rows.map((row, dy) => WORLD_MAP[tiles.y + dy].slice(tiles.x, tiles.x + row.length));
  return { ...tiles, rows };
}

const PLOT_BUILDINGS = new Map<string, WorldBuilding>();

/** A building put up on a plot, from its id. */
function plotBuilding(id: string): WorldBuilding | undefined {
  if (PLOT_BUILDINGS.has(id)) return PLOT_BUILDINGS.get(id);
  const where = readPlotBuildingId(id);
  if (!where) return undefined;
  const tiles = plotBuildingTiles(id);
  const [b] = findBuildings(tiles.rows);
  const building: WorldBuilding = {
    ...b,
    id,
    townId: where.townId,
    x: b.x + tiles.x,
    y: b.y + tiles.y,
    door: { x: b.door.x + tiles.x, y: b.door.y + tiles.y },
  };
  PLOT_BUILDINGS.set(id, building);
  return building;
}

// --- high-rises: floors put up on top of buildings (the user's design, 2026-12-11; homes too since 2026-12-31) ---
//
// On a storefront building, odd floors hold one storefront each, even floors two homes ("a" and "b"). On a home, every
// floor is two homes, so nobody opens a shop up a stranger's stairs.
// The ground floor is floor 1: the building itself. A floor's id is its
// building's id plus the floor, e.g. "ashford/building-26-8/floor-3" (a
// storefront) or "ashford/building-26-8/floor-2-a" (a home), so like a plot
// building it can be worked out from its id alone. Floors go up in even
// batches, so storefronts grow with homes; a batch going up is a site whose
// id says which floors, e.g. "ashford/building-26-8/floors-2-5".

/** The building at the bottom of a high-rise: on the map or on a plot. */
const baseBuilding = (baseId: string): WorldBuilding | undefined => (baseId.includes('/floor') ? undefined : (BUILDINGS_BY_ID.get(baseId) ?? plotBuilding(baseId)));

/** Whether a floor of a building is two homes: every floor on top of a home, and the even ones on top of a storefront. */
function isHomeFloor(baseId: string, floor: number): boolean {
  return floor % 2 === 0 || baseBuilding(baseId)?.kind === 'home';
}

/** The id of a unit on a floor of a high-rise: a storefront, or home "a" or "b" on a floor of homes. */
export function floorUnitId(baseId: string, floor: number, home?: 'a' | 'b'): string {
  return isHomeFloor(baseId, floor) ? `${baseId}/floor-${floor}-${home ?? 'a'}` : `${baseId}/floor-${floor}`;
}

/** Every unit on a floor: one storefront, or two homes. */
export function floorUnits(baseId: string, floor: number): string[] {
  return isHomeFloor(baseId, floor) ? [floorUnitId(baseId, floor, 'a'), floorUnitId(baseId, floor, 'b')] : [floorUnitId(baseId, floor)];
}

/** Whether a building can have floors put on top: a storefront or a home, on the map or on a plot (not itself a floor). */
export function canRise(baseId: string): boolean {
  const kind = baseBuilding(baseId)?.kind;
  return kind === 'storefront' || kind === 'home';
}

/** The building and floor a floor unit's id names, or null if it isn't one (floor 2 or higher, on a building that can rise). */
export function readFloorUnitId(id: string): { baseId: string; floor: number; home: 'a' | 'b' | null } | null {
  const match = /^(.+)\/floor-(\d+)(?:-([ab]))?$/.exec(id);
  if (!match) return null;
  const floor = Number(match[2]);
  const home = (match[3] as 'a' | 'b' | undefined) ?? null;
  if (floor < 2 || !canRise(match[1]) || isHomeFloor(match[1], floor) !== (home !== null)) return null;
  return { baseId: match[1], floor, home };
}

/** The id of a site where floors `from` to `to` are going up on a building. */
export function floorsSiteId(baseId: string, from: number, to: number): string {
  return `${baseId}/floors-${from}-${to}`;
}

/** The building and floors a floors site's id names, or null if it isn't one (an even number of floors, from floor 2 up). */
export function readFloorsSiteId(id: string): { baseId: string; from: number; to: number } | null {
  const match = /^(.+)\/floors-(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  const from = Number(match[2]);
  const to = Number(match[3]);
  if (from < 2 || from % 2 !== 0 || to < from || (to - from + 1) % 2 !== 0 || !canRise(match[1])) return null;
  return { baseId: match[1], from, to };
}

/** How many floors a building has (1 with none put on top), from the floors built (by unit id). */
export function floorsOf(baseId: string, built: Readonly<Record<string, unknown>>): number {
  let top = 1;
  while (floorUnits(baseId, top + 1).every((id) => built[id] !== undefined)) top++;
  return top;
}

const FLOOR_BUILDINGS = new Map<string, WorldBuilding>();

/** A unit on a floor of a high-rise, from its id: the building below it, as a storefront or a home, with its floor. */
function floorBuilding(id: string): WorldBuilding | undefined {
  if (FLOOR_BUILDINGS.has(id)) return FLOOR_BUILDINGS.get(id);
  const where = readFloorUnitId(id);
  if (!where) return undefined;
  const base = BUILDINGS_BY_ID.get(where.baseId) ?? plotBuilding(where.baseId)!;
  const unit: WorldBuilding = { ...base, id, kind: where.home ? 'home' : 'storefront', floor: where.floor };
  FLOOR_BUILDINGS.set(id, unit);
  return unit;
}

/** Every building in a town, those put up on its plots and its high-rises' floors (`built`, by id) included. */
export function buildingsInWorld(townId: string, built: Readonly<Record<string, unknown>>): readonly WorldBuilding[] {
  const prefix = `${townId}/`;
  const extra = Object.keys(built)
    .filter((id) => id.startsWith(prefix))
    .sort()
    .map((id) => (id.includes('/floor-') ? floorBuilding(id) : plotBuilding(id)))
    .filter((b): b is WorldBuilding => b !== undefined);
  return extra.length === 0 ? buildingsIn(townId) : [...buildingsIn(townId), ...extra];
}

/** A building by id (one put up on a plot, or a unit on a high-rise's floor, too). Throws on an unknown id. */
export function buildingById(id: string): WorldBuilding {
  const building = BUILDINGS_BY_ID.get(id) ?? (id.includes('/floor-') ? floorBuilding(id) : plotBuilding(id));
  if (!building) throw new Error(`Unknown building: ${id}`);
  return building;
}

/** A town's gate in world tiles: on the given side, or its main road if no side is given. */
export function gateOf(townId: string, side?: Side): { x: number; y: number } {
  const town = TOWNS[townId];
  if (!town) throw new Error(`Unknown town: ${townId}`);
  const gate = side ? town.gates.find((g) => g.side === side) : town.gates[0];
  if (!gate) throw new Error(`${town.name} has no road out to the ${side}`);
  return inTown(townId, gate.x, gate.y);
}

/** Where the player appears in a new game: Tin Street's main crossroads. */
export const PLAYER_SPAWN = inTown('tin-street', 19, 13);
