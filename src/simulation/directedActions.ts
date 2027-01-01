/**
 * Things the world's rules let people do, done when a caller says so rather
 * than when the daily rules happen to decide on them. The story
 * (src/story/) uses these to play its fixed moments, such as the Tin Street
 * Crew wrecking Marta's shop, through the very same changes the daily rules
 * make: the same money moves, the same news, the same feelings. Nothing
 * here mentions anyone by name, and nothing here imports the story.
 */

import { creditCollectors, cutOf, demandFor, GANG_RULES, newRacket } from './gangSimulation';
import { offerPrice } from './politicsSimulation';
import { repairBill, usualRent } from './foodMarketSimulation';
import { intoPocket, record } from './playerActions';
import { savingsOf } from './bankSimulation';
import { rememberDeparture } from './migrationSimulation';
import { salePrice } from './relationships';
import { afterPoliticianBuys, BARGAIN_RULES, bargainPrice, handOverBusiness, runBuyoutOffer, type Bargain, type BargainOfferedEvent, type BuyoutOfferEvent, type ProtectionEvent, type WorldEvent, type WorldState } from './world';

/**
 * A gang wrecks a business whose owner refuses to pay, now: the shelves are
 * emptied, the building is wrecked (any repair under way starts over), and
 * the racket counts the refusal and the punishment, as when a collection
 * ends that way. Returns null if the gang or business is gone.
 */
export function gangWrecks(
  world: WorldState,
  gangId: string,
  marketId: string,
  collectorIds: readonly string[],
): { world: WorldState; event: ProtectionEvent } | null {
  const gang = world.gangs[gangId];
  const found = world.markets[marketId];
  if (!gang || !found) return null;
  const racket = gang.rackets[marketId] ?? newRacket(world.day);
  const demand = demandFor(racket.incomeSeen, cutOf(gang));
  const collectors = collectorIds.filter((id) => gang.memberIds.includes(id));
  const { repairDaysLeft: _undone, ...market } = found;
  const event: ProtectionEvent = {
    type: 'protection',
    day: world.day,
    gangId,
    gangName: gang.name,
    marketId,
    ownerId: market.ownerId,
    demand,
    recentIncome: racket.incomeSeen,
    paid: false,
    response: 'punish',
    punishment: 'wrecked',
    stolen: market.stock,
    nextDemand: demand,
    collectorIds: collectors,
  };
  const nextGang = creditCollectors(
    {
      ...gang,
      rackets: {
        ...gang.rackets,
        [marketId]: { demand, nextCollectionDay: world.day + GANG_RULES.collectEveryDays, strikes: racket.strikes + 1, timesPunished: racket.timesPunished + 1, incomeSeen: 0 },
      },
    },
    collectors,
    world.day,
  );
  const repairs = world.repairs?.[marketId] ? { ...world.repairs, [marketId]: { ...world.repairs[marketId], laid: 0 } } : world.repairs;
  const next: WorldState = {
    ...world,
    gangs: { ...world.gangs, [gangId]: nextGang },
    markets: { ...world.markets, [marketId]: { ...market, stock: 0, wrecked: true } },
    ...(repairs ? { repairs } : {}),
  };
  return { world: record(next, [event]), event };
}

/**
 * A gang from outside the world wrecks these businesses, now, and each is
 * offered to the councillor as a bargain, as after any gang's wrecking: the
 * shelves are emptied, the building is wrecked (any repair under way starts
 * over), and the news says who did it. The outsiders keep nothing and no
 * money moves. Businesses that are gone are left out.
 */
export function outsidersWreck(world: WorldState, gang: { id: string; name: string }, marketIds: readonly string[]): { world: WorldState; events: WorldEvent[] } {
  const markets = { ...world.markets };
  const repairs = { ...(world.repairs ?? {}) };
  const bargains: Record<string, Bargain> = { ...(world.bargains ?? {}) };
  const events: WorldEvent[] = [];
  for (const marketId of new Set(marketIds)) {
    const found = markets[marketId];
    if (!found) continue;
    const { repairDaysLeft: _undone, ...market } = found;
    const wrecked = { ...market, stock: 0, wrecked: true };
    markets[marketId] = wrecked;
    if (repairs[marketId]) repairs[marketId] = { ...repairs[marketId], laid: 0 };
    const ruined: ProtectionEvent = {
      type: 'protection',
      day: world.day,
      gangId: gang.id,
      gangName: gang.name,
      marketId,
      ownerId: market.ownerId,
      demand: GANG_RULES.minDemand,
      recentIncome: 0,
      paid: false,
      response: 'punish',
      punishment: 'wrecked',
      stolen: market.stock,
      nextDemand: GANG_RULES.minDemand,
      collectorIds: [],
    };
    const price = bargainPrice(wrecked);
    const until = world.day + BARGAIN_RULES.days;
    bargains[marketId] = { marketId, ownerId: market.ownerId, price, until };
    const offered: BargainOfferedEvent = { type: 'bargain-offered', day: world.day, marketId, ownerId: market.ownerId, price, until, reason: 'wrecked' };
    events.push(ruined, offered);
  }
  if (events.length === 0) return { world, events };
  return { world: record({ ...world, markets, bargains, ...(Object.keys(repairs).length > 0 ? { repairs } : {}) }, events), events };
}

/**
 * What a politician would pay for a business today, if the owner sold: the
 * daily rules' offer, moved by the owner's feelings toward them. The price
 * `politicianOffers` pays, so it can be said out loud first.
 */
export function buyoutPrice(world: WorldState, politicianId: string, marketId: string): number {
  const politician = world.politicians[politicianId];
  const market = world.markets[marketId];
  if (!politician || !market) return 0;
  const base = offerPrice(politician.offers[marketId], usualRent(market), market.wrecked ? repairBill(market) : 0);
  return salePrice(base, world.relationships ?? {}, market.ownerId, politicianId);
}

/**
 * A politician offers to buy a business after it was wrecked, and the
 * owner's answer is given (`'sell'` or `'keep'`): everything else is as in
 * the daily rules (the price, paying from savings, the seller losing a home
 * above the shop and their living, the staff review, the news). Returns
 * null if the politician can't make the offer (gone, offered within the
 * week, or can't afford it) or the business is gone.
 */
export function politicianOffers(
  world: WorldState,
  politicianId: string,
  marketId: string,
  answer: 'sell' | 'keep',
): { world: WorldState; event: BuyoutOfferEvent } | null {
  const politician = world.politicians[politicianId];
  const market = world.markets[marketId];
  if (!politician || !market || !world.people[politicianId] || market.ownerId === politicianId) return null;
  // Enough out of the bank for the price, if they have it.
  const most = Math.min(buyoutPrice(world, politicianId, marketId), savingsOf(world, politicianId));
  let ready = world;
  try {
    ready = intoPocket(world, most, politicianId);
  } catch {
    return null;
  }
  const result = runBuyoutOffer(
    { politician: ready.politicians[politicianId], market: ready.markets[marketId], people: { ...ready.people }, gangs: ready.gangs, officers: ready.officers },
    market.wrecked ? 'wrecked' : 'robbed',
    ready.day,
    () => 0,
    ready.relationships ?? {},
    answer,
  );
  if (!result) return null;
  const markets = { ...ready.markets, [marketId]: result.market };
  const people = { ...result.people };
  const events: WorldEvent[] = [result.event];
  if (result.event.accepted) events.push(...afterPoliticianBuys(markets, people, marketId, result.event.ownerId, politicianId, ready.day));
  const next: WorldState = {
    ...ready,
    politicians: { ...ready.politicians, [politicianId]: result.politician },
    markets,
    people,
    gangs: result.gangs,
    officers: result.officers,
  };
  return { world: record(next, events), event: result.event };
}

/**
 * A gang collects from a business's owner, now, and takes every coin in
 * their pocket (money in the bank is safe), as a paid collection: the
 * coins go into the gang's funds and the news says the owner paid. Returns
 * null if the gang or business is gone.
 */
export function gangEmptiesPockets(
  world: WorldState,
  gangId: string,
  marketId: string,
  collectorIds: readonly string[],
): { world: WorldState; event: ProtectionEvent } | null {
  const gang = world.gangs[gangId];
  const market = world.markets[marketId];
  const owner = market ? world.people[market.ownerId] : undefined;
  if (!gang || !market || !owner) return null;
  const taken = Math.max(0, owner.bank);
  const racket = gang.rackets[marketId] ?? newRacket(world.day);
  const collectors = collectorIds.filter((id) => gang.memberIds.includes(id));
  const event: ProtectionEvent = {
    type: 'protection',
    day: world.day,
    gangId,
    gangName: gang.name,
    marketId,
    ownerId: market.ownerId,
    demand: taken,
    recentIncome: racket.incomeSeen,
    paid: true,
    response: 'keep',
    punishment: null,
    stolen: 0,
    nextDemand: demandFor(racket.incomeSeen, cutOf(gang)),
    collectorIds: collectors,
  };
  const nextGang = creditCollectors(
    { ...gang, bank: gang.bank + taken, rackets: { ...gang.rackets, [marketId]: { ...racket, strikes: 0, incomeSeen: 0, nextCollectionDay: world.day + GANG_RULES.collectEveryDays } } },
    collectors,
    world.day,
  );
  const next: WorldState = {
    ...world,
    gangs: { ...world.gangs, [gangId]: nextGang },
    people: { ...world.people, [market.ownerId]: { ...owner, bank: owner.bank - taken } },
  };
  return { world: record(next, [event]), event };
}

/** What `takeEverything` took, and who got what. */
export interface TakenEverything {
  coins: number;
  /** Businesses handed over, by id, to whom. */
  businesses: Record<string, string>;
  /** Shares of other people's businesses handed over, by business id, to whom. */
  shares: Record<string, string>;
  /** Buildings handed over, by id, to whom. */
  buildings: Record<string, string>;
}

/**
 * A group takes everything a person has on them and owns, now: every coin
 * in their pocket (money in the bank is safe), shared out between the
 * takers, and every business, share of a business and building they own,
 * handed to the takers in turn. Nothing is paid for them, and nothing is
 * made or lost: a business changes hands as in any sale (at no price), and
 * any loan on what's taken goes with it, so the new owner pays it off.
 * Creatures aren't taken. Takers who aren't in the world are left out;
 * with none left, nothing happens (null).
 */
export function takeEverything(world: WorldState, victimId: string, takerIds: readonly string[]): { world: WorldState; taken: TakenEverything } | null {
  const takers = [...new Set(takerIds)].filter((id) => id !== victimId && world.people[id]);
  const victim = world.people[victimId];
  if (!victim || takers.length === 0) return null;
  const people = { ...world.people };
  const markets = { ...world.markets };
  const gangs = { ...world.gangs };
  const officers = { ...world.officers };
  const councils = { ...world.councils };
  const property = { ...world.property };
  const loans = { ...(world.loans ?? {}) };
  const taken: TakenEverything = { coins: 0, businesses: {}, shares: {}, buildings: {} };
  const events: WorldEvent[] = [];
  let turn = 0;
  const nextTaker = () => takers[turn++ % takers.length];

  // The pocket, shared out (any odd coins to the first takers).
  const coins = Math.max(0, victim.bank);
  people[victimId] = { ...victim, bank: victim.bank - coins };
  takers.forEach((id, i) => {
    const share = Math.floor(coins / takers.length) + (i < coins % takers.length ? 1 : 0);
    people[id] = { ...people[id], bank: people[id].bank + share };
  });
  taken.coins = coins;

  // Their loans go to whoever takes what they were borrowed for.
  const passLoans = (marketId: string, share: boolean, toId: string) => {
    for (const id of Object.keys(loans)) {
      const loan = loans[id];
      if (loan.borrowerId === victimId && loan.marketId === marketId && loan.share === share) loans[id] = { ...loan, borrowerId: toId };
    }
  };

  // Their businesses, each to the next taker.
  for (const marketId of Object.keys(markets).sort()) {
    if (markets[marketId].ownerId !== victimId) continue;
    const toId = nextTaker();
    events.push(...handOverBusiness({ people, markets, gangs, officers, councils }, marketId, toId, 0, world.day));
    passLoans(marketId, false, toId);
    taken.businesses[marketId] = toId;
  }

  // Their shares of other people's businesses (a share in a taker's own business goes back to them).
  for (const marketId of Object.keys(markets).sort()) {
    const market = markets[marketId];
    const share = market.partners?.[victimId];
    if (share === undefined) continue;
    const toId = nextTaker();
    const { [victimId]: _theirs, ...others } = market.partners ?? {};
    const partners = toId === market.ownerId ? others : { ...others, [toId]: (others[toId] ?? 0) + share };
    const { partners: _old, ...rest } = market;
    markets[marketId] = { ...rest, ...(Object.keys(partners).length > 0 ? { partners } : {}) };
    passLoans(marketId, true, toId);
    taken.shares[marketId] = toId;
  }

  // Their buildings, with what's still owed on them.
  for (const buildingId of Object.keys(property).sort()) {
    if (property[buildingId].ownerId !== victimId) continue;
    const toId = nextTaker();
    property[buildingId] = { ...property[buildingId], ownerId: toId };
    taken.buildings[buildingId] = toId;
  }

  // What they're still owed for a business they sold, to the next taker.
  for (const [id, loan] of Object.entries(loans)) if (loan.sellerId === victimId) loans[id] = { ...loan, sellerId: nextTaker() };

  // What they were having built, and any port or railroad, to the next taker.
  const sites = world.sites && Object.fromEntries(Object.entries(world.sites).map(([id, site]) => [id, site.developerId === victimId ? { ...site, developerId: nextTaker() } : site]));
  const shipping = world.shipping && Object.fromEntries(Object.entries(world.shipping).map(([id, hub]) => [id, hub.ownerId === victimId ? { ...hub, ownerId: nextTaker() } : hub]));

  const next = stillWorking({ ...world, people, markets, gangs, officers, councils, property, ...(world.loans ? { loans } : {}), ...(sites ? { sites } : {}), ...(shipping ? { shipping } : {}) });
  return { world: record(next, events), taken };
}

/** Whether someone owns any building, or is having one built. */
export function hasRealEstate(world: WorldState, personId: string): boolean {
  return Object.values(world.property).some((p) => p.ownerId === personId) || Object.values(world.sites ?? {}).some((s) => s.developerId === personId);
}

/**
 * Every building a person owns or is having built goes to the takers in
 * turn, now, for nothing. What's still owed on one goes with it, as in
 * `takeEverything`. Their businesses stay theirs, as tenants. The new
 * owners charge every business but their own `rentPercent` of its usual rent.
 */
export function takeRealEstate(world: WorldState, victimId: string, takerIds: readonly string[], rentPercent: number): { world: WorldState; buildingIds: string[] } {
  const takers = [...new Set(takerIds)].filter((id) => id !== victimId && world.people[id]);
  if (takers.length === 0) return { world, buildingIds: [] };
  let turn = 0;
  const nextTaker = () => takers[turn++ % takers.length];
  const property = { ...world.property };
  const markets = { ...world.markets };
  const events: WorldEvent[] = [];
  const buildingIds = Object.keys(property).filter((id) => property[id].ownerId === victimId).sort();
  for (const buildingId of buildingIds) {
    const toId = nextTaker();
    property[buildingId] = { ...property[buildingId], ownerId: toId };
    for (const market of Object.values(world.markets)) {
      if (market.buildingId !== buildingId || market.ownerId === toId) continue;
      const usual = usualRent(market);
      const rent = Math.max(1, Math.round((usual * rentPercent) / 100));
      if (rent <= market.rent) continue;
      markets[market.id] = { ...market, rent, usualRent: usual };
      events.push({ type: 'rent-set', day: world.day, marketId: market.id, buildingId, ownerId: market.ownerId, byId: toId, from: market.rent, to: rent });
    }
  }
  const sites = world.sites && Object.fromEntries(Object.entries(world.sites).map(([id, site]) => [id, site.developerId === victimId ? { ...site, developerId: nextTaker() } : site]));
  return { world: record({ ...world, property, markets, ...(sites ? { sites } : {}) }, events), buildingIds };
}

/** The councils and ports without anyone who's stopped working for them: they've died, or come into a business of their own. */
function stillWorking(world: WorldState): WorldState {
  const works = (w: { personId: string }) => world.people[w.personId]?.role === 'worker';
  const councils = Object.fromEntries(Object.entries(world.councils).map(([id, c]) => [id, c.staff.every(works) ? c : { ...c, staff: c.staff.filter(works) }]));
  const shipping = world.shipping && Object.fromEntries(Object.entries(world.shipping).map(([id, h]) => [id, h.staff.every(works) ? h : { ...h, staff: h.staff.filter(works) }]));
  return { ...world, councils, ...(shipping ? { shipping } : {}) };
}

/**
 * These people are killed, now, when a building comes down on them: they
 * leave the world for good, and their council seats stay empty until the
 * next vote. All they had goes to the heirs in turn (see takeEverything),
 * what they had in the bank to the first of them, so nothing is made or
 * lost and their businesses stay open. Their creatures are set free.
 * With nobody to inherit, nothing happens. `quietly` leaves each death out
 * of the news, for a caller that tells it all at once.
 */
export function buildingFallsOn(world: WorldState, victimIds: readonly string[], heirIds: readonly string[], gang: { id: string; name: string }, quietly = false): WorldState {
  const victims = victimIds.filter((id) => world.people[id]);
  const heirs = heirIds.filter((id) => world.people[id] && !victims.includes(id));
  if (heirs.length === 0) return world;
  // Offers they'd made for the player's businesses and buildings die with them.
  const standing = <T extends { buyerId: string }>(offers: Record<string, T> | undefined) => offers && Object.fromEntries(Object.entries(offers).filter(([, o]) => !victims.includes(o.buyerId)));
  let next: WorldState = { ...world, ...(world.offers ? { offers: standing(world.offers) } : {}), ...(world.buildingOffers ? { buildingOffers: standing(world.buildingOffers) } : {}) };
  victims.forEach((id, turn) => {
    // Each estate starts with a different heir, so no one of them gets the lot.
    const order = heirs.map((_, i) => heirs[(turn + i) % heirs.length]);
    const inherited = takeEverything(next, id, order);
    if (inherited) next = inherited.world;
    // (Somebody with nothing else may still be owed for a business they sold.)
    if (next.loans) next = { ...next, loans: Object.fromEntries(Object.entries(next.loans).map(([l, loan]) => [l, loan.sellerId === id ? { ...loan, sellerId: order[0] } : loan])) };
    const { [id]: dead, ...people } = next.people;
    // A debt goes to the heir too: money owed can't be buried.
    if (dead.bank !== 0) people[order[0]] = { ...people[order[0]], bank: people[order[0]].bank + dead.bank };
    const without = <T>(record: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));
    const banks = Object.fromEntries(
      Object.entries(next.banks).map(([bankId, bank]) => {
        const held = bank.accounts[id] ?? 0;
        if (held === 0) return [bankId, bank];
        const accounts = without(bank.accounts);
        return [bankId, { ...bank, accounts: { ...accounts, [order[0]]: (accounts[order[0]] ?? 0) + held } }];
      }),
    );
    const markets = Object.fromEntries(Object.entries(next.markets).map(([m, market]) => [m, market.workers.some((w) => w.personId === id) ? { ...market, workers: market.workers.filter((w) => w.personId !== id) } : market]));
    const gangs = Object.fromEntries(Object.entries(next.gangs).map(([g, pack]) => [g, pack.memberIds.includes(id) ? { ...pack, memberIds: pack.memberIds.filter((m) => m !== id), lastProvided: without(pack.lastProvided) } : pack]));
    const councils = Object.fromEntries(
      Object.entries(next.councils).map(([townId, council]) => [
        townId,
        {
          ...council,
          staff: council.staff.filter((w) => w.personId !== id),
          ...(council.councillors ? { councillors: council.councillors.filter((c) => c !== id) } : {}),
          ...(council.mayor === id ? { mayor: null } : {}),
        },
      ]),
    );
    const event: WorldEvent = { type: 'killed', day: next.day, marketId: null, ownerId: id, gangId: gang.id, gangName: gang.name, townHall: true };
    next = record(
      {
        ...next,
        people,
        banks,
        markets,
        gangs,
        councils,
        politicians: without(next.politicians),
        officers: without(next.officers),
        departed: rememberDeparture(next.departed, id, { name: dead.name, day: next.day, townId: dead.townId, fate: 'killed' }),
      },
      quietly ? [] : [event],
    );
  });
  return stillWorking(next);
}
