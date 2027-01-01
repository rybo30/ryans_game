/**
 * The town builder: lays out a whole town of a given type from a seed, the
 * same way every time for the same seed. It's what the world generator will
 * use to make towns nobody drew by hand.
 *
 * Every town it builds has the same shape: a main avenue running north to
 * south, crossed by one or more streets. Roads out of town (gates) can leave
 * from any side: north and south along the avenue, east and west along the
 * middle street. The first street, the high street, has the shops.
 * Along each street, on both sides of the avenue and on both sides of the
 * street, are plots. Each plot holds a building (from the templates in
 * templates/buildingTemplates.ts, its door facing the street), a field, or
 * a garden. The town's plan (TOWN_PLANS) says how many streets and plots,
 * which buildings, and how much of it is fields. Farm towns get a ring of
 * fields all around.
 *
 * A city is five boroughs (the user's design, 2026-12-23): Downtown in the
 * middle, and one in each corner. Each has its own high street with homes
 * round it, and land of its own to grow into; green belts, the last streets
 * the city will lay, keep the corners apart from Downtown (see `rowsFor`).
 *
 * The result is checked against every rule a hand-drawn town must follow,
 * so a town that came out wrong fails loudly instead of quietly breaking
 * the world.
 */

import { SeededRandom } from '../simulation/random';
import { findBuildings, hasEnoughStorefronts, storefrontsRequired } from './buildings';
import { BUILDING_TEMPLATES, type BuildingTemplateName } from './templates/buildingTemplates';
import { FARMLAND_CHAR, QUARRY_CHAR, TOWN_TYPE_RULES, townProfile, townTypeProblems, type TownType } from './townTypes';
import type { Material } from './industry';
import { edgeProblems, type Gate, type Side } from './gates';
import type { Town } from './worldMap';

/** How a town of one type is laid out. Ranges are inclusive. */
export interface TownPlan {
  /** Streets crossing the main avenue. */
  streets: readonly [number, number];
  /** Plots along each street, on each side of the avenue and each side of the street. */
  plotsPerSide: readonly [number, number];
  /** The building templates its homes, storefronts and farms are picked from. */
  homes: readonly BuildingTemplateName[];
  shops: readonly BuildingTemplateName[];
  farms: readonly BuildingTemplateName[];
  /** How many farms it has (out by the fields, farthest from the road in). */
  farmCount: readonly [number, number];
  warehouses: readonly BuildingTemplateName[];
  /** How many warehouses it has (just past the storefronts, near the road in, so trucks get in and out). */
  warehouseCount: readonly [number, number];
  /** Depots: one in every borough and a second Downtown, if any are listed. */
  depots: readonly BuildingTemplateName[];
  /** Whether it's five boroughs, each with a high street, and not one town with one (cities). */
  boroughs: boolean;
  /** About this share of its buildings are storefronts (never fewer than the storefront rule needs). */
  shopPercent: number;
  /** The chance that a plot is a field. */
  fieldPlotPercent: number;
  /** The chance that a plot is a garden. */
  gardenPercent: number;
  /** Whether fields surround the whole town (farm towns). */
  fieldRing: boolean;
  /**
   * Streets it may grow by (the user's call, 2026-12-10: a farm town 4, a
   * suburb 8, a city 12; it was 1, 2 and 3). Their land is left as meadow
   * below its last street, until a developer lays one (see
   * constructionSimulation.ts). Once they're all laid, a town grows up
   * instead, with high-rises (next on the roadmap).
   */
  growthStreets: number;
  /** Empty plots it starts with, exactly (a city: in each borough) (the user, 2026-12-31: no more huge patches of empty grass). Once they're built on, it grows upward. */
  emptyPlots: number;
}

export const TOWN_PLANS: Readonly<Record<TownType, TownPlan>> = {
  // A farm hamlet: one street, a handful of cottages and farmhouses, a stall or two, fields all around.
  rural: {
    streets: [1, 1],
    plotsPerSide: [3, 3],
    homes: ['cottage', 'farmhouse'],
    shops: ['stall'],
    farms: ['barn'],
    farmCount: [1, 2],
    warehouses: [],
    warehouseCount: [0, 0],
    depots: [],
    boroughs: false,
    shopPercent: 25,
    fieldPlotPercent: 20,
    growthStreets: 0,
    emptyPlots: 5,
    gardenPercent: 10,
    fieldRing: true,
  },
  // A suburb: a few streets of houses, a high street of shops, the odd homestead field.
  suburban: {
    streets: [2, 3],
    plotsPerSide: [2, 5],
    homes: ['house', 'cottage', 'villa'],
    shops: ['shop'],
    farms: ['homestead'],
    farmCount: [1, 1],
    warehouses: ['warehouse'],
    warehouseCount: [1, 1],
    depots: [],
    boroughs: false,
    shopPercent: 30,
    fieldPlotPercent: 8,
    gardenPercent: 12,
    fieldRing: false,
    growthStreets: 0,
    emptyPlots: 5,
  },
  // A city: five boroughs of tenements and houses, each with shops and market halls of its own.
  urban: {
    streets: [7, 7],
    plotsPerSide: [5, 5],
    homes: ['tenement', 'house'],
    shops: ['shop', 'hall'],
    farms: [],
    farmCount: [0, 0],
    warehouses: [],
    warehouseCount: [0, 0],
    depots: ['depot'],
    boroughs: true,
    shopPercent: 35,
    fieldPlotPercent: 0,
    // (Empty plots in every borough, for homes and shops to go up on from the first day. It was 4, 2026-12-23.)
    gardenPercent: 12,
    fieldRing: false,
    growthStreets: 0,
    emptyPlots: 5,
  },
};

/**
 * The colosseum: a massive one-of-a-kind building in the biggest city (the user's
 * design, 2026-12-04). It is as wide as the block it stands on and this many tiles tall.
 */
export const ARENA_LAYOUT = { width: 66, height: 14 } as const;

/** The Presidential building: the city's other landmark, about 80% of the colosseum (the user's design, 2026-12-05). */
export const COUNCIL_LAYOUT = { width: 53, height: 11 } as const;
/** Grass between a roundabout's building and its road, and the road's width. */
const RING_MARGIN = 1;
const RING_ROAD = 2;
/** A roundabout's outer size: its building, a margin and the road, each side. */
const ringSize = (b: { width: number; height: number }) => ({ width: b.width + 2 * (RING_MARGIN + RING_ROAD), height: b.height + 2 * (RING_MARGIN + RING_ROAD) });
/** Rows the two roundabouts take, one under the other with one row between them. */
const CIVIC_INNER = ringSize(COUNCIL_LAYOUT).height + 1 + ringSize(ARENA_LAYOUT).height;
/** The civic zone's height: its two roads and the roundabouts. */
const CIVIC_MIN_HEIGHT = CIVIC_INNER + 4;
/** Plots each side of the avenue that the civic zone's streets move out past the zone. */
const CIVIC_PLOTS = 4;

/** At most this share of a suburb's plots are fields, so a suburb never farms like a farm town. */
const MAX_FIELD_PLOTS_PERCENT = 10;

const NAME_STARTS = [
  'Ash', 'Oak', 'Elm', 'Mill', 'Stone', 'Brook', 'Fair', 'Red', 'Green', 'Wex', 'Hollow', 'Thorn',
  'Bram', 'Cold', 'Dun', 'Kings', 'Marsh', 'North', 'West', 'Lark', 'Copper', 'Willow', 'Black', 'Har',
];
const NAME_ENDS = ['ford', 'field', 'ton', 'ley', 'bury', 'wick', 'stead', 'by', 'dale', 'well', 'gate', 'moor'];

/** What a building on a plot is used for, which sets its door. */
export type PlotUse = 'home' | 'shop' | 'farm' | 'mine' | 'warehouse' | 'factory' | 'depot' | 'municipal';

const DOOR_FOR: Readonly<Record<PlotUse, string>> = { home: 'h', shop: 's', farm: 'b', mine: 'm', warehouse: 'w', factory: 'k', depot: 'd', municipal: 'c' };

/**
 * An empty plot in a town (a garden), where a building could go up later
 * (the user's design, 2026-12-02: construction fills in empty plots
 * first). In town tiles: its top-left corner and size, and whether it sits
 * above its street (door at the bottom) or below it (door at the top).
 */
export interface BuildPlot {
  x: number;
  y: number;
  width: number;
  height: number;
  above: boolean;
  /** On a street the town may grow by (1 for its first), not yet laid; missing on its own streets. */
  growth?: number;
}

/**
 * The tiles of a plot with a building on it, as rows of map characters
 * the size of the plot: the building against the street, its door facing
 * it, a path from the door to the street, and grass around.
 */
export function plotWithBuilding(plot: Pick<BuildPlot, 'width' | 'height' | 'above'>, template: BuildingTemplateName, use: PlotUse): string[] {
  const grid = Array.from({ length: plot.height }, () => Array.from({ length: plot.width }, () => '.'));
  drawBuilding((x, y, ch) => (grid[y][x] = ch), 0, 0, plot.width, plot.height, plot.above, template, use);
  return grid.map((r) => r.join(''));
}

/** Draws a building on a plot whose top-left corner is (x0, y0), with `set`. */
function drawBuilding(
  set: (x: number, y: number, ch: string) => void,
  x0: number,
  y0: number,
  plotWidth: number,
  plotHeight: number,
  above: boolean,
  template: BuildingTemplateName,
  use: PlotUse,
): void {
  // The building sits against the street, its door facing it, with a path to the street.
  const rows = BUILDING_TEMPLATES[template].rows.map((r) => r.replace(/[hsbwdmkc]/, DOOR_FOR[use]));
  const drawn = above ? rows : [...rows].reverse();
  const bx = x0 + Math.floor((plotWidth - rows[0].length) / 2);
  const by = above ? y0 + plotHeight - 1 - rows.length : y0 + 1;
  drawn.forEach((row, y) => [...row].forEach((ch, x) => set(bx + x, by + y, ch)));
  const doorX = bx + drawn[above ? drawn.length - 1 : 0].search(/[hsbwdmkc]/);
  set(doorX, above ? by + rows.length : by - 1, '=');
}

/** What goes on a plot. */
type Plot =
  | { kind: 'building'; template: BuildingTemplateName; use: PlotUse }
  | { kind: 'field' }
  | { kind: 'garden' }
  /** Meadow along a street the town may grow by (1 for its first). */
  | { kind: 'reserved'; growth: number };

interface PlotSpot {
  /** The row of plots it's on, from the north (its own streets and the ones it may grow by together). */
  street: number;
  /** -1 left of the avenue, 1 right. */
  side: -1 | 1;
  /** Above the street (door at the bottom) or below it (flipped, door at the top). */
  above: boolean;
  /** 0 is next to the avenue. */
  index: number;
  plot: Plot;
}

/** Which rows are the town's own streets, and which each street it may grow by takes (its first first), counting from the north. */
interface TownRows {
  own: readonly number[];
  growth: readonly number[];
  /** Downtown's rows, in a city. */
  downtown: readonly number[];
}

/**
 * The rows of a town. Most have their own streets first, and the ones they may grow by below. A city's five boroughs share
 * its rows: Downtown's in the middle, the corners' above and below it with a green belt between, and the rest of the land out
 * past the corners, so each corner grows outwards. They grow by turns, north and south; the green belts go last.
 */
function rowsFor(plan: TownPlan, streets: number): TownRows {
  const upTo = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + i);
  if (!plan.boroughs) return { own: upTo(streets), growth: upTo(plan.growthStreets, streets), downtown: [] };
  const middle = Math.ceil(CIVIC_MIN_HEIGHT / (plotSizeOf(plan).height * 2 + 3));
  if (streets < middle + 2) throw new Error(`A city needs ${middle + 2} streets for its boroughs, not ${streets}.`);
  const north = Math.ceil((streets - middle) / 2);
  // With no land to grow into, the boroughs sit side by side.
  if (plan.growthStreets === 0) return { own: upTo(streets), growth: [], downtown: upTo(middle, north) };
  const outer = plan.growthStreets - 2;
  const above = Math.ceil(outer / 2);
  const belt = above + north;
  const downtown = upTo(middle, belt + 1);
  const south = upTo(streets - middle - north, belt + middle + 2);
  const last = south[south.length - 1];
  const growth: number[] = [];
  for (let i = 0; i < above; i++) {
    growth.push(above - 1 - i);
    if (i < outer - above) growth.push(last + 1 + i);
  }
  return { own: [...upTo(north, above), ...downtown, ...south], growth: [...growth, belt, belt + middle + 1], downtown };
}

/** The size of every plot in a town: room for its biggest building, a tile of space each side, the path to its door, and a tile behind it. */
function plotSizeOf(plan: TownPlan): { width: number; height: number } {
  const templates = [...plan.homes, ...plan.shops, ...plan.farms, ...plan.warehouses, ...plan.depots].map((t) => BUILDING_TEMPLATES[t].rows);
  return { width: Math.max(...templates.map((t) => t[0].length)) + 2, height: Math.max(...templates.map((t) => t.length)) + 2 };
}

/** One of a city's five boroughs: its name and its land, in town tiles. */
export interface Borough {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The corners' names, north-west, north-east, south-west and south-east. */
const BOROUGH_NAMES = ['Gilded Heights', 'Lantern Quarter', 'Rustwater', 'Kettle End'] as const;

/** A town's own random stream, from the seed and its type. */
function randomFor(seed: number, type: TownType): SeededRandom {
  let h = 2166136261 ^ seed;
  for (const ch of `town:${type}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return new SeededRandom(h >>> 0);
}

/** A name for a generated town, e.g. "Ashford". */
export function townName(random: () => number): string {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  return pick(NAME_STARTS) + pick(NAME_ENDS);
}

/** A name as an id, e.g. "Ashford" to "ashford". */
export function townIdFor(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Builds a town of a type from a seed. The same seed and type always give
 * the same town. `exits` are the sides with a road out, the first being
 * its main road (north only, if not given). `mine` makes a farm town a
 * mining town: its barns are mine heads and its fields quarry. `factory`
 * gives a suburb a factory, in the next building after its warehouses.
 * Either way the town is otherwise laid out exactly as without. Throws if
 * the town breaks a rule (which the tests make sure never happens).
 */
export function buildTown(
  seed: number,
  type: TownType,
  options: { id?: string; name?: string; exits?: readonly Side[]; mine?: Material; factory?: Material; civic?: boolean } = {},
): Town {
  if (options.mine && type !== 'rural') throw new Error(`Only a farm town can be a mining town, not a ${type} one.`);
  if (options.civic && type !== 'urban') throw new Error(`Only a city can have the civic zone, not a ${type} town.`);
  if (options.factory && type !== 'suburban') throw new Error(`Only a suburb can have a factory, not a ${type} town.`);
  const exits = options.exits ?? ['north'];
  if (exits.length === 0 || new Set(exits).size !== exits.length) throw new Error(`A town needs one to four roads out, each on a different side: ${exits.join(', ')}`);
  const plan = TOWN_PLANS[type];
  const rules = TOWN_TYPE_RULES[type];
  const random = randomFor(seed, type);
  const roll = () => random.next();
  const between = ([min, max]: readonly [number, number]) => min + Math.floor(roll() * (max - min + 1));
  const pick = <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)];

  const name = options.name ?? townName(roll);
  const id = options.id ?? townIdFor(name);
  const streets = between(plan.streets);
  const plotsPerSide = between(plan.plotsPerSide);
  const rows = rowsFor(plan, streets);
  /** Plots along a street each side of the avenue: in a city with a civic zone, the streets that don't run into it have more, filling its width. */
  const plotsAlong = (street: number) => plotsPerSide + (options.civic && !rows.downtown.includes(street) ? CIVIC_PLOTS : 0);

  // Decide what goes on every plot.
  const spots: PlotSpot[] = [];
  for (const street of rows.own) {
    for (const above of [true, false]) {
      for (const side of [-1, 1] as const) {
        for (let index = 0; index < plotsAlong(street); index++) {
          const r = roll() * 100;
          const plot: Plot =
            r < plan.fieldPlotPercent
              ? { kind: 'field' }
              : r < plan.fieldPlotPercent + plan.gardenPercent
                ? { kind: 'garden' }
                : { kind: 'building', template: pick(plan.homes), use: 'home' };
          spots.push({ street, side, above, index, plot });
        }
      }
    }
  }
  // Nearest the road in first: earlier streets, then nearer the avenue. (A city's middle first, then out from it.)
  const middleRow = rows.own[Math.floor(rows.own.length / 2)];
  const outOf = (street: number) => (plan.boroughs ? Math.abs(street - middleRow) : street);
  const byNearness = (a: PlotSpot, b: PlotSpot) => outOf(a.street) - outOf(b.street) || a.street - b.street || a.index - b.index || Number(b.above) - Number(a.above) || a.side - b.side;
  const nearestFirst = [...spots].sort(byNearness);
  const farthestFirst = [...nearestFirst].reverse();
  const count = (kind: Plot['kind']) => spots.filter((s) => s.plot.kind === kind).length;
  const home = (): Plot => ({ kind: 'building', template: pick(plan.homes), use: 'home' });
  // The municipal building (the council's hall, one in every town), set first so no shop or farm takes its place. It takes the empty
  // garden nearest the road in; else a field nearest the road in (a small loss of farmland, so that homes stay for people to live in);
  // else a home nearest the road in.
  const homes = nearestFirst.filter((s) => s.plot.kind === 'building' && s.plot.use === 'home');
  const municipalSpot =
    nearestFirst.find((s) => s.plot.kind === 'garden') ?? nearestFirst.find((s) => s.plot.kind === 'field') ?? homes[0];
  if (!municipalSpot) throw new Error(`No room for a municipal building in a ${type} town (seed ${seed}).`);
  municipalSpot.plot = { kind: 'building', template: 'municipal', use: 'municipal' };
  const farms = between(plan.farmCount);
  // (No roll when there's no choice, so adding warehouses left farm towns and cities exactly as they were.)
  const warehouses = plan.warehouseCount[0] === plan.warehouseCount[1] ? plan.warehouseCount[0] : between(plan.warehouseCount);
  // Room for the farms, the warehouses, the municipal building and at least one storefront.
  const fewestBuildings = Math.max(rules.minBuildings, farms + warehouses + 2);

  // Suburbs keep their fields few, but always have at least one.
  if (plan.fieldPlotPercent > 0 && !plan.fieldRing) {
    const most = Math.max(1, Math.floor((spots.length * MAX_FIELD_PLOTS_PERCENT) / 100));
    for (const spot of nearestFirst) if (spot.plot.kind === 'field' && count('field') > most) spot.plot = { kind: 'garden' };
    if (count('field') === 0) farthestFirst[0].plot = { kind: 'field' };
  }
  // Keep the number of buildings within the type's range.
  for (const spot of nearestFirst) {
    if (count('building') >= fewestBuildings) break;
    if (spot.plot.kind === 'garden') spot.plot = home();
  }
  for (const spot of nearestFirst) {
    if (count('building') >= fewestBuildings) break;
    if (spot.plot.kind === 'field' && (plan.fieldRing || count('field') > 1)) spot.plot = home();
  }
  for (const spot of farthestFirst) {
    if (count('building') <= rules.maxBuildings) break;
    if (spot.plot.kind === 'building' && spot.plot.use !== 'municipal') spot.plot = plan.fieldRing ? { kind: 'field' } : { kind: 'garden' };
  }
  /** The borough a plot is in: Downtown, or a corner. */
  const boroughOf = (s: PlotSpot) => (rows.downtown.includes(s.street) ? 'downtown' : `${s.street < middleRow ? 'north' : 'south'}:${s.side}`);
  // Exactly so many empty plots, in the town or in each of a city's boroughs: spare ones get homes (or fields, in a full farm
  // town), and missing ones come off the far end, fields before homes.
  for (const group of plan.boroughs ? [...new Set(farthestFirst.map(boroughOf))] : [null]) {
    const here = farthestFirst.filter((s) => group === null || boroughOf(s) === group);
    const gardens = () => here.filter((s) => s.plot.kind === 'garden').length;
    for (const spot of [...here].reverse()) {
      if (gardens() <= plan.emptyPlots) break;
      if (spot.plot.kind === 'garden') spot.plot = count('building') < rules.maxBuildings ? home() : { kind: 'field' };
    }
    for (const spot of here) {
      if (gardens() >= plan.emptyPlots) break;
      if (spot.plot.kind === 'field' && (plan.fieldRing || count('field') > 1)) spot.plot = { kind: 'garden' };
    }
    for (const spot of here) {
      if (gardens() >= plan.emptyPlots || count('building') <= fewestBuildings) break;
      if (spot.plot.kind === 'building' && spot.plot.use !== 'municipal') spot.plot = { kind: 'garden' };
    }
  }
  // Storefronts: those nearest the road in, along the first street.
  const buildings = nearestFirst.filter((s) => s.plot.kind === 'building' && s.plot.use !== 'municipal');
  const shops = Math.max(storefrontsRequired(buildings.length), Math.round((buildings.length * plan.shopPercent) / 100), 1);
  const boroughs = plan.boroughs ? [...new Set(buildings.map(boroughOf))].map((id) => ({ id, spots: buildings.filter((s) => boroughOf(s) === id) })) : [];
  if (plan.boroughs) {
    // Each borough has its share of them on a high street of its own: Downtown's round the landmarks, a corner's at its middle.
    for (const { id, spots: here } of boroughs) {
      const centre = id === 'downtown' ? 0 : (plotsAlong(here[0].street) - 1) / 2;
      const count = Math.max(1, Math.round((here.length * plan.shopPercent) / 100));
      [...here]
        .sort((a, b) => Math.abs(a.index - centre) - Math.abs(b.index - centre) || byNearness(a, b))
        .slice(0, count)
        .forEach((s) => (s.plot = { kind: 'building', template: pick(plan.shops), use: 'shop' }));
    }
  } else buildings.slice(0, shops).forEach((s) => (s.plot = { kind: 'building', template: pick(plan.shops), use: 'shop' }));
  // Farms: those farthest from the road in, out by the fields.
  buildings
    .slice(shops)
    .reverse()
    .slice(0, farms)
    .forEach((s) => (s.plot = { kind: 'building', template: pick(plan.farms), use: options.mine ? 'mine' : 'farm' }));
  // Warehouses: the next nearest the road in after the storefronts, so trucks get in and out.
  buildings
    .slice(shops, shops + warehouses)
    .forEach((s) => (s.plot = { kind: 'building', template: pick(plan.warehouses), use: 'warehouse' }));
  // A factory: the next building after the warehouses (no roll, so the rest of the town stays as it was).
  if (options.factory) {
    const spot = buildings.slice(shops + warehouses).find((s) => s.plot.kind === 'building' && s.plot.use === 'home');
    if (!spot) throw new Error(`No room for a factory in a ${type} town (seed ${seed}).`);
    spot.plot = { kind: 'building', template: 'factory', use: 'factory' };
  }
  // Depots: one in every borough and a second Downtown (it's much the biggest),
  // its home nearest the middle of the city, or else its farthest storefront. If that leaves too few storefronts, the homes nearest the
  // road in open as shops.
  if (plan.depots.length > 0) {
    const used = (s: PlotSpot, use: string) => s.plot.kind === 'building' && s.plot.use === use;
    for (const { spots: here } of [...boroughs, ...boroughs.filter((b) => b.id === 'downtown')]) {
      const spot = here.find((s) => used(s, 'home')) ?? here.filter((s) => used(s, 'shop')).at(-1)!;
      spot.plot = { kind: 'building', template: pick(plan.depots), use: 'depot' };
    }
    for (const spot of buildings) {
      if (buildings.filter((s) => used(s, 'shop')).length >= storefrontsRequired(buildings.length)) break;
      if (used(spot, 'home')) spot.plot = { kind: 'building', template: pick(plan.shops), use: 'shop' };
    }
  }

  // Room to grow: meadow for its growth streets below its last street, and
  // their plots (no rolls, so the town is otherwise exactly as without).
  for (let g = 1; g <= plan.growthStreets; g++) {
    for (const above of [true, false]) {
      for (const side of [-1, 1] as const) {
        for (let index = 0; index < plotsPerSide; index++) spots.push({ street: rows.growth[g - 1], side, above, index, plot: { kind: 'reserved', growth: g } });
      }
    }
  }

  // Lay it out. Farm towns widen their ring of fields until there's enough farmland.
  const decorationSeed = Math.floor(roll() * 4294967296);
  for (let ring = plan.fieldRing ? 3 : 0; ring <= 40; ring++) {
    const industry = options.mine ?? options.factory;
    const laidOut = layOut(plan, spots, rows, plotsPerSide, ring, decorationSeed, exits, options.mine ? QUARRY_CHAR : FARMLAND_CHAR, options.civic === true);
    const town: Town = { id, name, type, profile: townProfile(type), ...laidOut, ...(industry ? { industry } : {}) };
    const problems = rulesBroken(town);
    if (problems.length === 0) return town;
    if (!plan.fieldRing) throw new Error(`Built a ${type} town (seed ${seed}) that breaks the rules: ${problems.join(' ')}`);
  }
  throw new Error(`Couldn't build a ${type} town (seed ${seed}) with enough farmland.`);
}

/** Every rule a town breaks: its type's rules, its edge and gates, and the storefront rule. */
export function rulesBroken(town: Town): string[] {
  const problems = [...townTypeProblems(town.name, town.type, town.rows), ...edgeProblems(town)];
  if (!hasEnoughStorefronts(findBuildings(town.rows))) problems.push(`${town.name} doesn't have enough storefronts.`);
  return problems;
}

/**
 * Draws the town: its rows and its gate. A city with `civic` has its civic
 * zone in the middle: a two-tile road round the zone, and inside it two
 * roundabouts joined by the avenue. The Presidential building sits in the
 * upper one and the Colosseum in the lower one, each with a grass margin
 * and buildings' doors facing the road. The zone's streets keep their
 * plots by moving them out past the zone, so the city keeps its shops.
 */
function layOut(
  plan: TownPlan,
  spots: readonly PlotSpot[],
  rows: TownRows,
  plotsPerSide: number,
  ring: number,
  decorationSeed: number,
  exits: readonly Side[],
  fieldChar: string,
  civic: boolean,
): Pick<Town, 'rows' | 'gates' | 'plots' | 'growthRoads' | 'boroughs'> {
  const streets = rows.own.length;
  const decoration = new SeededRandom(decorationSeed);
  const deco = () => decoration.next();
  const { width: plotWidth, height: plotHeight } = plotSizeOf(plan);
  const streetHeight = plotHeight * 2 + 2;
  const shift = civic ? CIVIC_PLOTS : 0;
  const coreWidth = (plotsPerSide + shift) * plotWidth * 2 + 2;
  // Room for its growth streets too (laid later; meadow for now).
  const allStreets = streets + plan.growthStreets;
  const coreHeight = allStreets * streetHeight + (allStreets - 1);
  const pad = 1;
  const width = 2 + 2 * ring + 2 * pad + coreWidth;
  const height = 2 + 2 * ring + 2 * pad + coreHeight;
  const left = 1 + ring + pad;
  const top = 1 + ring + pad;
  const avenueX = left + (plotsPerSide + shift) * plotWidth;

  // The civic zone: whole street blocks, from the first block that holds the middle street, tall enough for both roundabouts.
  let zone: { first: number; count: number; x0: number; x1: number; y0: number; y1: number } | null = null;
  if (civic) {
    if (plotWidth * CIVIC_PLOTS < 36) throw new Error('A city\'s plots are too narrow for its civic zone.');
    const blockHeight = streetHeight + 1;
    const count = Math.ceil(CIVIC_MIN_HEIGHT / blockHeight);
    if (count > streets) throw new Error(`A city needs ${count} streets for its civic zone, not ${streets}.`);
    const middle = Math.floor(streets / 2);
    const first = Math.max(0, Math.min(streets - count, middle - Math.floor(count / 2)));
    const y0 = top + rows.own[first] * blockHeight;
    zone = {
      first: rows.own[first],
      count,
      x0: avenueX - CIVIC_PLOTS * plotWidth,
      x1: avenueX + 2 + CIVIC_PLOTS * plotWidth - 1,
      y0,
      y1: y0 + count * blockHeight - 2,
    };
  }
  const zoned = (street: number) => zone !== null && street >= zone.first && street < zone.first + zone.count;
  // The two roundabouts: outer sizes are the building plus a grass margin and the two-tile road.
  const outer = (b: { width: number; height: number }) => ({ width: b.width + 2 * (RING_MARGIN + RING_ROAD), height: b.height + 2 * (RING_MARGIN + RING_ROAD) });
  const council = zone ? { ...COUNCIL_LAYOUT, ...outer(COUNCIL_LAYOUT), x: avenueX - Math.floor(outer(COUNCIL_LAYOUT).width / 2), y: zone.y0 + 2 + Math.floor((zone.y1 - zone.y0 - 3 - CIVIC_INNER) / 2) } : null;
  const colosseum = zone && council ? { ...ARENA_LAYOUT, ...outer(ARENA_LAYOUT), x: avenueX - Math.floor(outer(ARENA_LAYOUT).width / 2), y: council.y + council.height + 1 } : null;
  // Rows inside each roundabout (where the avenue doesn't run).
  const insideRings = (y: number) => [council, colosseum].some((r) => r !== null && y >= r.y + RING_ROAD && y < r.y + r.height - RING_ROAD);

  const grid: string[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return 'T';
      const inRing = x <= ring || y <= ring || x >= width - 1 - ring || y >= height - 1 - ring;
      return inRing && plan.fieldRing ? fieldChar : '.';
    }),
  );
  const set = (x: number, y: number, ch: string) => (grid[y][x] = ch);

  // Plots. The zone's streets' plots sit further out, past the zone.
  const plots: BuildPlot[] = [];
  const reserved: BuildPlot[] = [];
  for (const spot of spots) {
    const push = zoned(spot.street) ? CIVIC_PLOTS : 0;
    const streetTop = top + spot.street * (streetHeight + 1);
    const x0 = spot.side < 0 ? avenueX - (spot.index + 1 + push) * plotWidth : avenueX + 2 + (spot.index + push) * plotWidth;
    const y0 = spot.above ? streetTop : streetTop + plotHeight + 2;
    const { plot } = spot;
    if (plot.kind === 'field') {
      for (let y = 0; y < plotHeight; y++) for (let x = 0; x < plotWidth; x++) set(x0 + x, y0 + y, fieldChar);
    } else if (plot.kind === 'garden') {
      for (let y = 1; y < plotHeight - 1; y++) for (let x = 1; x < plotWidth - 1; x++) if (deco() < 0.2) set(x0 + x, y0 + y, 'T');
      plots.push({ x: x0, y: y0, width: plotWidth, height: plotHeight, above: spot.above });
    } else if (plot.kind === 'reserved') {
      // Meadow until its street is laid. (Listed after the town's own plots, which keep their numbers.)
      reserved.push({ x: x0, y: y0, width: plotWidth, height: plotHeight, above: spot.above, growth: plot.growth });
    } else {
      drawBuilding(set, x0, y0, plotWidth, plotHeight, spot.above, plot.template, plot.use);
    }
  }

  // Streets; the middle one runs out of town to the east and west, if there are roads that way.
  // A street in the civic zone stops at the zone's road (its middle is the roundabouts').
  const streetY = (s: number) => top + s * (streetHeight + 1) + plotHeight;
  const middleY = streetY(rows.own[Math.floor(streets / 2)]);
  for (const s of rows.own) {
    const y = streetY(s);
    const from = y === middleY && exits.includes('west') ? 0 : left;
    const to = y === middleY && exits.includes('east') ? width - 1 : left + coreWidth - 1;
    const spans: [number, number][] = zone && zoned(s) ? [[from, zone.x0 - 1], [zone.x1 + 1, to]] : [[from, to]];
    for (const [a, b] of spans) {
      for (let x = a; x <= b; x++) {
        set(x, y, '=');
        set(x, y + 1, '=');
      }
    }
  }
  // The civic zone's road: round the zone, joining every street that runs into it.
  if (zone) {
    for (let y = zone.y0; y <= zone.y1; y++) for (const x of [zone.x0, zone.x0 + 1, zone.x1 - 1, zone.x1]) set(x, y, '=');
    for (let x = zone.x0; x <= zone.x1; x++) for (const y of [zone.y0, zone.y0 + 1, zone.y1 - 1, zone.y1]) set(x, y, '=');
  }
  // The avenue joins the streets, and runs out of town to the north and south, if there are roads that way.
  const avenueTop = exits.includes('north') ? 0 : streetY(rows.own[0]);
  const avenueBottom = exits.includes('south') ? height - 1 : streetY(rows.own[streets - 1]) + 1;
  for (let y = avenueTop; y <= avenueBottom; y++) {
    if (insideRings(y)) continue;
    for (const x of [avenueX, avenueX + 1]) set(x, y, '=');
  }

  // The two roundabouts, their buildings and their doors.
  for (const r of [council, colosseum]) {
    if (!r) continue;
    for (let y = r.y; y < r.y + r.height; y++) {
      for (let x = r.x; x < r.x + r.width; x++) {
        const edge = x - r.x < RING_ROAD || r.x + r.width - 1 - x < RING_ROAD || y - r.y < RING_ROAD || r.y + r.height - 1 - y < RING_ROAD;
        if (edge) set(x, y, '=');
      }
    }
  }
  if (council && colosseum) {
    const bx = council.x + RING_ROAD + RING_MARGIN;
    const by = council.y + RING_ROAD + RING_MARGIN;
    for (let y = by; y < by + COUNCIL_LAYOUT.height; y++) for (let x = bx; x < bx + COUNCIL_LAYOUT.width; x++) set(x, y, '#');
    // Its door in the bottom wall, facing the road below it.
    set(bx + Math.floor(COUNCIL_LAYOUT.width / 2), by + COUNCIL_LAYOUT.height - 1, 'p');
    set(bx + Math.floor(COUNCIL_LAYOUT.width / 2), by + COUNCIL_LAYOUT.height, '=');

    const ax = colosseum.x + RING_ROAD + RING_MARGIN;
    const ay = colosseum.y + RING_ROAD + RING_MARGIN;
    for (let y = ay; y < ay + ARENA_LAYOUT.height; y++) for (let x = ax; x < ax + ARENA_LAYOUT.width; x++) set(x, y, '#');
    // Its door in the top wall, facing the road above it.
    set(ax + Math.floor(ARENA_LAYOUT.width / 2), ay, 'a');
    set(ax + Math.floor(ARENA_LAYOUT.width / 2), ay - 1, '=');
  }

  // Room to grow: meadow for its growth streets below its last street, and
  // their plots (no rolls, so the town is otherwise exactly as without).
  // (The growth roads are laid later; see the growth streets below.)
  const growthRoads: { x: number; y: number }[][] = [];
  for (let g = 1; g <= plan.growthStreets; g++) {
    const road: { x: number; y: number }[] = [];
    const row = rows.growth[g - 1];
    const y = streetY(row);
    for (let x = left; x < left + coreWidth; x++) road.push({ x, y }, { x, y: y + 1 });
    // (Past the town's first or last street, the avenue goes with it, unless it runs out of town that way already.)
    if (row > rows.own[streets - 1] && !exits.includes('south')) {
      for (let ay = streetY(row - 1) + 2; ay < y; ay++) road.push({ x: avenueX, y: ay }, { x: avenueX + 1, y: ay });
    }
    if (row < rows.own[0] && !exits.includes('north')) {
      for (let ay = y + 2; ay < streetY(row + 1); ay++) road.push({ x: avenueX, y: ay }, { x: avenueX + 1, y: ay });
    }
    growthRoads.push(road);
  }

  // A few flowers on the grass.
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (grid[y][x] === '.' && deco() < 0.04) set(x, y, ',');

  // A city's boroughs: Downtown across the middle (to halfway through each green belt, if it has them), a corner each side above and below.
  const boroughs: Borough[] = [];
  if (rows.downtown.length > 0) {
    const belts = rows.growth.length > 0;
    const y0 = top + rows.downtown[0] * (streetHeight + 1) - (belts ? Math.ceil(streetHeight / 2) : 0);
    const y1 = top + (rows.downtown[rows.downtown.length - 1] + 1) * (streetHeight + 1) + (belts ? Math.floor(streetHeight / 2) : 0);
    boroughs.push({ name: 'Downtown', x: 0, y: y0, width, height: y1 - y0 });
    BOROUGH_NAMES.forEach((name, i) => {
      const [x, y] = [i % 2 === 0 ? 0 : avenueX + 1, i < 2 ? 0 : y1];
      boroughs.push({ name, x, y, width: i % 2 === 0 ? avenueX + 1 : width - avenueX - 1, height: i < 2 ? y0 : height - y1 });
    });
  }

  const gateAt: Record<Side, Gate> = {
    north: { side: 'north', x: avenueX, y: 0 },
    south: { side: 'south', x: avenueX, y: height - 1 },
    west: { side: 'west', x: 0, y: middleY },
    east: { side: 'east', x: width - 1, y: middleY },
  };
  // (A flower may have been dropped on a garden since; building there clears it.)
  return { rows: grid.map((r) => r.join('')), gates: exits.map((side) => gateAt[side]), plots: [...plots, ...reserved], growthRoads, ...(boroughs.length > 0 ? { boroughs } : {}) };
}
