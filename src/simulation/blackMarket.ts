/**
 * The black market (the user's decisions, 2026-12-08; see docs/BLACK_MARKET.md). Smugglers bring illegal goods into a
 * port or railroad and pay the hub 1 coin per item; the hub keeps the fee for its staff and owner. Only people on the
 * allowance can smuggle, and only until they've saved 1000 coins. Buyers are the people whose traits match an item.
 *
 * These are the rules and the catalogue, as pure functions. The world uses them when goods arrive and sell.
 */

import type { PersonState, Traits } from './people';
import { allowanceLine, getsAllowance } from './councilSimulation';
import { hubFor, type ShippingHub } from './shippingSimulation';

export const BLACK_MARKET_RULES = {
  /** The fee the hub takes per item smuggled in, in coins. */
  smuggleFeePerItem: 1,
  /** Once someone has saved this much, they stop smuggling for good. */
  smugglerExitSavings: 1000,
  /** Using a black-market item on a creature kills it this often, in percent (the user: leave 33 for now). */
  creatureDeathPercent: 33,
  /** A trait at or above this counts as "high", at or below `lowTrait` as "low" (traits run from 0 to 1). */
  highTrait: 0.7,
  lowTrait: 0.3,
} as const;

export type TraitName = keyof Traits;

/** What a buyer must be like. Every requirement must hold (a mix). Empty means anyone buys it. */
export type BuyerRequirement = { trait: TraitName; level: 'high' | 'low' };

export interface BlackMarketItem {
  id: string;
  name: string;
  /** The sale price, in coins (10 to 250). */
  price: number;
  buyers: BuyerRequirement[];
  /** The creature effect, as the user wrote it. Built into the battle and creature rules in later steps. */
  effect: string;
  /** The weakness it leaves, or null. */
  weakness: string | null;
}

const HIGH = (trait: TraitName): BuyerRequirement => ({ trait, level: 'high' });
const LOW = (trait: TraitName): BuyerRequirement => ({ trait, level: 'low' });

/** The user's list. "Recklessness" in the user's notes is the game's nerve trait. */
export const BLACK_MARKET_ITEMS: readonly BlackMarketItem[] = [
  { id: 'glow-serum', name: 'Glow Serum', price: 80, buyers: [HIGH('nerve'), HIGH('ambition')], effect: '+0 levels, +5 health', weakness: 'Crumble Strike (kills under level 10)' },
  { id: 'poppys-secret-juice', name: "Poppy's Secret Juice", price: 150, buyers: [HIGH('ambition')], effect: '+1 level (other stats rise as usual with a level)', weakness: null },
  { id: 'rambo-rage-cookie', name: 'Rambo Rage Cookie', price: 250, buyers: [HIGH('ambition')], effect: '+10 attack', weakness: null },
  { id: 'assorted-pills-and-powders', name: 'Assorted Pills and Powders', price: 100, buyers: [HIGH('nerve')], effect: 'Two turns in a row in the next battle', weakness: 'Needs vet treatment before the next battle, even if it wins' },
  { id: 'burning-bush', name: 'Burning Bush', price: 35, buyers: [HIGH('nerve')], effect: 'Cannot miss its attack moves', weakness: 'Cannot fight the next battle' },
  { id: 'nuclear-material', name: 'Nuclear Material', price: 250, buyers: [], effect: 'Learns Baby Nuke, even if not a fire type', weakness: 'Must unlearn one move to make room for Baby Nuke' },
  { id: 'grippy-socks', name: 'Grippy Socks', price: 125, buyers: [LOW('nerve')], effect: 'Super effective in its next fight, whatever the opponent', weakness: "The opponent cannot miss any attacks in that battle" },
  { id: 'easy-street', name: 'Easy Street', price: 10, buyers: [], effect: 'Learns one move of choice (not one that works outside battle)', weakness: 'Loses 50% of its health' },
  { id: 'buss-it-dern', name: 'Buss it Dern', price: 200, buyers: [], effect: '+5 attack, +1 level, -3 health', weakness: 'Weak to every Earth creature, permanently' },
];

export function blackMarketItem(id: string): BlackMarketItem {
  const item = BLACK_MARKET_ITEMS.find((i) => i.id === id);
  if (!item) throw new Error(`Unknown black-market item: ${id}`);
  return item;
}

/** Whether someone's traits match what a buyer of this item must be like. Anyone (an empty list) matches everyone. */
export function matchesBuyers(item: BlackMarketItem, traits: Traits): boolean {
  return item.buyers.every((req) => (req.level === 'high' ? traits[req.trait] >= BLACK_MARKET_RULES.highTrait : traits[req.trait] <= BLACK_MARKET_RULES.lowTrait));
}

/** Whether someone may smuggle: on the allowance, and not yet saved past the exit line. */
export function canSmuggle(person: PersonState, allowanceLine: number): boolean {
  return getsAllowance(person, allowanceLine) && person.bank < BLACK_MARKET_RULES.smugglerExitSavings;
}

/** The fee a hub takes for bringing `count` items in, in coins. */
export function smuggleFee(count: number): number {
  return Math.max(0, Math.floor(count)) * BLACK_MARKET_RULES.smuggleFeePerItem;
}

/** The chance a smuggler brings goods in on a given day. */
export const SMUGGLING_CHANCE = 0.01;
/** The most items one smuggler brings in at once. */
export const MAX_IMPORT = 3;
/** The chance a matching buyer in the town buys a given item that day. */
export const BUY_CHANCE = 0.5;

/** One smuggler's deal in a day: the goods brought in, the fee paid, and who bought them at what price. */
export interface SmugglingSale {
  smugglerId: string;
  itemId: string;
  /** The price each buyer paid. */
  price: number;
  buyerIds: string[];
  hubId: string;
  /** The fee the smuggler paid the hub for bringing the goods in. */
  fee: number;
}

export interface SmugglingDay {
  /** Everyone's accounts after the day's smuggling and sales. */
  people: Record<string, PersonState>;
  /** The fees each hub took today, by hub id. */
  fees: Record<string, number>;
  sales: SmugglingSale[];
}

/**
 * One day of smuggling. Each smuggler who may smuggle (see canSmuggle) may bring in a few goods through the hub nearest
 * their town, paying the fee to the hub. Then matching buyers in the same town each may buy one of them, paying the
 * smuggler. Goods nobody buys are lost. Money only moves between people and hubs, so nothing is made or lost.
 *
 * `savingsOf` gives each person's savings (their own bank and any they keep in the bank). `roll` works like Math.random.
 */
export function runSmuggling(
  people: Readonly<Record<string, PersonState>>,
  hubs: readonly ShippingHub[],
  towns: readonly string[],
  savingsOf: (personId: string) => number,
  roll: () => number,
): SmugglingDay {
  const out: Record<string, PersonState> = { ...people };
  const fees: Record<string, number> = {};
  const sales: SmugglingSale[] = [];
  const ids = Object.keys(people).sort();

  // Each town's allowance line, from its own savings (as the council works it out).
  const savingsByTown = new Map<string, number[]>();
  for (const id of ids) {
    const list = savingsByTown.get(people[id].townId) ?? [];
    list.push(savingsOf(id));
    savingsByTown.set(people[id].townId, list);
  }
  const lineOf = (townId: string) => allowanceLine(savingsByTown.get(townId) ?? []);

  for (const id of ids) {
    const p = people[id];
    if (!canSmuggle({ ...p, bank: savingsOf(id) }, lineOf(p.townId))) continue;
    if (roll() >= SMUGGLING_CHANCE) continue;
    const hub = hubFor(p.townId, hubs, towns);
    if (!hub) continue;
    const item = BLACK_MARKET_ITEMS[Math.min(Math.floor(roll() * BLACK_MARKET_ITEMS.length), BLACK_MARKET_ITEMS.length - 1)];
    const count = 1 + Math.min(MAX_IMPORT - 1, Math.floor(roll() * MAX_IMPORT));
    const fee = smuggleFee(count);
    if (out[id].bank < fee) continue; // Can't pay the hub: nothing comes in.
    out[id] = { ...out[id], bank: out[id].bank - fee };
    fees[hub.id] = (fees[hub.id] ?? 0) + fee;

    const buyerIds: string[] = [];
    for (const buyerId of ids) {
      if (buyerIds.length === count) break;
      const b = out[buyerId];
      if (buyerId === id || b.townId !== p.townId || b.jailedUntil !== null || b.bank < item.price) continue;
      if (!matchesBuyers(item, b.traits) || roll() >= BUY_CHANCE) continue;
      out[buyerId] = { ...b, bank: b.bank - item.price };
      out[id] = { ...out[id], bank: out[id].bank + item.price };
      buyerIds.push(buyerId);
    }
    if (buyerIds.length > 0) sales.push({ smugglerId: id, itemId: item.id, price: item.price, buyerIds, hubId: hub.id, fee });
  }
  return { people: out, fees, sales };
}
