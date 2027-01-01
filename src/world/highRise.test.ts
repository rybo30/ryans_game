import { describe, expect, it } from 'vitest';
import { buildingById, buildingsIn, buildingsInWorld, floorsOf, floorsSiteId, floorUnitId, floorUnits, readFloorsSiteId, readFloorUnitId } from './worldMap';
import { airRightsPrice, floorLoads, HIGH_RISE_RULES } from '../simulation/constructionSimulation';
import { checkWorld } from '../simulation/healthChecks';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { parseSave, SAVE_VERSION } from '../save/saveData';

const store = buildingsIn('tin-street').find((b) => b.kind === 'storefront')!;
const home = buildingsIn('tin-street').find((b) => b.kind === 'home')!;

describe('high-rises (the user, 2026-12-11)', () => {
  it('odd floors hold one storefront, even floors two homes, the ground floor being the building itself', () => {
    expect(floorUnits(store.id, 2)).toEqual([`${store.id}/floor-2-a`, `${store.id}/floor-2-b`]);
    expect(floorUnits(store.id, 3)).toEqual([`${store.id}/floor-3`]);
    expect(buildingById(floorUnitId(store.id, 2, 'b'))).toMatchObject({ kind: 'home', floor: 2, door: store.door, townId: 'tin-street' });
    expect(buildingById(floorUnitId(store.id, 7))).toMatchObject({ kind: 'storefront', floor: 7, door: store.door });
  });

  it('storefronts and homes rise, nothing else does, and floor ids must match their floor', () => {
    for (const kind of ['farm', 'municipal']) expect(readFloorUnitId(`${buildingsIn('tin-street').find((b) => b.kind === kind)!.id}/floor-2-a`), kind).toBeNull();
    expect(readFloorUnitId(`${store.id}/floor-1`)).toBeNull();
    expect(readFloorUnitId(`${store.id}/floor-3-a`)).toBeNull();
    expect(readFloorUnitId(`${store.id}/floor-4`)).toBeNull();
    expect(readFloorUnitId(`${store.id}/floor-2-a/floor-3`)).toBeNull();
    expect(readFloorUnitId(`${store.id}/floor-12-b`)).toEqual({ baseId: store.id, floor: 12, home: 'b' });
  });

  it('every floor on top of a home is two homes (the user, 2026-12-31)', () => {
    expect(floorUnits(home.id, 2)).toEqual([`${home.id}/floor-2-a`, `${home.id}/floor-2-b`]);
    expect(floorUnits(home.id, 3)).toEqual([`${home.id}/floor-3-a`, `${home.id}/floor-3-b`]);
    expect(buildingById(`${home.id}/floor-3-b`)).toMatchObject({ kind: 'home', floor: 3, door: home.door });
    expect(readFloorUnitId(`${home.id}/floor-3`)).toBeNull();
  });

  it('floors go up in even batches from an even floor', () => {
    expect(readFloorsSiteId(floorsSiteId(store.id, 2, 7))).toEqual({ baseId: store.id, from: 2, to: 7 });
    expect(readFloorsSiteId(floorsSiteId(store.id, 2, 4))).toBeNull();
    expect(readFloorsSiteId(floorsSiteId(store.id, 3, 4))).toBeNull();
    expect(readFloorsSiteId(floorsSiteId(home.id, 2, 3))).toEqual({ baseId: home.id, from: 2, to: 3 });
    expect(Object.values(HIGH_RISE_RULES.floorsAtOnce).every((n) => n % 2 === 0)).toBe(true);
  });

  it('counts a building’s floors from the whole floors built, and lists them in its town', () => {
    const built: Record<string, { day: number }> = {};
    expect(floorsOf(store.id, built)).toBe(1);
    for (let floor = 2; floor <= 5; floor++) for (const u of floorUnits(store.id, floor)) built[u] = { day: 1 };
    expect(floorsOf(store.id, built)).toBe(5);
    delete built[floorUnitId(store.id, 4, 'b')];
    expect(floorsOf(store.id, built)).toBe(3);
    const units = buildingsInWorld('tin-street', built).filter((b) => b.floor !== undefined);
    expect(units.map((b) => b.id).sort()).toEqual(Object.keys(built).sort());
  });

  it('a floor takes its building’s footprint in loads, and air rights cost a share of the floors', () => {
    expect(floorLoads({ width: 5, height: 4 })).toBe(4);
    expect(airRightsPrice(500)).toBe((500 * HIGH_RISE_RULES.airRightsPercent) / 100);
    expect(airRightsPrice(0)).toBe(1);
  });

  it('the health checks and saves accept whole floors and refuse a floor with nothing under it', () => {
    const world = structuredClone(tutorialWorld(4));
    world.built = {};
    for (const u of floorUnits(store.id, 2)) world.built[u] = { day: 0 };
    for (const u of floorUnits(store.id, 3)) world.built[u] = { day: 0 };
    expect(checkWorld(world)).toEqual([]);
    const ok = parseSave({ version: SAVE_VERSION, savedAt: '2026-12-11T00:00:00.000Z', mapId: 'm', map: ['.'], player: { x: 0, y: 0, facing: 'down' }, playerState: { party: [] }, npcs: {}, world });
    expect(ok.ok).toBe(true);

    delete world.built[floorUnitId(store.id, 2, 'a')];
    expect(checkWorld(world).join('\n')).toMatch(/a floor below it, or the rest of its floor, wasn't/);
    const bad = parseSave({ version: SAVE_VERSION, savedAt: '2026-12-11T00:00:00.000Z', mapId: 'm', map: ['.'], player: { x: 0, y: 0, facing: 'down' }, playerState: { party: [] }, npcs: {}, world });
    expect(bad.ok).toBe(false);
  });
});
