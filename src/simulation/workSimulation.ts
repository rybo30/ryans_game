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
import { WORK_RULES, DRIVER_BONUS } from '../config/economy';
export { WORK_RULES, DRIVER_BONUS };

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

/**
 * What someone spends on food each day: the food cost, or a share of their
 * savings (WORK_RULES.foodPercentOfSavings) if that is more, as far as
 * their money goes. 2026-12-07: food spending follows what people have.
 */
export function foodSpendOf(person: PersonState, spendsSurplus = true): number {
  const share = Math.floor((Math.max(0, person.bank) * WORK_RULES.foodPercentOfSavings) / 100);
  const usual = Math.min(WORK_RULES.foodSpendCap, Math.max(foodCost(person), share));
  // The rich spend part of their excess savings too (2026-12-07), so idle money reaches the shops.
  const excess = Math.max(0, person.bank - WORK_RULES.richSavingsLine);
  // The player spends their own savings by choice, so the surplus rule is for NPCs only (2026-12-07).
  const rich = spendsSurplus ? Math.min(WORK_RULES.richSpendCap, Math.floor((excess * WORK_RULES.richSpendPercent) / 100)) : 0;
  return Math.min(Math.max(0, person.bank), usual + rich);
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
  // A business that has just opened hires straight away (2026-12-07: jobs first; the profit test applies once it has a few days of record).
  const justOpened = market.profitHistory.length === 0;
  if (!justOpened) {
    if (market.profitHistory.length < WORK_RULES.firstHireAfterDays) return false;
    if (workerEarns !== undefined ? workerEarns <= wageToOffer(market) : averageProfit(market) < hiringLine()) return false;
  }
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
export function reviewStaffForNewOwner(market: FoodMarketState, keepOne = false): { market: FoodMarketState; changes: StaffChange[] } {
  const profit = averageProfit(market);
  const wage = WORK_RULES.minimumWage;
  // A necessity business (see necessityStaffing.ts) always keeps one worker.
  const affordable = Math.max(keepOne ? 1 : 0, Math.floor(profit / wage));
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
  /** It always takes on help when it's short of hands (2026-12-07: depots, so food keeps moving), whatever its profit. */
  hireWhenShort?: boolean;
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
  if (movers === 0 || staff.hireWhenShort) return true;
  return market.profitHistory.length >= WORK_RULES.profitDaysRemembered && averageProfit(market) >= hiringLine();
}

/**
 * Whether a farm or mine should take on a hand now: its last hire has had
 * time to settle in, and it has room. No profit record is needed; a farm
 * or mine that is selling out needs hands before it can earn anything
 * (2026-12-07).
 */
export function readyToHire(market: FoodMarketState, day: number, room: number, daysBetween: number): boolean {
  if (market.wrecked || market.workers.length >= room) return false;
  const lastHire = Math.max(-Infinity, ...market.workers.map((w) => w.hiredDay));
  return day - lastHire >= daysBetween;
}

/** Whether it has someone too many: plenty of work went unused, and its last hire has had time to settle in. */
export function helpTooMany(market: FoodMarketState, load: Workload, day: number, staff: MovingStaff, movers = market.workers.length): boolean {
  if (movers === 0 || load.short || load.idle < staff.idleToLetGo) return false;
  const lastHire = Math.max(...market.workers.map((w) => w.hiredDay));
  return day - lastHire >= staff.daysBetweenChanges;
}
