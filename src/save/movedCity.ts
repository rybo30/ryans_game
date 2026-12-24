/**
 * Moves a town's people and businesses into its buildings as they are on
 * today's map, for saves from before its layout changed (2026-12-23: the
 * city became five boroughs). Nobody loses their home or business: every
 * household and every business gets a building of the same kind. If the town
 * had more of them than it has buildings now, the rest go up on its empty
 * plots, laying its next streets for more. Building work under way is
 * dropped, and so is news that names an old building.
 */

import { templateFor } from '../simulation/constructionSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingsIn, growthStreetsOf, plotBuildingId, plotIsOpen, plotsIn, streetId, type PlotBuildingUse } from '../world/worldMap';

export function withTownMoved(world: WorldState, townId: string): WorldState {
  const inTown = (id: string | null | undefined): id is string => typeof id === 'string' && id.startsWith(`${townId}/`);
  const outside = <T>(record: Readonly<Record<string, T>> | undefined) => Object.fromEntries(Object.entries(record ?? {}).filter(([id]) => !inTown(id)));
  const now = buildingsIn(townId);
  const free = (kind: string) => now.filter((b) => b.kind === kind).map((b) => b.id);
  const left = { home: free('home'), shop: free('storefront'), depot: free('depot'), arena: free('arena') };

  // More homes and storefronts than there are buildings go up on empty plots, along new streets once those run out.
  const built = { ...outside(world.built) };
  const streets = { ...outside(world.streets) };
  const someone = Object.keys(world.people).filter((id) => id !== PLAYER_ID).sort()[0];
  const taken = new Set<number>();
  let laid = 0;
  const putUp = (use: PlotBuildingUse): string => {
    for (;;) {
      const plot = plotsIn(townId).findIndex((_, i) => !taken.has(i) && plotIsOpen(townId, i, streets));
      if (plot >= 0) {
        taken.add(plot);
        const id = plotBuildingId(townId, plot, use, templateFor(townId, use));
        built[id] = { day: world.day };
        return id;
      }
      if (laid >= growthStreetsOf(townId)) throw new Error(`No room left in ${townId} to move everyone into`);
      streets[streetId(townId, ++laid)] = { ownerId: someone, day: world.day, landPrice: 1 };
    }
  };

  // Businesses first (the player's before anyone's), then homes: the ones people or gangs live in, then empty ones someone owns.
  const moved = new Map<string, string>();
  const place = (oldId: string, kind: keyof typeof left) => {
    if (moved.has(oldId)) return;
    const use = kind === 'home' ? 'home' : 'shop';
    moved.set(oldId, left[kind].shift() ?? (use === 'home' ? undefined : left.shop.shift()) ?? putUp(use));
  };
  const markets = Object.values(world.markets).filter((m) => inTown(m.buildingId));
  const first = (ownerId: string) => (ownerId === PLAYER_ID ? 0 : 1);
  markets.sort((a, b) => first(a.ownerId) - first(b.ownerId) || a.id.localeCompare(b.id));
  for (const m of markets) place(m.buildingId, /-colosseum-\d+$/.test(m.id) ? 'arena' : m.kind === 'depot' ? 'depot' : 'shop');
  const homes = [...Object.values(world.people).map((p) => p.homeId), ...Object.values(world.gangs).map((g) => g.homeId)].filter(inTown);
  for (const id of [...new Set(homes)].sort()) place(id, 'home');
  for (const id of Object.keys(world.property).filter(inTown).sort()) place(id, /-shop-/.test(id) ? 'shop' : 'home');

  const to = <T extends string | null | undefined>(id: T): T => (moved.get(id ?? '') as T | undefined) ?? id;
  const each = <T, U>(record: Readonly<Record<string, T>>, change: (value: T) => U) => Object.fromEntries(Object.entries(record).map(([id, v]) => [id, change(v)]));
  return {
    ...world,
    people: each(world.people, (p) => (inTown(p.homeId) ? { ...p, homeId: to(p.homeId) } : p)),
    gangs: each(world.gangs, (g) => (inTown(g.homeId) ? { ...g, homeId: to(g.homeId) } : g)),
    markets: each(world.markets, (m) => (inTown(m.buildingId) ? { ...m, buildingId: to(m.buildingId) } : m)),
    property: Object.fromEntries(Object.entries(world.property).map(([id, p]) => [to(id), p])),
    built,
    streets,
    sites: outside(world.sites),
    ...(world.buildingOffers ? { buildingOffers: Object.fromEntries(Object.entries(world.buildingOffers).filter(([, o]) => townOfBuilding(o.buildingId) !== townId)) } : {}),
    events: world.events.filter((e) => !JSON.stringify(e).includes(`"${townId}/`)),
  };
}
