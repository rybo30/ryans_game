/**
 * "Real America" (the user, 2026-12-31): a new game can start with real American
 * pay, rent, savings and taxes. Everything it changes is here, each number with
 * where it came from; the rest of the economy sheet (economy.ts) stays as it is.
 * These are starting numbers: from day one wages, prices and rents move with the
 * market, as in any game. See docs/REAL_AMERICA.md.
 *
 * **A coin is 5 dollars.** At that rate the ordinary game already matches
 * America on the minimum wage ($7.25 an hour for 40 hours a week is $41 for
 * each day of the week: 8 coins) and on food (about $15 a day: 3 coins), so
 * story prices and everything else in coins still make sense.
 *
 * The world remembers which economy it has (`WorldState.economy`), and
 * `useEconomy` puts the sheet's numbers to match before anything reads them.
 */

import {
  BANK_RULES,
  CHAIN_RULES,
  COUNCIL_RULES,
  HOME_RULES,
  INDUSTRIES,
  JOB_PAY,
  POLICE_PAY,
  SPENDING_RULES,
  STAFFING_RULES,
  STARTING_SAVINGS,
  WEALTH_RULES,
  WORK_RULES,
  type ChainLinkRule,
  type IndustryRule,
} from './economy';

/** The economies a game can have. Missing on a world: the ordinary one. */
export type EconomyId = 'real-america';
export const isEconomyId = (id: unknown): id is EconomyId => id === 'real-america';

export const DOLLARS_PER_COIN = 5;

/** Coins for each day of the week, from a year's dollars. */
export const coinsADay = (dollarsAYear: number): number => Math.round(dollarsAYear / 365 / DOLLARS_PER_COIN);

/** What each job pays in a year: medians for May 2025, U.S. Bureau of Labor Statistics. */
export const US_PAY = {
  farmWorker: 35_890,
  truckDriver: 58_640,
  constructionLaborer: 47_120,
  retailSalesperson: 35_410,
  bartender: 34_340,
  barber: 38_210,
  sewingMachineOperator: 36_670,
  printingPressOperator: 45_780,
  policeOfficer: 76_210,
  /** Everybody's. */
  allJobs: 50_980,
} as const;

/** The American job closest to each kind of business's. */
const JOBS: Readonly<Record<ChainLinkRule['kind'], keyof typeof US_PAY>> = {
  farm: 'farmWorker',
  distributor: 'truckDriver',
  depot: 'retailSalesperson',
  shop: 'retailSalesperson',
  mine: 'constructionLaborer',
  factory: 'printingPressOperator',
  luxury: 'retailSalesperson',
  builder: 'constructionLaborer',
  mill: 'printingPressOperator',
  workshop: 'sewingMachineOperator',
  clothing: 'retailSalesperson',
  brewery: 'printingPressOperator',
  tavern: 'bartender',
  barber: 'barber',
  sawmill: 'printingPressOperator',
  joinery: 'constructionLaborer',
  furniture: 'retailSalesperson',
  papermill: 'printingPressOperator',
  press: 'printingPressOperator',
  newsstand: 'retailSalesperson',
  roaster: 'printingPressOperator',
  cafe: 'bartender',
};

/** What doesn't cost in America what it costs in the game: a coffee or a paper is about $5, not $15. */
const PRICES: Readonly<Record<string, number>> = { coffee: 1, news: 1 };

/** Half of a two-bedroom at $1,900 a month (the median asking rent, Zumper, November 2026), for each day. */
const RENT = Math.round((1900 * 12) / 365 / 2 / DOLLARS_PER_COIN);

/** An industry as it runs in America: real pay, with each worker bringing in the same multiple of their pay as in the ordinary game. */
function americanLinks(industry: IndustryRule): ChainLinkRule[] {
  const price = PRICES[industry.id] ?? industry.price;
  return industry.links.map((l) => ({ ...l, itemsPerWorker: (l.itemsPerWorker * coinsADay(US_PAY[JOBS[l.kind]]) * industry.price) / (WORK_RULES.minimumWage * price) }));
}

/** Every setting it changes: the object in the sheet, and what it gets. */
const CHANGES: readonly (readonly [object, Readonly<Record<string, unknown>>])[] = [
  ...INDUSTRIES.map((i) => [i, { price: PRICES[i.id] ?? i.price, links: americanLinks(i) }] as const),
  [JOB_PAY, Object.fromEntries(Object.entries(JOBS).map(([kind, job]) => [kind, coinsADay(US_PAY[job])]))],
  [HOME_RULES, { roofRent: RENT }],
  [WORK_RULES, { livingCost: WORK_RULES.foodCost + RENT }],
  // No law says a wage has to be enough to live on: only the federal minimum.
  [CHAIN_RULES, { livingWageSpare: -Infinity }],
  [COUNCIL_RULES, {
    wage: coinsADay(US_PAY.allJobs),
    // The average state and local sales tax: 7.53% (Tax Foundation, July 2026).
    salesTaxPercent: 8,
  }],
  [POLICE_PAY, { officerSalaryPerDay: coinsADay(US_PAY.policeOfficer) }],
  [STAFFING_RULES, { salary: coinsADay(US_PAY.policeOfficer) }],
  // There's no tax on being rich.
  [WEALTH_RULES, { bands: [] }],
  // The average savings account pays 0.39% a year (FDIC figures, December 2026).
  [BANK_RULES, { depositInterestBasisPointsPerDay: 39 / 365 }],
  // A family has $8,200 in the bank in the middle, and $62,900 on average (Federal Reserve, Survey of Consumer Finances, 2025). Halved for each of two adults.
  [STARTING_SAVINGS, { median: 8_200 / 2 / DOLLARS_PER_COIN, mean: 62_900 / 2 / DOLLARS_PER_COIN }],
  // With that much more in the bank, a smaller share of it is spent each day: together, about what people there earn.
  [SPENDING_RULES, { wantsPercentOfSavings: wantsPercent() }],
];

/** The share of savings that, at the average, spends what the average job pays after food and rent. */
function wantsPercent(): number {
  const mean = 62_900 / 2 / DOLLARS_PER_COIN;
  return (100 * (coinsADay(US_PAY.allJobs) - WORK_RULES.foodCost - RENT)) / (mean - SPENDING_RULES.cushion);
}

/** The ordinary game's numbers, kept to put back. */
const ORDINARY = CHANGES.map(([target, to]) => [target, Object.fromEntries(Object.keys(to).map((k) => [k, (target as Record<string, unknown>)[k]]))] as const);

let current: EconomyId | undefined;

/** Puts the economy sheet to this economy's numbers (undefined: the ordinary game's). Cheap when it already is. */
export function useEconomy(id: EconomyId | undefined): void {
  if (id === current) return;
  for (const [target, to] of id === 'real-america' ? CHANGES : ORDINARY) {
    for (const [key, value] of Object.entries(to)) {
      if (value === undefined) delete (target as Record<string, unknown>)[key];
      else (target as Record<string, unknown>)[key] = value;
    }
  }
  current = id;
}
