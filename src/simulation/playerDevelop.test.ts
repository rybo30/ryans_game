import { describe, expect, it } from 'vitest';
import { savingsOf } from './bankSimulation';
import { checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID } from './people';
import { withPlayer } from './playerActions';
import { canOnlyGrowUp, developPlan, firmOffers, plotAt, startDevelopment, type DevelopPlan, type DevelopTarget } from './playerDevelop';
import { createBuilder, loadsFor, templateFor } from './constructionSimulation';
import { buildingsInWorld, countyOf, TOWNS, floorUnits, inTown, plotIsOpen, plotsIn, readFloorsSiteId } from '../world/worldMap';
import { createWorldState, endDay, type WorldState } from './world';
import { townOfBuilding } from './people';

/** A world with the player in it, with savings to spend, and a builder firm (run by someone else) in a county with free plots. */
function richPlayer(bank = 100_000): WorldState {
  const world = withPlayer(createWorldState(3));
  const fronted = new Set(Object.values(world.markets).map((m) => m.buildingId));
  const storefront = world.towns
    .filter((t) => TOWNS[t].type !== 'rural' && plotsIn(t).length > 0)
    .flatMap((t) => buildingsInWorld(t, {}).filter((b) => b.kind === 'storefront' && !fronted.has(b.id)))[0];
  const ownerId = Object.keys(world.people).find((id) => id !== PLAYER_ID)!;
  const firmId = `${storefront.townId}-builder-test`;
  return {
    ...world,
    markets: { ...world.markets, [firmId]: createBuilder(firmId, ownerId, 10, storefront.id) },
    people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank } },
  };
}

/** The first open, empty plot in a town whose county has a builder firm. */
function freePlot(world: WorldState): { townId: string; plotIndex: number } {
  for (const townId of world.towns) {
    if (!Object.values(world.markets).some((m) => m.kind === 'builder' && countyOf(townOfBuilding(m.buildingId)) === countyOf(townId))) continue;
    const plotIndex = plotsIn(townId).findIndex((_, i) => plotIsOpen(townId, i, world.streets ?? {}) && !Object.keys(world.sites ?? {}).some((id) => id.startsWith(`${townId}/plot-${i}-`)));
    if (plotIndex >= 0) return { townId, plotIndex };
  }
  throw new Error('no free plot in a county with a builder firm');
}

const planOf = (world: WorldState, target: DevelopTarget): DevelopPlan => {
  const r = developPlan(world, target);
  if ('refusal' in r) throw new Error(r.refusal);
  return r.plan;
};

describe('the player develops an empty plot', () => {
  it('finds the plot the player stands on, and not once something is going up there', () => {
    const world = richPlayer();
    const { townId, plotIndex } = freePlot(world);
    const plot = plotsIn(townId)[plotIndex];
    const inside = inTown(townId, plot.x + 1, plot.y + 1);
    expect(plotAt(world, townId, inside)).toBe(plotIndex);
    const firm = firmOffers(world, townId, 1)[0];
    const started = startDevelopment(world, { kind: 'plot', townId, plotIndex, use: 'home' }, firm.marketId);
    expect(plotAt(started.world, townId, inside)).toBeNull();
  });

  it("plans the town's own kind of home or storefront, at the builders' price a load, with no land to pay on the town's own streets", () => {
    const world = richPlayer();
    const { townId, plotIndex } = freePlot(world);
    for (const use of ['home', 'shop'] as const) {
      const plan = planOf(world, { kind: 'plot', townId, plotIndex, use });
      expect(plan.loads).toBe(loadsFor(templateFor(townId, use)));
      expect(plan.perLoad).toBeGreaterThan(0);
      expect(plan.buildCost).toBe(plan.loads * plan.perLoad);
      expect(plan.land.price).toBe(0);
      expect(plan.rent).toBeGreaterThan(0);
    }
  });

  it("lists the county's builder firms, the soonest to finish first", () => {
    const world = richPlayer();
    const { townId } = freePlot(world);
    const offers = firmOffers(world, townId, 10);
    expect(offers.length).toBeGreaterThan(0);
    for (const o of offers) expect(countyOf(o.townId)).toBe(countyOf(townId));
    for (let i = 1; i < offers.length; i++) expect(offers[i].daysToFinish).toBeGreaterThanOrEqual(offers[i - 1].daysToFinish);
  });

  it('starts an ordinary building site; the builders lay it, the player pays as it goes in, and owns it when done', () => {
    let world = richPlayer();
    const { townId, plotIndex } = freePlot(world);
    const firm = firmOffers(world, townId, 1)[0];
    const money = totalMoney(world);
    const started = startDevelopment(world, { kind: 'plot', townId, plotIndex, use: 'home' }, firm.marketId);
    expect(started.outcome.done).toBe(true);
    const plan = (started.outcome as { plan: DevelopPlan }).plan;
    world = started.world;
    expect(totalMoney(world)).toBe(money);
    expect(world.sites?.[plan.siteId]).toMatchObject({ developerId: PLAYER_ID, builderId: firm.marketId, loads: plan.loads, laid: 0, pricePerLoad: plan.perLoad });
    expect(world.events.at(-1)).toMatchObject({ type: 'building-started', ownerId: PLAYER_ID, buildingId: plan.siteId, price: plan.buildCost });
    for (let day = 0; day < 120 && world.sites?.[plan.siteId]; day++) world = endDay(world).world;
    expect(world.sites?.[plan.siteId]).toBeUndefined();
    expect(world.built?.[plan.siteId]).toBeDefined();
    expect(world.property[plan.siteId]?.ownerId).toBe(PLAYER_ID);
    expect(checkWorld(world)).toEqual([]);
  });

  it("refuses a plot that's taken, a firm that isn't in the county, waiting for a firm when there is one, and a cost the player can't cover", () => {
    const world = richPlayer();
    const { townId, plotIndex } = freePlot(world);
    const target: DevelopTarget = { kind: 'plot', townId, plotIndex, use: 'home' };
    const firm = firmOffers(world, townId, 1)[0];
    const started = startDevelopment(world, target, firm.marketId);
    expect(startDevelopment(started.world, { ...target, use: 'shop' }, firm.marketId).outcome).toMatchObject({ done: false, reason: 'taken' });
    expect(startDevelopment(world, target, 'nowhere-builder-1').outcome).toMatchObject({ done: false, reason: 'no-firm' });
    expect(startDevelopment(world, target, null).outcome).toMatchObject({ done: false, reason: 'no-firm' });
    const broke = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 0 } } };
    for (const id of Object.keys(broke.banks)) broke.banks[id] = { ...broke.banks[id], accounts: { ...broke.banks[id].accounts, [PLAYER_ID]: 0 } };
    expect(savingsOf(broke, PLAYER_ID)).toBe(0);
    expect(startDevelopment(broke, target, firm.marketId).outcome).toMatchObject({ done: false, reason: 'cannot-afford' });
  });
});

describe('the player builds up', () => {
  /** A storefront building, not the player's, in a town with no room left to grow out (made so by laying every street and filling every plot). */
  function fullTown(): { world: WorldState; baseId: string } {
    const world = richPlayer();
    const firm = Object.values(world.markets).find((m) => m.kind === 'builder')!;
    const townId = world.towns.find((t) => countyOf(t) === countyOf(townOfBuilding(firm.buildingId)) && buildingsInWorld(t, {}).some((b) => b.kind === 'storefront' && b.id !== firm.buildingId))!;
    const streets = { ...(world.streets ?? {}) };
    for (let n = 1; n <= 12; n++) streets[`${townId}/street-${n}`] = { ownerId: 'nobody', day: 0, landPrice: 1 };
    const built = { ...(world.built ?? {}) };
    plotsIn(townId).forEach((_, i) => (built[`${townId}/plot-${i}-home-cottage`] = { day: 0 }));
    const full = { ...world, streets, built };
    const baseId = buildingsInWorld(townId, built).find((b) => b.kind === 'storefront' && b.floor === undefined && !Object.values(world.markets).some((m) => m.buildingId === b.id && m.kind === 'builder'))!.id;
    return { world: full, baseId };
  }

  it('only once the town has no plot or street left', () => {
    const world = richPlayer();
    const townId = world.towns.find((t) => plotsIn(t).length > 0 && buildingsInWorld(t, {}).some((b) => b.kind === 'storefront'))!;
    const baseId = buildingsInWorld(townId, {}).find((b) => b.kind === 'storefront')!.id;
    if (!canOnlyGrowUp(world, townId)) expect(developPlan(world, { kind: 'floors', baseId })).toEqual({ refusal: 'room-to-grow' });
    const full = fullTown();
    expect(canOnlyGrowUp(full.world, townOfBuilding(full.baseId))).toBe(true);
    expect('plan' in developPlan(full.world, { kind: 'floors', baseId: full.baseId })).toBe(true);
  });

  it("pays air rights to the building's owner (the council here), and the floors become the player's", () => {
    const { world, baseId } = fullTown();
    const townId = townOfBuilding(baseId);
    const plan = planOf(world, { kind: 'floors', baseId });
    expect(plan.land.price).toBeGreaterThan(0);
    expect(plan.land.sellerId).toBeNull();
    const money = totalMoney(world);
    const offers = firmOffers(world, townId, plan.loads);
    expect(offers.length).toBeGreaterThan(0);
    const started = startDevelopment(world, { kind: 'floors', baseId }, offers[0].marketId);
    expect(started.outcome.done).toBe(true);
    expect(totalMoney(started.world)).toBe(money);
    expect(started.world.councils[townId].treasury).toBe(world.councils[townId].treasury + plan.land.price);
    // A second batch can't go up on the same building while the first is.
    expect(developPlan(started.world, { kind: 'floors', baseId })).toEqual({ refusal: 'rising' });
    let next = started.world;
    for (let day = 0; day < 200 && next.sites?.[plan.siteId]; day++) next = endDay(next).world;
    expect(next.sites?.[plan.siteId]).toBeUndefined();
    const floors = readFloorsSiteId(plan.siteId)!;
    for (let floor = floors.from; floor <= floors.to; floor++) {
      for (const unit of floorUnits(baseId, floor)) expect(next.property[unit]?.ownerId).toBe(PLAYER_ID);
    }
  });
});
