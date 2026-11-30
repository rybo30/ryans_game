import { describe, expect, it } from 'vitest';
import {
  advanceTime,
  createWorldState,
  DAY_LENGTH_MS,
  describeWorldEvent,
  endDay,
  latestEventFor,
  MAX_EVENTS,
  type MarketDayEvent,
  type ProtectionEvent,
  type WorldState,
} from './world';

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

function marketDays(world: WorldState): MarketDayEvent[] {
  return world.events.filter((e): e is MarketDayEvent => e.type === 'market-day');
}

describe('createWorldState', () => {
  it("starts on day 1 with Marta's market, an empty bank account, and no history", () => {
    const world = createWorldState(1);
    expect(world.day).toBe(1);
    expect(world.markets['marta-shop']).toMatchObject({ ownerId: 'marta' });
    expect(world.people.marta).toEqual({ bank: 0 });
    expect(world.events).toEqual([]);
  });
});

describe('endDay', () => {
  it('moves to the next day and records what the shop did', () => {
    const { world, events } = endDay(createWorldState(1));
    expect(world.day).toBe(2);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'market-day', day: 1, marketId: 'marta-shop', ownerId: 'marta' });
    expect(world.events).toEqual(events);
  });

  it("records the market's cash and the owner's bank balance after the day", () => {
    const { world, events } = endDay(createWorldState(1));
    const event = events[0] as MarketDayEvent;
    expect(event.cash).toBe(world.markets['marta-shop'].cash);
    expect(event.ownerBank).toBe(world.people.marta.bank);
  });

  it("moves profit into Marta's bank account", () => {
    // Two days: before the gang's first visit, so nothing else touches her savings.
    const world = runDays(createWorldState(1), 2);
    const banked = marketDays(world).reduce((sum, e) => sum + e.banked, 0);
    expect(world.people.marta.bank).toBeGreaterThan(0);
    expect(world.people.marta.bank).toBe(banked);
  });

  it('starts with the Tin Street Crew targeting Marta, first visiting on day 3', () => {
    const world = createWorldState(1);
    expect(world.gangs['tin-street-crew'].rackets['marta-shop']).toMatchObject({ demand: 50, nextCollectionDay: 3 });
    const events = runDays(world, 3).events;
    expect(events.filter((e) => e.type === 'protection').map((e) => e.day)).toEqual([3]);
  });

  it("keeps money accounted for: everything the gang took came from Marta", () => {
    const world = runDays(createWorldState(5), 30);
    const protection = world.events.filter((e): e is ProtectionEvent => e.type === 'protection');
    const paid = protection.filter((e) => e.paid).reduce((sum, e) => sum + e.demand, 0);
    expect(world.gangs['tin-street-crew'].bank).toBe(paid);
  });

  it('does not change the state it was given', () => {
    const before = createWorldState(1);
    const copy = structuredClone(before);
    endDay(before);
    expect(before).toEqual(copy);
  });
});

describe('reproducibility', () => {
  it('the same seed always produces the same history', () => {
    const a = runDays(createWorldState(42), 60);
    const b = runDays(createWorldState(42), 60);
    expect(a).toEqual(b);
  });

  it('different seeds lead to different histories', () => {
    const a = runDays(createWorldState(1), 30);
    const b = runDays(createWorldState(2), 30);
    expect(a.events).not.toEqual(b.events);
  });

  it('saving and reloading mid-way does not change what happens next', () => {
    const straight = runDays(createWorldState(7), 20);
    const halfway = JSON.parse(JSON.stringify(runDays(createWorldState(7), 10))) as WorldState;
    expect(runDays(halfway, 10)).toEqual(straight);
  });

  it('time passed in small steps gives the same result as one big step', () => {
    let small = createWorldState(3);
    for (let i = 0; i < 300; i++) small = advanceTime(small, DAY_LENGTH_MS / 100).world;
    const big = advanceTime(createWorldState(3), DAY_LENGTH_MS * 3).world;
    expect(small).toEqual(big);
  });
});

describe('advanceTime', () => {
  it('does nothing visible until a full day has passed', () => {
    const { world, events } = advanceTime(createWorldState(1), DAY_LENGTH_MS - 1);
    expect(world.day).toBe(1);
    expect(world.msIntoDay).toBe(DAY_LENGTH_MS - 1);
    expect(events).toEqual([]);
  });

  it('ends the day once a full day has passed, keeping the leftover time', () => {
    const { world, events } = advanceTime(createWorldState(1), DAY_LENGTH_MS + 500);
    expect(world.day).toBe(2);
    expect(world.msIntoDay).toBe(500);
    expect(events).toHaveLength(1);
  });

  it('can run several days at once', () => {
    const { world, events } = advanceTime(createWorldState(1), DAY_LENGTH_MS * 3);
    expect(world.day).toBe(4);
    expect(events.filter((e) => e.type === 'market-day').map((e) => e.day)).toEqual([1, 2, 3]);
  });

  it('ignores negative time', () => {
    expect(advanceTime(createWorldState(1), -1000).world.msIntoDay).toBe(0);
  });
});

describe('event history', () => {
  it(`keeps only the last ${MAX_EVENTS} events`, () => {
    const world = runDays(createWorldState(1), MAX_EVENTS + 10);
    expect(world.events).toHaveLength(MAX_EVENTS);
    expect(world.events[world.events.length - 1].day).toBe(MAX_EVENTS + 10);
  });

  it('finds the latest event for an NPC', () => {
    const world = runDays(createWorldState(1), 3);
    expect(latestEventFor(world, 'marta')?.day).toBe(3);
    expect(latestEventFor(world, 'nobody')).toBeNull();
  });
});

describe('describeWorldEvent', () => {
  const base: MarketDayEvent = {
    type: 'market-day',
    day: 4,
    marketId: 'marta-shop',
    ownerId: 'marta',
    sold: 7,
    turnedAway: 0,
    takings: 56,
    closed: false,
    action: 'carry-on',
    amount: 0,
    banked: 0,
    cash: 30,
    ownerBank: 100,
  };
  const name = () => 'Marta';

  it('summarises sales and the decision', () => {
    expect(describeWorldEvent(base, name)).toBe("Marta's shop: Sold 7 items. No changes.");
    expect(describeWorldEvent({ ...base, action: 'restock', amount: 12 }, name)).toBe(
      "Marta's shop: Sold 7 items. Restocked with 12 items.",
    );
  });

  it('explains selling out and price rises', () => {
    expect(describeWorldEvent({ ...base, sold: 3, turnedAway: 1, action: 'raise-price', amount: 6 }, name)).toBe(
      "Marta's shop: Sold out, turned away 1 customer. Price raised to 6 coins.",
    );
  });

  it('mentions money going into or out of the bank', () => {
    expect(describeWorldEvent({ ...base, banked: 25 }, name)).toBe("Marta's shop: Sold 7 items. No changes. Banked 25 coins.");
    expect(describeWorldEvent({ ...base, banked: -10 }, name)).toBe(
      "Marta's shop: Sold 7 items. No changes. Took 10 coins from savings to cover debts.",
    );
  });

  it('mentions debt', () => {
    expect(describeWorldEvent({ ...base, sold: 0, cash: -12 }, name)).toBe(
      "Marta's shop: Nobody bought anything. No changes. Now 12 coins in debt.",
    );
  });

  it('explains a wrecked, closed shop and its repair', () => {
    const closed = { ...base, sold: 0, takings: 0, closed: true };
    expect(describeWorldEvent(closed, name)).toBe("Marta's shop: Closed: the building is wrecked. Can't afford repairs.");
    expect(describeWorldEvent({ ...closed, action: 'repair', amount: 160 }, name)).toBe(
      "Marta's shop: Closed: the building is wrecked. Repaired the building for 160 coins.",
    );
  });

  const visit: ProtectionEvent = {
    type: 'protection',
    day: 6,
    gangId: 'tin-street-crew',
    gangName: 'the Tin Street Crew',
    marketId: 'marta-shop',
    ownerId: 'marta',
    demand: 50,
    recentIncome: 120,
    paid: true,
    response: 'raise',
    punishment: null,
    stolen: 0,
    nextDemand: 60,
  };

  it('describes a protection payment', () => {
    expect(describeWorldEvent(visit, name)).toBe(
      "The Tin Street Crew demanded 50 coins from Marta. Marta paid. They'll want 60 coins next time.",
    );
    expect(describeWorldEvent({ ...visit, response: 'keep', nextDemand: 50 }, name)).toBe(
      'The Tin Street Crew demanded 50 coins from Marta. Marta paid.',
    );
  });

  it('describes a refusal and what the gang did about it', () => {
    const refused = { ...visit, paid: false };
    expect(describeWorldEvent({ ...refused, response: 'lower', nextDemand: 40 }, name)).toBe(
      'The Tin Street Crew demanded 50 coins from Marta. Marta refused. They backed down to 40 coins.',
    );
    expect(describeWorldEvent({ ...refused, response: 'punish', punishment: 'stole-half', stolen: 6, nextDemand: 50 }, name)).toBe(
      'The Tin Street Crew demanded 50 coins from Marta. Marta refused. They stole 6 items from the shelves.',
    );
    expect(describeWorldEvent({ ...refused, response: 'punish', punishment: 'wrecked', stolen: 3, nextDemand: 50 }, name)).toBe(
      'The Tin Street Crew demanded 50 coins from Marta. Marta refused. They wrecked the shop.',
    );
  });
});
