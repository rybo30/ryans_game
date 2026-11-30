import {
  applyMarketAction,
  createMartasMarket,
  decideMarketAction,
  restockCost,
  settleWithOwner,
  tradeOneDay,
  type FoodMarketState,
  type MarketActionKind,
} from './foodMarketSimulation';
import {
  collect,
  createTinStreetCrew,
  isCollectionDue,
  watchMarket,
  type GangResponse,
  type GangState,
  type Punishment,
} from './gangSimulation';
import { SeededRandom } from './random';

/** How long one world day lasts in real time while the game is open. */
export const DAY_LENGTH_MS = 2 * 60 * 1000;

/** Only the most recent events are kept, so saves don't grow forever. */
export const MAX_EVENTS = 50;

/**
 * Everything the world simulation owns. Plain JSON-friendly data with no
 * Phaser code, so it can be saved and later run on a server.
 *
 * This is the coordinator: it keeps the clock, the random seed, the people
 * and the event history, and runs each simulation system (the food
 * markets, then the gangs) once per world day.
 */
export interface WorldState {
  /** The current world day, starting at 1. */
  day: number;
  /** How far into the current day the clock is, in real milliseconds. */
  msIntoDay: number;
  /** Seed for the simulation's random choices; changes as they are made. */
  rngSeed: number;
  /** The simulation's view of each NPC, by NPC id. */
  people: Record<string, PersonState>;
  /** Food markets by id. */
  markets: Record<string, FoodMarketState>;
  /** Gangs by id. */
  gangs: Record<string, GangState>;
  /** What has happened, oldest first. */
  events: WorldEvent[];
}

/** What the simulation tracks about one NPC. Will grow as systems need it. */
export interface PersonState {
  /** Personal money, kept apart from any business they run. */
  bank: number;
}

/**
 * Something that happened in the world. Stored as facts rather than text,
 * so the wording can change without touching saves; `describeWorldEvent`
 * turns it into a sentence.
 */
export interface MarketDayEvent {
  type: 'market-day';
  /** The day the trading happened. */
  day: number;
  marketId: string;
  ownerId: string;
  sold: number;
  turnedAway: number;
  /** Coins taken from sales. */
  takings: number;
  /** Whether the market was closed all day because its building is wrecked. */
  closed: boolean;
  /** What the owner decided afterwards. */
  action: MarketActionKind;
  /** Items bought, the new price, or the repair cost, depending on the action. */
  amount: number;
  /** Coins moved into the owner's bank at the end of the day (negative: taken out to cover debt). */
  banked: number;
  /** The market's cash after the day. Below zero means it is in debt. */
  cash: number;
  /** The owner's bank balance after the day. */
  ownerBank: number;
}

/** A gang came to collect protection money from a market's owner. */
export interface ProtectionEvent {
  type: 'protection';
  day: number;
  gangId: string;
  /** The gang's name, for the news. */
  gangName: string;
  marketId: string;
  ownerId: string;
  demand: number;
  /** What the owner and the gang had seen the market earn since the last visit. */
  recentIncome: number;
  paid: boolean;
  /** What the gang did in response. */
  response: GangResponse;
  punishment: Punishment | null;
  /** Items stolen from the shelves. */
  stolen: number;
  nextDemand: number;
}

export type WorldEvent = MarketDayEvent | ProtectionEvent;

export function createWorldState(seed: number): WorldState {
  const market = createMartasMarket();
  const gang = createTinStreetCrew(market.id);
  return {
    day: 1,
    msIntoDay: 0,
    rngSeed: seed >>> 0,
    people: { [market.ownerId]: { bank: 0 } },
    markets: { [market.id]: market },
    gangs: { [gang.id]: gang },
    events: [],
  };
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
 * Finishes the current day: every food market trades, its owner decides
 * what to do next and settles up with their bank account. Then each gang
 * notes what its target markets earned and, if a collection is due, comes
 * to collect. The day counter then moves on.
 */
export function endDay(world: WorldState): { world: WorldState; events: WorldEvent[] } {
  const random = new SeededRandom(world.rngSeed);
  const roll = () => random.next();
  const markets: Record<string, FoodMarketState> = {};
  const people: Record<string, PersonState> = { ...world.people };
  const gangs: Record<string, GangState> = { ...world.gangs };
  const events: WorldEvent[] = [];

  // Everything is visited in sorted id order, so the order of random rolls
  // never depends on object key order.
  for (const id of Object.keys(world.markets).sort()) {
    const traded = tradeOneDay(world.markets[id], roll);
    const owner = people[traded.market.ownerId] ?? { bank: 0 };
    const action = decideMarketAction(traded.market, traded.sales, roll, owner.bank);
    const acted = applyMarketAction(traded.market, action);
    const settled = settleWithOwner(acted, owner.bank);
    markets[id] = settled.market;
    people[acted.ownerId] = { ...owner, bank: settled.ownerBank };
    events.push({
      type: 'market-day',
      day: world.day,
      marketId: id,
      ownerId: acted.ownerId,
      sold: traded.sales.sold,
      turnedAway: traded.sales.turnedAway,
      takings: traded.sales.takings,
      closed: world.markets[id].wrecked,
      action: action.kind,
      amount: action.amount,
      banked: settled.transfer,
      cash: settled.market.cash,
      ownerBank: settled.ownerBank,
    });
    // The day's profit: sales, less what those goods cost, less rent.
    const dayIncome = traded.sales.takings - restockCost(traded.market, traded.sales.sold) - traded.market.rent;
    for (const gangId of Object.keys(gangs)) gangs[gangId] = watchMarket(gangs[gangId], id, dayIncome);
  }

  for (const gangId of Object.keys(gangs).sort()) {
    for (const marketId of Object.keys(gangs[gangId].rackets).sort()) {
      const market = markets[marketId];
      if (!market || !isCollectionDue(gangs[gangId].rackets[marketId], market, world.day)) continue;
      const owner = people[market.ownerId] ?? { bank: 0 };
      const result = collect(gangs[gangId], market, owner.bank, world.day, roll);
      gangs[gangId] = result.gang;
      markets[marketId] = result.market;
      people[market.ownerId] = { ...owner, bank: result.ownerBank };
      const c = result.collection;
      events.push({
        type: 'protection',
        day: world.day,
        gangId,
        gangName: result.gang.name,
        marketId,
        ownerId: market.ownerId,
        demand: c.demand,
        recentIncome: c.recentIncome,
        paid: c.outcome === 'pay',
        response: c.response,
        punishment: c.punishment,
        stolen: c.stolen,
        nextDemand: c.nextDemand,
      });
    }
  }

  return {
    world: {
      ...world,
      day: world.day + 1,
      rngSeed: random.seed,
      people,
      markets,
      gangs,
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

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/** A one-line summary of an event, e.g. for the town news panel. */
export function describeWorldEvent(event: WorldEvent, nameOf: (npcId: string) => string): string {
  return event.type === 'market-day' ? describeMarketDay(event, nameOf) : describeProtection(event, nameOf);
}

/** e.g. "Marta's shop: Sold out, turned away 3 customers. Price raised to 9 coins. Banked 20 coins." */
function describeMarketDay(event: MarketDayEvent, nameOf: (npcId: string) => string): string {
  const sales = event.closed
    ? 'Closed: the building is wrecked.'
    : event.turnedAway > 0
      ? `Sold out, turned away ${event.turnedAway} ${event.turnedAway === 1 ? 'customer' : 'customers'}.`
      : event.sold === 0
        ? 'Nobody bought anything.'
        : `Sold ${items(event.sold)}.`;
  const decision: Record<MarketActionKind, string> = {
    restock: `Restocked with ${items(event.amount)}.`,
    'lower-price': `Price lowered to ${coins(event.amount)}.`,
    'raise-price': `Price raised to ${coins(event.amount)}.`,
    repair: `Repaired the building for ${coins(event.amount)}.`,
    'carry-on': event.closed ? "Can't afford repairs." : 'No changes.',
  };
  const money =
    event.banked > 0
      ? ` Banked ${coins(event.banked)}.`
      : event.banked < 0
        ? ` Took ${coins(-event.banked)} from savings to cover debts.`
        : '';
  const debt = event.cash < 0 ? ` Now ${coins(-event.cash)} in debt.` : '';
  return `${nameOf(event.ownerId)}'s shop: ${sales} ${decision[event.action]}${money}${debt}`;
}

/** e.g. "The Tin Street Crew demanded 50 coins from Marta. Marta paid. They'll want 60 next time." */
function describeProtection(event: ProtectionEvent, nameOf: (npcId: string) => string): string {
  const who = nameOf(event.ownerId);
  const gang = event.gangName[0].toUpperCase() + event.gangName.slice(1);
  const start = `${gang} demanded ${coins(event.demand)} from ${who}.`;
  if (event.paid) {
    const next = event.response === 'raise' ? ` They'll want ${coins(event.nextDemand)} next time.` : '';
    return `${start} ${who} paid.${next}`;
  }
  const consequence =
    event.punishment === 'wrecked'
      ? 'They wrecked the shop.'
      : event.punishment
        ? `They stole ${items(event.stolen)} from the shelves.`
        : event.response === 'lower'
          ? `They backed down to ${coins(event.nextDemand)}.`
          : 'They left, for now.';
  return `${start} ${who} refused. ${consequence}`;
}
