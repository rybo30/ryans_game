import { describe, expect, it } from 'vitest';
import {
  advanceTime,
  createWorldState,
  DAY_LENGTH_MS,
  describeWorldEvent,
  endDay,
  latestEventFor,
  MAX_EVENTS,
  type BuyoutOfferEvent,
  type MarketDayEvent,
  type PoliceOfferEvent,
  type PoliceVisitEvent,
  type ProtectionEvent,
  type WorldEvent,
  type WorldState,
} from './world';
import { POLITICS_RULES } from './politicsSimulation';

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
    expect(world.people.marta).toEqual({ name: 'Marta Quill', role: 'shop-owner', bank: 0, homeless: false });
    expect(world.events).toEqual([]);
  });

  it('starts with Councillor Voss, who has savings but has made no offers', () => {
    const world = createWorldState(1);
    expect(world.politicians['councillor-voss']).toEqual({ id: 'councillor-voss', offers: {} });
    expect(world.people['councillor-voss']).toMatchObject({ role: 'politician', bank: POLITICS_RULES.startingBank });
  });

  it('starts with Officer Pike and the Tin Street Crew, whose members are people too', () => {
    const world = createWorldState(1);
    expect(world.people['officer-pike']).toMatchObject({ role: 'officer', bank: 0 });
    const crew = world.gangs['tin-street-crew'];
    expect(crew.memberIds.length).toBeGreaterThan(0);
    for (const id of crew.memberIds) expect(world.people[id]).toMatchObject({ role: 'gang-member' });
  });

  it('everyone the simulation refers to is one of its people', () => {
    const world = createWorldState(1);
    const ids = [
      ...Object.values(world.markets).map((m) => m.ownerId),
      ...Object.values(world.gangs).flatMap((g) => g.memberIds),
      ...Object.keys(world.officers),
      ...Object.keys(world.politicians),
    ];
    for (const id of ids) expect(world.people[id]).toBeDefined();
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

describe('the gang, the officer and the owner', () => {
  /** Every event from `days` days of a world, without the history limit getting in the way. */
  function allEvents(seed: number, days: number): WorldEvent[] {
    let world = createWorldState(seed);
    const events: WorldEvent[] = [];
    for (let i = 0; i < days; i++) {
      const ended = endDay(world);
      world = ended.world;
      events.push(...ended.events);
    }
    return events;
  }

  it('Officer Pike offers protection right after the gang first visits, and only then', () => {
    const events = allEvents(1, 60);
    const offers = events.filter((e) => e.type === 'police-offer');
    expect(offers).toHaveLength(1);
    const firstVisit = events.findIndex((e) => e.type === 'protection');
    expect(events[firstVisit + 1]).toMatchObject({ type: 'police-offer', day: 3, fee: 40, ownerId: 'marta' });
    expect(events.slice(0, firstVisit).some((e) => e.type.startsWith('police'))).toBe(false);
  });

  it('no money appears from nowhere: the gang and the officer only have what Marta paid them', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let world = createWorldState(seed);
      let paid = 0;
      for (let i = 0; i < 120; i++) {
        const ended = endDay(world);
        world = ended.world;
        for (const e of ended.events) {
          if (e.type === 'protection' && e.paid) paid += e.demand;
          if (e.type === 'police-visit') paid += e.fee;
        }
      }
      // Bribes only move money from the gang to the officer.
      expect(world.gangs['tin-street-crew'].bank + world.people['officer-pike'].bank).toBe(paid);
    }
  });

  it('when the officer turns the gang away, the gang collects nothing that day', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const events = allEvents(seed, 120);
      for (const visit of events.filter((e) => e.type === 'police-visit' && !e.lookedAway)) {
        expect(events.some((e) => e.type === 'protection' && e.day === visit.day)).toBe(false);
      }
    }
  });

  it('when a bribed officer looks the other way, the gang collects that same day and Marta trusts the officer less', () => {
    let betrayals = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const events = allEvents(seed, 120);
      events.forEach((e, i) => {
        if (e.type !== 'police-visit' || !e.lookedAway) return;
        betrayals++;
        expect(events[i + 1]).toMatchObject({ type: 'protection', day: e.day });
        expect(e.trust).toBeLessThan(1);
      });
    }
    expect(betrayals).toBeGreaterThan(0); // The scenario really happens in these worlds.
  });

  it('an officer only looks the other way after accepting a bribe', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const events = allEvents(seed, 120);
      const firstAccepted = events.findIndex((e) => e.type === 'police-visit' && e.gangReaction === 'bribe-accepted');
      const firstLookAway = events.findIndex((e) => e.type === 'police-visit' && e.lookedAway);
      if (firstLookAway >= 0) expect(firstAccepted).toBeGreaterThanOrEqual(0);
      if (firstLookAway >= 0) expect(firstAccepted).toBeLessThan(firstLookAway);
    }
  });
});

describe('describing police events', () => {
  const name = () => 'Marta';
  const offer: PoliceOfferEvent = {
    type: 'police-offer',
    day: 3,
    officerId: 'officer-pike',
    officerName: 'Officer Pike',
    gangName: 'the Tin Street Crew',
    marketId: 'marta-shop',
    ownerId: 'marta',
    fee: 40,
  };
  const visit: PoliceVisitEvent = {
    type: 'police-visit',
    day: 6,
    officerId: 'officer-pike',
    officerName: 'Officer Pike',
    gangId: 'tin-street-crew',
    gangName: 'the Tin Street Crew',
    marketId: 'marta-shop',
    ownerId: 'marta',
    fee: 40,
    lookedAway: false,
    gangReaction: 'backed-off',
    bribe: 0,
    trust: 1,
  };

  it('describes the offer', () => {
    expect(describeWorldEvent(offer, name)).toBe(
      "Officer Pike heard about the Tin Street Crew and offered to protect Marta's shop for 40 coins a visit.",
    );
  });

  it('describes each way a protected visit can go', () => {
    const paid = 'Marta paid Officer Pike 40 coins for protection.';
    expect(describeWorldEvent(visit, name)).toBe(`${paid} The officer turned the Tin Street Crew away.`);
    expect(describeWorldEvent({ ...visit, gangReaction: 'bribe-refused', bribe: 50 }, name)).toBe(
      `${paid} The officer turned the Tin Street Crew away and refused their 50-coin bribe.`,
    );
    expect(describeWorldEvent({ ...visit, gangReaction: 'bribe-accepted', bribe: 50 }, name)).toBe(
      `${paid} The officer turned the Tin Street Crew away, but took 50 coins from them to look the other way next time.`,
    );
    expect(describeWorldEvent({ ...visit, lookedAway: true, gangReaction: null, bribe: 50, trust: 0.6 }, name)).toBe(
      `${paid} But the Tin Street Crew paid the officer 50 coins to look the other way.`,
    );
  });
});

describe('the politician', () => {
  /** Runs a world day by day, keeping every event and the world as it was before each day. */
  function history(seed: number, days: number): { before: WorldState; events: WorldEvent[] }[] {
    let world = createWorldState(seed);
    const out: { before: WorldState; events: WorldEvent[] }[] = [];
    for (let i = 0; i < days; i++) {
      const ended = endDay(world);
      out.push({ before: world, events: ended.events });
      world = ended.world;
    }
    return out;
  }

  /** Seeds where Marta sells within 200 days (found by running them). */
  const SELLING_SEEDS = [5, 7, 8, 11];

  it("only makes an offer on a day when something bad happened at Marta's shop", () => {
    let offers = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const { events } of history(seed, 120)) {
        for (const offer of events.filter((e): e is BuyoutOfferEvent => e.type === 'buyout-offer')) {
          offers++;
          const sameDay = events.filter((e) => e.marketId === offer.marketId);
          const reasonSeen: Record<BuyoutOfferEvent['reason'], boolean> = {
            wrecked: sameDay.some((e) => e.type === 'protection' && e.punishment === 'wrecked'),
            robbed: sameDay.some((e) => e.type === 'protection' && e.punishment !== null),
            betrayed: sameDay.some((e) => e.type === 'police-visit' && e.lookedAway),
            'in-debt': true, // Checked on the market itself, which these events don't show.
          };
          expect(reasonSeen[offer.reason]).toBe(true);
        }
      }
    }
    expect(offers).toBeGreaterThan(0); // The scenario really happens in these worlds.
  });

  it(`waits at least ${POLITICS_RULES.daysBetweenOffers} days between offers to the same shop`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const offers = history(seed, 200)
        .flatMap(({ events }) => events)
        .filter((e): e is BuyoutOfferEvent => e.type === 'buyout-offer');
      for (let i = 1; i < offers.length; i++) {
        expect(offers[i].day - offers[i - 1].day).toBeGreaterThanOrEqual(POLITICS_RULES.daysBetweenOffers);
      }
    }
  });

  it('when Marta sells, the money changes hands and she loses her home', () => {
    for (const seed of SELLING_SEEDS) {
      const days = history(seed, 200);
      const saleDay = days.findIndex(({ events }) => events.some((e) => e.type === 'buyout-offer' && e.accepted));
      expect(saleDay).toBeGreaterThanOrEqual(0);
      const sale = days[saleDay].events.find((e): e is BuyoutOfferEvent => e.type === 'buyout-offer')!;
      const before = days[saleDay].before;
      const after = days[saleDay + 1].before;

      expect(after.markets['marta-shop'].ownerId).toBe('councillor-voss');
      expect(before.people.marta).toMatchObject({ homeless: false, role: 'shop-owner' });
      expect(after.people.marta).toMatchObject({ homeless: true, role: 'unemployed' });
      // Voss's only dealing that day is the purchase (the shop's takings that day were still Marta's).
      expect(after.people['councillor-voss'].bank).toBe(before.people['councillor-voss'].bank - sale.price);
      // A new owner: the gang hasn't punished him and the police haven't betrayed him.
      expect(after.gangs['tin-street-crew'].rackets['marta-shop']).toMatchObject({ strikes: 0, timesPunished: 0 });
      const beat = after.officers['officer-pike'].beats['marta-shop'];
      if (beat) expect(beat.trust).toBe(1);
    }
  });

  it('after the sale, Voss runs the shop, the gang and police deal with him, and he never makes another offer for it', () => {
    for (const seed of SELLING_SEEDS) {
      const events = history(seed, 200).flatMap(({ events }) => events);
      const sale = events.findIndex((e) => e.type === 'buyout-offer' && e.accepted);
      const later = events.slice(sale + 1);
      expect(later.length).toBeGreaterThan(0);
      expect(later.some((e) => e.type === 'buyout-offer')).toBe(false);
      for (const e of later) expect(e.ownerId).toBe('councillor-voss');
      expect(later.some((e) => e.type === 'market-day')).toBe(true);
    }
  });

  it("no money appears from nowhere: Voss's money only moves through the sale and the shop", () => {
    for (const seed of SELLING_SEEDS) {
      const days = history(seed, 200);
      for (let i = 0; i + 1 < days.length; i++) {
        const before = days[i].before.people['councillor-voss'].bank;
        const after = days[i + 1].before.people['councillor-voss'].bank;
        if (before === after) continue;
        const explained = days[i].events.some(
          (e) => (e.type === 'buyout-offer' && e.accepted) || e.ownerId === 'councillor-voss',
        );
        expect(explained).toBe(true);
      }
    }
  });
});

describe('describing buyout offers', () => {
  const name = () => 'Marta';
  const offer: BuyoutOfferEvent = {
    type: 'buyout-offer',
    day: 12,
    politicianId: 'councillor-voss',
    politicianName: 'Councillor Voss',
    marketId: 'marta-shop',
    ownerId: 'marta',
    reason: 'robbed',
    price: 320,
    accepted: false,
  };

  it('describes a refused offer and what brought him round', () => {
    expect(describeWorldEvent(offer, name)).toBe(
      "After the robbery, Councillor Voss offered to buy Marta's shop for 320 coins. Marta refused.",
    );
    expect(describeWorldEvent({ ...offer, reason: 'betrayed' }, name)).toMatch(/^After the police let the gang in, /);
    expect(describeWorldEvent({ ...offer, reason: 'in-debt' }, name)).toMatch(/^With Marta in debt, /);
  });

  it('describes a sale', () => {
    expect(describeWorldEvent({ ...offer, reason: 'wrecked', price: 160, accepted: true }, name)).toBe(
      "After the wrecking, Councillor Voss offered to buy Marta's shop for 160 coins. Marta sold, and lost the home above it.",
    );
  });
});
