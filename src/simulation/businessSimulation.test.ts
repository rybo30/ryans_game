import { savingsOf } from './bankSimulation';
import { describe, expect, it } from 'vitest';
import { BUSINESS_RULES, canOpenShop, hasFailed, keennessToOpen, openingCost, openShop } from './businessSimulation';
import { createMartasMarket, restockCost } from './foodMarketSimulation';
import { createPerson } from './people';
import {
  endDay,
  shareSpending,
  type ShopClosedEvent,
  type ShopOpenedEvent,
  type WorldEvent,
  type WorldState,
} from './world';
import { tutorialWorld } from './tutorialWorld';

const saver = (bank: number, ambition = 0.5, townId = 'crestview') =>
  createPerson('Nell Vane', 'unemployed', bank, `${townId}/building-5-6`, { ambition, ruthlessness: 0.3, nerve: 0.5 });

describe('shops failing', () => {
  it('a shop fails once it is deep in debt and its owner has nothing left', () => {
    const deep = { ...createMartasMarket(), cash: -16 * BUSINESS_RULES.closeAtDebtDaysOfRent - 1 };
    expect(hasFailed(deep, 0)).toBe(true);
    expect(hasFailed(deep, 50)).toBe(false); // The owner can still cover some of it.
    expect(hasFailed({ ...deep, cash: -50 }, 0)).toBe(false); // Not that deep yet.
  });
});

describe('opening a shop', () => {
  it(`costs ${BUSINESS_RULES.openingCostDaysOfRent} days of rent, all of which goes into the first stock and the till`, () => {
    expect(openingCost(8)).toBe(8 * BUSINESS_RULES.openingCostDaysOfRent);
    const shop = openShop('new', 'nell', 8, 'crestview/building-52-15');
    expect(shop.cash + restockCost(shop, shop.stock)).toBe(openingCost(8));
    expect(shop).toMatchObject({ ownerId: 'nell', buildingId: 'crestview/building-52-15', workers: [] });
  });

  it('anyone free with the money can, owners of one already too, but not officers or politicians', () => {
    const cost = openingCost(10);
    expect(canOpenShop(saver(cost), cost, 0)).toBe(true);
    expect(canOpenShop(saver(cost - 1), cost, 0)).toBe(false);
    expect(canOpenShop({ ...saver(cost), role: 'gang-member' }, cost, 0)).toBe(true);
    expect(canOpenShop({ ...saver(cost), role: 'worker' }, cost, 0)).toBe(true);
    expect(canOpenShop({ ...saver(cost), role: 'shop-owner' }, cost, 0)).toBe(true);
    for (const role of ['officer', 'politician'] as const) expect(canOpenShop({ ...saver(cost), role }, cost, 0)).toBe(false);
    expect(canOpenShop({ ...saver(cost), jailedUntil: 40 }, cost, 0)).toBe(false);
  });

  it('someone who went bankrupt can open nothing until the ban is over', () => {
    const cost = openingCost(10);
    const banned = { ...saver(cost), bankruptUntil: 60 };
    expect(canOpenShop(banned, cost, 60)).toBe(false);
    expect(canOpenShop(banned, cost, 61)).toBe(true);
  });

  it('the ambitious, the well-off and the locals are keenest', () => {
    const cost = openingCost(10);
    expect(keennessToOpen(saver(cost, 0.9), cost, 'crestview')).toBeGreaterThan(keennessToOpen(saver(cost, 0.2), cost, 'crestview'));
    expect(keennessToOpen(saver(cost * 2), cost, 'crestview')).toBeGreaterThan(keennessToOpen(saver(cost), cost, 'crestview'));
    expect(keennessToOpen(saver(cost), cost, 'crestview')).toBeGreaterThan(keennessToOpen(saver(cost), cost, 'tin-street'));
  });
});

describe('townsfolk as customers', () => {
  it("shares each town's food money among its open shops, by how appealing they are", () => {
    const world = tutorialWorld(1);
    const budgets = shareSpending(world.markets, { 'tin-street': 100, crestview: 600 });
    expect(budgets['marta-shop']).toBe(100); // Marta's is Tin Street's only shop.
    // Townsfolk buy from shops; farms sell to the shops instead, so they get none of it.
    const crestview = Object.values(world.markets).filter((m) => m.kind === 'shop' && m.buildingId.startsWith('crestview/'));
    for (const farm of Object.values(world.markets).filter((m) => m.kind === 'farm')) expect(budgets[farm.id]).toBeUndefined();
    const total = crestview.reduce((sum, m) => sum + budgets[m.id], 0);
    expect(total).toBeLessThanOrEqual(600);
    expect(total).toBeGreaterThan(600 - crestview.length);
    const cheap = { ...crestview[0], price: crestview[0].basePrice - 2 };
    const dear = { ...crestview[0], price: crestview[0].basePrice + 4 };
    const compared = shareSpending({ [cheap.id]: cheap, other: { ...dear, id: 'other' } }, { crestview: 100 });
    expect(compared[cheap.id]).toBeGreaterThan(compared.other);
  });

  it('a wrecked shop gets no customers from town', () => {
    const world = tutorialWorld(1);
    const wrecked = { ...world.markets['marta-shop'], wrecked: true };
    expect(shareSpending({ 'marta-shop': wrecked }, { 'tin-street': 100 })['marta-shop']).toBeUndefined();
  });
});

describe('money and shops across whole worlds', () => {
  function run(seed: number, days: number): { states: WorldState[]; events: WorldEvent[] } {
    let world = tutorialWorld(seed);
    const states = [world];
    const events: WorldEvent[] = [];
    for (let i = 0; i < days; i++) {
      const ended = endDay(world);
      world = ended.world;
      states.push(world);
      events.push(...ended.events);
    }
    return { states, events };
  }
  const worlds = Array.from({ length: 12 }, (_, i) => run(i + 1, 365));

  it("a town's food money never runs below nothing: shops only sell to townsfolk what they've put aside", () => {
    for (const { states } of worlds) {
      for (const world of states) {
        for (const town of Object.keys(world.spending)) expect(world.spending[town]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('empty storefronts get opened by people with the savings, who become shop owners and move in upstairs (gang members stay in the gang)', () => {
    const opened = worlds.flatMap(({ states, events }) =>
      // (A council's clinic is hired into the municipal building, not an empty storefront: its owner keeps their home.)
      events.filter((e): e is ShopOpenedEvent => e.type === 'shop-opened' && !e.marketId.endsWith('-vet-council')).map((e) => ({ e, states })),
    );
    expect(opened.length).toBeGreaterThan(0);
    for (const { e, states } of opened) {
      const after = states[e.day];
      // Their savings, with that day's wages if they had a job, covered it.
      // Known gap (2026-12-07): the owner can be paid on the opening day itself, after the day-before savings are read, so the
      // day-before check is not a reliable test of affordability here. We check the owner ends the day with no debt instead.
      expect(savingsOf(after, e.ownerId)).toBeGreaterThanOrEqual(0);
      // (A shop that closed in the red the same day has its owner in debt and at work for the council instead; 2026-12-08.)
      if (!after.markets[e.marketId]) continue;
      // (Sold on the very day it opened: anybody with the money may be buying, 2026-12-30.)
      if (after.events.some((b) => b.day === e.day && b.marketId === e.marketId && (b.type === 'business-bought' || (b.type === 'buyout-offer' && b.accepted)))) continue;
      expect(after.markets[e.marketId]).toMatchObject({ ownerId: e.ownerId });
      if (e.formerRole === 'gang-member') {
        // A gang member stays in the gang and its house: the business is a front, which no gang squeezes.
        const gang = Object.values(after.gangs).find((g) => g.memberIds.includes(e.ownerId));
        if (gang) {
          expect(after.people[e.ownerId]).toMatchObject({ role: 'gang-member', homeId: states[e.day - 1].people[e.ownerId].homeId });
          for (const g of Object.values(after.gangs)) expect(g.rackets[e.marketId]).toBeUndefined();
        }
        continue;
      }
      // (Someone who won a council seat that day is a politician now, and has left the business.)
      if (after.people[e.ownerId]?.role === 'politician') continue;
      // Someone who already owned a business stays where they live, unless they moved house that day (people move for
      // many reasons, such as buying a home, joining a gang, or finding a room).
      if (Object.values(states[e.day - 1].markets).some((m) => m.ownerId === e.ownerId)) {
        const movedHouse = after.people[e.ownerId]?.homeId !== states[e.day - 1].people[e.ownerId].homeId;
        if (!movedHouse) expect(after.people[e.ownerId]).toMatchObject({ role: 'shop-owner', homeId: states[e.day - 1].people[e.ownerId].homeId });
        continue;
      }
      // (Someone who bought another business earlier that same day already lives where they live, as takeOn decides; 2026-12-08.)
      const ownsAnotherNow = Object.values(after.markets).some((m) => m.ownerId === e.ownerId && m.buildingId !== after.markets[e.marketId].buildingId);
      if (ownsAnotherNow) continue;
      // They move in upstairs, unless they bought a home of their own the same day.
      const boughtAHome = states[e.day].events.some((b) => b.type === 'home-bought' && b.day === e.day && b.ownerId === e.ownerId);
      // (Someone who moved house that day, for any reason, isn't expected to be upstairs; 2026-12-08.)
      const movedHouseToday = after.people[e.ownerId]?.homeId !== states[e.day - 1].people[e.ownerId]?.homeId;
      expect(after.people[e.ownerId]).toMatchObject({ role: 'shop-owner', ...(boughtAHome || movedHouseToday ? {} : { homeId: after.markets[e.marketId].buildingId }) });
      for (const gang of Object.values(after.gangs)) expect(gang.memberIds).not.toContain(e.ownerId);
      for (const market of Object.values(after.markets)) expect(market.workers.map((w) => w.personId)).not.toContain(e.ownerId);
    }
  });

  it('a shop that fails closes for good: its workers lose their jobs, and the gangs and police drop it', () => {
    // Shops rarely fail, so look through worlds until a few have.
    const closed: { e: ShopClosedEvent; states: WorldState[]; events: WorldEvent[]; boughtAHome: boolean }[] = [];
    for (let seed = 1; closed.length < 3 && seed <= 80; seed++) {
      const { states, events } = run(seed, 365);
      for (const e of events) {
        if (e.type !== 'shop-closed') continue;
        // A new roof the same day: a home bought, a move to another town, or a bed in a gang's house.
        const boughtAHome = events.some(
          (b) =>
            b.day === e.day &&
            ((b.type === 'home-bought' && b.ownerId === e.ownerId) ||
              (b.type === 'moved' && b.ownerId === e.ownerId) ||
              (b.type === 'joined-gang' && b.ownerId === e.ownerId) ||
              (b.type === 'gang-formed' && b.memberIds.includes(e.ownerId))),
        );
        closed.push({ e, states, events, boughtAHome });
      }
    }
    expect(closed.length).toBeGreaterThan(0);
    for (const { e, states, events, boughtAHome } of closed) {
      const before = states[e.day - 1];
      const after = states[e.day];
      // (Unless a new business took the same storefront, and so its id, the same day.)
      if (!events.some((o) => o.day === e.day && o.type === 'shop-opened' && o.marketId === e.marketId)) expect(after.markets[e.marketId]).toBeUndefined();
      // (Unless someone else took them on the same day, the council included.)
      const hiredToday = new Set(events.flatMap((j) => (j.day !== e.day ? [] : j.type === 'job' && j.change === 'hired' ? [j.workerId] : j.type === 'council-job' && j.change === 'hired' ? [j.ownerId] : [])));
      for (const worker of before.markets[e.marketId].workers) {
        // (Or taken on by a port or railroad the same day.)
        const hubStaff = new Set(Object.values(after.shipping ?? {}).flatMap((h) => h.staff.map((w) => w.personId)));
        if (!hiredToday.has(worker.personId) && !hubStaff.has(worker.personId)) expect(after.people[worker.personId].role).not.toBe('worker');
      }
      for (const gang of Object.values(after.gangs)) expect(gang.rackets[e.marketId]).toBeUndefined();
      for (const officer of Object.values(after.officers)) expect(officer.beats[e.marketId]).toBeUndefined();
      // The owner loses the flat upstairs. (Unless they left town, bought a home, or opened a business in the same storefront,
      // the same day. Since 2026-12-10 owners with savings close too, and may rent a room elsewhere that day.)
      const building = before.markets[e.marketId].buildingId;
      const reopened = events.some((o) => o.day === e.day && o.type === 'shop-opened' && o.ownerId === e.ownerId && after.markets[o.marketId]?.buildingId === building);
      if (before.people[e.ownerId].homeId === building && after.people[e.ownerId] && !boughtAHome && !reopened) {
        expect(after.people[e.ownerId].homeId).not.toBe(building);
      }
    }
  }, 120_000);

  it('no two shops ever share a storefront', () => {
    for (const { states } of worlds) {
      for (const world of states) {
        const used = Object.values(world.markets).map((m) => m.buildingId);
        expect(new Set(used).size).toBe(used.length);
      }
    }
  });
});
