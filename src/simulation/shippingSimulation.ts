/**
 * Ports and railroads (the user's decisions, 2026-12-08). A port or railroad is a hub that privately owned NPCs run.
 * Every sale a business makes to an outside customer costs it an export fee, paid to the closest hub. The hub pays its
 * staff out of those fees and its owner keeps what's left. Hubs hire only while their fees can pay the wages, so they
 * never employ more people than the shipping money can support.
 *
 * Money stays inside the world: the export fee moves from a business to a hub, the wages from the hub to its staff, and
 * the profit from the hub to its owner (or, if the owner has left the world, to the town's council).
 */

import type { Worker } from './workSimulation';
import type { PersonState } from './people';
import { nearestTowns } from './migrationSimulation';
import { SHIPPING_RULES, WORK_RULES } from '../config/economy';
import { COAST_EAST } from '../world/reserves';
import { WORLD_LAYOUT } from '../world/worldMap';

/**
 * The town a starting port is anchored to: the one nearest the east coast (the sea by the Skyreach Cliffs) among
 * `towns`. Null if none of them is on the map.
 */
export function portTownFor(towns: readonly string[]): string | null {
  const cx = COAST_EAST.at.x;
  const cy = COAST_EAST.at.y + COAST_EAST.height / 2;
  let best: { id: string; distance: number } | null = null;
  for (const piece of WORLD_LAYOUT) {
    if (!towns.includes(piece.id)) continue;
    const distance = (piece.at.x - cx) ** 2 + (piece.at.y - cy) ** 2;
    if (!best || distance < best.distance || (distance === best.distance && piece.id < best.id)) best = { id: piece.id, distance };
  }
  return best?.id ?? null;
}

/**
 * The person a starting port is given to (the user's decision, 2026-12-08): someone in its town who isn't already rich,
 * so at or below the world's median savings, and who isn't in a gang, the police, the cells or in politics. Chosen by
 * the world's seed, so the same world always gives the same owner. Null if there's nobody to give it to.
 */
export function startingPortOwner(townId: string, people: Readonly<Record<string, PersonState>>, seed: number): string | null {
  const savings = Object.values(people).map((p) => p.bank).sort((a, b) => a - b);
  const median = savings[Math.floor((savings.length - 1) / 2)] ?? 0;
  const pool = Object.keys(people)
    .sort()
    .filter((id) => {
      const p = people[id];
      return p.townId === townId && p.bank <= median && p.jailedUntil === null && (p.role === 'unemployed' || p.role === 'worker');
    });
  if (pool.length === 0) return null;
  return pool[(seed >>> 0) % pool.length];
}

/** The ports and railroads a new world starts with: a port on the east coast, given to someone who isn't rich. None if the coast's town isn't in the world. */
export function startingHubs(towns: readonly string[], people: Readonly<Record<string, PersonState>>, seed: number): Record<string, ShippingHub> {
  const townId = portTownFor(towns);
  if (!townId) return {};
  const ownerId = startingPortOwner(townId, people, seed);
  if (!ownerId) return {};
  const id = `port-${townId}`;
  return { [id]: { id, kind: 'port', ownerId, townId, staff: [], income: [] } };
}

export type HubKind = 'port' | 'railroad';

export interface ShippingHub {
  id: string;
  kind: HubKind;
  /** The person who owns it, or null once they have left the world: the hub then belongs to its town's council (2026-12-08). */
  ownerId: string | null;
  /** The town it is anchored to: businesses in this town, or with no hub of their own, pay it first. */
  townId: string;
  /** Its staff, oldest hire first. */
  staff: Worker[];
  /** The fees it took in on each of the last few days, oldest first. */
  income: number[];
}

/** The most people a hub of this kind employs. */
export function maxStaffOf(kind: HubKind): number {
  return kind === 'port' ? SHIPPING_RULES.maxStaffPort : SHIPPING_RULES.maxStaffRailroad;
}

/** The export fee a business pays on its sales to outside customers today, in coins. */
export function exportFeeOn(outsideSales: number): number {
  return Math.max(0, outsideSales) * SHIPPING_RULES.exportFeePerSale;
}

/**
 * The hub a business in `townId` pays its export fee to: the one in its own town, or else the nearest town (by road) that
 * has one. Null if there are no hubs at all. `hubs` is in a fixed order, so the choice is the same every time.
 */
export function hubFor(townId: string, hubs: readonly ShippingHub[], towns: readonly string[]): ShippingHub | null {
  if (hubs.length === 0) return null;
  for (const t of [townId, ...nearestTowns(townId, towns)]) {
    const hub = hubs.find((h) => h.townId === t);
    if (hub) return hub;
  }
  return null;
}

/** What a hub's staff cost to pay for one day. */
export function hubWages(staff: readonly Worker[]): number {
  return staff.reduce((sum, w) => sum + w.wage, 0);
}

/** What a hub did with one day's fees. */
export interface HubDay {
  hub: ShippingHub;
  /** Paid to the staff who stay on today. */
  wages: number;
  /** What's left of the fees after wages: the owner's profit. */
  profit: number;
  /** Staff let go today (their role goes back to unemployed). */
  letGo: Worker[];
  /** Someone taken on today (their role becomes worker); they're paid from tomorrow. */
  hired: Worker | null;
}

/**
 * A hub's day, once its fees are in. It keeps only staff still free to work for it (`stillFree`), lets the newest go
 * while today's fees can't pay them, and lets one more go if its recent fees have fallen short of the wages. It pays the
 * rest of its staff from the fees and takes one on from `seekers` (jobless people in its town) if its recent fees and
 * today's can cover one more wage.
 */
export function runShippingHub(
  hub: ShippingHub,
  fees: number,
  stillFree: (personId: string) => boolean,
  seekers: readonly string[],
  day: number,
  roll: () => number,
): HubDay {
  const income = [...hub.income, fees].slice(-SHIPPING_RULES.incomeDays);
  const earning = income.reduce((sum, n) => sum + n, 0) / income.length;
  let staff = hub.staff.filter((w) => stillFree(w.personId));
  const letGo: Worker[] = [];
  const letGoNewest = () => {
    letGo.push(staff[staff.length - 1]);
    staff = staff.slice(0, -1);
  };
  while (staff.length > 0 && fees < hubWages(staff)) letGoNewest();
  if (staff.length > 0 && earning < hubWages(staff)) letGoNewest();
  const wages = hubWages(staff);
  const profit = fees - wages;
  let hired: Worker | null = null;
  const wage = WORK_RULES.minimumWage;
  const withOneMore = wages + wage;
  if (letGo.length === 0 && staff.length < maxStaffOf(hub.kind) && seekers.length > 0 && earning >= withOneMore && fees >= withOneMore) {
    hired = { personId: seekers[Math.min(seekers.length - 1, Math.floor(roll() * seekers.length))], wage, hiredDay: day };
    staff = [...staff, hired];
  }
  return { hub: { ...hub, staff, income }, wages, profit, letGo, hired };
}
