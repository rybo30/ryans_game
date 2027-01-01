/** Tree companies (the user, 2026-12-31): they sell wood every day, and clear land for whoever pays. */
import { describe, expect, it } from 'vitest';
import { clearLandChoice, firmsMenu, readDevelopChoice, woodsMenu } from '../npc/developMenu';
import { doorMenu } from '../npc/storefrontMenu';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { withHollows } from '../world/legendHollows';
import { withIsland } from '../world/islandMap';
import { withRanch } from '../world/ranchMap';
import { parseAsciiMap } from '../world/tiles';
import { lotGate, lotRows, WOODLAND_RULES } from '../world/woodland';
import { buildingById, buildingsInWorld, clearingTiles, countyOf, plotBuildingTiles, readPlotBuildingId, RESERVE_LAYOUT, TOWNS, woodBuildingId, woodlandIn, WORLD_LAYOUT, WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { BUILD_RULES } from './constructionSimulation';
import { createFarm } from './farmSimulation';
import { checkWorld } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { firmOffers, startDevelopment, wholePrice, woodlandOffers } from './playerDevelop';
import { beingCleared, freestTreeCompany, isTreeCompany, landNeeded, TREE_RULES } from './treeCompanies';
import { createWorldState, endDay, type WorldState } from './world';

const lots = Object.keys(TOWNS).flatMap((townId) => woodlandIn(townId).map((lot, i) => ({ townId, lot, i })));
const TREES = WOODLAND_RULES.width * WOODLAND_RULES.height;

describe('woodland lots on the map', () => {
  it('are by most farm towns, and no other kind', () => {
    const rural = Object.keys(TOWNS).filter((t) => TOWNS[t].type === 'rural');
    expect(rural.filter((t) => woodlandIn(t).length > 0).length).toBeGreaterThan(rural.length / 2);
    expect(lots.every((l) => TOWNS[l.townId].type === 'rural')).toBe(true);
    for (const county of new Set(rural.map(countyOf))) expect(lots.some((l) => countyOf(l.townId) === county)).toBe(true);
  });

  it('are plain forest, clear of every town, reserve and each other, with a way in from the road', () => {
    const { width, height } = WOODLAND_RULES;
    const over = (a: { x: number; y: number }, b: { x: number; y: number }, w: number, h: number) => a.x < b.x + w && b.x < a.x + width && a.y < b.y + h && b.y < a.y + height;
    for (const { lot } of lots) {
      for (let y = 0; y < height; y++) expect(WORLD_MAP[lot.y + y].slice(lot.x, lot.x + width)).toBe('T'.repeat(width));
      expect([...WORLD_LAYOUT, ...RESERVE_LAYOUT].some((p) => over(lot, p.at, p.rows[0].length, p.rows.length))).toBe(false);
      expect(lots.filter((o) => o.lot !== lot && over(lot, o.lot, width, height))).toEqual([]);
      const gate = lotGate(lot);
      expect('.=').toContain(WORLD_MAP[gate.y][gate.x]);
    }
  });

  it('touch nothing the story lays in the forest as the game loads', () => {
    const plain = parseAsciiMap(WORLD_MAP);
    const laid = withRanch(withIsland(withHollows(plain), true), true);
    for (const { lot } of lots) {
      for (let y = 0; y < WOODLAND_RULES.height; y++) for (let x = 0; x < WOODLAND_RULES.width; x++) expect(laid[lot.y + y][lot.x + x]).toBe(plain[lot.y + y][lot.x + x]);
    }
  });

  it('can be walked from the road to the door once cleared', () => {
    for (const road of ['north', 'south', 'east', 'west'] as const) {
      for (const use of ['farm', 'mine'] as const) {
        const rows = lotRows(road, use);
        expect(rows).toHaveLength(WOODLAND_RULES.height);
        expect(rows.every((r) => r.length === WOODLAND_RULES.width)).toBe(true);
        expect(rows.join('').match(use === 'mine' ? /m/g : /b/g)).toHaveLength(1);
        const gate = lotGate({ x: 0, y: 0, road });
        const inside = { x: Math.min(Math.max(gate.x, 0), WOODLAND_RULES.width - 1), y: Math.min(Math.max(gate.y, 0), WOODLAND_RULES.height - 1) };
        expect(rows[inside.y][inside.x]).toBe('=');
      }
    }
  });

  it('become a building of their own, looked up like any other', () => {
    for (const { townId, lot, i } of lots) {
      const use = TOWNS[townId].industry ? 'mine' : 'farm';
      const id = woodBuildingId(townId, i, use);
      expect(buildingById(id)).toMatchObject({ id, townId, kind: use });
      expect(plotBuildingTiles(id)).toMatchObject({ x: lot.x, y: lot.y });
      expect(buildingsInWorld(townId, { [id]: { day: 1 } }).some((b) => b.id === id)).toBe(true);
    }
    expect(readPlotBuildingId('hollowford/wood-99-farm')).toBeNull();
  });

  it('lose their trees one by one', () => {
    const id = woodBuildingId(lots[0].townId, 0, 'farm');
    for (const cut of [0, 1, 50, TREES]) expect(clearingTiles(id, cut).rows.join('').split('.').length - 1).toBe(cut);
  });
});

describe('tree companies', () => {
  const world = createWorldState(3);

  it('are in a new world, under their own name', () => {
    const companies = Object.values(world.markets).filter(isTreeCompany);
    expect(companies.length).toBeGreaterThan(0);
    for (const c of companies) expect(c.id).toMatch(/-tree-company-\d+$/);
    for (const m of Object.values(world.markets)) if (!isTreeCompany(m)) expect(m.id).not.toMatch(/tree-company/);
    expect(checkWorld(world)).toEqual([]);
  });

  it('a county with no work to share needs no land', () => {
    const quiet = Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, { ...m, handled: 0 }]));
    for (const { townId } of lots) expect(landNeeded(townId, quiet)).toBeNull();
    expect(landNeeded(lots[0].townId, {})).toBeNull();
  });

  it('the one with the least felling booked gets the job', () => {
    const [a, b] = ['hollowford-tree-company-1', 'hollowford-tree-company-2'].map((id) => ({ ...createFarm(id, 'x', 10, buildingsInWorld('hollowford', {}).find((w) => w.kind === 'farm')!.id), crop: 'timber' as const }));
    const markets = { [a.id]: a, [b.id]: b };
    const county = countyOf('hollowford');
    expect(freestTreeCompany(county, markets, {})?.id).toBe(a.id);
    expect(freestTreeCompany(county, markets, { s: { clearing: { companyId: a.id, trees: 10, cut: 0, pricePerTree: 3 } } })?.id).toBe(b.id);
    expect(freestTreeCompany(county, {}, {})).toBeNull();
  });
});

describe('clearing a lot', () => {
  /** A world with one lot being cleared for somebody with plenty of savings. */
  function clearing(): { world: WorldState; siteId: string; owner: string; company: string } {
    const world = createWorldState(3);
    const company = Object.values(world.markets).filter(isTreeCompany).find((c) => lots.some((l) => countyOf(l.townId) === countyOf(townOfBuilding(c.buildingId))))!;
    const county = countyOf(townOfBuilding(company.buildingId));
    const { townId, i } = lots.find((l) => countyOf(l.townId) === county)!;
    const siteId = woodBuildingId(townId, i, TOWNS[townId].industry ? 'mine' : 'farm');
    const owner = Object.keys(world.people).sort().find((id) => countyOf(world.people[id].townId) === county && world.people[id].role === 'worker')!;
    return {
      siteId, owner, company: company.id,
      world: {
        ...world,
        people: { ...world.people, [owner]: { ...world.people[owner], bank: 20000 } },
        sites: { [siteId]: { developerId: owner, builderId: null, loads: 12, laid: 0, pricePerLoad: 20, startedDay: 1, clearing: { companyId: company.id, trees: TREES, cut: 0, pricePerTree: TREE_RULES.pricePerTree } } },
      },
    };
  }

  it('fells it, then builds on it, and the land is whoever paid’s', () => {
    const start = clearing();
    let { world } = start;
    let cleared = 0;
    for (let day = 0; day < 60 && !world.built?.[start.siteId]; day++) {
      const site = world.sites![start.siteId];
      if (beingCleared(site)) expect(site.laid).toBe(0);
      const ended = endDay(world);
      world = ended.world;
      const news = ended.events.find((e) => e.type === 'land-cleared');
      if (news) {
        cleared = news.price;
        expect(news.ownerId).toBe(start.owner);
      }
      expect(checkWorld(world)).toEqual([]);
    }
    expect(cleared).toBe(TREES * TREE_RULES.pricePerTree);
    expect(world.built?.[start.siteId]).toBeDefined();
    expect(world.property[start.siteId].ownerId).toBe(start.owner);
  });

  it('finds another company if the one doing it is gone', () => {
    const { world, siteId } = clearing();
    const lost = { ...world, sites: { [siteId]: { ...world.sites![siteId], clearing: { ...world.sites![siteId].clearing!, companyId: null } } } };
    expect(endDay(lost).world.sites![siteId].clearing!.companyId).not.toBeNull();
  });

  it('is saved halfway and loaded as it was', () => {
    const { world, siteId } = clearing();
    const half = withPlayer(endDay(world).world);
    expect(half.sites![siteId].clearing!.cut).toBeGreaterThan(0);
    const save = { version: SAVE_VERSION, savedAt: '2026-12-31', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: half };
    const result = parseSave(JSON.parse(JSON.stringify(save)));
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.sites).toEqual(half.sites);
  });

  it('keeps a price worth paying: a lot costs less than a year of what a farm brings', () => {
    expect(TREES * TREE_RULES.pricePerTree + BUILD_RULES.keepAfterBuilding).toBeLessThan(365 * 10);
  });
});

describe('the player hiring a tree company', () => {
  const made = withPlayer(createWorldState(3));
  const withSavings = (bank: number): WorldState => ({ ...made, people: { ...made.people, [PLAYER_ID]: { ...made.people[PLAYER_ID], bank } } });
  const company = Object.values(made.markets).filter(isTreeCompany).find((c) => woodlandOffers(made, c.id).length > 0)!;

  it('is offered at its door, and not at other businesses', () => {
    expect(doorMenu(made, company.buildingId, () => false).choices.some((c) => c.label === 'Hire them to clear some land')).toBe(true);
    const other = Object.values(made.markets).find((m) => m.kind === 'shop')!;
    expect(clearLandChoice(made, other.id)).toBeNull();
  });

  it('can be picked through the menus to the end', () => {
    const world = withSavings(50000);
    const pick = readDevelopChoice(woodsMenu(world, company.id).choices[0].id)!;
    if (pick.kind !== 'firms') throw new Error(pick.kind);
    const start = firmsMenu(world, pick.target).choices.map((c) => readDevelopChoice(c.id)).find((c) => c?.kind === 'start')!;
    if (start.kind !== 'start') throw new Error(start.kind);
    const { world: after, outcome } = startDevelopment(world, start.target, start.firmId);
    if (!outcome.done) throw new Error(outcome.reason);
    expect(after.sites![outcome.plan.siteId]).toMatchObject({ developerId: PLAYER_ID, clearing: { companyId: company.id, cut: 0 } });
    expect(checkWorld(after)).toEqual([]);
    let played = after;
    for (let day = 0; day < 60 && !played.built?.[outcome.plan.siteId]; day++) played = endDay(played).world;
    expect(played.property[outcome.plan.siteId].ownerId).toBe(PLAYER_ID);
  });

  it("isn't done for someone who can't pay for all of it", () => {
    const target = woodlandOffers(made, company.id)[0];
    const firm = firmOffers(made, target.townId, 1)[0]?.marketId ?? null;
    const tried = startDevelopment(withSavings(100), target, firm);
    expect(tried.outcome).toMatchObject({ done: false, reason: 'cannot-afford' });
    expect(tried.outcome.plan && wholePrice(tried.outcome.plan)).toBeGreaterThan(TREES * TREE_RULES.pricePerTree);
    expect(tried.world.sites ?? {}).toEqual(made.sites ?? {});
  });
});
