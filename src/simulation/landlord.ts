/**
 * The player as a landlord (the user's design, 2026-12-03: "buying buildings
 * and becoming the landlord for another business or for your own business
 * ... really stimulates the economy").
 *
 * The player joins the property market everyone else uses (see
 * propertySimulation.ts), on the same terms:
 * - the council sells what it still owns cheap (half its value), a bank
 *   sells what it took back at its value, and anyone else sells only for at
 *   least 10% over its value (and enough to clear their own loan);
 * - a building is worth 30 days of the rent it brings in;
 * - from then on the rent of everyone living or trading there (the player's
 *   own business too) is paid to the player.
 *
 * Paying works like buying a business (the user's choice): cash, or 10, 25
 * or 50% down and the bank lends the rest at its interest, paid back daily
 * over 30, 60 or 90 days. The loan is the building's own (PropertyState):
 * miss 7 payments in a row and the bank takes the building. The bank lends
 * only if the rent covers the payment.
 *
 * Picked from a list of a town's buildings in the businesses panel, so it
 * all happens remotely. No Phaser code. Money only changes hands.
 */

import { buildingById, buildingsInWorld, countyOf } from '../world/worldMap';
import { canLend, loanTerms, LOAN_RULES, newLoan, savingsOf } from './bankSimulation';
import { usualRent } from './foodMarketSimulation';
import { openingBasePrice } from './businessSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { intoPocket, lenderFor, playerOf } from './playerActions';
import { canInvest, councilPrice, commercialValue, dailyPayment, homeValue, MARKET_RULES, rentLevels, roofRent, type PropertyState } from './propertySimulation';
import { MAX_EVENTS, type BuildingOffer, type WorldEvent, type WorldState } from './world';
import { applyInteractions } from './relationships';

/** A building as the player sees it in the list: who has it, what it costs, and what it brings in. */
export interface BuildingInfo {
  buildingId: string;
  townId: string;
  /** The business trading from it, or null for a home. */
  marketId: string | null;
  /** Its owner: a person, a bank, or null for the council. */
  ownerId: string | null;
  /** What it's worth: 30 days of its rent. */
  value: number;
  /** What the player would pay for it today (null: not for sale to them). */
  price: number | null;
  /** The rent it brings its owner a day: a business's rent, or a home's roof rent from everyone living there but the owner. */
  rent: number;
  /** People living there (a home), or 0. */
  living: number;
}

/** Each town's rent level today (percent of the usual), as the day's simulation sees it. */
function rentLevelsOf(world: WorldState): Map<string, number> {
  return rentLevels(world.towns, world.people, world.markets, world.gangs, world.built ?? {});
}

/** Homes the gangs live in, which aren't for sale. */
function gangHouses(world: WorldState): Set<string> {
  return new Set(Object.values(world.gangs).flatMap((g) => (g.homeId ? [g.homeId] : [])));
}

/** Everything about one building, as the player would see it. */
export function buildingInfo(world: WorldState, buildingId: string, levels: Map<string, number> = rentLevelsOf(world), gangs: Set<string> = gangHouses(world)): BuildingInfo {
  const townId = townOfBuilding(buildingId);
  const business = Object.values(world.markets).find((m) => m.buildingId === buildingId) ?? null;
  const owned = world.property[buildingId];
  const ownerId = owned?.ownerId ?? null;
  const residents = business ? [] : Object.keys(world.people).filter((id) => world.people[id].homeId === buildingId);
  const living = residents.length;
  // (An owner living in their own home pays no rent.)
  const rent = business ? business.rent : residents.filter((id) => id !== ownerId).length * roofRent(levels.get(townId));
  // An empty storefront is worth what a new business there would bring in (its base price a day), not a home's worth.
  const emptyStorefront = !business && buildingById(buildingId).kind === 'storefront';
  const value = business ? commercialValue(business.rent) : emptyStorefront ? commercialValue(openingBasePrice(townId)) : homeValue(townId, levels.get(townId));
  let price: number | null;
  if (ownerId === PLAYER_ID || gangs.has(buildingId)) price = null;
  else if (ownerId === null) price = councilPrice(value);
  else if (world.banks[ownerId]) price = value;
  // Anyone else sells only for well over what it's worth, and enough to clear what they owe on it.
  else price = Math.max(Math.ceil((value * (100 + MARKET_RULES.sellAbovePercent)) / 100), owned.owed);
  return { buildingId, townId, marketId: business?.id ?? null, ownerId, value, price, rent, living };
}

/** The buildings in a town the player could buy (homes and business buildings), cheapest first. */
export function buildingsForSale(world: WorldState, townId: string): BuildingInfo[] {
  const levels = rentLevelsOf(world);
  const gangs = gangHouses(world);
  const trading = new Set(Object.values(world.markets).map((m) => m.buildingId));
  return buildingsInWorld(townId, world.built ?? {})
    .filter((b) => b.kind === 'home' || trading.has(b.id))
    .map((b) => buildingInfo(world, b.id, levels, gangs))
    .filter((b) => b.price !== null)
    .sort((a, b) => a.price! - b.price! || a.buildingId.localeCompare(b.buildingId));
}

/** The buildings the player owns, with what each brings in. */
export function buildingsOwned(world: WorldState, personId: string = PLAYER_ID): BuildingInfo[] {
  const levels = rentLevelsOf(world);
  return Object.keys(world.property)
    .sort()
    .filter((id) => world.property[id].ownerId === personId)
    .map((id) => buildingInfo(world, id, levels, new Set()));
}

/** Why the player can't buy a building (or not on these terms). */
export type BuildingRefusal = 'not-for-sale' | 'cannot-afford' | 'no-bank' | 'bank-short' | 'not-covered';

/** The terms of buying a building: cash (`downPercent` 100), or a bank loan with the rest. */
export interface BuildingTerms {
  price: number;
  down: number;
  borrowed: number;
  /** Paid back in all, interest included (0 for cash). */
  owed: number;
  interest: number;
  /** Due each day (0 for cash). */
  payment: number;
  termDays: number;
  /** The rent it brings in a day, which the bank wants to cover the payment. */
  rent: number;
  lenderId: string | null;
}

/** The terms of buying `buildingId` with `downPercent` down (100: cash) over `termDays`. Null if it isn't for sale. */
export function buildingTerms(world: WorldState, buildingId: string, downPercent: number, termDays: number = LOAN_RULES.termDays[0]): BuildingTerms | null {
  const info = buildingInfo(world, buildingId);
  if (info.price === null) return null;
  const down = Math.ceil((info.price * Math.min(100, downPercent)) / 100);
  const borrowed = info.price - down;
  const terms = borrowed > 0 ? loanTerms(borrowed, termDays) : { owed: 0, interest: 0, payment: 0 };
  return { price: info.price, down, borrowed, ...terms, termDays, rent: info.rent, lenderId: borrowed > 0 ? lenderFor(world, playerOf(world).townId) : null };
}

/** Why the player can't buy on these terms, or null if they can. */
export function buildingRefusal(world: WorldState, terms: BuildingTerms | null): BuildingRefusal | null {
  if (!terms) return 'not-for-sale';
  if (savingsOf(world, PLAYER_ID) < terms.down) return 'cannot-afford';
  if (terms.borrowed === 0) return null;
  if (!terms.lenderId || !world.banks[terms.lenderId]) return 'no-bank';
  if (terms.rent < terms.payment) return 'not-covered';
  if (!canLend(world.banks[terms.lenderId], terms.borrowed)) return 'bank-short';
  return null;
}

export type BuildingOutcome = { done: true; terms: BuildingTerms } | { done: false; reason: BuildingRefusal };

/** Adds events to the world's history, keeping only the most recent. */
function record(world: WorldState, events: readonly WorldEvent[]): WorldState {
  if (events.length === 0) return world;
  return { ...world, events: [...world.events, ...events].slice(-MAX_EVENTS), relationships: applyInteractions(world.relationships ?? {}, events) };
}

/**
 * The player buys a building: `downPercent` 100 pays cash; less borrows the
 * rest from the bank, paid back daily over `termDays`. The seller is paid
 * at once: the council into its treasury, a bank into its vault, a person
 * into their pocket, after clearing their own loan on it.
 */
export function buyBuilding(world: WorldState, buildingId: string, downPercent: number, termDays: number = LOAN_RULES.termDays[0]): { world: WorldState; outcome: BuildingOutcome; events: WorldEvent[] } {
  const terms = buildingTerms(world, buildingId, downPercent, termDays);
  const refusal = buildingRefusal(world, terms);
  if (refusal || !terms) return { world, outcome: { done: false, reason: refusal ?? 'not-for-sale' }, events: [] };
  const info = buildingInfo(world, buildingId);
  const townId = info.townId;

  // The down payment from the player's savings, and the bank's loan, together pay the price.
  let next = intoPocket(world, terms.down);
  const banks = { ...next.banks };
  const people: WorldState['people'] = { ...next.people, [PLAYER_ID]: { ...next.people[PLAYER_ID], bank: next.people[PLAYER_ID].bank - terms.down } };
  const councils = { ...next.councils };
  if (terms.lenderId) banks[terms.lenderId] = { ...banks[terms.lenderId], vault: banks[terms.lenderId].vault - terms.borrowed };

  const sellerId = info.ownerId;
  const owned = world.property[buildingId];
  if (sellerId === null) councils[townId] = { ...councils[townId], treasury: councils[townId].treasury + terms.price };
  else if (banks[sellerId]) banks[sellerId] = { ...banks[sellerId], vault: banks[sellerId].vault + terms.price };
  else {
    // The seller clears their loan in full (the bank's interest into its till, the rest into its vault) and keeps the rest.
    const loanBank = owned.owed > 0 && owned.lenderId && banks[owned.lenderId] ? owned.lenderId : null;
    if (loanBank) {
      const interest = owned.interest ?? 0;
      banks[loanBank] = { ...banks[loanBank], vault: banks[loanBank].vault + owned.owed - interest, income: banks[loanBank].income + interest };
    } else if (owned.owed > 0) councils[townId] = { ...councils[townId], treasury: councils[townId].treasury + owned.owed };
    people[sellerId] = { ...people[sellerId], bank: people[sellerId].bank + terms.price - owned.owed };
  }

  const property: PropertyState =
    terms.borrowed > 0
      ? { ownerId: PLAYER_ID, owed: terms.owed, payment: terms.payment, missed: 0, lenderId: terms.lenderId!, interest: terms.interest }
      : { ownerId: PLAYER_ID, owed: 0, payment: 0, missed: 0 };
  next = { ...next, banks, people, councils, property: { ...next.property, [buildingId]: property } };

  const sale = {
    day: world.day,
    ownerId: PLAYER_ID,
    townId,
    buildingId,
    price: terms.price,
    value: info.value,
    sellerId,
    ...(terms.lenderId ? { lenderId: terms.lenderId, owed: terms.owed } : { owed: 0 }),
  };
  const business = info.marketId ? world.markets[info.marketId] : null;
  const event: WorldEvent = business
    ? { type: 'property-bought', ...sale, marketId: business.id, ownBusiness: isPlayer(business.ownerId) }
    : { type: 'home-bought', ...sale, marketId: null, toLet: playerOf(world).homeId !== buildingId };
  return { world: record(next, [event]), outcome: { done: true, terms }, events: [event] };
}

/** What kind of building it is, in a word or two ("home", "shop", "farm"...). */
export function buildingWord(world: WorldState, buildingId: string): string {
  const business = Object.values(world.markets).find((m) => m.buildingId === buildingId);
  if (business) return business.kind === 'luxury' ? 'luxury store' : business.kind === 'distributor' ? 'warehouse' : business.kind === 'builder' ? 'builder firm' : business.kind === 'media' ? 'media company' : business.kind === 'vet' ? 'vet clinic' : business.kind === 'creatureStore' ? 'creature store' : business.kind === 'pit' ? 'fighting pit' : business.kind;
  return buildingById(buildingId).kind === 'home' ? 'home' : 'building';
}

// --- raising the rent ---

/**
 * A landlord raising a business's rent (the user's choice, 2026-12-03: "let
 * me raise business rents"). The tenant pays it every day, open or not; a
 * squeezed tenant loses money, lets staff go, and may close for good,
 * leaving the storefront empty (and the next business in it pays the usual
 * rent). The building is worth more while the rent is up (30 days of it).
 */
export const RENT_RULES = {
  /** The rents a landlord can ask, in percent of the business's usual rent. */
  rentPercents: [100, 125, 150, 200, 300],
} as const;

/** Why the player can't set a building's rent. */
export type RentRefusal = 'not-yours' | 'no-business' | 'own-business';

/** The business in one of the player's buildings whose rent they could set, or why not. */
export function tenantOf(world: WorldState, buildingId: string): { marketId: string } | { refusal: RentRefusal } {
  if (world.property[buildingId]?.ownerId !== PLAYER_ID) return { refusal: 'not-yours' };
  const business = Object.values(world.markets).find((m) => m.buildingId === buildingId);
  if (!business) return { refusal: 'no-business' };
  if (business.ownerId === PLAYER_ID) return { refusal: 'own-business' };
  return { marketId: business.id };
}

/** The rents the player can ask of the business in their building, in coins a day. */
export function rentOptions(world: WorldState, marketId: string): { percent: number; rent: number }[] {
  const usual = usualRent(world.markets[marketId]);
  return RENT_RULES.rentPercents.map((percent) => ({ percent, rent: Math.max(1, Math.round((usual * percent) / 100)) }));
}

/** The player sets the rent of the business in their building to `percent` of its usual. It's paid from today's closing. */
export function setRent(world: WorldState, buildingId: string, percent: number): { world: WorldState; outcome: { done: true; rent: number; was: number } | { done: false; reason: RentRefusal } } {
  const tenant = tenantOf(world, buildingId);
  if ('refusal' in tenant) return { world, outcome: { done: false, reason: tenant.refusal } };
  const market = world.markets[tenant.marketId];
  const usual = usualRent(market);
  const rent = Math.max(1, Math.round((usual * percent) / 100));
  const { usualRent: _old, ...rest } = market;
  const next = rent === usual ? { ...rest, rent } : { ...rest, rent, usualRent: usual };
  const changed: WorldState = { ...world, markets: { ...world.markets, [market.id]: next } };
  const event: WorldEvent = { type: 'rent-set', day: world.day, marketId: market.id, buildingId, ownerId: market.ownerId, byId: PLAYER_ID, from: market.rent, to: rent };
  return { world: rent === market.rent ? changed : record(changed, [event]), outcome: { done: true, rent, was: market.rent } };
}

// --- selling ---

/**
 * Selling a building (the user's choice, 2026-12-03: like a business's).
 * The player can sell to the best of a few bidders whenever they like, or
 * take an offer someone made (good for two days). Buyers are people in the
 * building's county who could buy it to let, as the property market has
 * it: enough savings, and a bank that will lend them the whole price,
 * paid off a day's rent at a time. Any loan the player has on it is paid
 * off from the price first.
 */
export const BUILDING_SALE_RULES = {
  /** Bids shown when selling. */
  bidsShown: 3,
  /** A bidder offers this share of what it's worth, in percent, from the least ambitious to the most. */
  lowestBidPercent: 85,
  highestBidPercent: 115,
} as const;

/** Someone who'd buy one of the player's buildings, and what they'd pay. */
export interface BuildingBid {
  buyerId: string;
  price: number;
}

/** What someone would bid for a building worth `value`: more the more ambitious they are. */
function bidOf(value: number, ambition: number): number {
  const { lowestBidPercent: low, highestBidPercent: high } = BUILDING_SALE_RULES;
  return Math.max(1, Math.round((value * (low + (high - low) * ambition)) / 100));
}

/** Whether `buyerId` could buy the building at `price`: savings enough to invest, and their bank able to lend it all. */
function couldBuy(world: WorldState, buyerId: string, price: number, value: number): string | null {
  const buyer = world.people[buyerId];
  if (!buyer || isPlayer(buyerId) || buyer.role === 'officer') return null;
  if (!canInvest(buyer, savingsOf(world, buyerId), price, dailyPayment(value))) return null;
  const lender = lenderFor(world, buyer.townId);
  return lender && world.banks[lender] && canLend(world.banks[lender], price) ? lender : null;
}

/** The best few bids for one of the player's buildings, highest first. */
export function buildingBids(world: WorldState, buildingId: string): BuildingBid[] {
  if (world.property[buildingId]?.ownerId !== PLAYER_ID) return [];
  const { value } = buildingInfo(world, buildingId);
  const county = countyOf(townOfBuilding(buildingId));
  return Object.keys(world.people)
    .sort()
    .filter((id) => countyOf(world.people[id].townId) === county)
    .map((id) => ({ buyerId: id, price: bidOf(value, world.people[id].traits.ambition) }))
    .filter((b) => couldBuy(world, b.buyerId, b.price, value) !== null)
    .sort((a, b) => b.price - a.price || a.buyerId.localeCompare(b.buyerId))
    .slice(0, BUILDING_SALE_RULES.bidsShown);
}

/** Offers standing for the player's buildings, best first. */
export function buildingOffersFor(world: WorldState): (BuildingOffer & { id: string })[] {
  return Object.entries(world.buildingOffers ?? {})
    .filter(([, o]) => o.untilDay >= world.day && world.property[o.buildingId]?.ownerId === PLAYER_ID && world.people[o.buyerId])
    .map(([id, o]) => ({ ...o, id }))
    .sort((a, b) => b.price - a.price || a.id.localeCompare(b.id));
}

export type BuildingSaleRefusal = 'not-yours' | 'no-buyer' | 'loan-too-big' | 'offer-lapsed';
export type BuildingSaleOutcome = { done: true; buyerId: string; price: number; loanPaid: number } | { done: false; reason: BuildingSaleRefusal };

/** The player sells a building to `buyerId` for `price`: the buyer's bank lends them it all; the player's loan on it is paid off first. */
function sellBuilding(world: WorldState, buildingId: string, buyerId: string, price: number): { world: WorldState; outcome: BuildingSaleOutcome; events: WorldEvent[] } {
  const no = (reason: BuildingSaleRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  const owned = world.property[buildingId];
  if (owned?.ownerId !== PLAYER_ID) return no('not-yours');
  const info = buildingInfo(world, buildingId);
  const lenderId = couldBuy(world, buyerId, price, info.value);
  if (!lenderId) return no('no-buyer');
  // The price and the player's savings must clear their loan on it.
  if (owned.owed > price + savingsOf(world, PLAYER_ID)) return no('loan-too-big');

  const banks = { ...world.banks };
  banks[lenderId] = { ...banks[lenderId], vault: banks[lenderId].vault - price };
  let next: WorldState = { ...world, banks, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: world.people[PLAYER_ID].bank + price } } };
  if (owned.owed > 0) {
    next = intoPocket(next, owned.owed);
    const loanBank = owned.lenderId && next.banks[owned.lenderId] ? owned.lenderId : null;
    const interest = owned.interest ?? 0;
    const people = { ...next.people, [PLAYER_ID]: { ...next.people[PLAYER_ID], bank: next.people[PLAYER_ID].bank - owned.owed } };
    if (loanBank) {
      const bank = next.banks[loanBank];
      next = { ...next, people, banks: { ...next.banks, [loanBank]: { ...bank, vault: bank.vault + owned.owed - interest, income: bank.income + interest } } };
    } else {
      const council = next.councils[info.townId];
      next = { ...next, people, councils: { ...next.councils, [info.townId]: { ...council, treasury: council.treasury + owned.owed } } };
    }
  }
  const loan = newLoan(buyerId, price, dailyPayment(info.value), lenderId);
  const buildingOffers = Object.fromEntries(Object.entries(next.buildingOffers ?? {}).filter(([, o]) => o.buildingId !== buildingId));
  const { buildingOffers: _old, ...rest } = next;
  next = { ...rest, ...(Object.keys(buildingOffers).length > 0 ? { buildingOffers } : {}), property: { ...next.property, [buildingId]: loan } };

  const sale = { day: world.day, ownerId: buyerId, townId: info.townId, buildingId, price, value: info.value, sellerId: PLAYER_ID, lenderId, owed: loan.owed };
  const business = info.marketId ? world.markets[info.marketId] : null;
  const event: WorldEvent = business
    ? { type: 'property-bought', ...sale, marketId: business.id, ownBusiness: business.ownerId === buyerId }
    : { type: 'home-bought', ...sale, marketId: null, toLet: world.people[buyerId].homeId !== buildingId };
  return { world: record(next, [event]), outcome: { done: true, buyerId, price, loanPaid: owned.owed }, events: [event] };
}

/** The player sells a building to one of its bidders, at their bid. */
export function sellBuildingTo(world: WorldState, buildingId: string, buyerId: string): { world: WorldState; outcome: BuildingSaleOutcome; events: WorldEvent[] } {
  const bid = buildingBids(world, buildingId).find((b) => b.buyerId === buyerId);
  if (world.property[buildingId]?.ownerId !== PLAYER_ID) return { world, outcome: { done: false, reason: 'not-yours' }, events: [] };
  if (!bid) return { world, outcome: { done: false, reason: 'no-buyer' }, events: [] };
  return sellBuilding(world, buildingId, buyerId, bid.price);
}

/** The player takes an offer someone made for one of their buildings, while it's still good. */
export function takeBuildingOffer(world: WorldState, id: string): { world: WorldState; outcome: BuildingSaleOutcome; events: WorldEvent[] } {
  const offer = world.buildingOffers?.[id];
  if (!offer || offer.untilDay < world.day) return { world, outcome: { done: false, reason: 'offer-lapsed' }, events: [] };
  return sellBuilding(world, offer.buildingId, offer.buyerId, offer.price);
}
