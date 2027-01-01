/**
 * Moves a town's people and businesses into its buildings as they are on
 * today's map, for saves from before its layout changed (2026-12-31: every
 * generated town became compact). Nobody loses their home or business:
 * every household and every business gets a building of the same kind. If
 * the town had more of them than it has buildings now, the rest go up on
 * its empty plots, and then as floors on top of the buildings it has.
 * Building work under way is dropped (its developer has paid only for what
 * was laid), and so is news that names an old building.
 */

import { HIGH_RISE_RULES, templateFor } from '../simulation/constructionSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingsIn, floorUnits, plotBuildingId, plotsIn, TOWNS, WORLD_SHIPPERS, type PlotBuildingUse } from '../world/worldMap';

/** The kind of building each kind of business needs, where that isn't a storefront. */
const BUILDING_FOR: Readonly<Record<string, string>> = { farm: 'farm', distributor: 'warehouse', depot: 'depot', mine: 'mine', factory: 'factory' };

export function withTownMoved(world: WorldState, townId: string): WorldState {
  const inTown = (id: string | null | undefined): id is string => typeof id === 'string' && id.startsWith(`${townId}/`);
  const outside = <T>(record: Readonly<Record<string, T>> | undefined) => Object.fromEntries(Object.entries(record ?? {}).filter(([id]) => !inTown(id)));
  const now = buildingsIn(townId);
  const left = new Map<string, string[]>();
  for (const b of now) left.set(b.kind, [...(left.get(b.kind) ?? []), b.id]);
  const take = (kind: string) => left.get(kind)?.shift();

  // More homes and storefronts than there are buildings go up on empty plots, and on top of the town's buildings (the lowest
  // first) once those run out.
  const built = { ...outside(world.built) };
  const put = (id: string) => (built[id] = { day: world.day });
  let plot = 0;
  const floors = new Map(now.map((b) => [b.id, 1]));
  const putUp = (use: PlotBuildingUse): string => {
    if (plot < plotsIn(townId).length) {
      const id = plotBuildingId(townId, plot++, use, templateFor(townId, use));
      put(id);
      return id;
    }
    const base = now.filter((b) => b.kind === (use === 'home' ? 'home' : 'storefront')).sort((a, b) => floors.get(a.id)! - floors.get(b.id)! || a.id.localeCompare(b.id))[0];
    if (!base) throw new Error(`No building in ${townId} to put a ${use} on top of`);
    const top = floors.get(base.id)!;
    const batch = HIGH_RISE_RULES.floorsAtOnce[TOWNS[townId].type];
    for (let floor = top + 1; floor <= top + batch; floor++) {
      for (const id of floorUnits(base.id, floor)) {
        put(id);
        const kind = /-[ab]$/.test(id) ? 'home' : 'storefront';
        left.set(kind, [...(left.get(kind) ?? []), id]);
      }
    }
    floors.set(base.id, top + batch);
    return take(use === 'home' ? 'home' : 'storefront')!;
  };

  // Businesses first (the player's before anyone's), then homes: the ones people or gangs live in, then empty ones someone owns.
  const moved = new Map<string, string>();
  const place = (oldId: string, kind: string) => {
    if (moved.has(oldId)) return;
    moved.set(oldId, take(kind) ?? (kind === 'home' ? putUp('home') : (take('storefront') ?? putUp('shop'))));
  };
  const markets = Object.values(world.markets).filter((m) => inTown(m.buildingId));
  const first = (ownerId: string) => (ownerId === PLAYER_ID ? 0 : 1);
  markets.sort((a, b) => first(a.ownerId) - first(b.ownerId) || a.id.localeCompare(b.id));
  for (const m of markets) place(m.buildingId, /-colosseum-\d+$/.test(m.id) ? 'arena' : (BUILDING_FOR[m.kind] ?? 'storefront'));
  const homes = [...Object.values(world.people).map((p) => p.homeId), ...Object.values(world.gangs).map((g) => g.homeId)].filter(inTown);
  for (const id of [...new Set(homes)].sort()) place(id, 'home');
  for (const id of Object.keys(world.property).filter(inTown).sort()) place(id, /-shop-[a-z]+$|\/floor-\d+$/.test(id) ? 'storefront' : 'home');

  const to = <T extends string | null | undefined>(id: T): T => (moved.get(id ?? '') as T | undefined) ?? id;
  const each = <T, U>(record: Readonly<Record<string, T>>, change: (value: T) => U) => Object.fromEntries(Object.entries(record).map(([id, v]) => [id, change(v)]));
  return {
    ...world,
    people: each(world.people, (p) => (inTown(p.homeId) ? { ...p, homeId: to(p.homeId) } : p)),
    gangs: each(world.gangs, (g) => (inTown(g.homeId) ? { ...g, homeId: to(g.homeId) } : g)),
    markets: each(world.markets, (m) => (inTown(m.buildingId) ? { ...m, buildingId: to(m.buildingId) } : m)),
    property: Object.fromEntries(Object.entries(world.property).map(([id, p]) => [to(id), p])),
    built,
    sites: outside(world.sites),
    // (A port's road may lead to another town now, whose fees and jobs are then that town's.)
    ...(world.shipping ? { shipping: each(world.shipping, (h) => ({ ...h, townId: WORLD_SHIPPERS.find((s) => s.id === h.id)?.townId ?? h.townId })) } : {}),
    ...(world.buildingOffers ? { buildingOffers: Object.fromEntries(Object.entries(world.buildingOffers).filter(([, o]) => townOfBuilding(o.buildingId) !== townId)) } : {}),
    events: world.events.filter((e) => !JSON.stringify(e).includes(`"${townId}/`)),
  };
}
