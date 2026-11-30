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
  type WorldState,
} from './world';

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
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
    expect(events[0].cash).toBe(world.markets['marta-shop'].cash);
    expect(events[0].ownerBank).toBe(world.people.marta.bank);
  });

  it("moves profit into Marta's bank account over time", () => {
    const world = runDays(createWorldState(1), 20);
    const banked = world.events.reduce((sum, e) => sum + e.banked, 0);
    expect(world.people.marta.bank).toBeGreaterThan(0);
    expect(world.people.marta.bank).toBe(banked);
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
    expect(advanceTime(createWorldState(1), DAY_LENGTH_MS * 3).events).toHaveLength(3);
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
});
