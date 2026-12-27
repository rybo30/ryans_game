/**
 * The player's holdings at a glance (the user, 2026-12-03: "how many
 * businesses the user owns or partially owns, how much they owe in bank
 * loans, the expected daily cash flow, and ... businesses that are
 * performing poorly"). Read-only: it works out the figures, and words
 * them for the panel. No Phaser code.
 *
 * Expected cash flow is each business's average daily profit over the
 * last week (what comes to its owner at closing), the share of it a
 * partner takes (the owner pays partners out of it), the player's wage,
 * less their loan payments. It's before food and rent.
 */

import { savingsOf, type BusinessLoan } from './bankSimulation';
import { businessWord } from './farmSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import { damageOf, priceOf } from './playerActions';
import { buildingOffersFor, buildingsOwned, buildingWord } from './landlord';
import { isPlayer, knownAs, PLAYER_ID, townOfBuilding } from './people';
import { isMurmuring, sharePercent, UPRISING_RULES } from './uprising';
import { buildingById, TOWNS } from '../world/worldMap';
import { averageProfit } from './workSimulation';
import type { WorldState } from './world';

/** How a business is doing, from the player's side. */
export type Health = 'good' | 'weak' | 'losing' | 'wrecked';

/** A profit a day below this (but above nothing) counts as weak. */
export const WEAK_PROFIT = 10;

export interface Holding {
  marketId: string;
  /** "farm", "shop"... */
  place: string;
  townName: string;
  /** The owner, as the town knows them (for a share). */
  ownerName: string;
  /** 100 for a business the player owns; their share otherwise. */
  sharePercent: number;
  /** The business's average daily profit over the last week. */
  profit: number;
  /** What comes to the player from it a day, on that average (after partners, for an owner). */
  toPlayer: number;
  health: Health;
  /** What the player runs by hand there, in a few words ("price 6", "pay 12", "you hire"). */
  byHand: string[];
  /** For a wrecked business, about how many days until it opens, or null while no builder can do it. */
  shutDays: number | null;
  /** What the player's stake is worth: the business's sale price (its share of it, for a share). */
  value: number;
}

export interface LoanLine {
  marketId: string;
  place: string;
  townName: string;
  share: boolean;
  owed: number;
  payment: number;
  /** What the business brings the player a day (their share of it, for a share), to set against the payment. */
  income: number;
  daysLeft: number;
  missed: number;
}

/** Someone's offer for one of the player's businesses, still good. */
export interface OfferLine {
  id: string;
  marketId: string;
  place: string;
  townName: string;
  buyerName: string;
  price: number;
  untilDay: number;
}

/** A building the player owns: what it brings in, and what's still owed on it. */
/** What an empty building is called in the panel: "Empty Storefront", "Empty Farm"... */
export function emptyLabelOf(kind: string): string {
  const names: Record<string, string> = { storefront: 'Storefront', farm: 'Farm', mine: 'Mine', factory: 'Factory', warehouse: 'Warehouse', depot: 'Depot' };
  return `Empty ${names[kind] ?? 'Building'}`;
}

export interface BuildingLine {
  buildingId: string;
  /** "shop", "home"... or, when empty, its "Empty Storefront" label. */
  word: string;
  /** Stands empty: no business in it (and not a home). */
  empty: boolean;
  townName: string;
  rent: number;
  living: number;
  /** What the building is worth (see buildingInfo). */
  value: number;
  /** The player lives there, or their own business trades from it. */
  yours: 'home' | 'business' | null;
  owed: number;
  payment: number;
  daysLeft: number;
  missed: number;
}

export interface Portfolio {
  owned: Holding[];
  buildings: BuildingLine[];
  shares: Holding[];
  loans: LoanLine[];
  offers: OfferLine[];
  /** Offers for the player's buildings, each as a line. */
  buildingOffers: string[];
  wage: number;
  /** A day's income: owned and shares' businesses, rents, and the wage. */
  income: number;
  /** A day's loan payments, businesses' and buildings'. */
  payments: number;
  /** Income less loan payments (before food and rent). */
  dailyCashFlow: number;
  /** What the player has in the bank (their savings, in every bank). */
  savings: number;
  /** What the businesses, shares and buildings are worth, plus savings. */
  totalAssets: number;
  totalOwed: number;
  /** The share of every business there is that the player owns, once people are talking about it. */
  talkedAbout?: number;
}

/** The name of the town a business is in (from its id, if it has closed since). */
export function townNameOf(world: WorldState, marketId: string): string {
  const market = world.markets[marketId];
  const townId = market ? townOfBuilding(market.buildingId) : marketId.replace(/-[a-z]+-\d+$/, '');
  return TOWNS[townId]?.name ?? townId;
}

function healthOf(market: FoodMarketState, profit: number): Health {
  if (market.wrecked) return 'wrecked';
  if (profit <= 0) return 'losing';
  if (profit < WEAK_PROFIT) return 'weak';
  return 'good';
}

/** About how many days until a wrecked business opens, or null while it waits for a builder (or isn't wrecked). */
function shutDays(world: WorldState, marketId: string): number | null {
  const damage = damageOf(world, marketId);
  return damage && !damage.waiting ? damage.daysShut : null;
}

function holding(world: WorldState, market: FoodMarketState, sharePercent: number): Holding {
  const profit = averageProfit(market);
  const partners = Object.values(market.partners ?? {}).reduce((sum, s) => sum + s, 0);
  const owner = world.people[market.ownerId];
  const positive = Math.max(0, profit);
  return {
    marketId: market.id,
    place: `${businessWord(market.id)}${market.frozen ? ' (frozen)' : ''}`,
    townName: townNameOf(world, market.id),
    ownerName: owner ? knownAs(owner) : market.ownerId,
    sharePercent,
    profit,
    // An owner keeps what the partners don't take (on a losing day, all of the loss); a partner gets their share of a good day.
    // A wrecked business makes nothing until it's repaired.
    toPlayer: market.wrecked || market.frozen
      ? 0
      : sharePercent === 100 ? (profit > 0 ? Math.floor((positive * (100 - partners)) / 100) : profit) : Math.floor((positive * sharePercent) / 100),
    health: healthOf(market, profit),
    shutDays: shutDays(world, market.id),
    value: Math.round((priceOf(world, market.id) * sharePercent) / 100),
    byHand:
      sharePercent === 100
        ? [
            ...(market.setPrice !== undefined ? [`price ${market.setPrice}`] : []),
            ...(market.setWage !== undefined ? [`pay ${market.setWage}`] : []),
            ...(market.staffByHand ? ['you hire'] : []),
          ]
        : [],
  };
}

/** The player's (or anyone's) businesses, shares and loans, with what they bring in a day. */
export function portfolioOf(world: WorldState, personId: string = PLAYER_ID): Portfolio {
  const markets = Object.values(world.markets).sort((a, b) => a.id.localeCompare(b.id));
  const owned = markets.filter((m) => m.ownerId === personId).map((m) => holding(world, m, 100));
  const shares = markets.filter((m) => m.partners?.[personId]).map((m) => holding(world, m, m.partners![personId]));
  const earnedBy = (marketId: string) => [...owned, ...shares].find((h) => h.marketId === marketId)?.toPlayer ?? 0;
  const loans = Object.values(world.loans ?? {})
    .filter((l: BusinessLoan) => l.borrowerId === personId)
    .sort((a, b) => a.marketId.localeCompare(b.marketId))
    .map((l) => ({
      marketId: l.marketId,
      place: businessWord(l.marketId),
      townName: townNameOf(world, l.marketId),
      share: l.share,
      owed: l.owed,
      payment: l.payment,
      income: earnedBy(l.marketId),
      daysLeft: Math.ceil(l.owed / l.payment),
      missed: l.missed,
    }));
  const offers = Object.entries(world.offers ?? {})
    .filter(([, o]) => o.untilDay >= world.day && world.markets[o.marketId]?.ownerId === personId && world.people[o.buyerId])
    .sort(([, a], [, b]) => b.price - a.price || a.marketId.localeCompare(b.marketId))
    .map(([id, o]) => ({ id, marketId: o.marketId, place: businessWord(o.marketId), townName: townNameOf(world, o.marketId), buyerName: knownAs(world.people[o.buyerId]), price: o.price, untilDay: o.untilDay }));
  const buildings = buildingsOwned(world, personId).map((b): BuildingLine => {
    const owing = world.property[b.buildingId];
    const business = b.marketId ? world.markets[b.marketId] : null;
    const kind = buildingById(b.buildingId).kind;
    const empty = !business && kind !== 'home';
    return {
      buildingId: b.buildingId,
      word: empty ? emptyLabelOf(kind) : buildingWord(world, b.buildingId),
      empty,
      townName: TOWNS[b.townId]?.name ?? b.townId,
      rent: b.rent,
      living: b.living,
      value: b.value,
      yours: business?.ownerId === personId ? 'business' : world.people[personId]?.homeId === b.buildingId ? 'home' : null,
      owed: owing.owed,
      payment: Math.min(owing.payment, owing.owed),
      daysLeft: owing.payment > 0 ? Math.ceil(owing.owed / owing.payment) : 0,
      missed: owing.missed,
    };
  });
  const wage = markets.flatMap((m) => m.workers).find((w) => w.personId === personId)?.wage ?? 0;
  const income = [...owned, ...shares].reduce((sum, h) => sum + h.toPlayer, 0) + buildings.reduce((sum, b) => sum + b.rent, 0) + wage;
  const payments = loans.reduce((sum, l) => sum + l.payment, 0) + buildings.reduce((sum, b) => sum + b.payment, 0);
  const owed = loans.reduce((sum, l) => sum + l.owed, 0) + buildings.reduce((sum, b) => sum + b.owed, 0);
  const buildingOffers = buildingOffersFor(world).map((o) => {
    const word = buildingWord(world, o.buildingId);
    const town = TOWNS[townOfBuilding(o.buildingId)]?.name ?? 'town';
    return `${world.people[o.buyerId] ? knownAs(world.people[o.buyerId]) : 'Someone'} offers ${coins(o.price)} for the ${word}, ${town}: good until day ${o.untilDay}`;
  });
  const propertyValue = [...owned, ...shares].reduce((sum, h) => sum + h.value, 0) + buildings.reduce((sum, b) => sum + b.value, 0);
  const savings = savingsOf(world, personId);
  return { owned, buildings, shares, loans, offers, buildingOffers, wage, income, payments, dailyCashFlow: income - payments, savings, totalAssets: propertyValue + savings, totalOwed: owed, ...(isPlayer(personId) && (world.uprising || isMurmuring(world)) ? { talkedAbout: Math.floor(sharePercent(world)) } : {}) };
}

const coins = (n: number) => `${n} ${Math.abs(n) === 1 ? 'coin' : 'coins'}`;
const signed = (n: number) => `${n >= 0 ? '+' : ''}${n}`;

/** A row of the panel's table: an asset, its four figures (in the table's column order), and whether it needs a look. */
export interface TableRow {
  label: string;
  cells: string[];
  flag: boolean;
}

/** The panel's spreadsheet: a row per business, share and building the player has, and a total. */
export interface PanelTable {
  columns: string[];
  /** The rows in two groups, each under its own heading: the businesses (and shares), then the buildings. */
  groups: { title: string; rows: TableRow[] }[];
  totals: string[];
}

/** The spreadsheet's column headings, in order. */
export const TABLE_COLUMNS = ['Market value', 'Daily income', 'Loan payment', 'Cash flow'];

const cap = (word: string) => `${word[0].toUpperCase()}${word.slice(1)}`;
/** A number in the table: a dash for nothing. */
const figure = (n: number) => (n === 0 ? '-' : `${n}`);
const plusMinus = (n: number) => (n === 0 ? '-' : signed(n));

/** Every loan the player has, the businesses' and the buildings' alike. */
function loanRows(p: Portfolio): LoanRow[] {
  const businesses = p.loans.map((l) => ({
    what: `Loan: ${l.share ? 'share of the ' : 'the '}${l.place}`,
    townName: l.townName,
    owed: l.owed,
    payment: l.payment,
    income: l.income,
    daysLeft: l.daysLeft,
    missed: l.missed,
  }));
  const buildings = p.buildings
    .filter((b) => b.owed > 0)
    .map((b) => ({
      what: `Mortgage: ${b.word}`,
      townName: b.townName,
      owed: b.owed,
      payment: b.payment,
      income: b.rent,
      daysLeft: b.daysLeft,
      missed: b.missed,
    }));
  return [...businesses, ...buildings];
}

/** One bank loan, business or building, as the notes list it: what's owed and how long it has to go. */
interface LoanRow {
  what: string;
  townName: string;
  owed: number;
  payment: number;
  income: number;
  daysLeft: number;
  missed: number;
}

/**
 * The panel's text: a short summary; the spreadsheet of businesses,
 * shares and buildings (market value, daily income, loan payment, cash
 * flow, and a total); then notes on what needs attention, the bank loans,
 * and offers. `table` is null when the player has nothing.
 */
export function portfolioLines(p: Portfolio): { summary: string[]; table: PanelTable | null; sections: { title: string; lines: string[] }[] } {
  const summary = [
    `Businesses: ${p.owned.length} owned${p.shares.length > 0 ? `, ${p.shares.length} ${p.shares.length === 1 ? 'share' : 'shares'}` : ''}`,
    `Buildings: ${p.buildings.length}`,
    `Net Worth: ${coins(p.totalAssets - p.totalOwed)}`,
    `Total Assets: ${coins(p.totalAssets)}${p.savings > 0 ? ` (${p.savings} in savings)` : ''}`,
    `Total Debt: ${coins(p.totalOwed)}`,
    ...(p.talkedAbout === undefined ? [] : [`You own ${p.talkedAbout}% of all businesses. People won't stand for ${UPRISING_RULES.triggerPercent}%.`]),
  ];

  // The spreadsheet: one row for each business, share and building.
  const loanPayment = (marketId: string, share: boolean) => p.loans.filter((l) => l.marketId === marketId && l.share === share).reduce((sum, l) => sum + l.payment, 0);
  const businessRows = (holdings: Holding[], share: boolean): TableRow[] =>
    holdings.map((h) => {
      const payment = loanPayment(h.marketId, share);
      const cash = h.toPlayer - payment;
      const label = share ? `${h.sharePercent}% of ${h.ownerName}'s ${h.place}, ${h.townName}` : `${cap(h.place)}, ${h.townName}`;
      return { label, cells: [figure(h.value), figure(h.toPlayer), figure(payment), plusMinus(cash)], flag: h.health !== 'good' || cash < 0 };
    });
  const buildingRows: TableRow[] = p.buildings.map((b) => {
    const cash = b.rent - b.payment;
    return { label: `${cap(b.word)}, ${b.townName}`, cells: [figure(b.value), figure(b.rent), figure(b.payment), plusMinus(cash)], flag: cash < 0 };
  });
  const businessGroup = [...businessRows(p.owned, false), ...businessRows(p.shares, true)];
  const groups = [
    { title: 'Businesses', rows: businessGroup },
    { title: 'Buildings', rows: buildingRows },
  ].filter((g) => g.rows.length > 0);
  const rows = groups.flatMap((g) => g.rows);
  const totalValue = [...p.owned, ...p.shares].reduce((sum, h) => sum + h.value, 0) + p.buildings.reduce((sum, b) => sum + b.value, 0);
  const totalIncome = p.income - p.wage;
  const totalPayments = p.payments;
  const table: PanelTable | null =
    rows.length > 0
      ? {
          columns: TABLE_COLUMNS,
          groups,
          totals: [figure(totalValue), figure(totalIncome), figure(totalPayments), plusMinus(totalIncome - totalPayments)],
        }
      : null;

  const sections: { title: string; lines: string[] }[] = [];
  // Trouble, and what to do about it, comes first among the notes.
  const trouble = [...p.owned, ...p.shares].filter((h) => h.health !== 'good').map((h) =>
    h.health === 'wrecked'
      ? `The ${h.place} in ${h.townName} is wrecked: it makes nothing until the builders have repaired it, at your cost.`
      : h.health === 'losing'
        ? `The ${h.place} in ${h.townName} is losing ${-h.profit} a day.`
        : `The ${h.place} in ${h.townName} makes only ${h.profit} a day.`,
  );
  // A building that stands empty (its business closed, or never opened): open a business in it, or sell it.
  const empty = p.buildings
    .filter((b) => b.empty)
    .map((b) =>
      b.word === emptyLabelOf('storefront')
        ? `${b.word} in ${b.townName} stands empty. Walk up to its door to open a business in it, or sell it (B, then L).`
        : `${b.word} in ${b.townName} stands empty. Sell it (B, then L), or leave it.`,
    );
  const loans = loanRows(p);
  const short = loans
    .filter((r) => r.income < r.payment)
    .map((r) => `${r.what} in ${r.townName} earns ${r.income} a day but its loan takes ${r.payment}: it's short ${r.payment - r.income} a day.`);
  const attention = [...trouble, ...empty, ...short];
  if (attention.length > 0) sections.push({ title: 'Needs attention', lines: attention });
  if (loans.length > 0) {
    sections.push({
      title: 'Bank Loans & Mortgages',
      lines: loans.map((r) => `${r.what}, ${r.townName}: owe ${coins(r.owed)}, ${r.daysLeft} days to go${r.missed > 0 ? `  !! ${r.missed} missed` : ''}`),
    });
  }
  if (p.buildingOffers.length > 0) sections.push({ title: 'Offers for your buildings (L to sell)', lines: p.buildingOffers });
  if (p.offers.length > 0) {
    sections.push({
      title: 'Offers for your businesses (S to sell)',
      lines: p.offers.map((o) => `${o.buyerName} offers ${coins(o.price)} for the ${o.place}, ${o.townName}: good until day ${o.untilDay}`),
    });
  }
  if (rows.length === 0) sections.push({ title: 'Nothing yet', lines: ['You own nothing and owe nothing. Walk up to a business owner and make an offer, or press P to buy a building.'] });
  return { summary, table, sections };
}
