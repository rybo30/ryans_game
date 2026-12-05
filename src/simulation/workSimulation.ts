/**
 * Work and living costs: everyone pays a little each day to live, and
 * businesses can take on workers for a wage.
 *
 * Legit work is meant to be scarce and badly paid (see "People and careers"
 * in docs/WORLD_SIMULATION.md). An owner hires only once the business has
 * been making enough money for a while, must pay at least the minimum
 * wage, and lets workers go when the business keeps losing money and looks
 * like it could go under. A new owner reviews the staff on their own terms,
 * which can mean a pay cut or the sack.
 */

import type { FoodMarketState } from './foodMarketSimulation';
import type { PersonState } from './people';

export const WORK_RULES = {
  /** What a day of living costs: food and a roof. */
  livingCost: 6,
  /** Of that, what goes on food, bought at the town's shops. The rest is the roof. */
  foodCost: 4,
  /** Living rough is cheaper. */
  homelessLivingCost: 2,
  /** The lowest daily wage anyone may pay. Barely more than living costs. */
  minimumWage: 8,
  /** The most an owner will pay, as a percentage of the minimum wage (1000%: 80 coins a day, effectively no ceiling). */
  maxWagePercent: 1000,
  /** A shop has room for one worker for every this many tiles of floor (its building's width times height)... */
  floorTilesPerWorker: 12,
  /** ...but always room for at least one, and never more than this many. */
  maxWorkersPerShop: 2,
  /** How many days of profit an owner keeps in mind when deciding. */
  profitDaysRemembered: 7,
  /** An owner hires once the average daily profit is at least this percentage of the minimum wage. */
  hireAtProfitPercent: 200,
  /** Days to wait after hiring before hiring again. */
  daysBetweenHires: 7,
  /** Of the average profit above the hiring line, the share an owner adds to a new worker's wage. */
  wageShareOfExtraProfitPercent: 10,
  /**
   * Bidding for workers (the user's choice, 2026-12-02): an owner who wants
   * a hand when nobody is looking for work raises the offer by this much,
   * up to what the hand would be worth to them...
   */
  bidStepCoins: 1,
  /** ...and lowers it again by the same step when hiring with at least this many looking for work. */
  plentyOfSeekers: 3,
  /** An owner lets someone go after this many losing days in a row... */
  fireAfterLosingDays: 3,
  /** ...if the business and the owner's savings together would cover the wages for fewer than this many days. */
  fireWhenWagesLastDays: 10,
} as const;

/** Someone employed at a business. */
export interface Worker {
  personId: string;
  /** Coins a day. Never below the minimum wage. */
  wage: number;
  /** The day they were taken on. */
  hiredDay: number;
  /** A farm's truck driver. Anyone else does the business's usual work (a farm hand works the fields). */
  duty?: 'driver';
}

// --- living costs ---

/** What a day of living costs this person. */
export function livingCost(person: PersonState): number {
  return person.homeless ? WORK_RULES.homelessLivingCost : WORK_RULES.livingCost;
}

/** What a day's food costs this person. Living rough, everything they spend goes on food. */
export function foodCost(person: PersonState): number {
  return person.homeless ? WORK_RULES.homelessLivingCost : WORK_RULES.foodCost;
}

/**
 * The person pays for today's living, as far as their money goes: food
 * first, then the roof. `food` is what they spent on food (which goes to
 * the town's shops); `short` is what they couldn't pay.
 */
export function payLivingCosts(person: PersonState): { person: PersonState; food: number; short: number } {
  const cost = livingCost(person);
  const paid = Math.min(cost, Math.max(0, person.bank));
  return { person: { ...person, bank: person.bank - paid }, food: Math.min(paid, foodCost(person)), short: cost - paid };
}

// --- how the business is doing ---

/** Adds a day's profit to what the owner remembers, forgetting the oldest days. */
export function rememberProfit(market: FoodMarketState, profit: number): FoodMarketState {
  return { ...market, profitHistory: [...market.profitHistory, profit].slice(-WORK_RULES.profitDaysRemembered) };
}

/** The average daily profit the owner remembers, rounded down; 0 if they remember nothing yet. */
export function averageProfit(market: FoodMarketState): number {
  const history = market.profitHistory;
  if (history.length === 0) return 0;
  return Math.floor(history.reduce((sum, p) => sum + p, 0) / history.length);
}

/** Extra a driver is paid each day on top of the wage (the user's call, 2026-12-05, for the long hauls). */
export const DRIVER_BONUS = 2;

/** What a worker is paid each day: their wage, and a driver's bonus. */
export const paidOf = (worker: Worker): number => worker.wage + (worker.duty === 'driver' ? DRIVER_BONUS : 0);

/** What the business pays its workers each day. */
export function wageBill(market: FoodMarketState): number {
  return market.workers.reduce((sum, w) => sum + paidOf(w), 0);
}

// --- hiring ---

/** The most anyone is paid. */
export function maxWage(): number {
  return Math.floor((WORK_RULES.minimumWage * WORK_RULES.maxWagePercent) / 100);
}

/** The average profit at which an owner starts hiring. */
export function hiringLine(): number {
  return (WORK_RULES.minimumWage * WORK_RULES.hireAtProfitPercent) / 100;
}

/**
 * The daily wage an owner offers, given how well the business has been
 * doing: the minimum wage, plus a share of any profit above the hiring line.
 */
export function offeredWage(averageDailyProfit: number): number {
  const extra = Math.max(0, averageDailyProfit - hiringLine());
  const wage = WORK_RULES.minimumWage + Math.floor((extra * WORK_RULES.wageShareOfExtraProfitPercent) / 100);
  return Math.min(maxWage(), wage);
}

// --- bidding for workers ---

/** The wage an owner offers a new hand today: the usual offer, or more if they've had to bid for workers. */
export function wageToOffer(market: FoodMarketState): number {
  // An owner who sets the wage by hand offers that, and nothing else.
  if (market.setWage !== undefined) return market.setWage;
  return Math.max(offeredWage(averageProfit(market)), market.wageOffer ?? 0);
}

/**
 * The most an owner will bid for a hand: a coin less than a day of their
 * work brings in (`workerEarns`, where each hand's output has a price), or
 * else as much as the business makes a day on average over the usual
 * offer, so taking them on doesn't put it in the red. Never below the
 * usual offer.
 */
export function mostToBid(market: FoodMarketState, workerEarns?: number): number {
  const usual = offeredWage(averageProfit(market));
  const most = workerEarns !== undefined ? Math.floor(workerEarns) - 1 : usual + Math.max(0, Math.floor(averageProfit(market)));
  return Math.max(usual, most);
}

/** Nobody came for the job: the owner offers a step more next time, up to `most`. */
export function raiseOffer(market: FoodMarketState, most: number): FoodMarketState {
  if (market.setWage !== undefined) return market;
  const next = Math.min(most, wageToOffer(market) + WORK_RULES.bidStepCoins);
  return next > offeredWage(averageProfit(market)) ? { ...market, wageOffer: next } : market;
}

/** Plenty came for the job: the owner offers a step less next time, back down to the usual offer. */
export function easeOffer(market: FoodMarketState): FoodMarketState {
  if (market.wageOffer === undefined) return market;
  const next = market.wageOffer - WORK_RULES.bidStepCoins;
  if (next > offeredWage(averageProfit(market))) return { ...market, wageOffer: next };
  const { wageOffer: _done, ...usual } = market;
  return usual;
}

/** How many workers a shop has room for, from the size of its building: bigger shops hire more people. */
export function staffRoom(building: { width: number; height: number }): number {
  const room = Math.floor((building.width * building.height) / WORK_RULES.floorTilesPerWorker);
  return Math.max(1, Math.min(WORK_RULES.maxWorkersPerShop, room));
}

/**
 * Whether an owner wants to take someone on: the shop has room (`room`
 * workers, from staffRoom), it has made enough over the last week, after
 * the wages it already pays, and it hasn't just hired.
 *
 * Where each worker's own output has a price (`workerEarns`: what a day of
 * one more miner's or maker's work brings in, less what it's made from),
 * the owner hires as long as that is more than the wage they'd offer,
 * whatever the business made last week: each pair of hands pays for itself.
 */
export function wantsToHire(market: FoodMarketState, day: number, room = 1, daysBetweenHires: number = WORK_RULES.daysBetweenHires, workerEarns?: number): boolean {
  if (market.wrecked || market.workers.length >= room) return false;
  if (market.profitHistory.length < WORK_RULES.profitDaysRemembered) return false;
  if (workerEarns !== undefined ? workerEarns <= wageToOffer(market) : averageProfit(market) < hiringLine()) return false;
  const lastHire = Math.max(-Infinity, ...market.workers.map((w) => w.hiredDay));
  return day - lastHire >= daysBetweenHires;
}

export function hire(market: FoodMarketState, personId: string, wage: number, day: number, duty?: 'driver'): FoodMarketState {
  if (wage < WORK_RULES.minimumWage) throw new Error(`A wage of ${wage} is below the minimum wage`);
  return { ...market, workers: [...market.workers, { personId, wage, hiredDay: day, ...(duty ? { duty } : {}) }] };
}

// --- letting people go ---

/**
 * Whether the owner has to let someone go: the business has lost money
 * several days running, and what's left in the till and the owner's
 * savings wouldn't pay the wages for long.
 */
export function mustLetSomeoneGo(market: FoodMarketState, ownerBank: number): boolean {
  if (market.workers.length === 0) return false;
  const recent = market.profitHistory.slice(-WORK_RULES.fireAfterLosingDays);
  if (recent.length < WORK_RULES.fireAfterLosingDays || recent.some((p) => p >= 0)) return false;
  const money = Math.max(0, market.cash) + Math.max(0, ownerBank);
  return money < wageBill(market) * WORK_RULES.fireWhenWagesLastDays;
}

/** Lets the most recently hired worker go (of those `which` picks out, if given). */
export function letGo(market: FoodMarketState, which: (worker: Worker) => boolean = () => true): { market: FoodMarketState; worker: Worker } {
  const worker = [...market.workers].reverse().find(which);
  if (!worker) throw new Error(`${market.id} has nobody of that kind to let go`);
  return { market: { ...market, workers: market.workers.filter((w) => w !== worker) }, worker };
}

/** What a new owner does about one worker. */
export interface StaffChange {
  personId: string;
  change: 'fired' | 'pay-cut';
  /** The new wage after a pay cut; the old wage for someone fired. */
  wage: number;
}

/**
 * A new owner reviews the staff on their own terms. They owe the old
 * owner's workers nothing, so anyone paid above the minimum wage gets cut
 * to it, and they keep only as many workers as recent profits pay for,
 * letting the newest go first.
 */
export function reviewStaffForNewOwner(market: FoodMarketState): { market: FoodMarketState; changes: StaffChange[] } {
  const profit = averageProfit(market);
  const wage = WORK_RULES.minimumWage;
  const affordable = Math.max(0, Math.floor(profit / wage));
  const changes: StaffChange[] = [];
  const kept: Worker[] = [];
  market.workers.forEach((worker, i) => {
    if (i >= affordable) {
      changes.push({ personId: worker.personId, change: 'fired', wage: worker.wage });
    } else if (worker.wage > wage) {
      changes.push({ personId: worker.personId, change: 'pay-cut', wage });
      kept.push({ ...worker, wage });
    } else {
      kept.push(worker);
    }
  });
  return { market: { ...market, workers: kept }, changes };
}

// --- businesses that move goods (warehouses, depots) ---

/**
 * How a business that moves goods got on today: whether it had more to
 * move than its people could manage, and how many people's worth of work
 * went unused.
 */
export interface Workload {
  short: boolean;
  idle: number;
}

/** How a business that moves goods staffs up and down. */
export interface MovingStaff {
  /** The most people it takes on, besides the owner. */
  maxStaff: number;
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: number;
  /** It lets someone go when this many people's worth of work went unused. */
  idleToLetGo: number;
}

/**
 * Whether it takes someone on: it had more to move than it could, and it's
 * doing well enough to pay them. With nobody to move anything it can't earn
 * a coin, so it takes on its first as soon as there's work waiting.
 * `movers` is how many it has moving goods (all its workers, unless given).
 */
export function wantsHelp(market: FoodMarketState, load: Workload, day: number, staff: MovingStaff, movers = market.workers.length): boolean {
  if (!load.short || market.wrecked || movers >= staff.maxStaff) return false;
  const lastHire = Math.max(-Infinity, ...market.workers.map((w) => w.hiredDay));
  if (day - lastHire < staff.daysBetweenChanges) return false;
  if (movers === 0) return true;
  return market.profitHistory.length >= WORK_RULES.profitDaysRemembered && averageProfit(market) >= hiringLine();
}

/** Whether it has someone too many: plenty of work went unused, and its last hire has had time to settle in. */
export function helpTooMany(market: FoodMarketState, load: Workload, day: number, staff: MovingStaff, movers = market.workers.length): boolean {
  if (movers === 0 || load.short || load.idle < staff.idleToLetGo) return false;
  const lastHire = Math.max(...market.workers.map((w) => w.hiredDay));
  return day - lastHire >= staff.daysBetweenChanges;
}
