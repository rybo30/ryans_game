/**
 * The chain engine (2026-12-10): one set of rules for every industry, the game's version of the economy calculator
 * (src/economy/economyModel.ts, docs/ECONOMY_ENGINE.md). An industry is data (config/economy.ts): a price, and a chain
 * of links from the bottom (a farm) to the till (a shop).
 *
 * Each day:
 * 1. The tills sell what people pay for, at the industry's price. Nothing is stocked or trucked: an item sold at a
 *    till was grown, carried and sold by the links behind it.
 * 2. Every coin taken at a till is shared up the chain: each link gets its share, split evenly between the businesses
 *    of that link serving the till's town. A link missing there leaves its share with the till.
 * 3. Each business staffs for the items it handles: one worker for every `itemsPerWorker` a day (smoothed over a few
 *    days). It moves its wage within the range: up when it can't find the workers it needs and can afford more, down
 *    when it is fully staffed and people are out of work, or when it loses money.
 * 4. The industry moves its price within its range: up when a link is short of workers, down when people are out of
 *    work, never so low that a link's worker brings in less than the minimum wage.
 *
 * Pure functions only: world.ts moves the money and the people. No Phaser code.
 */

import { CHAIN_RULES, COFFEE_RULES, HOME_RULES, INDUSTRIES, JOB_PAY, WORK_RULES, type ChainLinkRule, type IndustryRule } from '../config/economy';
import { countyOf } from '../world/worldMap';
import { townOfBuilding } from './people';
import type { FoodMarketState } from './foodMarketSimulation';

export { CHAIN_RULES, INDUSTRIES };

/** The link a business is in, in this industry, or undefined if it isn't in the industry. */
export function linkOf(industry: IndustryRule, kind: FoodMarketState['kind']): ChainLinkRule | undefined {
  return industry.links.find((l) => l.kind === kind);
}

/**
 * The link a business is in, in this industry, or undefined: its kind must be one of the industry's links, and its
 * material one of the industry's materials (a stone quarry is in building, a gold mine in luxury).
 */
export function linkFor(industry: IndustryRule, business: Pick<FoodMarketState, 'kind' | 'material' | 'crop'>): ChainLinkRule | undefined {
  if (industry.materials && !(business.material && industry.materials.includes(business.material))) return undefined;
  // A farm is in food if it grows food, or in the industry of the crop it grows.
  if (business.kind === 'farm' && business.crop !== industry.crop) return undefined;
  return linkOf(industry, business.kind);
}

/** The industry a business is in, and its link there, or undefined if it's in none. */
export function chainOf(business: Pick<FoodMarketState, 'kind' | 'material' | 'crop'>): { industry: IndustryRule; link: ChainLinkRule } | undefined {
  for (const industry of INDUSTRIES) {
    const link = linkFor(industry, business);
    if (link) return { industry, link };
  }
  return undefined;
}

/** The till: the last link, where people buy. */
export function tillLink(industry: IndustryRule): ChainLinkRule {
  return industry.links[industry.links.length - 1];
}

/**
 * The lowest an industry's price may go: the bottom of its range, but never so low that any of its links' workers
 * would bring in less than the minimum wage.
 */
export function priceFloor(industry: IndustryRule, minWage: number = WORK_RULES.minimumWage): number {
  const range = (industry.price * CHAIN_RULES.priceRangePercent.min) / 100;
  const pays = industry.links.map((l) => minWage / ((l.sharePercent / 100) * l.itemsPerWorker));
  return Math.max(range, ...pays);
}

/** The highest an industry's price may go: the top of its range (or its `maxPrice`), or what pays its workers `minWage` if that's more. */
export function priceCeiling(industry: IndustryRule, minWage: number = WORK_RULES.minimumWage): number {
  const top = Math.min((industry.price * CHAIN_RULES.priceRangePercent.max) / 100, industry.maxPrice ?? Infinity);
  return Math.max(top, priceFloor(industry, minWage));
}

/**
 * The living wage (the user, 2026-12-10): the least a chain business pays, a meal at `mealPrice`, a room's rent at
 * `rentPercent` of the usual (as `roofRent` works it out), and
 * `livingWageSpare` coins over; never below the minimum wage.
 */
export function livingWage(mealPrice: number, rentPercent = 100): number {
  return Math.max(WORK_RULES.minimumWage, Math.ceil(mealPrice + roomRent(rentPercent) + CHAIN_RULES.livingWageSpare));
}

/** A room's rent for a day at `rentPercent` of the usual, in whole coins. */
export function roomRent(rentPercent = 100): number {
  return Math.max(1, Math.round((HOME_RULES.roofRent * rentPercent) / 100));
}

/** What the till charges, with the price where it has drifted to: a whole coin, never below the floor's whole coin. */
export function tillPrice(industry: IndustryRule, drifted: number = industry.price, minWage: number = WORK_RULES.minimumWage): number {
  return Math.max(1, Math.ceil(priceFloor(industry, minWage) - 1e-9), Math.round(drifted));
}

/** What a till sold today. */
export interface TillSale {
  coins: number;
  items: number;
}

/** What a business took in today, and the items it handled for it. */
export interface ChainTake {
  coins: number;
  items: number;
}

/**
 * Shares each till's takings up the chain. Returns what every business in the industry took (tills included, keeping
 * their own share and any share whose link is missing near them). Whole coins: each link's share is rounded down, and
 * what rounding leaves stays with the till; a link's coins are split evenly, the odd coins going to its first
 * businesses by id. Wrecked businesses take nothing. Money is never made or lost: the takes add up to the sales.
 */
export function shareUpChain(
  industry: IndustryRule,
  markets: Readonly<Record<string, FoodMarketState>>,
  sales: Readonly<Record<string, TillSale>>,
): Record<string, ChainTake> {
  const takes: Record<string, ChainTake> = {};
  const add = (id: string, coins: number, items: number) => {
    const t = (takes[id] ??= { coins: 0, items: 0 });
    t.coins += coins;
    t.items += items;
  };
  // The open businesses of each link, by town and by county.
  const open = Object.values(markets)
    .filter((m) => !m.wrecked && !m.dispute && linkFor(industry, m))
    .sort((a, b) => a.id.localeCompare(b.id));
  const byTown = new Map<string, FoodMarketState[]>();
  const byCounty = new Map<string, FoodMarketState[]>();
  for (const m of open) {
    const town = townOfBuilding(m.buildingId);
    const tk = `${m.kind}|${m.material ?? ''}|${town}`;
    const ck = `${m.kind}|${m.material ?? ''}|${countyOf(town)}`;
    byTown.set(tk, [...(byTown.get(tk) ?? []), m]);
    byCounty.set(ck, [...(byCounty.get(ck) ?? []), m]);
  }
  const serving = (link: ChainLinkRule, town: string, material: string): FoodMarketState[] => {
    const county = byCounty.get(`${link.kind}|${material}|${countyOf(town)}`) ?? [];
    if (link.area === 'county') return county;
    return byTown.get(`${link.kind}|${material}|${town}`) ?? county;
  };
  const till = tillLink(industry);
  for (const tillId of Object.keys(sales).sort()) {
    const sale = sales[tillId];
    const shop = markets[tillId];
    if (!shop || sale.coins <= 0) {
      if (shop) add(tillId, 0, sale.items);
      continue;
    }
    const town = townOfBuilding(shop.buildingId);
    let kept = sale.coins;
    for (const link of industry.links) {
      if (link === till) continue;
      const businesses = serving(link, town, shop.material ?? '');
      if (businesses.length === 0) continue;
      const coins = Math.floor((sale.coins * link.sharePercent) / 100);
      const each = Math.floor(coins / businesses.length);
      const odd = coins - each * businesses.length;
      businesses.forEach((b, n) => add(b.id, each + (n < odd ? 1 : 0), sale.items / businesses.length));
      kept -= coins;
    }
    add(tillId, kept, sale.items);
  }
  return takes;
}

/** The items a business staffs for: what it handled today, smoothed with the days before. */
export function smoothedHandled(before: number | undefined, today: number): number {
  if (before === undefined) return today;
  const days = CHAIN_RULES.handledDays;
  return (before * (days - 1) + today) / days;
}

/**
 * The workers a business needs for the items it handles. The owner serves the first worker's worth themselves
 * (2026-12-10), so a small business hires nobody, and one worker is hired only for a full worker's work beyond that: a
 * business never pays a wage its work can't cover. `extraWork` is how much more each of them gets done than usual (0.1 is
 * a tenth more; see coffeeBoost).
 */
export function workersNeeded(link: ChainLinkRule, handled: number, extraWork = 0): number {
  return Math.max(0, Math.ceil(handled / (link.itemsPerWorker * (1 + extraWork)) - 1e-9) - 1);
}

/** How much more a town's workers get done for the coffee it drinks: `cups` a day between `people`, up to a cup each (0.1 is a tenth more). */
export function coffeeBoost(cups: number, people: number): number {
  return (Math.min(1, cups / Math.max(1, people)) * COFFEE_RULES.mostExtraWorkPercent) / 100;
}

/** A business's wage before it has one of its own: what its kind usually pays, or the minimum wage. */
export function startingWage(kind?: string): number {
  return (kind === undefined ? undefined : JOB_PAY[kind]) ?? WORK_RULES.minimumWage;
}

/** What a worker is paid for a drifting wage: whole coins, never below the minimum wage. */
export function wagePaid(level: number, minWage: number = WORK_RULES.minimumWage): number {
  return Math.max(minWage, Math.round(level));
}

/**
 * A business's wage for tomorrow, moved within the range: up a step if it was short of workers and its takings can
 * pay the higher wage to everyone it needs; down a step if it's losing money, or fully staffed while too many people
 * in its county are out of work.
 */
export function nextWage(wage: number, day: { short: boolean; coins: number; needed: number; profit: number; joblessPercent: number; minWage?: number }): number {
  const step = 1 + CHAIN_RULES.wageStepPercent / 100;
  const canAfford = day.needed > 0 && day.coins / day.needed >= wage * step;
  let next = wage;
  if (day.short && canAfford) next = wage * step;
  else if (day.profit < 0 || (!day.short && day.joblessPercent > CHAIN_RULES.joblessToLowerPercent)) next = wage / step;
  return Math.max(day.minWage ?? WORK_RULES.minimumWage, next);
}

/**
 * An industry's price for tomorrow, moved within its range (2026-12-10): up a step if, across the world, it was short of
 * more than `shortToRaisePercent` of the workers it needs (and people aren't out of work), down a step otherwise. So it
 * settles where the work it brings just matches the people to do it. (A band where it stayed put kept food at its top
 * for years: an industry is almost always a little short somewhere.) `shortPercent` is the share of its needed workers
 * it lacked.
 */
export function nextPrice(industry: IndustryRule, price: number, shortPercent: number, joblessPercent: number, minWage: number = WORK_RULES.minimumWage): number {
  const step = 1 + CHAIN_RULES.priceStepPercent / 100;
  const tooFew = shortPercent > CHAIN_RULES.shortToRaisePercent && joblessPercent <= CHAIN_RULES.joblessToLowerPercent;
  const next = tooFew ? price * step : price / step;
  return Math.min(priceCeiling(industry, minWage), Math.max(priceFloor(industry, minWage), next));
}
