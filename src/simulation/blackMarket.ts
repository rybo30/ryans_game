/**
 * The black market (the user's decisions, 2026-12-08; see docs/BLACK_MARKET.md). Smugglers bring illegal goods into a
 * port or railroad and pay the hub 1 coin per item; the hub keeps the fee for its staff and owner. Only people on the
 * allowance can smuggle, and only until they've saved 1000 coins. Buyers are the people whose traits match an item.
 *
 * These are the rules and the catalogue, as pure functions. The world uses them when goods arrive and sell.
 */

import { isPlayer, type PersonState, type Traits } from './people';
import { creditCollectors, type GangState } from './gangSimulation';
import { sentence } from './justiceSimulation';
import { bestProtector, honestyOf, minderOf, protectionPercent, riskOfRun, robChance, SMUGGLING_RULES, wantsProtection, type SmugglingTrouble } from './smugglerProtection';
import { allowanceLine, getsAllowance } from './councilSimulation';
import { hubFor, type ShippingHub } from './shippingSimulation';
import type { FoodMarketState } from './foodMarketSimulation';

export const BLACK_MARKET_RULES = {
  /** Per item imported: coins to the hub, which pays its staff. */
  importToHub: 2,
  /** Per item imported: coins to the hub's owner (or the council, if the owner has left). */
  importToOwner: 1,
  /** A creature store pays a smuggler this percent of the item's price when it restocks. */
  storeBuyPercent: 50,
  /** A town's creature stores restock an item when they hold fewer than this many between them (each store its share, rounded up). */
  storeStockTarget: 3,
  /** The chance a smuggler brings goods in on a given day. */
  smugglingChance: 0.05,
  /** The most items one smuggler brings in at once. */
  maxImport: 3,
  /** The chance a matching buyer in town visits a store with the item on a given day. */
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

/** A creature store's goods, by item id. Missing means none. */
export type Goods = Partial<Record<string, number>>;

/** One buyer's purchase from a creature store in a day. */
export interface BlackMarketSale {
  storeId: string;
  /** The store's owner, who takes the takings. */
  ownerId: string;
  buyerId: string;
  itemId: string;
  price: number;
  quantity: number;
}

export interface BlackMarketInput {
  people: Readonly<Record<string, PersonState>>;
  /** The open creature stores that can sell goods, by id. */
  stores: Readonly<Record<string, FoodMarketState>>;
  /** The town each store is in, by store id. */
  storeTown: Readonly<Record<string, string>>;
  hubs: readonly ShippingHub[];
  towns: readonly string[];
  /** Each person's savings (their own bank and any they keep in the bank). */
  savingsOf: (personId: string) => number;
  roll: () => number;
  /** The day, and the gangs and officers of each town, who take an interest in smugglers. Missing: nobody does. */
  day?: number;
  gangs?: Readonly<Record<string, GangState>>;
  gangsIn?: (townId: string) => readonly string[];
  officersIn?: (townId: string) => readonly string[];
}

export interface BlackMarketDay {
  people: Record<string, PersonState>;
  /** The stores, with their goods updated. */
  stores: Record<string, FoodMarketState>;
  /** Coins each hub takes for its staff today, by hub id (2 per item imported). */
  hubFees: Record<string, number>;
  /** Coins each hub's owner takes today, by hub id (1 per item imported). */
  ownerFees: Record<string, number>;
  /** What each store took from buyers today, by store id. */
  storeTakings: Record<string, number>;
  /** What each store paid smugglers for goods today, by store id. */
  storeCosts: Record<string, number>;
  sales: BlackMarketSale[];
  /** The gangs, with their fees, bribes and clients. */
  gangs: Record<string, GangState>;
  /** Fines for each town's council. */
  fines: Record<string, number>;
  /** The runs that were searched or hijacked. */
  trouble: SmugglingTrouble[];
}

/**
 * One day of the black market (the user's decisions, 2026-12-08):
 *
 * 1. **Imports.** A smuggler on the allowance may bring 1 to 3 goods in through the nearest hub, paying 3 coins an item:
 *    2 to the hub (for its staff) and 1 to the hub's owner. The goods are kept in the smuggler's inventory.
 * 2. **Restocking.** A creature store in the smuggler's town that holds fewer than its share of `storeStockTarget` of an item buys
 *    from a smuggler holding it, at `storeBuyPercent` of the price. Smugglers keep the rest until a store wants them.
 * 3. **Buying.** Each matching buyer in the store's town may visit it. A visit takes more the more the buyer has saved
 *    (up to `maxBuyerQuantity`), at the item's full price, and the takings go to the store.
 *
 * On the way in, a run may be searched by the police or hijacked by a gang, unless a gang protects it for a cut of what it
 * sells for (see smugglerProtection.ts). The player is left out of all of it: nobody spends their coins or sells their
 * goods for them.
 *
 * Coins only move between people, stores and hubs, so none are made or lost. `roll` works like Math.random.
 */
export function runBlackMarket(input: BlackMarketInput): BlackMarketDay {
  const { people, storeTown, hubs, towns, savingsOf, roll } = input;
  const out: Record<string, PersonState> = { ...people };
  const stores: Record<string, FoodMarketState> = { ...input.stores };
  const hubFees: Record<string, number> = {};
  const ownerFees: Record<string, number> = {};
  const storeTakings: Record<string, number> = {};
  const storeCosts: Record<string, number> = {};
  const sales: BlackMarketSale[] = [];
  const ids = Object.keys(people).filter((id) => !isPlayer(id)).sort();
  const gangs: Record<string, GangState> = { ...input.gangs };
  const fines: Record<string, number> = {};
  const trouble: SmugglingTrouble[] = [];
  const day = input.day ?? 0;
  const gangsIn = (townId: string) => (input.gangsIn?.(townId) ?? []).filter((g) => gangs[g] && gangs[g].memberIds.length > 0);
  const officersIn = (townId: string) => (input.officersIn?.(townId) ?? []).filter((o) => out[o]);
  const pickOf = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(roll() * list.length))];
  /** The gang a smuggler is with, as a member (who pays nothing) or a client. */
  const protectorOf = (id: string): GangState | null => Object.values(gangs).find((g) => g.memberIds.includes(id) || g.clients?.[id] !== undefined) ?? null;
  const dropClient = (gangId: string, id: string) => {
    const { [id]: _gone, ...left } = gangs[gangId].clients ?? {};
    const { clients: _before, ...gang } = gangs[gangId];
    gangs[gangId] = { ...gang, ...(Object.keys(left).length > 0 ? { clients: left } : {}) };
  };
  const storeIds = Object.keys(stores).sort();
  const perItem = BLACK_MARKET_RULES.importToHub + BLACK_MARKET_RULES.importToOwner;

  // Each town's allowance line, from its own savings (as the council works it out).
  const savingsByTown = new Map<string, number[]>();
  for (const id of ids) {
    const list = savingsByTown.get(people[id].townId) ?? [];
    list.push(savingsOf(id));
    savingsByTown.set(people[id].townId, list);
  }
  const lineOf = (townId: string) => allowanceLine(savingsByTown.get(townId) ?? []);
  const addGoods = (goods: Goods | undefined, itemId: string, change: number): Goods => {
    const count = (goods?.[itemId] ?? 0) + change;
    const next: Goods = { ...goods };
    if (count === 0) delete next[itemId];
    else next[itemId] = count;
    return next;
  };

  /** How many of an item a store keeps: its share of what its town's stores keep between them. */
  const shelfTarget = (storeId: string) => Math.ceil(BLACK_MARKET_RULES.storeStockTarget / Object.keys(stores).filter((s) => storeTown[s] === storeTown[storeId]).length);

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
    // Import only what the town is short of: the shelves below target, less what its smugglers already hold.
    const shortOnShelves = Object.keys(stores).filter((s) => storeTown[s] === p.townId).reduce((sum, s) => sum + Math.max(0, shelfTarget(s) - (stores[s].goods?.[item.id] ?? 0)), 0);
    const heldInTown = ids.filter((h) => out[h].townId === p.townId).reduce((sum, h) => sum + (out[h].goods?.[item.id] ?? 0), 0);
    const room = shortOnShelves - heldInTown;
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
      const value = (count * item.price * BLACK_MARKET_RULES.storeBuyPercent) / 100;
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
      out[thief] = { ...out[thief], goods: addGoods(out[thief].goods, item.id, count) };
      gangs[robber.id] = creditCollectors(gangs[robber.id], [thief], day);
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

  // 2. Restocking: each store buys up to its target from a smuggler in its town who holds the goods.
  for (const storeId of storeIds) {
    const town = storeTown[storeId];
    for (const item of BLACK_MARKET_ITEMS) {
      const store = stores[storeId];
      const need = shelfTarget(storeId) - (store.goods?.[item.id] ?? 0);
      if (need <= 0) continue;
      const seller = ids.find((id) => out[id].townId === town && (out[id].goods?.[item.id] ?? 0) > 0);
      if (!seller) continue;
      const quantity = Math.min(need, out[seller].goods![item.id]!);
      const price = Math.floor((item.price * BLACK_MARKET_RULES.storeBuyPercent) / 100);
      const paid = quantity * price;
      // A protected smuggler's gang takes its cut, and one of its members has earned their keep.
      const protector = out[seller].role === 'gang-member' ? null : protectorOf(seller);
      const fee = protector ? Math.floor((paid * protectionPercent(protector)) / 100) : 0;
      if (protector && fee > 0) {
        const minder = minderOf(protector, out);
        const credited = creditCollectors(gangs[protector.id], minder ? [minder] : [], day);
        gangs[protector.id] = { ...credited, bank: credited.bank + fee, clients: { ...credited.clients, [seller]: (credited.clients?.[seller] ?? 0) + fee } };
      }
      out[seller] = { ...out[seller], bank: out[seller].bank + paid - fee, goods: addGoods(out[seller].goods, item.id, -quantity) };
      stores[storeId] = { ...store, goods: addGoods(store.goods, item.id, quantity) };
      storeCosts[storeId] = (storeCosts[storeId] ?? 0) + paid;
    }
  }

  // 3. Buying: matching buyers in the store's town take goods off its shelves, more the richer they are.
  for (const storeId of storeIds) {
    const town = storeTown[storeId];
    for (const item of BLACK_MARKET_ITEMS) {
      for (const buyerId of ids) {
        const store = stores[storeId];
        const stock = store.goods?.[item.id] ?? 0;
        if (stock === 0) break;
        const b = out[buyerId];
        if (b.townId !== town || buyerId === store.ownerId || b.jailedUntil !== null || b.bank < item.price) continue;
        if (!matchesBuyers(item, b.traits) || roll() >= BLACK_MARKET_RULES.buyChance) continue;
        const wanted = Math.max(1, Math.floor(b.bank / (item.price * 4)));
        const quantity = Math.min(stock, BLACK_MARKET_RULES.maxBuyerQuantity, wanted, Math.floor(b.bank / item.price));
        const total = quantity * item.price;
        out[buyerId] = { ...b, bank: b.bank - total };
        stores[storeId] = { ...store, goods: addGoods(store.goods, item.id, -quantity) };
        storeTakings[storeId] = (storeTakings[storeId] ?? 0) + total;
        sales.push({ storeId, ownerId: store.ownerId, buyerId, itemId: item.id, price: item.price, quantity });
      }
    }
  }
  return { people: out, stores, hubFees, ownerFees, storeTakings, storeCosts, sales, gangs, fines, trouble };
}
