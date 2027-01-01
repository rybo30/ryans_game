/**
 * The player develops (the user's design, 2026-12-11): walk onto an empty
 * plot and put up a home or a storefront, or, at a storefront building in a
 * town with no room left to grow out, put floors on top. Then pick which of
 * the county's builder firms does the work, the least busy first (the
 * player's own firm too).
 *
 * It runs on the same code as NPC developers (see constructionSimulation.ts
 * and the developers in world.ts): the same building, loads and price a
 * load, and the same air rights above
 * someone else's building, paid when the work is agreed. The building
 * site is an ordinary one, so the day's building work lays it, the player
 * pays for each load as it goes in, and the finished building is theirs,
 * its rent with it.
 *
 * Unlike an NPC, the player may build what the town doesn't want (every home
 * has room, a storefront stands empty): the menu warns them, and it's their
 * risk. They must have the whole cost saved before the work starts, so a
 * site doesn't sit half built. No Phaser code.
 */

import { payAsSavings } from './spending';
import { buildingsInWorld, canRise, countyOf, inTown, plotBuildingId, plotsIn, readFloorsSiteId, readPlotBuildingId, floorsOf, floorsSiteId, TOWNS, woodBuildingId, woodlandIn, type PlotBuildingUse } from '../world/worldMap';
import { WOODLAND_RULES } from '../world/woodland';
import { openingBasePrice } from './businessSimulation';
import { isTreeCompany, landNeeded, TREE_RULES, type Clearing } from './treeCompanies';
import { airRightsPrice, buildingDemand, crewPace, floorLoads, HIGH_RISE_RULES, loadPriceOn, loadsFor, storefrontRent, templateFor, workWaiting } from './constructionSimulation';
import { rentLevels } from './propertySimulation';
import { savingsOf } from './bankSimulation';
import { missingTills } from './openingRules';
import { intoPocket, payFromSavings, record } from './playerActions';
import { PLAYER_ID, townOfBuilding } from './people';
import type { BuildingStartedEvent, WorldState } from './world';

/** What the player wants built: a home or storefront on a plot, floors on top of a storefront building, or a farm or mine on woodland a tree company clears first. */
export type DevelopTarget = { kind: 'plot'; townId: string; plotIndex: number; use: PlotBuildingUse } | { kind: 'floors'; baseId: string } | { kind: 'wood'; townId: string; lot: number; companyId: string };

/** What a development would cost and bring. */
export interface DevelopPlan {
  target: DevelopTarget;
  /** The building site's id (see plotBuildingId and floorsSiteId). */
  siteId: string;
  townId: string;
  /** What goes up, in words: "a cottage", "4 floors (2 storefronts, 4 homes)". */
  what: string;
  loads: number;
  perLoad: number;
  /** The building work: every load at today's price. */
  buildCost: number;
  /** Air rights over someone else's building: paid now, to `sellerId` (null: the council). 0 if there's nothing to pay. */
  land: { price: number; sellerId: string | null };
  /** On woodland: the felling, paid to the tree company for each tree as it comes down. */
  clearing?: Clearing;
  /** The rent it would bring each day, full. */
  rent: number;
  /** Whether the town wants it now (as NPC developers judge it); if not, it may stand empty. */
  wanted: boolean;
}

export type DevelopRefusal = 'no-company' | 'taken' | 'not-open' | 'not-a-base' | 'room-to-grow' | 'rising' | 'wrecked' | 'no-firm' | 'cannot-afford';

/** Whether a plot has a building on it or going up (any use or template). */
function plotTaken(world: WorldState, townId: string, plotIndex: number): boolean {
  return [...Object.keys(world.built ?? {}), ...Object.keys(world.sites ?? {})].some((id) => {
    const where = readPlotBuildingId(id);
    return where !== null && where.townId === townId && where.plotIndex === plotIndex;
  });
}

/** The empty plot in a town that a tile stands on or null. */
export function plotAt(world: WorldState, townId: string, tile: { x: number; y: number }): number | null {
  const plots = plotsIn(townId);
  for (let i = 0; i < plots.length; i++) {
    const plot = plots[i];
    const corner = inTown(townId, plot.x, plot.y);
    if (tile.x < corner.x || tile.y < corner.y || tile.x >= corner.x + plot.width || tile.y >= corner.y + plot.height) continue;
    return !plotTaken(world, townId, i) ? i : null;
  }
  return null;
}

/** Whether a town has no empty plot left, so it can only grow up (the user's "out, then up"). */
export function canOnlyGrowUp(world: WorldState, townId: string): boolean {
  return plotsIn(townId).every((_, i) => plotTaken(world, townId, i));
}

const anA = (word: string) => (/^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`);

/** What a development would cost and bring, or why it can't go ahead. */
export function developPlan(world: WorldState, target: DevelopTarget): { plan: DevelopPlan } | { refusal: DevelopRefusal } {
  const built = world.built ?? {};
  const rents = rentLevels(world.towns, world.people, world.markets, world.gangs, built);
  const perLoad = loadPriceOn(world.prices, rents);
  const fromPay = payAsSavings(world);
  const savingsIn = (townId: string) => Object.keys(world.people).filter((id) => world.people[id].townId === townId).map((id) => savingsOf(world, id) + (fromPay.get(id) ?? 0));
  const demand = (townId: string, use: PlotBuildingUse) => buildingDemand(townId, use, world.people, world.markets, built, rents.get(townId) ?? 100, use === 'shop' && missingTills(townId, savingsIn(townId), world.markets, world.prices).length > 0);

  if (target.kind === 'plot') {
    const { townId, plotIndex, use } = target;
    if (!plotsIn(townId)[plotIndex]) return { refusal: 'not-open' };
    if (plotTaken(world, townId, plotIndex)) return { refusal: 'taken' };
    const template = templateFor(townId, use);
    const loads = loadsFor(template);
    const land = { price: 0, sellerId: null };
    const { rent, wanted } = demand(townId, use);
    return { plan: { target, siteId: plotBuildingId(townId, plotIndex, use, template), townId, what: anA(template), loads, perLoad, buildCost: loads * perLoad, land, rent, wanted } };
  }

  if (target.kind === 'wood') {
    const { townId, lot, companyId } = target;
    if (!woodlandIn(townId)[lot]) return { refusal: 'not-open' };
    const use = TOWNS[townId].industry ? 'mine' : 'farm';
    const siteId = woodBuildingId(townId, lot, use);
    if (plotTaken(world, townId, readPlotBuildingId(siteId)!.plotIndex)) return { refusal: 'taken' };
    const company = world.markets[companyId];
    if (!company || !isTreeCompany(company) || company.wrecked || countyOf(townOfBuilding(company.buildingId)) !== countyOf(townId)) return { refusal: 'no-company' };
    const loads = loadsFor('barn');
    const clearing = { companyId, trees: WOODLAND_RULES.width * WOODLAND_RULES.height, cut: 0, pricePerTree: TREE_RULES.pricePerTree };
    return {
      plan: {
        target, siteId, townId, what: `a ${use}`, loads, perLoad, buildCost: loads * perLoad, land: { price: 0, sellerId: null }, clearing,
        rent: storefrontRent(openingBasePrice(townId)), wanted: landNeeded(townId, world.markets) !== null,
      },
    };
  }

  const { baseId } = target;
  const townId = townOfBuilding(baseId);
  const base = TOWNS[townId] ? buildingsInWorld(townId, built).find((b) => b.id === baseId) : undefined;
  if (!base || base.floor !== undefined || !canRise(baseId)) return { refusal: 'not-a-base' };
  if (Object.values(world.markets).some((m) => m.buildingId === baseId && m.wrecked)) return { refusal: 'wrecked' };
  if (!canOnlyGrowUp(world, townId)) return { refusal: 'room-to-grow' };
  if (Object.keys(world.sites ?? {}).some((id) => readFloorsSiteId(id)?.baseId === baseId)) return { refusal: 'rising' };
  const floors = HIGH_RISE_RULES.floorsAtOnce[TOWNS[townId].type];
  const top = floorsOf(baseId, built);
  const loads = floors * floorLoads(base);
  // Air rights: free above the player's own building; otherwise to its owner, or the council if it has none (or they're gone).
  const ownerId = world.property[baseId]?.ownerId;
  const air = ownerId === PLAYER_ID ? 0 : airRightsPrice(loads * perLoad);
  const land = { price: air, sellerId: ownerId && ownerId !== PLAYER_ID && world.people[ownerId] ? ownerId : null };
  const shop = demand(townId, 'shop');
  const home = demand(townId, 'home');
  const stores = base.kind === 'home' ? 0 : floors / 2;
  const homes = 2 * (floors - stores);
  return {
    plan: {
      target,
      siteId: floorsSiteId(baseId, top + 1, top + floors),
      townId,
      what: `${floors} floors (${stores === 0 ? '' : `${stores} storefront${stores === 1 ? '' : 's'}, `}${homes} homes)`,
      loads,
      perLoad,
      buildCost: loads * perLoad,
      land,
      rent: stores * shop.rent + homes * home.rent,
      wanted: (stores > 0 && shop.wanted) || home.wanted,
    },
  };
}

/** What a whole development costs: the land, the felling and the building work. */
export function wholePrice(plan: DevelopPlan): number {
  return plan.land.price + plan.buildCost + (plan.clearing ? plan.clearing.trees * plan.clearing.pricePerTree : 0);
}

/** The woodland a tree company could clear for the player: the next free lot by each town in its county. */
export function woodlandOffers(world: WorldState, companyId: string): Extract<DevelopTarget, { kind: 'wood' }>[] {
  const company = world.markets[companyId];
  if (!company || !isTreeCompany(company)) return [];
  const county = countyOf(townOfBuilding(company.buildingId));
  return world.towns.flatMap((townId) => {
    if (countyOf(townId) !== county) return [];
    const lot = woodlandIn(townId).findIndex((_, i) => 'plan' in developPlan(world, { kind: 'wood', townId, lot: i, companyId }));
    return lot < 0 ? [] : [{ kind: 'wood' as const, townId, lot, companyId }];
  });
}

/** A builder firm the player could hire, with how long its booked work would take. */
export interface FirmOffer {
  marketId: string;
  ownerId: string;
  townId: string;
  /** Days of work it has booked already, at its crew's pace. */
  daysBooked: number;
  /** Days until it would finish this job too (if every load is paid for on time). */
  daysToFinish: number;
}

/** The county's working builder firms, the least busy first, for a job of this many loads. */
export function firmOffers(world: WorldState, townId: string, loads: number): FirmOffer[] {
  const county = countyOf(townId);
  const sites = world.sites ?? {};
  const repairs = world.repairs ?? {};
  return Object.values(world.markets)
    .filter((m) => m.kind === 'builder' && !m.wrecked && countyOf(townOfBuilding(m.buildingId)) === county)
    .map((m) => {
      const pace = Math.max(1, crewPace(m));
      const waiting = workWaiting(m.id, sites, repairs);
      return { marketId: m.id, ownerId: m.ownerId, townId: townOfBuilding(m.buildingId), daysBooked: Math.ceil(waiting / pace), daysToFinish: Math.ceil((waiting + loads) / pace) };
    })
    .sort((a, b) => a.daysToFinish - b.daysToFinish || a.marketId.localeCompare(b.marketId));
}

export type DevelopOutcome = { done: true; plan: DevelopPlan; firmId: string | null } | { done: false; reason: DevelopRefusal; plan?: DevelopPlan };

/**
 * The player starts a development with a builder firm (`firmId`; null only
 * when the county has none, and the first to open takes the job on, as for
 * NPCs). They pay the land or air rights now, and the building work load by
 * load as it goes in.
 */
export function startDevelopment(world: WorldState, target: DevelopTarget, firmId: string | null): { world: WorldState; outcome: DevelopOutcome } {
  const planned = developPlan(world, target);
  if ('refusal' in planned) return { world, outcome: { done: false, reason: planned.refusal } };
  const { plan } = planned;
  const firms = firmOffers(world, plan.townId, plan.loads);
  const firm = firmId === null ? null : firms.find((f) => f.marketId === firmId);
  if (firm === undefined || (firm === null && firms.length > 0)) return { world, outcome: { done: false, reason: 'no-firm', plan } };
  if (savingsOf(world, PLAYER_ID) < wholePrice(plan)) return { world, outcome: { done: false, reason: 'cannot-afford', plan } };

  let next = world;
  if (plan.land.price > 0 && plan.land.sellerId) next = payFromSavings(next, plan.land.sellerId, plan.land.price);
  else if (plan.land.price > 0) {
    // Air rights above a building the council owns go to the council.
    next = intoPocket(next, plan.land.price);
    const council = next.councils[plan.townId];
    next = {
      ...next,
      people: { ...next.people, [PLAYER_ID]: { ...next.people[PLAYER_ID], bank: next.people[PLAYER_ID].bank - plan.land.price } },
      councils: { ...next.councils, [plan.townId]: { ...council, treasury: council.treasury + plan.land.price } },
    };
  }
  const sites = { ...(next.sites ?? {}), [plan.siteId]: { developerId: PLAYER_ID, builderId: firm?.marketId ?? null, loads: plan.loads, laid: 0, pricePerLoad: plan.perLoad, startedDay: world.day, ...(plan.clearing ? { clearing: plan.clearing } : {}) } };
  const event: BuildingStartedEvent = {
    type: 'building-started',
    day: world.day,
    marketId: firm?.marketId ?? null,
    ownerId: PLAYER_ID,
    townId: plan.townId,
    buildingId: plan.siteId,
    price: wholePrice(plan),
    ...(plan.clearing ? { clearedById: world.markets[plan.clearing.companyId!].ownerId } : {}),
    ...(firm ? { builderOwnerId: firm.ownerId } : {}),
    ...(plan.land.sellerId ? { landSellerId: plan.land.sellerId, landPrice: plan.land.price } : {}),
  };
  return { world: record({ ...next, sites }, [event]), outcome: { done: true, plan, firmId: firm?.marketId ?? null } };
}
