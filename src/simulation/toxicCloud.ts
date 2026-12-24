/**
 * A toxic cloud rolls over some towns (the user's design, 2026-12-23): every
 * building is wrecked, and it kills everyone it touches. A few get out, with
 * nowhere to live. One person (`buyerId`) comes out of it rich: the dead's
 * money and property are claimed by them, the living's wrecks in those towns
 * are bought for next to nothing, and the council's own buildings for less.
 *
 * Money only moves. The player is never killed and never bought out: they
 * keep what they own there, in ruins. Weeks later the towns fill again (see
 * `resettling` on WorldState): once the air has cleared, a newcomer a day.
 * Like directedActions.ts, this is done when a caller says so.
 */

import { replaceLostLeaders } from './gangLeaders';
import { CLOUD_RULES } from '../config/economy';
import { buildingsInWorld } from '../world/worldMap';
import { buildingFallsOn } from './directedActions';
import { nearestTowns } from './migrationSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { intoPocket, record } from './playerActions';
import { savingsOf } from './bankSimulation';
import { commercialValue, councilPrice, homeValue } from './propertySimulation';
import { SeededRandom } from './random';
import { bargainPrice, handOverBusiness, type ToxicCloudEvent, type WorldState } from './world';
export { CLOUD_RULES };

export function toxicCloud(world: WorldState, townIds: readonly string[], buyerId: string): { world: WorldState; event: ToxicCloudEvent } {
  const hit = new Set(townIds);
  const inCloud = (buildingId: string) => hit.has(townOfBuilding(buildingId));
  const random = new SeededRandom((world.rngSeed ^ 0xc10d) >>> 0);
  const population = Object.fromEntries(townIds.map((t) => [t, Object.values(world.people).filter((p) => p.townId === t).length]));

  // Who gets out: a few ordinary people from each town.
  const survivors = townIds.flatMap((t) => {
    const lucky = Object.keys(world.people)
      .filter((id) => world.people[id].townId === t && id !== buyerId && !isPlayer(id) && ['worker', 'unemployed', 'shop-owner'].includes(world.people[id].role))
      .sort()
      .map((id) => ({ id, roll: random.next() }))
      .sort((a, b) => a.roll - b.roll);
    return lucky.slice(0, Math.max(CLOUD_RULES.leastSurvivors, Math.round((population[t] * CLOUD_RULES.survivorPercent) / 100))).map((l) => l.id);
  });
  const dead = Object.keys(world.people)
    .filter((id) => hit.has(world.people[id].townId) && id !== buyerId && !isPlayer(id) && !survivors.includes(id))
    .sort();
  // The dead leave the world, and everything they had is the buyer's.
  let next = buildingFallsOn(world, dead, [buyerId], { id: 'toxic-cloud', name: 'the toxic cloud' }, true);

  // Whoever lived there and got out has no home and no job there, and goes to the nearest town that's still standing.
  const people = { ...next.people };
  const refuge = (townId: string) => nearestTowns(townId, next.towns).find((t) => !hit.has(t)) ?? townId;
  for (const id of Object.keys(people)) {
    const p = people[id];
    const lostHome = p.homeId !== null && inCloud(p.homeId);
    if (!lostHome && !hit.has(p.townId)) continue;
    if (id === buyerId) continue;
    people[id] = { ...p, townId: hit.has(p.townId) ? refuge(p.townId) : p.townId, ...(lostHome ? { homeId: null, homeless: true } : {}) };
  }
  // Every business there is wrecked, and its staff are out of work.
  const markets = { ...next.markets };
  const repairs = { ...(next.repairs ?? {}) };
  const wrecked = Object.keys(markets).filter((id) => inCloud(markets[id].buildingId)).sort();
  for (const id of wrecked) {
    const { repairDaysLeft: _undone, ...market } = markets[id];
    for (const w of market.workers) if (people[w.personId]?.role === 'worker') people[w.personId] = { ...people[w.personId], role: 'unemployed' };
    markets[id] = { ...market, stock: 0, wrecked: true, workers: [] };
    if (repairs[id]) repairs[id] = { ...repairs[id], laid: 0 };
  }
  const councils = { ...next.councils };
  for (const t of townIds) {
    if (!councils[t]) continue;
    for (const w of councils[t].staff) if (people[w.personId]?.role === 'worker') people[w.personId] = { ...people[w.personId], role: 'unemployed' };
    councils[t] = { ...councils[t], staff: [] };
  }
  // A gang the cloud wiped out is no more, and its kitty is the buyer's, like everything else the dead had. One that slept
  // there sleeps rough.
  const wipedOut = Object.values(next.gangs).filter((g) => g.memberIds.length === 0);
  if (people[buyerId]) people[buyerId] = { ...people[buyerId], bank: people[buyerId].bank + wipedOut.reduce((sum, g) => sum + g.bank, 0) };
  const gangs = Object.fromEntries(Object.entries(next.gangs).filter(([, g]) => g.memberIds.length > 0 || !people[buyerId]).map(([id, g]) => [id, g.homeId && inCloud(g.homeId) ? { ...g, homeId: null } : g]));
  // (One that lost its leader has a new one, from those who got out.)
  next = { ...next, people, markets, councils, gangs: replaceLostLeaders(gangs, people, markets), ...(next.repairs ? { repairs } : {}) };

  // The living sell their wrecks for next to nothing. The buyer keeps some money back for the builders.
  let bought = 0;
  const budget = () => Math.floor((savingsOf(next, buyerId) * CLOUD_RULES.spendPercent) / 100);
  for (const id of wrecked) {
    const market = next.markets[id];
    if (market.ownerId === buyerId || market.ownerId === PLAYER_ID || !next.people[market.ownerId]) continue;
    const price = Math.max(1, Math.floor(bargainPrice(market) / CLOUD_RULES.scareDivisor));
    if (price > budget()) continue;
    const ready = tryPocket(next, price, buyerId);
    if (!ready) continue;
    const records = { people: { ...ready.people }, markets: { ...ready.markets }, gangs: { ...ready.gangs }, officers: { ...ready.officers }, councils: { ...ready.councils } };
    // (The cloud's own news covers all of these at once.)
    handOverBusiness(records, id, buyerId, price, world.day);
    next = { ...ready, ...records };
    bought++;
  }
  // Then the buildings: the owners' at a fraction of what they're worth, and the council's own for even less.
  let buildings = Object.values(next.property).filter((p) => p.ownerId === buyerId).length;
  for (const b of townIds.flatMap((t) => buildingsInWorld(t, next.built ?? {}))) {
    if (!['home', 'storefront', 'farm', 'warehouse', 'depot', 'mine', 'factory'].includes(b.kind)) continue;
    const held = next.property[b.id];
    if (held && (held.ownerId === buyerId || held.ownerId === PLAYER_ID || !next.people[held.ownerId])) continue;
    const rent = Object.values(next.markets).find((m) => m.buildingId === b.id)?.rent;
    const worth = councilPrice(b.kind === 'home' ? homeValue(b.townId) : commercialValue(rent ?? 1));
    const price = Math.max(1, Math.floor((worth * (held ? CLOUD_RULES.ownersPercent : CLOUD_RULES.councilPercent)) / 100));
    if (price > budget()) continue;
    const ready = tryPocket(next, price, buyerId);
    if (!ready) continue;
    const paid = { ...ready.people, [buyerId]: { ...ready.people[buyerId], bank: ready.people[buyerId].bank - price } };
    if (held) paid[held.ownerId] = { ...paid[held.ownerId], bank: paid[held.ownerId].bank + price };
    const council = ready.councils[b.townId];
    if (!held && !council) continue;
    next = {
      ...ready,
      people: paid,
      ...(held ? {} : { councils: { ...ready.councils, [b.townId]: { ...council, treasury: council.treasury + price } } }),
      // (What's still owed on a building goes with it.)
      property: { ...ready.property, [b.id]: held ? { ...held, ownerId: buyerId } : { ownerId: buyerId, owed: 0, payment: 0, missed: 0 } },
    };
    buildings++;
  }
  // Nobody is offered a bargain on a wreck here, and nobody has one on the table.
  const sites = Object.fromEntries(Object.entries(next.sites ?? {}).filter(([, site]) => next.people[site.developerId]));
  const bargains = Object.fromEntries(Object.entries(next.bargains ?? {}).filter(([id]) => !wrecked.includes(id)));
  const event: ToxicCloudEvent = { type: 'toxic-cloud', day: world.day, marketId: null, ownerId: buyerId, townIds: [...townIds], dead: dead.length, survivors: survivors.length, businesses: wrecked.filter((id) => next.markets[id].ownerId === buyerId).length, buildings };
  const { bargains: _gone, sites: _halfBuilt, ...rest } = next;
  next = {
    ...rest,
    ...(Object.keys(bargains).length > 0 ? { bargains } : {}),
    // (The dead's half-built buildings, anywhere, are given up.)
    ...(Object.keys(sites).length > 0 ? { sites } : {}),
    resettling: { ...(world.resettling ?? {}), ...Object.fromEntries(townIds.map((t) => [t, { from: world.day + CLOUD_RULES.clearsAfterDays, people: population[t] }])) },
  };
  return { world: record(next, [event]), event };
}

/** Someone's savings in hand, or null if the banks can't pay it out. */
function tryPocket(world: WorldState, amount: number, personId: string): WorldState | null {
  try {
    return intoPocket(world, amount, personId);
  } catch {
    return null;
  }
}
