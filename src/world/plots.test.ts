import { describe, expect, it } from 'vitest';
import { SOLID_TILES, TILE } from './tiles';
import { findBuildings } from './buildings';
import {
  buildingById,
  buildingsIn,
  buildingsInWorld,
  inTown,
  plotBuildingId,
  plotBuildingTiles,
  plotsIn,
  plotSiteTiles,
  emptyPlotTiles,
  readPlotBuildingId,
  readStreetId,
  growthStreetsOf,
  plotIsOpen,
  plotsOnStreet,
  streetsLaidIn,
  streetId,
  streetTiles,
  TOWNS,
  WORLD_MAP,
} from './worldMap';
import { createWorldState, type WorldState } from '../simulation/world';
import { checkWorld } from '../simulation/healthChecks';
import { homeWithRoom } from '../simulation/migrationSimulation';
import { parseSave, SAVE_VERSION } from '../save/saveData';

const townsWithPlots = Object.values(TOWNS).filter((t) => plotsIn(t.id).length > 0);

describe('empty plots', () => {
  it('generated towns have empty plots: gardens of grass, flowers and trees, beside a street (or where one may be laid)', () => {
    expect(townsWithPlots.length).toBeGreaterThan(0);
    for (const town of townsWithPlots) {
      for (const plot of plotsIn(town.id)) {
        const corner = inTown(town.id, plot.x, plot.y);
        for (let y = 0; y < plot.height; y++) {
          expect(WORLD_MAP[corner.y + y].slice(corner.x, corner.x + plot.width)).toMatch(/^[.,T]+$/);
        }
        // The street runs along the plot's door side: one of the town's own, or (on land kept for
        // a street it may grow by) that street's road, once it's laid.
        const streetY = plot.above ? corner.y + plot.height : corner.y - 1;
        if (plot.growth === undefined) expect(WORLD_MAP[streetY].slice(corner.x, corner.x + plot.width)).toMatch(/^=+$/);
        else {
          const road = new Set(streetTiles(streetId(town.id, plot.growth)).map((t) => `${t.x},${t.y}`));
          for (let x = corner.x; x < corner.x + plot.width; x++) expect(road.has(`${x},${streetY}`)).toBe(true);
        }
      }
    }
  });

  it('a building on a plot sits on it, its door facing the street, with a path to it', () => {
    for (const town of townsWithPlots) {
      for (const [index, plot] of plotsIn(town.id).entries()) {
        for (const [use, template] of [['home', 'cottage'], ['shop', 'stall']] as const) {
          const id = plotBuildingId(town.id, index, use, template);
          const { x, rows } = plotBuildingTiles(id);
          expect(rows).toHaveLength(plot.height);
          expect(findBuildings(rows)).toHaveLength(1);
          const building = buildingById(id);
          expect(building).toMatchObject({ id, townId: town.id, kind: use === 'home' ? 'home' : 'storefront' });
          // Inside the plot, and the path from its door reaches the plot's street edge.
          expect(building.x).toBeGreaterThanOrEqual(x);
          expect(building.x + building.width).toBeLessThanOrEqual(x + plot.width);
          expect(rows[plot.above ? plot.height - 1 : 0][building.door.x - x]).toBe('=');
        }
      }
    }
  });

  it('a building site is a fence round dug ground where the building will stand, its path laid; given up, the garden is back', () => {
    const town = townsWithPlots[0];
    const id = plotBuildingId(town.id, 0, 'shop', 'shop');
    const building = plotBuildingTiles(id);
    const site = plotSiteTiles(id);
    expect(site.x).toBe(building.x);
    expect(site.rows).toHaveLength(building.rows.length);
    const all = site.rows.join('');
    expect(all).toContain('F');
    expect(all).toContain('q');
    expect(all).not.toMatch(/[#hsbwdmk]/);
    // Fence and dug ground exactly where the building's walls and door will be; the path to the street already there.
    site.rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const will = building.rows[y][x];
        if (will === '#') expect(['F', 'q']).toContain(ch);
        else if (will === 's') expect(ch).toBe('q');
        else expect(ch).toBe(will);
      }),
    );
    // The fence has a gate where the door will be: walkable dug ground, joined to the path, so nobody is shut in.
    const door = site.rows.flatMap((row, y) => [...row].map((_, x) => ({ x, y }))).find(({ x, y }) => building.rows[y][x] === 's');
    expect(door).toBeDefined();
    expect(site.rows[door!.y][door!.x]).toBe('q');
    expect(SOLID_TILES).not.toContain(TILE.QUARRY);
    const empty = emptyPlotTiles(id);
    empty.rows.forEach((row, y) => expect(row).toBe(WORLD_MAP[empty.y + y].slice(empty.x, empty.x + row.length)));
  });

  it('every generated town keeps meadow for the streets it may grow by: a farm town 4, a suburb 8, a city 12', () => {
    const most = { rural: 4, suburban: 8, urban: 12 } as const;
    for (const town of townsWithPlots) {
      expect(growthStreetsOf(town.id)).toBe(most[town.type]);
      for (let n = 1; n <= growthStreetsOf(town.id); n++) {
        expect(plotsOnStreet(town.id, n).length).toBeGreaterThan(0);
        // Its road isn't laid yet: meadow, except where the avenue already runs on south out of town.
        for (const { x, y } of streetTiles(streetId(town.id, n))) expect(['.', ',', '=']).toContain(WORLD_MAP[y][x]);
        expect(streetTiles(streetId(town.id, n)).some(({ x, y }) => WORLD_MAP[y][x] !== '=')).toBe(true);
      }
      expect(readStreetId(streetId(town.id, growthStreetsOf(town.id) + 1))).toBeNull();
      // Its plots open street by street.
      const laid = { [streetId(town.id, 1)]: {} };
      const first = plotsOnStreet(town.id, 1)[0];
      expect(plotIsOpen(town.id, first, {})).toBe(false);
      expect(plotIsOpen(town.id, first, laid)).toBe(true);
      expect(streetsLaidIn(town.id, laid)).toBe(1);
    }
    expect(readStreetId('tin-street/street-1')).toBeNull();
  });

  it('a plot building id says where and what it is; anything else is not one', () => {
    const town = townsWithPlots[0].id;
    expect(readPlotBuildingId(plotBuildingId(town, 0, 'home', 'house'))).toEqual({ townId: town, plotIndex: 0, use: 'home', template: 'house' });
    expect(readPlotBuildingId(`${town}/plot-999-home-house`)).toBeNull();
    expect(readPlotBuildingId(`${town}/plot-0-home-castle`)).toBeNull();
    expect(readPlotBuildingId(`${town}/plot-0-mine-house`)).toBeNull();
    expect(readPlotBuildingId('tin-street/building-26-8')).toBeNull();
    expect(() => buildingById(`${town}/plot-999-home-house`)).toThrow();
  });
});

describe('buildings put up on plots, in a world', () => {
  const base = createWorldState(1);
  // (A town with two plots of its own, not on a street it may grow by.)
  const town = base.towns.find((t) => plotsIn(t).filter((p) => p.growth === undefined).length > 1)!;
  const home = plotBuildingId(town, 0, 'home', 'house');
  const withHome = (): WorldState => ({ ...base, built: { [home]: { day: 0 } } });

  it('count among the town buildings once built, and not before', () => {
    expect(buildingsInWorld(town, {})).toEqual(buildingsIn(town));
    expect(buildingsInWorld(town, withHome().built!).map((b) => b.id)).toEqual([...buildingsIn(town).map((b) => b.id), home]);
    // Another town's plots aren't this town's.
    const other = base.towns.find((t) => t !== town)!;
    expect(buildingsInWorld(other, withHome().built!)).toEqual(buildingsIn(other));
  });

  it('a new home takes newcomers when every other home is full', () => {
    const everyHome = buildingsIn(town).filter((b) => b.kind === 'home');
    const crowd = Object.fromEntries(
      everyHome.flatMap((b) => Array.from({ length: 20 }, (_, i) => [`${b.id}-${i}`, { ...Object.values(base.people)[0], homeId: b.id }])),
    );
    expect(homeWithRoom(town, crowd)).toBeNull();
    expect(homeWithRoom(town, crowd, withHome().built)).toBe(home);
  });

  it('pass the health checks; a building on no plot, two on one plot, or living somewhere not yet built do not', () => {
    expect(checkWorld(withHome())).toEqual([]);
    const someone = Object.keys(base.people)[0];
    const unbuilt = plotBuildingId(town, 1, 'home', 'house');
    expect(checkWorld({ ...base, built: { [`${town}/plot-999-home-house`]: { day: 0 } } })).toEqual([expect.stringMatching(/isn't a building on any town's plot/)]);
    expect(checkWorld({ ...base, built: { [home]: { day: 0 }, [plotBuildingId(town, 0, 'shop', 'stall')]: { day: 0 } } })).toEqual([
      expect.stringMatching(/already has a building/),
    ]);
    expect(checkWorld({ ...base, people: { ...base.people, [someone]: { ...base.people[someone], homeId: unbuilt } } }).length).toBeGreaterThan(0);
  });

  it('are kept in a save, and a save with a building where none can go is refused', () => {
    const save = (world: WorldState) => ({
      version: SAVE_VERSION,
      savedAt: '2026-12-02T12:00:00.000Z',
      mapId: 'test-map',
      map: ['...'],
      player: { x: 0, y: 0, facing: 'left' },
      playerState: { party: [{ speciesId: 'dragon', level: 5, attack: 5, health: 3 }] },
      npcs: {},
      world,
    });
    const loaded = parseSave(JSON.parse(JSON.stringify(save(withHome()))));
    expect(loaded.ok && loaded.save.world.built).toEqual({ [home]: { day: 0 } });
    const plain = parseSave(JSON.parse(JSON.stringify(save(base))));
    expect(plain.ok && plain.save.world.built).toBeUndefined();
    expect(parseSave(JSON.parse(JSON.stringify(save({ ...base, built: { 'nowhere/plot-0-home-house': { day: 0 } } })))).ok).toBe(false);
    expect(
      parseSave(JSON.parse(JSON.stringify(save({ ...base, built: { [home]: { day: 0 }, [plotBuildingId(town, 0, 'shop', 'stall')]: { day: 0 } } })))).ok,
    ).toBe(false);
    // Sites: kept, and refused on a plot that's taken, or for someone who isn't here.
    const developerId = Object.keys(base.people)[0];
    const site = { developerId, builderId: null, loads: 6, laid: 2, pricePerLoad: 70, startedDay: 0 };
    const shopSite = plotBuildingId(town, 1, 'shop', 'stall');
    const withSite = parseSave(JSON.parse(JSON.stringify(save({ ...withHome(), sites: { [shopSite]: site } }))));
    expect(withSite.ok && withSite.save.world.sites).toEqual({ [shopSite]: site });
    expect(parseSave(JSON.parse(JSON.stringify(save({ ...withHome(), sites: { [plotBuildingId(town, 0, 'shop', 'stall')]: site } })))).ok).toBe(false);
    expect(parseSave(JSON.parse(JSON.stringify(save({ ...withHome(), sites: { [shopSite]: { ...site, developerId: 'nobody' } } })))).ok).toBe(false);
    expect(checkWorld({ ...withHome(), sites: { [shopSite]: site } })).toEqual([]);
    expect(checkWorld({ ...withHome(), sites: { [shopSite]: { ...site, laid: 6 } } })).toEqual([expect.stringMatching(/6 of 6 loads/)]);
    // Streets: kept; a building on a street not yet laid, or a street laid before the one before it, is a problem.
    const growing = base.towns.find((t) => growthStreetsOf(t) >= 2)!;
    const onStreet = plotBuildingId(growing, plotsOnStreet(growing, 1)[0], 'home', 'house');
    const first = { ownerId: developerId, day: 0, landPrice: 90 };
    const grown = parseSave(JSON.parse(JSON.stringify(save({ ...base, streets: { [streetId(growing, 1)]: first }, built: { [onStreet]: { day: 0 } } }))));
    expect(grown.ok && grown.save.world.streets).toEqual({ [streetId(growing, 1)]: first });
    expect(checkWorld({ ...base, streets: { [streetId(growing, 1)]: first }, built: { [onStreet]: { day: 0 } } })).toEqual([]);
    expect(checkWorld({ ...base, built: { [onStreet]: { day: 0 } } })).toEqual([expect.stringMatching(/street that hasn't been laid/)]);
    expect(checkWorld({ ...base, streets: { [streetId(growing, 2)]: first } })).toEqual([expect.stringMatching(/before the street before it/)]);
    expect(checkWorld({ ...base, sites: { [streetId(growing, 2)]: site } })).toEqual([expect.stringMatching(/isn't the town's next street/)]);
    expect(checkWorld({ ...base, sites: { [streetId(growing, 1)]: site } })).toEqual([]);
    // And the news of it.
    const news = [
      { type: 'building-started', day: 1, marketId: null, ownerId: developerId, townId: town, buildingId: shopSite, price: 420 },
      { type: 'building-started', day: 1, marketId: 'x-builder-1', ownerId: developerId, townId: town, buildingId: shopSite, price: 420, builderOwnerId: 'someone' },
      { type: 'building-finished', day: 2, marketId: 'x-builder-1', ownerId: developerId, townId: town, buildingId: home },
      { type: 'building-abandoned', day: 3, marketId: null, ownerId: developerId, townId: town, buildingId: shopSite },
    ];
    const withNews = parseSave(JSON.parse(JSON.stringify(save({ ...withHome(), events: news } as WorldState))));
    expect(withNews.ok && withNews.save.world.events).toEqual(news);
    const badNews = { ...news[2], buildingId: 'tin-street/building-26-8' };
    expect(parseSave(JSON.parse(JSON.stringify(save({ ...withHome(), events: [badNews] } as WorldState)))).ok).toBe(false);
  });
});
