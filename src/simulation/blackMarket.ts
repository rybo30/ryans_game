/**
 * The black market (docs/BLACK_MARKET.md). It's a supply chain like the honest ones (chainEngine.ts), with two links:
 * smugglers bring goods in through a port or railroad and sell them to gangs, and gangs sell them to people (the user,
 * 2026-12-31; creature stores sold them before). Every coin a customer pays is split: `smugglerSharePercent` to whoever
 * smuggled it, the rest to the gang.
 *
 * Each gang keeps a stash any of its members can sell from, and buys more when it runs low. People buy from a gang that works
 * their town, the one with the most turf there most often, so a town full of customers is turf worth fighting over.
 *
 * These are the rules and the catalogue, as pure functions. Only people on the allowance can smuggle, and only until they've
 * saved 1000 coins. Buyers are the people whose traits match an item.
 */

import { tenTimes } from '../config/realAmerica';
import { isJailed } from './justiceSimulation';
import { isPlayer, type PersonState, type Traits } from './people';
import { creditCollectors, type GangState } from './gangSimulation';
import { sentence } from './justiceSimulation';
import { bestProtector, honestyOf, minderOf, protectionPercent, riskOfRun, robChance, SMUGGLING_RULES, wantsProtection, type SmugglingTrouble } from './smugglerProtection';
import { allowanceLine, getsAllowance } from './councilSimulation';
import { hubFor, type ShippingHub } from './shippingSimulation';

export const BLACK_MARKET_RULES = {
  /** Per item imported: coins to the hub, which pays its staff. */
  importToHub: 2,
  /** Per item imported: coins to the hub's owner (or the council, if the owner has left). */
  importToOwner: 1,
  /** A gang pays a smuggler this percent of an item's price; the rest is the gang's when it sells. */
  smugglerSharePercent: 70,
  /** A town's gangs keep this many of each item between them, for each town they work (each its share, rounded up). */
  stashPerTown: 3,
  /** A gang buys more of an item once it's down to this share of what it likes to keep, in percent. */
  stashLowPercent: 34,
  /** The most items one member can shift in a day. */
  itemsPerSeller: 5,
  /** How fast what a gang is known to sell in a town follows what it sold today, in percent. */
  tradeMemoryPercent: 10,
  /** The chance a smuggler brings goods in on a given day. */
  smugglingChance: 0.05,
  /** The most items one smuggler brings in at once. */
  maxImport: 3,
  /** The chance a matching buyer in town goes looking for the item on a given day. */
  buyChance: 0.5,
  /** The most of one item a buyer takes in one visit. */
  maxBuyerQuantity: 5,
  /** Once someone has saved this much, they stop smuggling for good. */
  smugglerExitSavings: 1000,
  /** Using a black-market item on a creature kills it this often, in percent (the user: leave 33 for now). */
  creatureDeathPercent: 33,
  /** A trait at or above this counts as "high", at or below `lowTrait` as "low" (traits run from 0 to 1). */
  highTrait: 0.7,
  lowTrait: 0.3,
} as const;

// (Ten times as much in Real America.)
tenTimes(BLACK_MARKET_RULES, 'smugglerExitSavings');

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

for (const item of BLACK_MARKET_ITEMS) tenTimes(item, 'price');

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

/** Goods, by item id. Missing means none. */
export type Goods = Partial<Record<string, number>>;

/** One customer's purchase from a gang in a day. */
export interface BlackMarketSale {
  gangId: string;
  /** The member who sold it. */
  sellerId: string;
  townId: string;
  buyerId: string;
  itemId: string;
  price: number;
  quantity: number;
}

export interface BlackMarketInput {
  people: Readonly<Record<string, PersonState>>;
  hubs: readonly ShippingHub[];
  towns: readonly string[];
  /** Each person's savings (their own bank and any they keep in the bank). */
  savingsOf: (personId: string) => number;
  roll: () => number;
  /** The day, the gangs working each town and the officers in it. With no gang in town, nobody buys from smugglers there. */
  day?: number;
  gangs?: Readonly<Record<string, GangState>>;
  gangsIn?: (townId: string) => readonly string[];
  /** How many businesses pay a gang in a town: the more turf, the more of the town's customers are theirs. Missing: none. */
  turfIn?: (gangId: string, townId: string) => number;
  officersIn?: (townId: string) => readonly string[];
}

export interface BlackMarketDay {
  people: Record<string, PersonState>;
  /** Coins each hub takes for its staff today, by hub id (2 per item imported). */
  hubFees: Record<string, number>;
  /** Coins each hub's owner takes today, by hub id (1 per item imported). */
  ownerFees: Record<string, number>;
  sales: BlackMarketSale[];
  /** The gangs, with their stashes, sales, fees, bribes and clients. */
  gangs: Record<string, GangState>;
  /** Fines for each town's council. */
  fines: Record<string, number>;
  /** The runs that were searched or hijacked. */
  trouble: SmugglingTrouble[];
}

/** How many of an item a gang likes to keep: its share of `stashPerTown` in every town it works. `gangsIn` gives the gangs working each. */
export function stashTarget(gangId: string, towns: readonly string[], gangsIn: (townId: string) => readonly string[]): number {
  return towns.reduce((sum, t) => sum + (gangsIn(t).includes(gangId) ? Math.ceil(BLACK_MARKET_RULES.stashPerTown / gangsIn(t).length) : 0), 0);
}

/** How many of an item a gang wants to buy in: none until it's running low, then back up to what it likes to keep. */
export function stashNeeds(held: number, target: number): number {
  return held <= Math.floor((target * BLACK_MARKET_RULES.stashLowPercent) / 100) ? target - held : 0;
}

/** Goods with this many more (or fewer) of one item. */
export function addGoods(goods: Goods | undefined, itemId: string, change: number): Goods {
  const count = (goods?.[itemId] ?? 0) + change;
  const next: Goods = { ...goods };
  if (count === 0) delete next[itemId];
  else next[itemId] = count;
  return next;
}

/**
 * One day of the black market:
 *
 * 1. **Imports.** A smuggler on the allowance may bring 1 to 3 goods in through the nearest hub, paying 3 coins an item:
 *    2 to the hub (for its staff) and 1 to the hub's owner. They only bring what the gangs working their town are short of.
 * 2. **Selling.** Each customer whose traits match an item may go looking for it, and takes more the more they have saved (up
 *    to `maxBuyerQuantity`). Any member at large sells from the gang's stash, and has brought money in by it.
 * 3. **Restocking.** A gang running low on an item buys from a smuggler in a town it works, out of its kitty.
 *
 * On the way in, a run may be searched by the police or hijacked by a gang, unless a gang protects it for a cut of what it
 * sells for (see smugglerProtection.ts). The player is left out of all of it: nobody spends their coins or sells their
 * goods for them.
 *
 * Coins only move between people, gangs and hubs, so none are made or lost. `roll` works like Math.random.
 */
export function runBlackMarket(input: BlackMarketInput): BlackMarketDay {
  const { people, hubs, towns, savingsOf, roll } = input;
  const out: Record<string, PersonState> = { ...people };
  const hubFees: Record<string, number> = {};
  const ownerFees: Record<string, number> = {};
  const sales: BlackMarketSale[] = [];
  const ids = Object.keys(people).filter((id) => !isPlayer(id)).sort();
  const gangs: Record<string, GangState> = { ...input.gangs };
  const fines: Record<string, number> = {};
  const trouble: SmugglingTrouble[] = [];
  const day = input.day ?? 0;
  const workedBy = new Map<string, string[]>(towns.map((t) => [t, (input.gangsIn?.(t) ?? []).filter((g) => gangs[g] && gangs[g].memberIds.length > 0)]));
  const gangsIn = (townId: string) => workedBy.get(townId) ?? [];
  const targets = new Map<string, number>();
  const targetOf = (gangId: string): number => {
    if (!targets.has(gangId)) targets.set(gangId, stashTarget(gangId, towns, gangsIn));
    return targets.get(gangId)!;
  };
  const needs = (gangId: string, itemId: string) => stashNeeds(gangs[gangId].stash?.[itemId] ?? 0, targetOf(gangId));
  const officersIn = (townId: string) => (input.officersIn?.(townId) ?? []).filter((o) => out[o]);
  const pickOf = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(roll() * list.length))];
  /** The gang a smuggler is with, as a member (who pays nothing) or a client. */
  const protectorOf = (id: string): GangState | null => Object.values(gangs).find((g) => g.memberIds.includes(id) || g.clients?.[id] !== undefined) ?? null;
  const dropClient = (gangId: string, id: string) => {
    const { [id]: _gone, ...left } = gangs[gangId].clients ?? {};
    const { clients: _before, ...gang } = gangs[gangId];
    gangs[gangId] = { ...gang, ...(Object.keys(left).length > 0 ? { clients: left } : {}) };
  };
  const perItem = BLACK_MARKET_RULES.importToHub + BLACK_MARKET_RULES.importToOwner;

  // Each town's allowance line, from its own savings (as the council works it out).
  const savingsByTown = new Map<string, number[]>();
  for (const id of ids) {
    const list = savingsByTown.get(people[id].townId) ?? [];
    list.push(savingsOf(id));
    savingsByTown.set(people[id].townId, list);
  }
  const lineOf = (townId: string) => allowanceLine(savingsByTown.get(townId) ?? []);
  // Protection ends for anyone who has moved away, joined a gang, or given up smuggling with nothing left to sell.
  for (const gangId of Object.keys(gangs).sort()) {
    for (const id of Object.keys(gangs[gangId].clients ?? {})) {
      const p = out[id];
      const still = p && p.role !== 'gang-member' && gangsIn(p.townId).includes(gangId) && (Object.keys(p.goods ?? {}).length > 0 || canSmuggle({ ...p, bank: savingsOf(id) }, lineOf(p.townId)));
      if (!still) dropClient(gangId, id);
    }
  }

  // 1. Imports.
  for (const id of ids) {
    const p = out[id];
    if (!canSmuggle({ ...p, bank: savingsOf(id) }, lineOf(p.townId))) continue;
    if (roll() >= BLACK_MARKET_RULES.smugglingChance) continue;
    const hub = hubFor(p.townId, hubs, towns);
    if (!hub) continue;
    const item = BLACK_MARKET_ITEMS[Math.min(Math.floor(roll() * BLACK_MARKET_ITEMS.length), BLACK_MARKET_ITEMS.length - 1)];
    // Import only what the gangs working the town are short of, less what its smugglers already hold.
    const heldInTown = ids.reduce((sum, h) => sum + (out[h].townId === p.townId ? (out[h].goods?.[item.id] ?? 0) : 0), 0);
    const room = gangsIn(p.townId).reduce((sum, g) => sum + needs(g, item.id), 0) - heldInTown;
    const count = Math.min(room, 1 + Math.min(BLACK_MARKET_RULES.maxImport - 1, Math.floor(roll() * BLACK_MARKET_RULES.maxImport)));
    if (count <= 0) continue;
    const cost = count * perItem;
    if (p.bank < cost) continue; // Can't pay the hub: nothing comes in.
    out[id] = { ...p, bank: p.bank - cost, goods: addGoods(p.goods, item.id, count) };
    hubFees[hub.id] = (hubFees[hub.id] ?? 0) + count * BLACK_MARKET_RULES.importToHub;
    ownerFees[hub.id] = (ownerFees[hub.id] ?? 0) + count * BLACK_MARKET_RULES.importToOwner;

    // Do they want protection for this one?
    const local = gangsIn(p.townId).map((g) => gangs[g]);
    const police = officersIn(p.townId);
    if (p.role !== 'gang-member') {
      const now = protectorOf(id);
      const offer = bestProtector(local);
      const value = (count * item.price * BLACK_MARKET_RULES.smugglerSharePercent) / 100;
      const deal = offer && wantsProtection(out[id], value, riskOfRun(local, police.map((o) => out[o])), protectionPercent(offer)) ? offer : null;
      if (now && now.id !== deal?.id) dropClient(now.id, id);
      if (deal && now?.id !== deal.id) gangs[deal.id] = { ...gangs[deal.id], clients: { ...gangs[deal.id].clients, [id]: 0 } };
    }
    const protector = protectorOf(id);
    const lose = () => (out[id] = { ...out[id], goods: addGoods(out[id].goods, item.id, -count) });
    const run = { smugglerId: id, townId: p.townId, itemId: item.id, quantity: count };

    // A gang hijacks it, unless another protects it.
    const robber = !protector && local.length > 0 ? pickOf(local) : null;
    const thief = robber && roll() < robChance(robber) ? minderOf(robber, out) : null;
    if (robber && thief) {
      lose();
      const richer = creditCollectors(gangs[robber.id], [thief], day);
      gangs[robber.id] = { ...richer, stash: addGoods(richer.stash, item.id, count) };
      trouble.push({ ...run, outcome: 'robbed', gangId: robber.id, coins: 0 });
      continue;
    }
    // The police search it. A protected smuggler's gang pays them off, if its kitty can.
    if (police.length === 0 || roll() * 100 >= SMUGGLING_RULES.searchPercent) continue;
    const officerId = pickOf(police);
    if (officerId === id) continue;
    if (protector && gangs[protector.id].bank >= SMUGGLING_RULES.bribe) {
      gangs[protector.id] = { ...gangs[protector.id], bank: gangs[protector.id].bank - SMUGGLING_RULES.bribe };
      out[officerId] = { ...out[officerId], bank: out[officerId].bank + SMUGGLING_RULES.bribe };
      trouble.push({ ...run, outcome: 'looked-away', officerId, gangId: protector.id, coins: SMUGGLING_RULES.bribe });
    } else if (roll() < honestyOf(out[officerId])) {
      lose();
      const fined = sentence(out[id]);
      out[id] = fined.person;
      fines[p.townId] = (fines[p.townId] ?? 0) + fined.paid;
      trouble.push({ ...run, outcome: 'busted', officerId, coins: fined.paid });
    }
  }

  // 2. Selling: matching customers buy from a gang that works their town, more the richer they are.
  const soldIn: Record<string, Record<string, number>> = {};
  const atLarge = new Map(Object.keys(gangs).map((g) => [g, gangs[g].memberIds.filter((m) => out[m] && !isJailed(out[m])).length]));
  const canShift = new Map([...atLarge].map(([g, members]) => [g, members * BLACK_MARKET_RULES.itemsPerSeller]));
  for (const town of towns) {
    const here = gangsIn(town).filter((g) => (atLarge.get(g) ?? 0) > 0);
    if (here.length === 0) continue;
    const pull = here.map((g) => 1 + (input.turfIn?.(g, town) ?? 0));
    const allPull = pull.reduce((a, b) => a + b, 0);
    /** Who a customer goes to for an item: a gang by its turf, or another that has some if theirs is out. */
    const dealerFor = (itemId: string): string | undefined => {
      const has = (g: string) => (gangs[g].stash?.[itemId] ?? 0) > 0 && (canShift.get(g) ?? 0) > 0;
      if (!here.some(has)) return undefined;
      let at = here.length === 1 ? 0 : roll() * allPull;
      const first = here.find((_, i) => (at -= pull[i]) < 0) ?? here[0];
      return has(first) ? first : here.find(has);
    };
    const customers = ids.filter((id) => out[id].townId === town && out[id].role !== 'gang-member' && !isJailed(out[id]));
    for (const item of BLACK_MARKET_ITEMS) {
      for (const buyerId of customers) {
        const b = out[buyerId];
        if (b.bank < item.price || !matchesBuyers(item, b.traits) || roll() >= BLACK_MARKET_RULES.buyChance) continue;
        const gangId = dealerFor(item.id);
        if (!gangId) break;
        const sellerId = minderOf(gangs[gangId], out)!;
        const wanted = Math.max(1, Math.floor(b.bank / (item.price * 4)));
        const quantity = Math.min(gangs[gangId].stash![item.id]!, canShift.get(gangId)!, BLACK_MARKET_RULES.maxBuyerQuantity, wanted, Math.floor(b.bank / item.price));
        const total = quantity * item.price;
        out[buyerId] = { ...b, bank: b.bank - total };
        const gang = creditCollectors(gangs[gangId], [sellerId], day);
        gangs[gangId] = { ...gang, bank: gang.bank + total, stash: addGoods(gang.stash, item.id, -quantity) };
        canShift.set(gangId, canShift.get(gangId)! - quantity);
        (soldIn[gangId] ??= {})[town] = (soldIn[gangId][town] ?? 0) + total;
        sales.push({ gangId, sellerId, townId: town, buyerId, itemId: item.id, price: item.price, quantity });
      }
    }
  }
  // What each gang is known to sell in each town follows the day's sales.
  for (const gangId of Object.keys(gangs)) {
    const { trade = {}, ...gang } = gangs[gangId];
    const today = soldIn[gangId] ?? {};
    const keep = BLACK_MARKET_RULES.tradeMemoryPercent / 100;
    const next = Object.fromEntries([...new Set([...Object.keys(trade), ...Object.keys(today)])].sort().map((t) => [t, (trade[t] ?? 0) * (1 - keep) + (today[t] ?? 0) * keep] as const).filter(([, n]) => n >= 0.5));
    gangs[gangId] = { ...gang, ...(Object.keys(next).length > 0 ? { trade: next } : {}) };
  }

  // 3. Restocking: each gang buys what it's low on from smugglers in the towns it works, as far as its kitty goes.
  for (const gangId of Object.keys(gangs).sort()) {
    const patch = new Set(towns.filter((t) => gangsIn(t).includes(gangId)));
    if (patch.size === 0) continue;
    for (const item of BLACK_MARKET_ITEMS) {
      const price = Math.floor((item.price * BLACK_MARKET_RULES.smugglerSharePercent) / 100);
      const need = Math.min(needs(gangId, item.id), Math.floor(gangs[gangId].bank / price));
      if (need <= 0) continue;
      const seller = ids.find((id) => patch.has(out[id].townId) && (out[id].goods?.[item.id] ?? 0) > 0);
      if (!seller) continue;
      const quantity = Math.min(need, out[seller].goods![item.id]!);
      const paid = quantity * price;
      gangs[gangId] = { ...gangs[gangId], bank: gangs[gangId].bank - paid, stash: addGoods(gangs[gangId].stash, item.id, quantity) };
      // A protected smuggler's gang takes its cut, and one of its members has earned their keep.
      const protector = out[seller].role === 'gang-member' ? null : protectorOf(seller);
      const fee = protector ? Math.floor((paid * protectionPercent(protector)) / 100) : 0;
      if (protector && fee > 0) {
        const minder = minderOf(protector, out);
        const credited = creditCollectors(gangs[protector.id], minder ? [minder] : [], day);
        gangs[protector.id] = { ...credited, bank: credited.bank + fee, clients: { ...credited.clients, [seller]: (credited.clients?.[seller] ?? 0) + fee } };
      }
      out[seller] = { ...out[seller], bank: out[seller].bank + paid - fee, goods: addGoods(out[seller].goods, item.id, -quantity) };
    }
  }
  return { people: out, hubFees, ownerFees, sales, gangs, fines, trouble };
}
