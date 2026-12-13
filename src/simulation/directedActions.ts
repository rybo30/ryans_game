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
import { salePrice } from './relationships';
import { afterPoliticianBuys, runBuyoutOffer, type BuyoutOfferEvent, type ProtectionEvent, type WorldEvent, type WorldState } from './world';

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
