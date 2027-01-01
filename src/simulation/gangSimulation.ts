import type { FoodMarketState } from './foodMarketSimulation';
import { HOMES, isPlayer, TIN_STREET_CREW_MEMBERS, type PersonState } from './people';
import { pickByScore, pickWeighted } from './random';
import { punishPercent, type GangOrders } from './gangBoss';
import type { GoodsSold } from './jokeGoods';
import type { GangCampaign } from './gangElections';
import { CAREER_RULES, GANG_DECISION_RULES, GANG_RULES } from '../config/economy';
export { GANG_RULES };

/**
 * The gang simulation: a gang runs a protection racket on food markets.
 * Every few days it demands money from a market's owner. The owner decides
 * whether to pay; the gang then decides what to do about it. Paying keeps
 * the gang happy but tempts it to ask for more; refusing risks stolen stock
 * and, after repeated refusals, a wrecked building.
 *
 * The gang can only touch the market's stock and building, never the
 * owner's bank account. Payments are made by the owner, from their savings
 * first and then the till.
 */

/** One gang. Its takings go into its own bank, kept apart from its members' personal money. */
export interface GangState {
  id: string;
  /** Shown in the news, e.g. "the Tin Street Crew". */
  name: string;
  bank: number;
  /** The people in the gang, by person id. */
  memberIds: string[];
  /** The gang's house (a world building id), where members sleep for free; null if it has none. */
  homeId: string | null;
  /**
   * The day each member last brought money in (or joined, which counts as
   * a fresh start). The gang is a pack: everyone eats for free, but a
   * member who stops providing is killed.
   */
  lastProvided: Record<string, number>;
  /** The gang's protection racket on each market it targets, by market id. */
  rackets: Record<string, RacketState>;
  /** The gang's leader: elected by its members (see gangLeaders.ts). Null or missing when there is none yet. */
  leaderId?: string | null;
  /** How the members feel about the leader, from minus to plus the limit: at the bottom they overthrow them. Missing: 0. */
  leaderMood?: number;
  /** What the gang brought in a day, and its members, when they last judged the leader (weekly). Missing: not judged yet. */
  lastJudged?: { bank: number; members: number };
  /**
   * About what each member has been getting a day lately (a running
   * average of the daily share-outs): what outsiders weigh against their
   * wage. Missing until the gang first shares out.
   */
  recentShare?: number;
  /** The gang's cut: the percentage of a business's earnings it demands (missing means `startingCutPercent`). It moves daily. */
  cutPercent?: number;
  /** The boss's standing orders (see gangBoss.ts). Missing until a boss has given some. */
  orders?: GangOrders;
  /** The smugglers paying the gang for protection, and what each has paid it so far (see smugglerProtection.ts). Missing: none. */
  clients?: Record<string, number>;
  /** What it sold of its joke goods last evening, in coins (see jokeGoods.ts). Missing: nothing. */
  goodsSold?: GoodsSold;
  /** The gang's black-market goods, by item id, which any member can sell from (see blackMarket.ts). Missing: none. */
  stash?: Partial<Record<string, number>>;
  /** About what it takes a day for black-market goods in each town, lately. Missing: nothing. */
  trade?: Record<string, number>;
  /** The last day of its last war (see gangWars.ts): it stays out of others for a while. Missing: never. */
  lastWarDay?: number;
  /** The player's campaign for the next vote (see gangElections.ts). Missing: none. */
  campaign?: GangCampaign;
}

export interface RacketState {
  /** What the gang will ask for next time. */
  demand: number;
  /** The world day of the next collection. */
  nextCollectionDay: number;
  /** Refusals in a row. Each one makes the punishment worse; paying resets it. */
  strikes: number;
  /** How many times the gang has punished this owner. Makes them more fearful. */
  timesPunished: number;
  /**
   * What the gang has watched the market earn (takings minus rent) since
   * its last visit. The owner knows this figure too; both judge the demand
   * against it.
   */
  incomeSeen: number;
}

export function createTinStreetCrew(targetMarketId: string): GangState {
  return {
    id: 'tin-street-crew',
    name: 'the Tin Street Crew',
    bank: 0,
    memberIds: Object.keys(TIN_STREET_CREW_MEMBERS),
    homeId: HOMES.crewHouse,
    lastProvided: Object.fromEntries(Object.keys(TIN_STREET_CREW_MEMBERS).map((id) => [id, 1])),
    rackets: {
      [targetMarketId]: newRacket(0),
    },
  };
}

/** A gang's racket on a market it has just set its sights on: first visit a few days after `day`. */
export function newRacket(day: number): RacketState {
  return {
    demand: GANG_RULES.startingDemand,
    nextCollectionDay: day + GANG_RULES.collectEveryDays,
    strikes: 0,
    timesPunished: 0,
    incomeSeen: 0,
  };
}

/**
 * Who goes on a collection: members who aren't in the cells, the bolder
 * more often (like a pack's strongest doing the hunting). Up to
 * `collectorsPerVisit` of them. Never the player, who brings money in by
 * their own hand (see playerActions.ts).
 */
export function chooseCollectors(
  gang: GangState,
  people: Readonly<Record<string, PersonState>>,
  roll: () => number,
): string[] {
  const free = gang.memberIds.filter((id) => people[id] && people[id].jailedUntil === null && !isPlayer(id));
  const chosen: string[] = [];
  while (chosen.length < GANG_RULES.collectorsPerVisit && chosen.length < free.length) {
    const left = free.filter((id) => !chosen.includes(id));
    const picked = pickWeighted(left.map((id) => ({ item: id, weight: GANG_DECISION_RULES.collectorBaseWeight + people[id].traits.nerve })), roll);
    if (!picked) break;
    chosen.push(picked);
  }
  return chosen;
}

/** Members who went on a collection that brought money in (or punished a refusal) have provided for the gang today. */
export function creditCollectors(gang: GangState, collectorIds: readonly string[], day: number): GangState {
  const lastProvided = { ...gang.lastProvided };
  for (const id of collectorIds) if (gang.memberIds.includes(id)) lastProvided[id] = day;
  return { ...gang, lastProvided };
}

/** Members who haven't brought money in for too long, the longest first. */
export function slackers(gang: GangState, day: number): string[] {
  return gang.memberIds
    .filter((id) => day - (gang.lastProvided[id] ?? 0) > GANG_RULES.provideWithinDays)
    .sort((a, b) => (gang.lastProvided[a] ?? 0) - (gang.lastProvided[b] ?? 0) || a.localeCompare(b));
}

/**
 * How heavy the demand is compared with what the owner earned since the
 * last collection: 0.5 means half their recent income. Both the owner and
 * the gang judge by this.
 */
export function demandBurden(demand: number, recentIncome: number): number {
  return demand / Math.max(1, recentIncome);
}

/**
 * What the gang, and the owner, reckon the owner can bear at a visit: the
 * business's income since the last one, plus a share of the owner's
 * savings (cash and bank). A rich owner's demand keeps rising until it
 * bites into their fortune, not just their till.
 */
export function bearable(recentIncome: number, ownerSavings: number): number {
  return recentIncome + (Math.max(0, ownerSavings) * GANG_RULES.savingsSharePercent) / 100;
}

// --- the owner's decision ---

export type OwnerResponse = 'pay' | 'refuse';

/**
 * How appealing paying and refusing are to the owner. Paying is attractive
 * when the demand is small next to their profit, and more so when they have
 * been punished before; but no amount of fear makes a demand well beyond
 * their profit worth paying. Refusing grows quickly as the demand eats into
 * their profit. Owners who can't afford the demand can only refuse.
 */
export function scoreOwnerResponse(
  racket: RacketState,
  ownerMoney: number,
  recentIncome: number,
): Record<OwnerResponse, number> {
  if (ownerMoney < racket.demand) return { pay: 0, refuse: 1 };
  const burden = demandBurden(racket.demand, recentIncome);
  const fear = Math.min(racket.timesPunished, GANG_DECISION_RULES.fearCap);
  return {
    pay: (GANG_DECISION_RULES.payBase + fear) * Math.max(0, GANG_DECISION_RULES.payBurdenLimit - burden),
    refuse: GANG_DECISION_RULES.refuseBase + GANG_DECISION_RULES.refuseBurdenWeight * burden ** 2,
  };
}

/** What a cut brings in over time, as a share of a business's earnings (0 to 1), counting how often an owner who has never been punished refuses it. */
function takeAt(cutPercent: number): number {
  const { pay, refuse } = scoreOwnerResponse({ ...newRacket(0), demand: cutPercent }, Infinity, 100);
  return ((cutPercent / 100) * pay) / (pay + refuse);
}

/** The cut that brings in the most, in percent: ask for more, and refusals cost the gang more than it gains. */
export const bestCut: number = Array.from({ length: GANG_RULES.cutPercent.max }, (_, i) => i + 1).reduce((best, cut) => (takeAt(cut) > takeAt(best) ? cut : best), GANG_RULES.cutPercent.min);

/** What the best cut brings in: what someone thinking of starting a gang reckons with (see crewProspect in careerSimulation.ts). */
export const expectedTake: number = takeAt(bestCut);

// --- the gang's decision ---

export type GangResponse = 'raise' | 'keep' | 'lower' | 'punish';

/**
 * How appealing each response is to the gang. After being paid, it is
 * tempted to ask for more while it sees room left in the owner's profit,
 * and content to keep things as they are once the demand takes a big
 * share (squeeze too hard and there's nothing left to take). After a
 * refusal it wants to punish, more so with each refusal in a row, unless
 * it suspects it asked for too much, in which case it may back off.
 */
export function scoreGangResponse(
  outcome: OwnerResponse,
  racket: RacketState,
  recentIncome: number,
  /** How keen the boss is on punishing, in percent of the usual. */
  punishKeenness = 100,
): Record<GangResponse, number> {
  const burden = demandBurden(racket.demand, recentIncome);
  if (outcome === 'pay') {
    return { raise: GANG_DECISION_RULES.raiseWeight * Math.max(0, 1 - burden), keep: GANG_DECISION_RULES.keepBase + GANG_DECISION_RULES.keepBurdenWeight * burden, lower: 0, punish: 0 };
  }
  const canLower = racket.demand > GANG_RULES.minDemand;
  return { raise: 0, keep: 0, lower: canLower ? GANG_DECISION_RULES.lowerWeight * burden : 0, punish: ((GANG_DECISION_RULES.punishBase + racket.strikes) * punishKeenness) / 100 };
}

/** What a punishment does, getting worse with each refusal in a row. */
export type Punishment = 'stole-half' | 'stole-all' | 'wrecked';

export function punishmentFor(strikes: number): Punishment {
  if (strikes <= 1) return 'stole-half';
  if (strikes === GANG_DECISION_RULES.stealAllAtStrike) return 'stole-all';
  return 'wrecked';
}

// --- one collection ---

/** What happened when the gang came to collect. */
export interface Collection {
  demand: number;
  outcome: OwnerResponse;
  response: GangResponse;
  punishment: Punishment | null;
  /** Items taken off the shelves. */
  stolen: number;
  /** What the gang will ask for next time. */
  nextDemand: number;
  /** The income the demand was judged against. */
  recentIncome: number;
}

/**
 * The gang notes a day's earnings at a market it targets. Only a day that earned something counts (the user, 2026-12-10): a day
 * of zero or a loss adds nothing to what the gang can ask for.
 */
export function watchMarket(gang: GangState, marketId: string, dayIncome: number): GangState {
  const racket = gang.rackets[marketId];
  if (!racket || dayIncome <= 0) return gang;
  return { ...gang, rackets: { ...gang.rackets, [marketId]: { ...racket, incomeSeen: racket.incomeSeen + dayIncome } } };
}

/**
 * What a gang demands at a visit: its cut of what the business earned on the days since the last visit (see watchMarket),
 * rounded down. Nothing earned, nothing to take.
 */
export function demandFor(incomeSeen: number, cutPercent: number = GANG_RULES.startingCutPercent): number {
  return Math.floor((Math.max(0, incomeSeen) * cutPercent) / 100);
}

/** A gang's cut today, in percent. */
export function cutOf(gang: GangState): number {
  return gang.cutPercent ?? GANG_RULES.startingCutPercent;
}

/**
 * A gang's cut tomorrow (the user, 2026-12-10: gangs bid for members like employers): up a step while it has room for
 * the members its rackets need and its share per member is below `wageToBeat`, down a step once it's full, otherwise as it is.
 */
export function nextCut(gang: GangState, wageToBeat: number): number {
  const cut = cutOf(gang);
  const step = 1 + GANG_RULES.cutStepPercent / 100;
  // The members it can use: enough to work the businesses it squeezes, and one more to take on others, up to a full gang.
  const wanted = Math.min(GANG_RULES.maxMembers, Math.floor(Object.keys(gang.rackets).length / CAREER_RULES.racketsPerMember) + 1);
  // (Bidding with wages, a full gang takes what it can get.)
  const full = !GANG_RULES.bidsWithWages && gang.memberIds.length >= wanted;
  const share = gang.recentShare ?? 0;
  // It pays no more than it must: well over the wage to beat, it lowers its cut too.
  const overpaying = share > (wageToBeat * (100 + GANG_RULES.overWageToBeatPercent)) / 100;
  const next = full || overpaying ? cut / step : share < wageToBeat ? cut * step : cut;
  return Math.min(bestCut, Math.max(GANG_RULES.cutPercent.min, next));
}

/** Whether the gang comes to collect from this market today. A wrecked market is left alone. */
export function isCollectionDue(racket: RacketState, market: FoodMarketState, day: number): boolean {
  return day >= racket.nextCollectionDay && !market.wrecked;
}

/**
 * The gang is turned away without collecting (for example, by a police
 * officer protecting the market). Its next visit is booked and it starts
 * counting the market's income afresh; nothing else changes.
 */
export function turnAway(gang: GangState, marketId: string, day: number): GangState {
  const racket = gang.rackets[marketId];
  if (!racket) return gang;
  const next = { ...racket, nextCollectionDay: day + GANG_RULES.collectEveryDays, incomeSeen: 0 };
  return { ...gang, rackets: { ...gang.rackets, [marketId]: next } };
}

/**
 * The gang visits a market: the owner pays or refuses, and the gang
 * responds, both judging the demand against what the owner can bear (the
 * income seen since the last visit, and a share of `ownerSavings`, which
 * defaults to the money they have to hand). Returns everyone's new state
 * plus what happened.
 *
 * Pass `ownerChoice` when the owner has already decided (for example,
 * while weighing the gang against a police officer); otherwise the owner
 * decides here.
 */
export function collect(
  gang: GangState,
  market: FoodMarketState,
  ownerBank: number,
  day: number,
  random: () => number,
  ownerChoice?: OwnerResponse,
  ownerSavings: number = ownerBank,
): { gang: GangState; market: FoodMarketState; ownerBank: number; collection: Collection } {
  // The demand is worked out afresh from what the business earned since the last visit (2026-12-10).
  const racket = { ...gang.rackets[market.id], demand: demandFor(gang.rackets[market.id].incomeSeen, cutOf(gang)) };
  const recentIncome = racket.incomeSeen;
  const canBear = bearable(recentIncome, ownerSavings);
  const ownerMoney = ownerBank + Math.max(0, market.cash);
  const outcome = ownerChoice ?? pickByScore(scoreOwnerResponse(racket, ownerMoney, canBear), random) ?? 'refuse';
  const response = pickByScore(scoreGangResponse(outcome, racket, canBear, punishPercent(gang)), random) ?? 'keep';

  let nextGang = gang;
  let nextMarket = market;
  let nextBank = ownerBank;
  let strikes = racket.strikes;
  let timesPunished = racket.timesPunished;
  let punishment: Punishment | null = null;
  let stolen = 0;

  if (outcome === 'pay') {
    const paid = payFromOwner(market, ownerBank, racket.demand);
    nextBank = paid.ownerBank;
    nextMarket = paid.market;
    nextGang = { ...gang, bank: gang.bank + racket.demand };
    strikes = 0;
  } else {
    strikes += 1;
    if (response === 'punish') {
      punishment = punishmentFor(strikes);
      timesPunished += 1;
      if (punishment === 'wrecked') {
        stolen = market.stock;
        nextMarket = { ...market, stock: 0, wrecked: true };
      } else {
        stolen = punishment === 'stole-all' ? market.stock : Math.ceil(market.stock / GANG_DECISION_RULES.stealHalfDivisor);
        nextMarket = { ...market, stock: market.stock - stolen };
      }
    }
  }

  // (2026-12-10: no more raising or lowering. The next demand is set from the earnings at the next visit; until then the gang
  // remembers this one, which is what it reckons on when weighing recruits.)
  const nextDemand = racket.demand;

  const nextRacket: RacketState = {
    demand: nextDemand,
    nextCollectionDay: day + GANG_RULES.collectEveryDays,
    strikes,
    timesPunished,
    incomeSeen: 0,
  };

  return {
    gang: { ...nextGang, rackets: { ...gang.rackets, [market.id]: nextRacket } },
    market: nextMarket,
    ownerBank: nextBank,
    collection: { demand: racket.demand, outcome, response, punishment, stolen, nextDemand, recentIncome },
  };
}

/** A market owner pays someone: from their savings first, then the till. */
export function payFromOwner(
  market: FoodMarketState,
  ownerBank: number,
  amount: number,
): { market: FoodMarketState; ownerBank: number } {
  const fromBank = Math.min(Math.max(0, ownerBank), amount);
  return { ownerBank: ownerBank - fromBank, market: { ...market, cash: market.cash - (amount - fromBank) } };
}

/**
 * A market has changed hands. The racket carries on, but the new owner has
 * never refused or been punished, so the gang starts over with them on
 * strikes and fear.
 */
export function newOwner(gang: GangState, marketId: string): GangState {
  const racket = gang.rackets[marketId];
  if (!racket) return gang;
  return { ...gang, rackets: { ...gang.rackets, [marketId]: { ...racket, strikes: 0, timesPunished: 0 } } };
}
