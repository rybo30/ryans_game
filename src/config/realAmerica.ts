/**
 * "Real America" (the user, 2026-12-31, and his own numbers, 2027-01-01): a new game can start with modern American pay,
 * rent, home prices, mortgages, savings and taxes. Everything it changes is here, or is handed to `inAmerica` by the file
 * that owns it; the ordinary game's numbers (economy.ts) stay as they are. They're starting numbers: from day one wages,
 * prices and rents move with the market. See docs/REAL_AMERICA.md for where each came from.
 *
 * **A coin is a dollar.** The average job pays 200 a day, food is 25 and a home's rent is 75. Everything else costs ten
 * times what it does in the ordinary game, as pay does once its wages have settled.
 *
 * The world remembers which economy it has (`WorldState.economy`), and `useEconomy` puts the sheet's numbers to match
 * before anything reads them. So settings must be read when they're used, never copied when a file loads.
 */

import * as E from './economy';
import type { IndustryRule, ChainLinkRule } from './economy';

/** The economies a game can have. Missing on a world: the ordinary one. */
export type EconomyId = 'real-america';
export const isEconomyId = (id: unknown): id is EconomyId => id === 'real-america';

/** What everything without a real price costs, next to the ordinary game. */
export const TIMES = 10;

/** What each job pays in a year: medians for May 2025, U.S. Bureau of Labor Statistics. Only the differences between them are used. */
export const US_PAY = {
  farmWorker: 35_890,
  truckDriver: 58_640,
  constructionLaborer: 47_120,
  retailSalesperson: 35_410,
  bartender: 34_340,
  barber: 38_210,
  sewingMachineOperator: 36_670,
  printingPressOperator: 45_780,
  bankTeller: 43_030,
  policeOfficer: 76_210,
  vet: 130_100,
  /** Everybody's. */
  allJobs: 50_980,
} as const;

/** The average job's pay a day, and the least anybody may be paid (the user). */
export const AVERAGE_PAY = 200;
export const LEAST_PAY = 120;

/** A job's pay a day: as far above or below the average as it really is, to the nearest 5. */
export const payFor = (job: keyof typeof US_PAY): number => 5 * Math.round((AVERAGE_PAY * US_PAY[job]) / US_PAY.allJobs / 5);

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

/** The same for the businesses outside the chains. */
const SERVICE_JOBS: Readonly<Record<string, keyof typeof US_PAY>> = {
  bank: 'bankTeller',
  media: 'allJobs',
  vet: 'vet',
  creatureStore: 'retailSalesperson',
  kennel: 'retailSalesperson',
  trainer: 'retailSalesperson',
  pit: 'retailSalesperson',
};

const FOOD = 25;
/** A home's rent a day, shared by the people in it (the user). */
const HOME_RENT = 75;
/** Half of it: what one of two people pays. */
const ROOF = HOME_RENT / 2;

/** What the things with a real price of their own cost. */
const PRICES: Readonly<Record<string, number>> = { food: FOOD, coffee: 5, news: 5 };
const priceOf = (industry: IndustryRule): number => PRICES[industry.id] ?? industry.price * TIMES;

/** What a landlord keeps of a day's rent: some days nobody's in, and some of it goes on upkeep. */
export const LANDLORD = { emptyPercent: 6.5, upkeepPercent: 30, yieldPercentAYear: 7.4 } as const;
/** Cash flow: a home costs what a year's rent, less those, is a 7.4% return on. So it costs this many days of its rent. */
const DAYS_OF_RENT = (365 * (1 - LANDLORD.emptyPercent / 100) * (1 - LANDLORD.upkeepPercent / 100)) / (LANDLORD.yieldPercentAYear / 100);
export const HOME_PRICE = Math.round(HOME_RENT * DAYS_OF_RENT);
/** Building one costs this share of what it sells for, a load of bricks at a time. */
const BUILD_COST_PERCENT = 65;
const LOADS = Math.round((HOME_PRICE * BUILD_COST_PERCENT) / 100 / (E.BUILDING_INDUSTRY.price * TIMES));

/** How many times more a worker handles, so they bring in the same multiple of their pay as in the ordinary game. */
const handles = (kind: ChainLinkRule['kind'], industry: IndustryRule): number => (payFor(JOBS[kind]) * industry.price) / (E.WORK_RULES.minimumWage * priceOf(industry));

/** In the middle, $8,200 in the bank; on average, $62,900 (Federal Reserve, Survey of Consumer Finances, 2025). Halved for each of two adults. */
const SAVINGS = { median: 8_200 / 2, mean: 62_900 / 2 } as const;
const CUSHION = E.SPENDING_RULES.cushion * TIMES;

type Changes = Readonly<Record<string, unknown>>;
const ORDINARY = new Map<object, Record<string, unknown>>();
const AMERICAN = new Map<object, Record<string, unknown>>();
let current: EconomyId | undefined;

/** Changes some of an object's settings in Real America, and only there. */
export function inAmerica(target: object, changes: Changes): void {
  const now = target as Record<string, unknown>;
  ORDINARY.set(target, { ...Object.fromEntries(Object.keys(changes).map((k) => [k, now[k]])), ...ORDINARY.get(target) });
  AMERICAN.set(target, { ...AMERICAN.get(target), ...changes });
  if (current === 'real-america') put(target, changes);
}

/** Makes some of an object's coin amounts ten times as big in Real America. */
export function tenTimes<T extends object>(target: T, ...keys: (keyof T)[]): void {
  inAmerica(target, Object.fromEntries(keys.map((k) => [k, (target[k] as number) * TIMES])));
}

function put(target: object, values: Changes): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete (target as Record<string, unknown>)[key];
    else (target as Record<string, unknown>)[key] = value;
  }
}

/** Puts the economy sheet to this economy's numbers (undefined: the ordinary game's). Cheap when it already is. */
export function useEconomy(id: EconomyId | undefined): void {
  if (id === current) return;
  for (const [target, values] of id === 'real-america' ? AMERICAN : ORDINARY) put(target, values);
  current = id;
}

/** A line with its "(15 coins)" in this game's money. */
export const inMoney = (text: string): string => text.replace(/\b(\d+)(?= coins?\b)/gi, (n) => String(Number(n) * E.MONEY.times));

// --- pay and prices ---

const jobPay = Object.fromEntries([...Object.entries(JOBS), ...Object.entries(SERVICE_JOBS)].map(([kind, job]) => [kind, payFor(job)]));
inAmerica(E.JOB_PAY, jobPay);
for (const i of E.INDUSTRIES) {
  inAmerica(i, {
    price: priceOf(i),
    ...(i.maxPrice === undefined ? {} : { maxPrice: i.maxPrice * TIMES }),
    links: i.links.map((l) => ({ ...l, itemsPerWorker: l.itemsPerWorker * handles(l.kind, i) })),
  });
}
inAmerica(E.MONEY, { times: TIMES });
inAmerica(E.FOOD_PRICE, { basePrice: FOOD });
for (const range of Object.values(E.TOWN_BASE_PRICES)) inAmerica(range, { 0: FOOD, 1: FOOD });
// A storefront's rent is a home's; the middle links pay a quarter of it, as they do in the ordinary game.
inAmerica(E.FOOD_MARKET_RULES, { martaShopPrice: FOOD, rentPercent: (100 * HOME_RENT) / FOOD, middlemanRentPercent: (25 * HOME_RENT) / FOOD });
tenTimes(E.FOOD_MARKET_RULES, 'martaShopRent');
inAmerica(E.WORK_RULES, { foodCost: FOOD, livingCost: FOOD + Math.ceil(ROOF), minimumWage: LEAST_PAY });
tenTimes(E.WORK_RULES, 'homelessLivingCost', 'newcomerWageSpread', 'bidStepCoins');
inAmerica(E.WORK_RULES.playerWageChoices, { 0: LEAST_PAY, 1: 200, 2: 300, 3: 400 });
// The lowest legal pay is a number, not what it costs to live.
inAmerica(E.CHAIN_RULES, { livingWageSpare: -Infinity });
inAmerica(E.POLICE_PAY, { officerSalaryPerDay: payFor('policeOfficer') });
inAmerica(E.STAFFING_RULES, { salary: payFor('policeOfficer') });
tenTimes(E.STAFFING_RULES, 'rankRaise');

// --- homes, mortgages and money ---

inAmerica(E.HOME_RULES, { homeRent: HOME_RENT, roofRent: Math.ceil(ROOF), percentPerCoinOfProfit: E.HOME_RULES.percentPerCoinOfProfit / TIMES });
inAmerica(E.MARKET_RULES, { valueDaysOfRent: DAYS_OF_RENT });
// Three yearly rates, for 10, 20 and 30 years: Freddie Mac's 30-year average on December 24, 2026, and two estimates.
inAmerica(E.LOAN_RULES, { downPaymentPercents: [5, 10, 20], termDays: [3650, 7300, 10950], yearlyPercents: [6.3, 6.8, 7.21], buildDownPercent: 20 });
// A building has to promise what home prices are worked out from, and a business a few times that.
const BUILDING_RETURN = 100 / DAYS_OF_RENT;
inAmerica(E.INVEST_RULES, { buildingReturnPercent: BUILDING_RETURN, riskPremiumPercent: BUILDING_RETURN * 1.5, businessRiskMultiple: 4, firstLoanDownPercent: 10 });
tenTimes(E.INVEST_RULES, 'minInvestorSavings', 'keepAfterBuying');
tenTimes(E.BUILDING_BID_RULES, 'from', 'cushion', 'sellBelow');
// (At three times what it's worth, nothing here pays for itself in three months.)
inAmerica(E.BUILDING_BID_RULES, { mostPercent: 120 });
inAmerica(E.UTILITY_RULES, { homeCoinsPerDay: 5 });
// The average savings account pays 0.39% a year (FDIC figures, December 2026).
// Banks start with enough between them to buy every building and business there is, and a half more (about 170 million, two
// months in; the nine have 225 million, and people 26). They lend that and nothing else, so the only new money is newborns'.
inAmerica(E.BANK_RULES, { depositInterestBasisPointsPerDay: 39 / 365, startingMoney: 25_000_000, reservePercent: 100 });
tenTimes(E.BANK_RULES, 'cashOnHand');
inAmerica(E.STARTING_SAVINGS, SAVINGS);
// People spend most of their pay (Americans save about one dollar in twenty), and some of what they've got: at the average,
// half of what the average job leaves after food and rent.
inAmerica(E.SPENDING_RULES, { cushion: CUSHION, wantsPercentOfPay: 95, wantsPercentOfSavings: (50 * (AVERAGE_PAY - FOOD - ROOF)) / (SAVINGS.mean - CUSHION) });

// --- councils and taxes ---

// The average state and local sales tax is 7.53% (Tax Foundation, July 2026), and the only tax on being rich is the user's (2027-01-01):
// 75% of cash over 250,000, every 30 days (a million barely touched anybody; see docs/REAL_AMERICA.md).
inAmerica(E.COUNCIL_RULES, { wage: payFor('allJobs'), salesTaxPercent: 8, allowancePerDay: FOOD + 5 });
tenTimes(E.COUNCIL_RULES, 'reserveCoins', 'allowanceBelowSavings', 'vetSubsidyPerDay');
tenTimes(E.POLICY_RANGES.allowancePerDay, 'max');
inAmerica(E.WEALTH_RULES, { bands: [{ from: 250_000, percent: 75 }] });
tenTimes(E.PRESIDENT_TAX_RULES, 'leastProfit', 'overAMeal', 'mostAllowance');
tenTimes(E.ELECTION_AD_RULES, 'coinsPerVoterForHalf', 'leastWealth');
tenTimes(E.DECISION_RULES, 'minBribe');
tenTimes(E.VOTING_RULES, 'appealCapThousands');

// --- crime, creatures and the rest: ten times ---

tenTimes(E.JUSTICE_RULES, 'fine');
tenTimes(E.GANG_RULES, 'minDemand');
inAmerica(E.GANG_RULES, { bidsWithWages: true });
inAmerica(E.SHOP_RENT_RULES, { stepPercent: 1 });
tenTimes(E.CAREER_RULES, 'minSharePerDay', 'reserve');
tenTimes(E.LUXURY_RULES, 'comfortableSavings');
tenTimes(E.LEADER_RULES, 'coinsPerPoint');
tenTimes(E.SMUGGLING_RULES, 'bribe');
tenTimes(E.JOKE_GOODS_RULES, 'savingsPerExtraCoin', 'mostADay', 'keepForFood');
tenTimes(E.WAR_RULES, 'leastTrade', 'costPerMember', 'leastTribute');
tenTimes(E.POLICE_RULES, 'protectionFee');
tenTimes(E.PIT_RULES, 'admission', 'entryFee');
tenTimes(E.ARENA_RULES, 'seatSavings', 'boxSavings');
tenTimes(E.BET_RULES, 'minStake');
tenTimes(E.CATCHER_RULES, 'giveUpBelowCoins');
tenTimes(E.KENNEL_RULES, 'usualFee', 'maxFee');
tenTimes(E.TREE_RULES, 'pricePerTree');
tenTimes(E.TRAINING_RULES, 'usualFee', 'maxFee');
// (Enough to pay a vet.)
inAmerica(E.VET_RULES, { fee: 75 });
tenTimes(E.CREATURE_STORE_RULES, 'cashUpToPrice');
tenTimes(E.CREATURE_OWNER_RULES, 'savingsPerCreature', 'sellBelowSavings');
inAmerica(E.CLINIC_RULES, { basePrice: FOOD });
tenTimes(E.CLINIC_RULES, 'openingCash');
tenTimes(E.ASSASSIN_RULES, 'playerKeeps', 'fine', 'filthyRich', 'movesOnWith');
tenTimes(E.WITNESS_RULES.fines, 'demanded-job', 'demanded-cut', 'robbed', 'extorted', 'forced-sale', 'wrecked');

/** What building.ts's own rules become: see BUILD_RULES in constructionSimulation.ts. */
export const AMERICAN_BUILDING = {
  loadsPerBuilding: LOADS,
  // (The user, 2027-01-01: builders start on homes sooner.)
  bedsTakenToBuildPercent: 75,
  // (A pair of floors holds a storefront and two homes.)
  loadsPerFloor: Math.round(LOADS * 1.5),
  loadsPerBuilderPerDay: handles('builder', E.BUILDING_INDUSTRY),
} as const;
