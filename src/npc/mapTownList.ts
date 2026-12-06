/**
 * The town list on the world map (M): pick a town, and see what's in it, who
 * runs each business, and what it makes a day. Words only; the scene draws
 * them. No Phaser code.
 */

import type { FoodMarketState } from '../simulation/foodMarketSimulation';
import { averageProfit } from '../simulation/workSimulation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingsInWorld } from '../world/worldMap';
import { buildingColour, buildingSign } from './buildingLabels';

/** Most businesses listed under a town; any more are counted in a last line. */
const LIST_LIMIT = 10;

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** "1 shop", "2 shops", "1 empty storefront", "3 empty storefronts". */
const counted = (n: number, name: string) => `${n} ${n === 1 ? name : `${name}s`}`;

export interface TownPanel {
  heading: string;
  lines: string[];
}

/** What's in a town: a heading, then one line per business (count by kind, then each one's owner and daily earnings). */
export function townPanel(world: WorldState, townId: string, townName: string, inside: boolean): TownPanel {
  const heading = inside ? `${townName} (you're here)` : townName;
  const marketAt = new Map(Object.values(world.markets).map((m) => [m.buildingId, m] as const));
  const shown = buildingsInWorld(townId, world.built ?? {}).flatMap((b) => {
    const market = marketAt.get(b.id);
    const sign = buildingSign(b, market);
    if (buildingColour(b, market) === null || !sign) return [];
    return [{ name: sign.name, market }];
  });
  if (shown.length === 0) return { heading, lines: ['No businesses here.'] };

  const counts = new Map<string, number>();
  for (const s of shown) counts.set(s.name, (counts.get(s.name) ?? 0) + 1);
  const summary = [...counts].map(([name, n]) => counted(n, name)).join(', ');

  const lines = [summary];
  for (const s of shown.slice(0, LIST_LIMIT)) {
    lines.push(describe(world, s.name, s.market));
  }
  if (shown.length > LIST_LIMIT) lines.push(`...and ${shown.length - LIST_LIMIT} more.`);
  return { heading, lines };
}

/** One business's line: its name, who runs it, and what it makes a day (or that it's empty). */
function describe(world: WorldState, name: string, market: FoodMarketState | undefined): string {
  if (!market) return name === 'empty storefront' ? `${name}: open to anyone.` : `${name}.`;
  const owner = market.ownerId === null ? 'the council' : market.ownerId === PLAYER_ID ? 'you' : knownAs(world.people[market.ownerId]);
  const wreck = market.wrecked ? ', wrecked' : '';
  return `${name}: run by ${owner}, makes about ${coins(Math.max(0, averageProfit(market)))} a day${wreck}.`;
}
