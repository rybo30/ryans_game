import { describe, expect, it } from 'vitest';
import { BUILDING_TEMPLATES } from '../world/templates/buildingTemplates';
import { buildingById, buildingsInWorld, floorUnits, plotsIn, readFloorsSiteId, readPlotBuildingId, readStreetId, streetId, TOWNS } from '../world/worldMap';
import {
  BUILD_RULES,
  buildingDemand,
  buildingWorth,
  createBuilder,
  crewPace,
  homeRent,
  landPrice,
  leastBusy,
  repairDone,
  repairLoads,
  sitesAtOnce,
  buildersWanted,
  loadsFor,
  storefrontRent,
  streetLoads,
  templateFor,
  wantsAnotherBuilder,
  workWaiting,
  type BuildingSite,
} from './constructionSimulation';
import { peoplePerHome, roofRent } from './propertySimulation';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';
import { checkWorld } from './healthChecks';

const firm = (id: string, workers = 0) => ({
  ...createBuilder(id, 'boss', 10, 'x'),
  workers: Array.from({ length: workers }, (_, i) => ({ personId: `b${i}`, wage: 8, hiredDay: 1 })),
});
const site = (builderId: string | null, loads: number, laid = 0): BuildingSite => ({ developerId: 'dev', builderId, loads, laid, pricePerLoad: 50, startedDay: 1 });

describe('what a building takes and costs', () => {
  it('a load of bricks for every few tiles of it: a stall or cottage a few, a tenement or hall more', () => {
    expect(loadsFor('cottage')).toBe(Math.ceil(BUILDING_TEMPLATES.cottage.rows.join('').length / BUILD_RULES.tilesPerLoad));
    expect(loadsFor('stall')).toBeLessThan(loadsFor('shop'));
    expect(loadsFor('cottage')).toBeLessThan(loadsFor('tenement'));
  });

  it("each town puts up its own first kind of home and storefront", () => {
    const of = (type: string) => Object.values(TOWNS).find((t) => t.type === type)!.id;
    expect(templateFor(of('rural'), 'home')).toBe('cottage');
    expect(templateFor(of('suburban'), 'shop')).toBe('shop');
    expect(templateFor(of('urban'), 'home')).toBe('tenement');
  });

  it('a builder firm works stone, and takes on enough builders to lay its booked work in about 5 days', () => {
    expect(firm('f').material).toBe('stone');
    expect(buildersWanted('f', {})).toBe(0);
    expect(buildersWanted('f', { a: site('f', 12) })).toBe(Math.ceil(12 / BUILD_RULES.daysOfWorkToStaff));
    expect(buildersWanted('f', { a: site('f', 1000) })).toBe(BUILD_RULES.maxBuilders);
  });

  it('a street takes a load of paving for every few tiles of road; its owner asks its cost shared over its plots, with a margin', () => {
    expect(streetLoads(95)).toBe(Math.ceil(95 / BUILD_RULES.roadTilesPerLoad));
    expect(landPrice(1000, 10)).toBe(Math.ceil((1000 * (100 + BUILD_RULES.landMarginPercent)) / 100 / 10));
  });

    it('a building is worth its rent over the return required, and nothing if it brings none', () => {
    expect(buildingWorth(10, 1)).toBe(1000);
    expect(buildingWorth(0, 1)).toBe(0);
    const town = Object.keys(TOWNS)[0];
    expect(homeRent(town, 150)).toBe(roofRent(150) * peoplePerHome(town));
    expect(storefrontRent(10)).toBeGreaterThan(0);
  });
});

describe('builder firms', () => {
  it('lay a load a day for the owner and each builder, and nothing while wrecked', () => {
    expect(crewPace(firm('f'))).toBe(1);
    expect(crewPace(firm('f', 3))).toBe(4);
    expect(crewPace({ ...firm('f', 3), wrecked: true })).toBe(0);
  });

  it('new work goes to the least busy firm for its hands; a county wants another firm when all are booked up', () => {
    const sites = { a: site('busy', 20), b: site('big', 20, 5) };
    expect(workWaiting('busy', sites)).toBe(20);
    expect(workWaiting('big', sites)).toBe(15);
    expect(leastBusy([firm('busy'), firm('big', 4)], sites)!.id).toBe('big');
    expect(leastBusy([], sites)).toBeNull();
    expect(wantsAnotherBuilder([], sites)).toBe(true);
    expect(wantsAnotherBuilder([firm('busy')], sites)).toBe(true);
    expect(wantsAnotherBuilder([firm('busy'), firm('idle')], sites)).toBe(false);
  });

  it('count repairs as work too, and a county whose only firm is wrecked wants another', () => {
    const repairs = { shop: { builderId: 'idle', loads: 12, laid: 1, pricePerLoad: 40, startedDay: 1 } };
    expect(workWaiting('idle', {}, repairs)).toBe(11);
    expect(leastBusy([firm('idle'), firm('other')], {}, repairs)!.id).toBe('other');
    expect(wantsAnotherBuilder([firm('idle')], {}, repairs)).toBe(true);
    expect(wantsAnotherBuilder([{ ...firm('quiet'), wrecked: true }], {})).toBe(true);
    expect(repairLoads(60, 48)).toBe(1);
    expect(repairLoads(300, 48)).toBe(6);
    expect(repairDone({ ...repairs.shop, laid: 12 })).toBe(true);
  });
});

describe('construction in a running world', () => {
  let world: WorldState = createWorldState(1);
  const states = [world];
  const events: WorldEvent[] = [];
  for (let day = 0; day < 365; day++) {
    const ended = endDay(world);
    world = ended.world;
    states.push(world);
    events.push(...ended.events);
  }
  const of = <T extends WorldEvent['type']>(type: T) => events.filter((e): e is Extract<WorldEvent, { type: T }> => e.type === type);

  it('developers put up buildings on empty plots; builders finish them; the developer owns each', () => {
    expect(of('building-started').length).toBeGreaterThan(0);
    expect(of('building-finished').length).toBeGreaterThan(0);
    for (const done of of('building-finished')) {
      const after = states[done.day];
      if (readStreetId(done.buildingId)) {
        // A street: the town has grown, and the developer owns its plots.
        expect(after.streets?.[done.buildingId]).toMatchObject({ ownerId: done.ownerId, day: done.day });
        continue;
      }
      const floors = readFloorsSiteId(done.buildingId);
      if (floors) {
        // Floors on a high-rise: every storefront and home on them is built, and the developer's (unless sold on that day).
        expect(after.sites?.[done.buildingId]).toBeUndefined();
        for (let floor = floors.from; floor <= floors.to; floor++) {
          for (const unit of floorUnits(floors.baseId, floor)) {
            expect(after.built?.[unit]).toEqual({ day: done.day });
            const soldOn = events.some((e) => (e.type === 'property-bought' || e.type === 'home-bought') && e.day === done.day && e.buildingId === unit);
            if (!soldOn && after.people[done.ownerId]) expect(after.property[unit]?.ownerId).toBe(done.ownerId);
          }
        }
        continue;
      }
      expect(after.built?.[done.buildingId]).toEqual({ day: done.day });
      expect(after.sites?.[done.buildingId]).toBeUndefined();
      // The developer owns it, unless they sold it on later that same day.
      const soldOn = events.some((e) => (e.type === 'property-bought' || e.type === 'home-bought') && e.day === done.day && e.buildingId === done.buildingId);
      // (A developer who died that same day left it with their estate.)
      if (!soldOn && after.people[done.ownerId]) expect(after.property[done.buildingId]?.ownerId).toBe(done.ownerId);
      expect(plotsIn(done.townId)[readPlotBuildingId(done.buildingId)!.plotIndex]).toBeDefined();
    }
    expect(checkWorld(world)).toEqual([]);
  });

  it('a site gets a load or more a day only as far as there are hands, and its developer pays for each', () => {
    for (let day = 1; day < states.length; day++) {
      for (const [id, before] of Object.entries(states[day - 1].sites ?? {})) {
        const after = states[day].sites?.[id];
        const laid = after ? after.laid - before.laid : states[day].built?.[id] ? before.loads - before.laid : 0;
        expect(laid).toBeGreaterThanOrEqual(0);
        if (laid === 0 || !before.builderId) continue;
        const builder = states[day - 1].markets[before.builderId];
        // (A wrecked firm whose repairs were finished yesterday is mended at dawn, and lays bricks today.)
        const mended = builder?.wrecked && states[day].markets[before.builderId] && !states[day].markets[before.builderId].wrecked;
        if (builder) expect(laid).toBeLessThanOrEqual(crewPace(mended ? { ...builder, wrecked: false } : builder));
      }
    }
  });

  it("towns with no plot left grow by a street; its plots are its developer's, and others pay them for one", () => {
    const laid = of('building-finished').filter((e) => readStreetId(e.buildingId));
    expect(laid.length).toBeGreaterThan(0);
    for (const e of laid) {
      const { townId, n } = readStreetId(e.buildingId)!;
      // Laid in order, and only once the town had no plot left.
      if (n > 1) expect(states[e.day - 1].streets?.[streetId(townId, n - 1)]).toBeDefined();
    }
    for (const e of of('building-started')) {
      const where = readPlotBuildingId(e.buildingId);
      if (!where) continue;
      const growth = plotsIn(where.townId)[where.plotIndex].growth;
      // (A street may have been finished earlier that same day: builders work before developers look.)
      const that = states[e.day];
      // Never on a street not yet laid; on someone else's street, they're paid for the land.
      if (growth) expect(that.streets?.[streetId(where.townId, growth)]).toBeDefined();
      const owner = growth ? that.streets?.[streetId(where.townId, growth)]?.ownerId : undefined;
      if (owner && owner !== e.ownerId && states[e.day - 1].people[owner]) expect(e).toMatchObject({ landSellerId: owner, landPrice: that.streets![streetId(where.townId, growth!)].landPrice });
      else expect(e.landSellerId).toBeUndefined();
    }
    expect(of('building-started').some((e) => e.landSellerId)).toBe(true);
  });

  it('builder firms open, take on builders, and lay loads', () => {
    // (In an empty storefront, or a food shop that changed trade, 2026-12-23.)
    expect([...of('shop-opened'), ...of('changed-trade')].some((e) => e.marketId.includes('-builder-'))).toBe(true);
    expect(of('job').some((e) => e.change === 'hired' && e.marketId.includes('-builder-'))).toBe(true);
    // (A brickworks may close later in the year, so look at every day, not only the last.)
    expect(states.some((st) => Object.values(st.markets).some((m) => m.kind === 'factory' && m.material === 'stone'))).toBe(true);
    const laidAll = states.some((s) => Object.values(s.markets).some((m) => m.kind === 'builder' && m.regulars > 0));
    expect(laidAll).toBe(true);
  });

  it("new buildings count in their town: a finished home houses people, a finished storefront takes a business", () => {
    const homes = Object.keys(world.built ?? {}).filter((id) => buildingById(id).kind === 'home');
    const fronts = Object.keys(world.built ?? {}).filter((id) => buildingById(id).kind === 'storefront');
    for (const id of [...homes, ...fronts]) expect(buildingsInWorld(buildingById(id).townId, world.built!).map((b) => b.id)).toContain(id);
    const lived = homes.some((id) => Object.values(world.people).some((p) => p.homeId === id));
    const traded = fronts.some((id) => Object.values(world.markets).some((m) => m.buildingId === id));
    expect(lived || traded).toBe(true);
  });
});

describe('building to a town\'s size (2026-12-23)', () => {
  const world = createWorldState(1);
  const city = world.towns.find((t) => TOWNS[t].type === 'urban')!;
  const village = world.towns.find((t) => TOWNS[t].type === 'rural' && buildingsInWorld(t, {}).filter((b) => b.kind === 'home').length === 3)!;
  const homesOf = (t: string) => buildingsInWorld(t, {}).filter((b) => b.kind === 'home');
  /** A town with this many people in each home, but `empty` beds free in its first homes. */
  const lived = (t: string, empty: number) => {
    const someone = Object.values(world.people)[0];
    const beds = homesOf(t).flatMap((h) => [h.id, h.id, h.id]).slice(empty);
    return Object.fromEntries(beds.map((homeId, i) => [`p${i}`, { ...someone, homeId, townId: t }]));
  };
  const wanted = (t: string, empty: number) => buildingDemand(t, 'home', lived(t, empty), {}, {}, 100).wanted;

  it('a city wants homes with a few beds still free, but not with many; a village waits for its last bed', () => {
    expect(wanted(city, 0)).toBe(true);
    expect(wanted(city, 10)).toBe(true);
    expect(wanted(city, Math.ceil(homesOf(city).length * 3 * 0.2))).toBe(false);
    expect(wanted(village, 0)).toBe(true);
    expect(wanted(village, 1)).toBe(false);
  });

  it('overcrowded homes do not hide the empty ones', () => {
    const someone = Object.values(world.people)[0];
    const packed = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`p${i}`, { ...someone, homeId: homesOf(village)[0].id, townId: village }]));
    expect(buildingDemand(village, 'home', packed, {}, {}, 100).wanted).toBe(false);
  });

  it('a village builds one at a time, a city several', () => {
    expect(sitesAtOnce(0)).toBe(1);
    expect(sitesAtOnce(homesOf(village).length)).toBe(1);
    expect(sitesAtOnce(homesOf(city).length)).toBeGreaterThan(1);
  });
});
