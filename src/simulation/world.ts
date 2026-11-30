import { SeededRandom } from './random';
import {
  applyShopAction,
  createMartasShop,
  decideShopAction,
  tradeOneDay,
  type ShopActionKind,
  type ShopState,
} from './shop';

/** How long one world day lasts in real time while the game is open. */
export const DAY_LENGTH_MS = 2 * 60 * 1000;

/** Only the most recent events are kept, so saves don't grow forever. */
export const MAX_EVENTS = 50;

/**
 * Everything the world simulation owns. Plain JSON-friendly data with no
 * Phaser code, so it can be saved and later run on a server.
 */
export interface WorldState {
  /** The current world day, starting at 1. */
  day: number;
  /** How far into the current day the clock is, in real milliseconds. */
  msIntoDay: number;
  /** Seed for the simulation's random choices; changes as they are made. */
  rngSeed: number;
  /** Shops by id. */
  shops: Record<string, ShopState>;
  /** What has happened, oldest first. */
  events: WorldEvent[];
}

/**
 * Something that happened in the world. Stored as facts rather than text,
 * so the wording can change without touching saves; `describeWorldEvent`
 * turns it into a sentence.
 */
export interface ShopDayEvent {
  type: 'shop-day';
  /** The day the trading happened. */
  day: number;
  shopId: string;
  ownerId: string;
  sold: number;
  turnedAway: number;
  /** What the owner decided afterwards. */
  action: ShopActionKind;
  /** Items bought, or the new price, depending on the action. */
  amount: number;
  /** The shop's money after the day and the decision. */
  money: number;
}

export type WorldEvent = ShopDayEvent;

export function createWorldState(seed: number): WorldState {
  const shop = createMartasShop();
  return { day: 1, msIntoDay: 0, rngSeed: seed >>> 0, shops: { [shop.id]: shop }, events: [] };
}

/**
 * Lets real time pass. Runs one simulated day for every full day of time
 * that has passed, and returns the new state plus the events those days
 * produced (empty if no day ended).
 */
export function advanceTime(world: WorldState, ms: number): { world: WorldState; events: WorldEvent[] } {
  let next: WorldState = { ...world, msIntoDay: world.msIntoDay + Math.max(0, ms) };
  const events: WorldEvent[] = [];
  while (next.msIntoDay >= DAY_LENGTH_MS) {
    const ended = endDay({ ...next, msIntoDay: next.msIntoDay - DAY_LENGTH_MS });
    next = ended.world;
    events.push(...ended.events);
  }
  return { world: next, events };
}

/**
 * Finishes the current day: every shop trades, and each owner decides what
 * to do next. The day counter then moves on.
 */
export function endDay(world: WorldState): { world: WorldState; events: WorldEvent[] } {
  const random = new SeededRandom(world.rngSeed);
  const roll = () => random.next();
  const shops: Record<string, ShopState> = {};
  const events: WorldEvent[] = [];

  // Sorted so the order of random rolls never depends on object key order.
  for (const id of Object.keys(world.shops).sort()) {
    const traded = tradeOneDay(world.shops[id], roll);
    const action = decideShopAction(traded.shop, traded.sales, roll);
    const shop = applyShopAction(traded.shop, action);
    shops[id] = shop;
    events.push({
      type: 'shop-day',
      day: world.day,
      shopId: id,
      ownerId: shop.ownerId,
      sold: traded.sales.sold,
      turnedAway: traded.sales.turnedAway,
      action: action.kind,
      amount: action.amount,
      money: shop.money,
    });
  }

  return {
    world: {
      ...world,
      day: world.day + 1,
      rngSeed: random.seed,
      shops,
      events: [...world.events, ...events].slice(-MAX_EVENTS),
    },
    events,
  };
}

/** The most recent event involving this NPC, if any. */
export function latestEventFor(world: WorldState, npcId: string): WorldEvent | null {
  for (let i = world.events.length - 1; i >= 0; i--) {
    if (world.events[i].ownerId === npcId) return world.events[i];
  }
  return null;
}

/**
 * A one-line summary of an event, e.g. for the town news panel:
 * "Marta's shop: Sold out, turned away 3 customers. Price raised to 6 coins."
 */
export function describeWorldEvent(event: WorldEvent, nameOf: (npcId: string) => string): string {
  const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;
  const sales =
    event.turnedAway > 0
      ? `Sold out, turned away ${event.turnedAway} ${event.turnedAway === 1 ? 'customer' : 'customers'}.`
      : event.sold === 0
        ? 'Nobody bought anything.'
        : `Sold ${items(event.sold)}.`;
  const decision: Record<ShopActionKind, string> = {
    restock: `Restocked with ${items(event.amount)}.`,
    'lower-price': `Price lowered to ${event.amount} coins.`,
    'raise-price': `Price raised to ${event.amount} coins.`,
    'carry-on': 'No changes.',
  };
  const debt = event.money < 0 ? ` Now ${-event.money} coins in debt.` : '';
  return `${nameOf(event.ownerId)}'s shop: ${sales} ${decision[event.action]}${debt}`;
}
