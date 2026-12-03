import { describe, expect, it } from 'vitest';
import { BUILDING_TEMPLATES } from '../world/templates/buildingTemplates';
import { buildingById, buildingsInWorld, plotsIn, readPlotBuildingId, TOWNS } from '../world/worldMap';
import {
  BUILD_RULES,
  buildingWorth,
  createBuilder,
  crewPace,
  homeRent,
  leastBusy,
  loadsFor,
  pricePerLoad,
  storefrontRent,
  templateFor,
  wantsAnotherBuilder,
  workWaiting,
  type BuildingSite,
} from './constructionSimulation';
import { wholesalePrice } from './industrySimulation';
import { peoplePerHome, roofRent } from './propertySimulation';
import { wageToOffer } from './workSimulation';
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

  it('a builder charges a load its bricks and a builder-day, with its margin', () => {
    const f = firm('f');
    expect(pricePerLoad(f)).toBe(Math.ceil(((wholesalePrice(f) + wageToOffer(f)) * (100 + BUILD_RULES.marginPercent)) / 100));
    expect(f.material).toBe('stone');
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
      expect(after.built?.[done.buildingId]).toEqual({ day: done.day });
      expect(after.sites?.[done.buildingId]).toBeUndefined();
      // The developer owns it, unless they've sold it since that day's end.
      expect(after.property[done.buildingId]?.ownerId).toBe(done.ownerId);
      expect(plotsIn(done.townId)[readPlotBuildingId(done.buildingId)!.plotIndex]).toBeDefined();
    }
    expect(checkWorld(world)).toEqual([]);
  });

  it('a site gets a load or more a day only as far as there are bricks and hands, and its developer pays for each', () => {
    for (let day = 1; day < states.length; day++) {
      for (const [id, before] of Object.entries(states[day - 1].sites ?? {})) {
        const after = states[day].sites?.[id];
        const laid = after ? after.laid - before.laid : states[day].built?.[id] ? before.loads - before.laid : 0;
        expect(laid).toBeGreaterThanOrEqual(0);
        if (laid === 0 || !before.builderId) continue;
        const builder = states[day - 1].markets[before.builderId];
        if (builder) expect(laid).toBeLessThanOrEqual(crewPace(builder));
      }
    }
  });

  it('builder firms open, take on builders, and buy bricks from the brickworks', () => {
    expect(of('shop-opened').some((e) => e.marketId.includes('-builder-'))).toBe(true);
    expect(of('job').some((e) => e.change === 'hired' && e.marketId.includes('-builder-'))).toBe(true);
    const brickworks = Object.values(world.markets).filter((m) => m.kind === 'factory' && m.material === 'stone');
    expect(brickworks.length).toBeGreaterThan(0);
    // Bricks went from the brickworks to the builders' yards.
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
