/**
 * The black market (the user's decisions, 2026-12-08; see docs/BLACK_MARKET.md). Smugglers bring illegal goods into a
 * port or railroad and pay the hub 1 coin per item; the hub keeps the fee for its staff and owner. Only people on the
 * allowance can smuggle, and only until they've saved 1000 coins. Buyers are the people whose traits match an item.
 *
 * These are the rules and the catalogue, as pure functions. The world uses them when goods arrive and sell.
 */

import type { PersonState, Traits } from './people';
import { getsAllowance } from './councilSimulation';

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
