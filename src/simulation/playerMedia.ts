/**
 * The player cleaning up their name at a media company (the user,
 * 2026-12-03: no jail and no fines for the player; a bad name is the cost
 * of crime, and a media company sells a way back). From the businesses
 * panel (I), the player picks one of the media companies in the county
 * they're in and pays its price; their notoriety drops as anyone's does
 * (see mediaSimulation.ts). The player is a valued client: they never
 * have to wait for a free hand.
 */

import { countyOf } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { cleaned } from './mediaSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { intoPocket, playerOf } from './playerActions';
import { MAX_EVENTS, type WorldState } from './world';

/** The media companies in a town's county, cheapest first (then by id). */
export function mediaCompaniesNear(world: WorldState, townId: string): string[] {
  const county = countyOf(townId);
  return Object.keys(world.markets)
    .filter((id) => world.markets[id].kind === 'media' && countyOf(townOfBuilding(world.markets[id].buildingId)) === county)
    .sort((a, b) => world.markets[a].price - world.markets[b].price || a.localeCompare(b));
}

/**
 * Why the player can't clean their name there:
 * - `clean-already`: they have no bad name to clean.
 * - `gone`: there's no media company by that id any more.
 * - `wrecked`: it's closed until it's repaired.
 * - `cannot-afford`: their savings don't cover the price.
 */
export type CleanRefusal = 'clean-already' | 'gone' | 'wrecked' | 'cannot-afford';

export type CleanOutcome = { done: true; price: number; before: number; after: number } | { done: false; reason: CleanRefusal };

/** The player pays a media company to clean up their name. */
export function cleanPlayerName(world: WorldState, marketId: string): { world: WorldState; outcome: CleanOutcome } {
  const no = (reason: CleanRefusal) => ({ world, outcome: { done: false as const, reason } });
  const company = world.markets[marketId];
  const before = playerOf(world).notoriety;
  if (before <= 0) return no('clean-already');
  if (!company || company.kind !== 'media') return no('gone');
  if (company.wrecked) return no('wrecked');
  const price = company.price;
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford');

  const paying = intoPocket(world, price);
  const player = cleaned({ ...paying.people[PLAYER_ID], bank: paying.people[PLAYER_ID].bank - price });
  const next: WorldState = {
    ...paying,
    people: { ...paying.people, [PLAYER_ID]: player },
    markets: { ...paying.markets, [marketId]: { ...company, cash: company.cash + price } },
    events: [...paying.events, { type: 'media-sales' as const, day: world.day, marketId, ownerId: company.ownerId, price, buyerIds: [PLAYER_ID] }].slice(-MAX_EVENTS),
  };
  return { world: next, outcome: { done: true, price, before, after: player.notoriety } };
}
