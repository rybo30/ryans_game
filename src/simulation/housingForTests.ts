/**
 * For tests that follow someone's money through a day: what their housing
 * costs them, by the same rules the simulation uses (see
 * propertySimulation.ts). Not used by the simulation itself.
 */

import { isJailed } from './justiceSimulation';
import { housingFor, rentLevels } from './propertySimulation';
import { townOfBuilding } from './people';
import type { WorldEvent, WorldState } from './world';

/** Whether someone sleeps free tonight: in their gang's house, or in the cells. */
function sleepsFree(world: WorldState, id: string): boolean {
  const person = world.people[id];
  if (isJailed(person)) return true;
  return Object.values(world.gangs).some((g) => g.homeId !== null && g.memberIds.includes(id) && person.homeId === g.homeId);
}

/**
 * What someone's housing costs them today, besides food: rent for where
 * they live, plus what's due on property they're buying, less the rent
 * their tenants pay them (people in their homes, and businesses in their
 * buildings). Assumes everyone can pay; negative when the rent
 * coming in is more.
 */
export function housingToday(world: WorldState, id: string): number {
  const rents = rentLevels(world.towns, world.people, world.markets, world.gangs);
  const rentFor = (personId: string) => {
    const homeId = world.people[personId].homeId;
    return housingFor(personId, world.people[personId], world.property, homeId ? rents.get(townOfBuilding(homeId)) : 100);
  };
  let cost = 0;
  if (!sleepsFree(world, id)) {
    const housing = rentFor(id);
    if (housing.kind === 'rent') cost += housing.amount;
  }
  for (const owned of Object.values(world.property)) if (owned.ownerId === id) cost += Math.min(owned.payment, owned.owed);
  // Businesses in buildings they own pay them rent (their own business included).
  for (const market of Object.values(world.markets)) if (world.property[market.buildingId]?.ownerId === id) cost -= market.rent;
  for (const [tenantId, tenant] of Object.entries(world.people)) {
    if (tenantId === id || tenant.homeId === null || world.property[tenant.homeId]?.ownerId !== id || sleepsFree(world, tenantId)) continue;
    const housing = rentFor(tenantId);
    if (housing.kind === 'rent') cost -= housing.amount;
  }
  return cost;
}

/** Whether someone's housing money today is more than a plain rent: they own property, or are buying it. */
export function hasProperty(world: WorldState, id: string): boolean {
  return Object.values(world.property).some((p) => p.ownerId === id);
}

/** What someone spent at luxury stores, and on cleaning their name at media companies, in a day's events. */
export function luxurySpentIn(events: readonly WorldEvent[], id: string): number {
  return events.reduce((sum, e) => {
    if (e.type === 'black-market-sales') return sum + (e.buyerId === id ? e.price * e.quantity : 0);
    return sum + (e.type === 'luxury-sales' || e.type === 'media-sales' ? e.price * e.buyerIds.filter((b) => b === id).length : 0);
  }, 0);
}

/** What someone got as the council's allowance in a day's events. */
export function allowanceIn(events: readonly WorldEvent[], id: string): number {
  return events.reduce((sum, e) => sum + (e.type === 'allowance-paid' && e.recipientIds.includes(id) ? e.each : 0), 0);
}
