/**
 * Construction (the user's design, 2026-12-02): rich developers put up
 * homes and storefronts on towns' empty plots when the rent they'd bring
 * is worth more than the building costs; builder firms do the work, buying
 * bricks from the county's brickworks.
 *
 * - **What gets built** follows the money: a home where every home in town
 *   is full, a storefront where every storefront is taken and the town's
 *   shops do well. One of each going up in a town at a time.
 * - **Worth** to a developer: the daily rent it would bring over the
 *   return they require (the same as buying a going business, see
 *   investmentSimulation.ts): rent ÷ (the banks' rate a day + the market's
 *   risk premium, weighed by their nerve).
 * - **Cost:** a building takes a load of bricks for every `tilesPerLoad`
 *   tiles of it. The builder charges, for each load it lays, what the
 *   bricks cost it plus a builder's day's wage, with its margin on top,
 *   fixed when the work is agreed. The developer pays as each load goes in.
 * - **The work:** the owner and each builder lay a load a day, the firm's
 *   oldest jobs first, as far as it has bricks. It buys tomorrow's bricks
 *   from the brickworks (stone line) each evening. A small building takes
 *   a few days, a big one longer. It takes on a builder while it has more
 *   work waiting than hands, and lets one go when hands stand idle.
 * - **Builder firms** are businesses (kind 'builder') in storefronts. An
 *   empty storefront in a suburb or city opens as one when its county has
 *   none, or every one it has is booked up.
 * - **Repairs** (the user's design, 2026-12-03): a wrecked business's
 *   owner calls in the county's least busy builder firm once their till and
 *   savings cover the estimate (`repairBill`). The repair is a job of loads
 *   like a building, enough to come to about the estimate at the firm's
 *   price, laid by the firm's crew from its bricks, repairs first; the
 *   owner pays for each load as it goes in, from their own pocket. The
 *   business opens again the morning after the last load. With no firm in
 *   the county the job waits, and the county wants a firm.
 * - **Towns grow outward** (the user's design, 2026-12-02): once a town has
 *   no empty plot left and a building is still wanted, a developer may buy
 *   the meadow kept for its next street and pay builders to lay the road
 *   (a load of paving for every `roadTilesPerLoad` tiles). Its plots are
 *   then theirs: anyone else who builds on one pays them its land price
 *   (the road's cost spread over its plots, with `landMarginPercent` on
 *   top). They lay it when the building they want, plus selling the other
 *   plots, pays for the road. A farm town grows by 1 street at most, a
 *   suburb 2, a city 3.
 */

import { BUILDING_TEMPLATES, type BuildingTemplateName } from '../world/templates/buildingTemplates';
import { TOWN_PLANS } from '../world/townBuilder';
import { TOWNS, type PlotBuildingUse } from '../world/worldMap';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { wholesalePrice } from './industrySimulation';
import { peoplePerHome, roofRent } from './propertySimulation';
import { wageToOffer, type MovingStaff } from './workSimulation';

export const BUILD_RULES = {
  /** A building takes a load of bricks for every this many tiles of it (walls and door). */
  tilesPerLoad: 5,
  /** Loads the owner and each builder lay in a day. */
  loadsPerBuilderPerDay: 1,
  /** What a builder charges on top of its costs. */
  marginPercent: 25,
  /** The most builders a firm takes on. */
  maxBuilders: 10,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 3,
  /** A firm lets a builder go when this many builders' days of work went unused. */
  idleToLetGo: 2,
  /** A county wants another builder firm when every one it has has this many days of work booked or more. */
  bookedUpDays: 10,
  /** A developer keeps at least this much after paying for the whole building. */
  keepAfterBuilding: 200,
  /** A new street takes a load of paving for every this many tiles of road. */
  roadTilesPerLoad: 10,
  /** What a street's owner asks for a plot on it: its share of the road's cost, plus this much. */
  landMarginPercent: 50,
} as const;

/** A street a town has grown by: who laid it (and owns its plots), when, and what they ask for a plot. */
export interface LaidStreet {
  ownerId: string;
  day: number;
  landPrice: number;
}

/** Loads of paving a new street takes. */
export function streetLoads(roadTiles: number): number {
  return Math.ceil(roadTiles / BUILD_RULES.roadTilesPerLoad);
}

/** What a street's owner asks for each of its plots: the road's cost shared out, with their margin. */
export function landPrice(roadCost: number, plots: number): number {
  return Math.ceil((roadCost * (100 + BUILD_RULES.landMarginPercent)) / 100 / Math.max(1, plots));
}

/** How a builder firm takes on and lets go its builders (see workSimulation.ts). */
export const BUILDER_STAFF: MovingStaff = {
  maxStaff: BUILD_RULES.maxBuilders,
  daysBetweenChanges: BUILD_RULES.daysBetweenChanges,
  idleToLetGo: BUILD_RULES.idleToLetGo,
};

/** A building going up on a plot, by the id it will have (see plotBuildingId in worldMap.ts). */
export interface BuildingSite {
  /** Who is paying for it, and will own it. */
  developerId: string;
  /** The builder firm doing the work (a business id); null while there's none in the county. */
  builderId: string | null;
  /** Loads of bricks it takes, and how many are in. */
  loads: number;
  laid: number;
  /** What the developer pays for each load laid. */
  pricePerLoad: number;
  /** The day the work was agreed. */
  startedDay: number;
}

/** A wrecked business's repair, done by a builder firm (see the notes above), by the business's id. */
export interface RepairJob {
  /** The builder firm doing it; null while there's none free in the county. */
  builderId: string | null;
  loads: number;
  laid: number;
  /** What the owner pays for each load laid. */
  pricePerLoad: number;
  /** The day it was ordered. */
  startedDay: number;
}

/** Loads a repair takes at this price a load: about the repair's estimate, and at least one. */
export function repairLoads(estimate: number, perLoad: number): number {
  return Math.max(1, Math.round(estimate / Math.max(1, perLoad)));
}

/** Whether a repair has had every load laid (the business opens again the next morning). */
export function repairDone(job: RepairJob): boolean {
  return job.laid >= job.loads;
}

/** Loads of bricks a building takes. */
export function loadsFor(template: BuildingTemplateName): number {
  const tiles = BUILDING_TEMPLATES[template].rows.join('').length;
  return Math.ceil(tiles / BUILD_RULES.tilesPerLoad);
}

/** What goes up in a town: its first kind of home or storefront. */
export function templateFor(townId: string, use: PlotBuildingUse): BuildingTemplateName {
  const plan = TOWN_PLANS[TOWNS[townId].type];
  return use === 'home' ? plan.homes[0] : plan.shops[0];
}

/** A new builder firm, with an empty yard: its stock is loads of bricks, of the stone line. */
export function createBuilder(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'builder'), stock: 0, material: 'stone' };
}

/** What a builder firm charges a load: the bricks and a builder's day, with its margin. */
export function pricePerLoad(firm: FoodMarketState): number {
  const cost = wholesalePrice(firm) + wageToOffer(firm) / BUILD_RULES.loadsPerBuilderPerDay;
  return Math.ceil((cost * (100 + BUILD_RULES.marginPercent)) / 100);
}

/** Loads a firm's people can lay in a day: the owner and each builder (none while wrecked). */
export function crewPace(firm: FoodMarketState): number {
  return firm.wrecked ? 0 : (firm.workers.length + 1) * BUILD_RULES.loadsPerBuilderPerDay;
}

/** Loads still to lay at a firm's sites and repairs. */
export function workWaiting(firmId: string, sites: Readonly<Record<string, BuildingSite>>, repairs: Readonly<Record<string, RepairJob>> = {}): number {
  const building = Object.values(sites).reduce((sum, s) => sum + (s.builderId === firmId ? s.loads - s.laid : 0), 0);
  return building + Object.values(repairs).reduce((sum, r) => sum + (r.builderId === firmId ? r.loads - r.laid : 0), 0);
}

/** The firm with least work waiting for each load it can lay (then by id), or null if there are none. */
export function leastBusy(firms: readonly FoodMarketState[], sites: Readonly<Record<string, BuildingSite>>, repairs: Readonly<Record<string, RepairJob>> = {}): FoodMarketState | null {
  const days = (f: FoodMarketState) => workWaiting(f.id, sites, repairs) / Math.max(1, crewPace(f));
  return [...firms].filter((f) => !f.wrecked).sort((a, b) => days(a) - days(b) || a.id.localeCompare(b.id))[0] ?? null;
}

/** Whether a county's firms are all booked up or wrecked (or it has none): room for another firm. */
export function wantsAnotherBuilder(firms: readonly FoodMarketState[], sites: Readonly<Record<string, BuildingSite>>, repairs: Readonly<Record<string, RepairJob>> = {}): boolean {
  return firms.every((f) => f.wrecked || workWaiting(f.id, sites, repairs) >= BUILD_RULES.bookedUpDays * Math.max(1, crewPace(f)));
}

/** The rent a new home would bring in a day, full, at the town's rent level (percent). */
export function homeRent(townId: string, rentPercent: number): number {
  return roofRent(rentPercent) * peoplePerHome(townId);
}

/** The rent a new storefront would bring in a day: what a business at this base price pays. */
export function storefrontRent(basePrice: number): number {
  return createFoodMarket('', '', basePrice, '').rent;
}

/** What a building bringing this rent a day is worth to someone requiring this return a day (percent): nothing if it brings nothing. */
export function buildingWorth(dailyRent: number, returnPercent: number): number {
  return dailyRent <= 0 ? 0 : Math.round((dailyRent * 100) / returnPercent);
}
