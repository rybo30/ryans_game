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
  /** Depots: one on every block (a street, one side of the avenue) that has storefronts, if any are listed. */
  depots: readonly BuildingTemplateName[];
  /** About this share of its buildings are storefronts (never fewer than the storefront rule needs). */
  shopPercent: number;
  /** The chance that a plot is a field. */
  fieldPlotPercent: number;
  /** The chance that a plot is a garden. */
  gardenPercent: number;
  /** Whether fields surround the whole town (farm towns). */
  fieldRing: boolean;
  /**
   * Streets it may grow by (the user's call, 2026-12-02: a farm town 1, a
   * suburb 2, a city 3). Their land is left as meadow below its last
   * street, until a developer lays one (see constructionSimulation.ts).
   */
  growthStreets: number;
}

export const TOWN_PLANS: Readonly<Record<TownType, TownPlan>> = {
  // A farm hamlet: one street, a handful of cottages and farmhouses, a stall or two, fields all around.
  rural: {
    streets: [1, 1],
    plotsPerSide: [1, 2],
    homes: ['cottage', 'farmhouse'],
    shops: ['stall'],
    farms: ['barn'],
    farmCount: [1, 2],
    warehouses: [],
    warehouseCount: [0, 0],
    depots: [],
    shopPercent: 25,
    fieldPlotPercent: 20,
    growthStreets: 1,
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
    shopPercent: 30,
    fieldPlotPercent: 8,
    gardenPercent: 12,
    fieldRing: false,
    growthStreets: 2,
  },
  // A city: street after street of tenements and houses, shops and market halls, hardly a garden.
  urban: {
    streets: [5, 7],
    plotsPerSide: [5, 7],
    homes: ['tenement', 'house'],
    shops: ['shop', 'hall'],
    farms: [],
    farmCount: [0, 0],
    warehouses: [],
    warehouseCount: [0, 0],
    depots: ['depot'],
    shopPercent: 35,
    fieldPlotPercent: 0,
    gardenPercent: 4,
    fieldRing: false,
    growthStreets: 3,
  },
};

/**
 * The colosseum: a massive one-of-a-kind building in the biggest city (the user's
 * design, 2026-12-04). It is as wide as the block it stands on and this many tiles tall.
 */
export const ARENA_LAYOUT = { height: 14 } as const;

/** At most this share of a suburb's plots are fields, so a suburb never farms like a farm town. */
const MAX_FIELD_PLOTS_PERCENT = 10;

const NAME_STARTS = [
  'Ash', 'Oak', 'Elm', 'Mill', 'Stone', 'Brook', 'Fair', 'Red', 'Green', 'Wex', 'Hollow', 'Thorn',
  'Bram', 'Cold', 'Dun', 'Kings', 'Marsh', 'North', 'West', 'Lark', 'Copper', 'Willow', 'Black', 'Har',
];
const NAME_ENDS = ['ford', 'field', 'ton', 'ley', 'bury', 'wick', 'stead', 'by', 'dale', 'well', 'gate', 'moor'];

/** What a building on a plot is used for, which sets its door. */
export type PlotUse = 'home' | 'shop' | 'farm' | 'mine' | 'warehouse' | 'factory' | 'depot';

const DOOR_FOR: Readonly<Record<PlotUse, string>> = { home: 'h', shop: 's', farm: 'b', mine: 'm', warehouse: 'w', factory: 'k', depot: 'd' };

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
  const rows = BUILDING_TEMPLATES[template].rows.map((r) => r.replace(/[hsbwdmk]/, DOOR_FOR[use]));
  const drawn = above ? rows : [...rows].reverse();
  const bx = x0 + Math.floor((plotWidth - rows[0].length) / 2);
  const by = above ? y0 + plotHeight - 1 - rows.length : y0 + 1;
  drawn.forEach((row, y) => [...row].forEach((ch, x) => set(bx + x, by + y, ch)));
  const doorX = bx + drawn[above ? drawn.length - 1 : 0].search(/[hsbwdmk]/);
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
  street: number;
  /** -1 left of the avenue, 1 right. */
  side: -1 | 1;
  /** Above the street (door at the bottom) or below it (flipped, door at the top). */
  above: boolean;
  /** 0 is next to the avenue. */
  index: number;
  plot: Plot;
}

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
  options: { id?: string; name?: string; exits?: readonly Side[]; mine?: Material; factory?: Material; arena?: boolean } = {},
): Town {
  if (options.mine && type !== 'rural') throw new Error(`Only a farm town can be a mining town, not a ${type} one.`);
  if (options.arena && type !== 'urban') throw new Error(`Only a city can have the colosseum, not a ${type} town.`);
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

  // Decide what goes on every plot.
  const spots: PlotSpot[] = [];
  for (let street = 0; street < streets; street++) {
    for (const above of [true, false]) {
      for (const side of [-1, 1] as const) {
        for (let index = 0; index < plotsPerSide; index++) {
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
  // Nearest the road in first: earlier streets, then nearer the avenue.
  const byNearness = (a: PlotSpot, b: PlotSpot) => a.street - b.street || a.index - b.index || Number(b.above) - Number(a.above) || a.side - b.side;
  const nearestFirst = [...spots].sort(byNearness);
  const farthestFirst = [...nearestFirst].reverse();
  const count = (kind: Plot['kind']) => spots.filter((s) => s.plot.kind === kind).length;
  const home = (): Plot => ({ kind: 'building', template: pick(plan.homes), use: 'home' });
  const farms = between(plan.farmCount);
  // (No roll when there's no choice, so adding warehouses left farm towns and cities exactly as they were.)
  const warehouses = plan.warehouseCount[0] === plan.warehouseCount[1] ? plan.warehouseCount[0] : between(plan.warehouseCount);
  // Room for the farms, the warehouses and at least one storefront.
  const fewestBuildings = Math.max(rules.minBuildings, farms + warehouses + 1);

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
    if (spot.plot.kind === 'building') spot.plot = plan.fieldRing ? { kind: 'field' } : { kind: 'garden' };
  }
  // Storefronts: those nearest the road in, along the first street.
  const buildings = nearestFirst.filter((s) => s.plot.kind === 'building');
  const shops = Math.max(storefrontsRequired(buildings.length), Math.round((buildings.length * plan.shopPercent) / 100), 1);
  buildings.slice(0, shops).forEach((s) => (s.plot = { kind: 'building', template: pick(plan.shops), use: 'shop' }));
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
  // Depots: on every block (a street, one side of the avenue) with
  // storefronts, its home nearest the road in, or else its farthest
  // storefront. If that leaves too few storefronts, the homes nearest the
  // road in open as shops.
  if (plan.depots.length > 0) {
    const used = (s: PlotSpot, use: string) => s.plot.kind === 'building' && s.plot.use === use;
    const blockOf = (s: PlotSpot) => `${s.street}:${s.side}`;
    const blocksWithShops = [...new Set(buildings.filter((s) => used(s, 'shop')).map(blockOf))];
    for (const block of blocksWithShops) {
      const inBlock = buildings.filter((s) => blockOf(s) === block);
      const spot = inBlock.find((s) => used(s, 'home')) ?? inBlock.filter((s) => used(s, 'shop')).at(-1)!;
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
        for (let index = 0; index < plotsPerSide; index++) spots.push({ street: streets + g - 1, side, above, index, plot: { kind: 'reserved', growth: g } });
      }
    }
  }

  // Lay it out. Farm towns widen their ring of fields until there's enough farmland.
  const decorationSeed = Math.floor(roll() * 4294967296);
  for (let ring = plan.fieldRing ? 3 : 0; ring <= 40; ring++) {
    const industry = options.mine ?? options.factory;
    const laidOut = layOut(plan, spots, streets, plotsPerSide, ring, decorationSeed, exits, options.mine ? QUARRY_CHAR : FARMLAND_CHAR, options.arena === true);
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

/** Draws the town: its rows and its gate. */
function layOut(
  plan: TownPlan,
  spots: readonly PlotSpot[],
  streets: number,
  plotsPerSide: number,
  ring: number,
  decorationSeed: number,
  exits: readonly Side[],
  fieldChar: string,
  arena: boolean,
): Pick<Town, 'rows' | 'gates' | 'plots' | 'growthRoads'> {
  const decoration = new SeededRandom(decorationSeed);
  const deco = () => decoration.next();
  const templates = [...plan.homes, ...plan.shops, ...plan.farms, ...plan.warehouses, ...plan.depots].map((t) => BUILDING_TEMPLATES[t].rows);
  // Every plot is the same size: room for the biggest building, a tile of space each side, the path to its door, and a tile behind it.
  const plotWidth = Math.max(...templates.map((t) => t[0].length)) + 2;
  const plotHeight = Math.max(...templates.map((t) => t.length)) + 2;
  const streetHeight = plotHeight * 2 + 2;
  const coreWidth = plotsPerSide * plotWidth * 2 + 2;
  // Room for its growth streets too (laid later; meadow for now).
  const allStreets = streets + plan.growthStreets;
  const coreHeight = allStreets * streetHeight + (allStreets - 1);
  const pad = 1;
  const width = 2 + 2 * ring + 2 * pad + coreWidth;
  // The colosseum (a city only) takes the whole block on the left of the avenue at the first street, and
  // stands above it, with a path down from its door to the street. Its rows come before the streets.
  const arenaRows = arena ? ARENA_LAYOUT.height + 2 : 0;
  const height = 2 + 2 * ring + 2 * pad + coreHeight + arenaRows;
  const left = 1 + ring + pad;
  const arenaTop = 1 + ring + pad;
  const top = arenaTop + arenaRows;
  const avenueX = left + plotsPerSide * plotWidth;

  const grid: string[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return 'T';
      const inRing = x <= ring || y <= ring || x >= width - 1 - ring || y >= height - 1 - ring;
      return inRing && plan.fieldRing ? fieldChar : '.';
    }),
  );
  const set = (x: number, y: number, ch: string) => (grid[y][x] = ch);

  // Plots.
  const plots: BuildPlot[] = [];
  const reserved: BuildPlot[] = [];
  for (const spot of spots) {
    // The colosseum's block is its own: no plots on it.
    if (arena && spot.street === 0 && spot.side < 0 && spot.above) continue;
    const streetTop = top + spot.street * (streetHeight + 1);
    const x0 = spot.side < 0 ? avenueX - (spot.index + 1) * plotWidth : avenueX + 2 + spot.index * plotWidth;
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
  // The colosseum: one block of walls, its door in the bottom wall, and a path down to the first street.
  if (arena) {
    const arenaWidth = avenueX - left;
    for (let y = arenaTop; y < arenaTop + ARENA_LAYOUT.height; y++) for (let x = left; x < left + arenaWidth; x++) set(x, y, '#');
    const doorX = left + Math.floor(arenaWidth / 2);
    set(doorX, arenaTop + ARENA_LAYOUT.height - 1, 'a');
    for (let y = arenaTop + ARENA_LAYOUT.height; y < top + plotHeight; y++) set(doorX, y, '=');
  }

  // Streets; the middle one runs out of town to the east and west, if there are roads that way.
  const streetY = (s: number) => top + s * (streetHeight + 1) + plotHeight;
  const middleY = streetY(Math.floor(streets / 2));
  for (let s = 0; s < streets; s++) {
    const y = streetY(s);
    const from = y === middleY && exits.includes('west') ? 0 : left;
    const to = y === middleY && exits.includes('east') ? width - 1 : left + coreWidth - 1;
    for (let x = from; x <= to; x++) {
      set(x, y, '=');
      set(x, y + 1, '=');
    }
  }
  // The avenue joins the streets, and runs out of town to the north and south, if there are roads that way.
  const avenueTop = exits.includes('north') ? 0 : streetY(0);
  const avenueBottom = exits.includes('south') ? height - 1 : streetY(streets - 1) + 1;
  for (let y = avenueTop; y <= avenueBottom; y++) for (const x of [avenueX, avenueX + 1]) set(x, y, '=');

  // The growth streets' roads, laid later: each street, and (if the avenue
  // doesn't already run on south out of town) the avenue down to it.
  const growthRoads: { x: number; y: number }[][] = [];
  for (let g = 1; g <= plan.growthStreets; g++) {
    const road: { x: number; y: number }[] = [];
    const y = streetY(streets + g - 1);
    for (let x = left; x < left + coreWidth; x++) road.push({ x, y }, { x, y: y + 1 });
    if (!exits.includes('south')) {
      for (let ay = streetY(streets + g - 2) + 2; ay < y; ay++) road.push({ x: avenueX, y: ay }, { x: avenueX + 1, y: ay });
    }
    growthRoads.push(road);
  }

  // A few flowers on the grass.
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (grid[y][x] === '.' && deco() < 0.04) set(x, y, ',');

  const gateAt: Record<Side, Gate> = {
    north: { side: 'north', x: avenueX, y: 0 },
    south: { side: 'south', x: avenueX, y: height - 1 },
    west: { side: 'west', x: 0, y: middleY },
    east: { side: 'east', x: width - 1, y: middleY },
  };
  // (A flower may have been dropped on a garden since; building there clears it.)
  return { rows: grid.map((r) => r.join('')), gates: exits.map((side) => gateAt[side]), plots: [...plots, ...reserved], growthRoads };
}
