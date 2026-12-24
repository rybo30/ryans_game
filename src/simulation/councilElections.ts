/**
 * Council elections, run on a town's election day (see elections.ts for when
 * they fall and the vote rules). Everyone living in the town who is there on
 * the day can vote, and the town's current councillors always stand again.
 *
 * How people vote follows voting.ts: votes count the same, voters lean toward
 * candidates with savings, and a gang bribed to supervise fights voters. Who
 * stands is still a placeholder: each other adult stands with a small chance
 * (more with ambition). Deciding to bribe or to run is NPC logic that comes later.
 *
 * The result sets the town's councillors and mayor, and decides who holds
 * the office. A councillor who is voted out loses the office (it is what
 * lets a councillor undercut a damaged shop, see politicsSimulation.ts), and
 * becomes an ordinary owner or unemployed. A new councillor gets the office
 * from that day. Being on the council is kept in `world.politicians`.
 */

import { adBudget, feelingsAfterAds, paidForAds, type ElectionAds } from './electionAds';
import { SeededRandom } from './random';
import { isPlayer, townOfBuilding, type PersonState } from './people';
import { NEWS_RULES } from '../config/economy';
import type { PoliticianState } from './politicsSimulation';
import type { GangState } from './gangSimulation';
import type { OfficerState } from './policeSimulation';
import { enactPolicies, type CouncilState } from './councilSimulation';
import { ballotFor, platformFor } from './platforms';
import type { Relationships } from './relationships';
import { countVotes, seatsFor } from './elections';
import { candidateBids, decidesToRun, strengthsOf } from './electionDecisions';
import { appealOf, fightStrength, pickSupervisor, winsFight, type SeatBid, type Supervision } from './voting';
import type { FoodMarketState } from './foodMarketSimulation';

/** Who may stand: anyone with a job or none. Gang members and police may stand too: winning is a way out of the gang or the force. */
const CAN_STAND = ['unemployed', 'worker', 'shop-owner', 'gang-member', 'officer'];

/**
 * Takes a member out of their gang. If they were its last member, the gang
 * breaks up and its kitty goes to them. A member who slept in the gang's
 * house is turned out of it.
 */
function leaveGang(gangs: Record<string, GangState>, people: Record<string, PersonState>, personId: string): void {
  const gangId = Object.keys(gangs).find((id) => gangs[id].memberIds.includes(personId));
  if (gangId === undefined) return;
  const gang = gangs[gangId];
  const { [personId]: _left, ...lastProvided } = gang.lastProvided;
  const memberIds = gang.memberIds.filter((m) => m !== personId);
  const sleptThere = gang.homeId !== null && people[personId].homeId === gang.homeId;
  const bank = memberIds.length === 0 ? people[personId].bank + gang.bank : people[personId].bank;
  people[personId] = { ...people[personId], bank, ...(sleptThere ? { homeId: null, homeless: true } : {}) };
  if (memberIds.length === 0) delete gangs[gangId];
  else gangs[gangId] = { ...gang, memberIds, lastProvided };
}

/** What a council election did in one town, for the news. */
export interface CouncilElectionResult {
  townId: string;
  day: number;
  /** Everyone who could vote that day, the player included. */
  electors: number;
  /** Everyone who stood, councillors first. */
  candidates: string[];
  winners: string[];
  mayor: string | null;
  /** Councillors who lost their seats. */
  unseated: string[];
  /** The gang that supervised the vote, if a bribe reached one: whom it backed and what it was paid. */
  supervisor: Supervision | null;
  /** Voters the supervising gang fought and beat, who backed the briber. */
  lostFights: number;
  /** Beaten voters who read about it in the paper and voted as they pleased anyway (see NEWS_RULES). Missing if none did. */
  exposed?: number;
  /** The candidates who paid for adverts, and how much. Missing if none did. */
  ads?: ElectionAds[];
  /** Gang members who won, and so left their gang. */
  leftGangs: string[];
  /** Police officers who won, and so left the force. */
  leftForce: string[];
}

/**
 * The share of a town's voters who read an honest paper (0 to 1): the papers its newsstands sell in a day over its voters.
 * A stand owned by a gang member, or by the candidate who paid the gang, keeps quiet about the vote.
 */
export function readersShare(townId: string, electors: number, briberId: string, markets: Readonly<Record<string, FoodMarketState>>, gangs: Readonly<Record<string, GangState>>): number {
  const sold = Object.values(markets)
    .filter((m) => m.kind === 'newsstand' && !m.wrecked && townOfBuilding(m.buildingId) === townId && m.ownerId !== briberId && !Object.values(gangs).some((g) => g.memberIds.includes(m.ownerId)))
    .reduce((sum, m) => sum + (m.handled ?? 0), 0);
  return Math.min(NEWS_RULES.mostReadersPercent / 100, sold / Math.max(1, electors));
}

/** Runs one town's council election. Returns the town's people, politicians and council after it, and the result. */
export function runCouncilElection(input: {
  townId: string;
  day: number;
  /** How people feel about each other, for how the electors see the candidates. */
  relationships?: Relationships;
  /** A seed for this election's rolls, so the same world gives the same result. */
  seed: number;
  people: Readonly<Record<string, PersonState>>;
  politicians: Readonly<Record<string, PoliticianState>>;
  council: CouncilState;
  /** The town's buildings that count toward seats (not the municipal building). */
  buildings: number;
  /** Whether a person owns a business. Decides what an ousted councillor becomes. */
  ownsBusiness: (personId: string) => boolean;
  /** Every business, by id: a winner leaves any job. */
  markets: Readonly<Record<string, FoodMarketState>>;
  /** Gangs and the police force: a winner who was in one leaves it. */
  gangs: Readonly<Record<string, GangState>>;
  officers: Readonly<Record<string, OfficerState>>;
  /** Bribes the player makes to gangs to supervise the vote. NPCs' bids are decided here (electionDecisions.ts). */
  bids?: readonly SeatBid[];
  /** What the player spends on adverts, by candidate id. NPCs decide theirs here (electionAds.ts). */
  ads?: Readonly<Record<string, number>>;
  /** The media company a candidate would use, or null if there's none (then nobody advertises). */
  mediaFor?: (candidateId: string) => string | null;
  /**
   * Candidates who stand by their own choice (the player, when they put their name on the ballot). The player may stand in
   * any town, not only where they live (the user, 2026-12-22); NPCs stand only where they live.
   */
  playerStands?: readonly string[];
  /** Whether someone holds a seat on another town's council (then losing this one doesn't end their time in office). */
  seatedElsewhere?: (personId: string) => boolean;
}): {
  people: Record<string, PersonState>;
  politicians: Record<string, PoliticianState>;
  markets: Record<string, FoodMarketState>;
  gangs: Record<string, GangState>;
  officers: Record<string, OfficerState>;
  council: CouncilState;
  result: CouncilElectionResult;
} {
  const { townId, day, people, politicians, council, markets, gangs, officers } = input;
  const random = new SeededRandom(input.seed >>> 0);
  const roll = () => random.next();

  const electors = Object.keys(people).filter((id) => people[id].townId === townId).sort();
  // (A councillor's seat is the town they live in; the player's, the council whose seat they hold, since they can sit anywhere.)
  const incumbents = Object.keys(politicians)
    .filter((id) => (isPlayer(id) ? (council.councillors ?? []).includes(id) : people[id]?.townId === townId))
    .sort();

  // Who stands: the councillors; NPCs who decide to run (electionDecisions.ts); and anyone who stands by their own choice.
  // A police officer may stand only if another officer stays on the beat, so the town is never left unpoliced.
  const savings = electors.map((id) => people[id].bank).sort((a, b) => a - b);
  const medianSavings = savings.length === 0 ? 0 : savings[Math.floor((savings.length - 1) / 2)];
  const spareOfficers = electors.filter((id) => people[id].role === 'officer').length - 1;
  let officersStanding = 0;
  const nominees = electors.filter((id) => {
    const draw = roll();
    if (incumbents.includes(id) || isPlayer(id) || !CAN_STAND.includes(people[id].role) || !decidesToRun(people[id], medianSavings, draw)) return false;
    if (people[id].role !== 'officer') return true;
    if (officersStanding >= spareOfficers) return false;
    officersStanding++;
    return true;
  });
  const choosers = (input.playerStands ?? []).filter((id) => (electors.includes(id) || isPlayer(id)) && !!people[id] && !incumbents.includes(id) && !nominees.includes(id));
  const candidates = [...incumbents, ...nominees, ...choosers];

  // Adverts: paid for win or lose, by whoever can cover them.
  const ads: ElectionAds[] = candidates.flatMap((id) => {
    const coins = isPlayer(id) ? (input.ads?.[id] ?? 0) : adBudget(people[id], people[id].bank);
    const companyId = coins > 0 && coins <= people[id].bank ? (input.mediaFor?.(id) ?? null) : null;
    return companyId && markets[companyId] ? [{ candidateId: id, companyId, coins }] : [];
  });
  const spentOnAds = (id: string) => ads.find((a) => a.candidateId === id)?.coins ?? 0;
  const feelings = feelingsAfterAds(input.relationships ?? {}, ads, electors, input.seed);

  // Bribes: a gang with members in town supervises the vote if a bribe reaches it. Only bids from candidates who can pay count.
  const townMembers = (gangId: string) => electors.filter((id) => gangs[gangId].memberIds.includes(id));
  const townGangs = Object.keys(gangs).sort().map((id) => ({ id, members: townMembers(id) })).filter((g) => g.members.length > 0);
  const voteGangs = townGangs.map((g) => ({ id: g.id, memberStrengths: strengthsOf(g.members, people) }));
  const bids = [...(input.bids ?? []), ...candidateBids(candidates, people, voteGangs, isPlayer)].filter(
    (b) => candidates.includes(b.candidateId) && gangs[b.gangId] !== undefined && people[b.candidateId].bank - spentOnAds(b.candidateId) >= b.amount,
  );
  const supervision = candidates.length === 0 ? null : pickSupervisor(bids, voteGangs, roll());

  // The supervising gang's members each fight one voter from outside the gang, in order. A voter who loses backs the briber.
  const backed = new Map<string, string>();
  let lostFights = 0;
  let exposed = 0;
  const readers = supervision ? readersShare(townId, electors.length, supervision.candidateId, markets, gangs) : 0;
  if (supervision) {
    const members = townMembers(supervision.gangId);
    for (const id of members) backed.set(id, supervision.candidateId);
    const outsiders = electors.filter((id) => !members.includes(id));
    for (let i = 0; i < Math.min(members.length, outsiders.length); i++) {
      if (!winsFight(fightStrength(people[outsiders[i]]), fightStrength(people[members[i]]), roll())) {
        lostFights++;
        if (readers > 0 && roll() < readers) exposed++;
        else backed.set(outsiders[i], supervision.candidateId);
      }
    }
  }

  // Every elector votes: for the candidate they were made to back, or else for the candidate whose platform is closest to their own (platforms.ts).
  const field = candidates.map((id) => ({ id, platform: platformFor(people[id], council), appeal: appealOf(people[id]) }));
  const ballots = candidates.length === 0 ? [] : electors.map((id) => backed.get(id) ?? ballotFor(people[id], field, roll(), id, feelings));
  const seats = seatsFor(input.buildings);
  const { winners, mayor } = countVotes(ballots, candidates, seats);
  const base = { townId, day, electors: electors.length, candidates, winners, mayor, supervisor: supervision, lostFights, ...(exposed > 0 ? { exposed } : {}), leftGangs: [] as string[], leftForce: [] as string[], ...(ads.length > 0 ? { ads } : {}) };

  // No one elected: the council stays as it was.
  if (winners.length === 0) return { people: { ...people }, politicians: { ...politicians }, markets: { ...markets }, gangs: { ...gangs }, officers: { ...officers }, council, result: { ...base, unseated: [] } };

  const unseated = incumbents.filter((id) => !winners.includes(id));
  const nextPoliticians: Record<string, PoliticianState> = { ...politicians };
  const nextPeople: Record<string, PersonState> = { ...people };
  for (const id of unseated) {
    if (input.seatedElsewhere?.(id)) continue;
    delete nextPoliticians[id];
    if (people[id].role === 'politician') {
      nextPeople[id] = { ...people[id], role: input.ownsBusiness(id) ? 'shop-owner' : 'unemployed' };
    }
  }
  // A new councillor takes the politician's role, and leaves any job, gang or force.
  const nextMarkets: Record<string, FoodMarketState> = { ...markets };
  const nextGangs: Record<string, GangState> = { ...gangs };
  const nextOfficers: Record<string, OfficerState> = { ...officers };
  for (const { candidateId, companyId, coins } of ads) {
    nextPeople[candidateId] = { ...nextPeople[candidateId], bank: nextPeople[candidateId].bank - coins };
    nextMarkets[companyId] = paidForAds(nextMarkets[companyId], coins);
  }
  const leftGangs: string[] = [];
  const leftForce: string[] = [];
  // The supervising gang is paid its bid, by the candidate it backed.
  if (supervision) {
    nextPeople[supervision.candidateId] = { ...nextPeople[supervision.candidateId], bank: nextPeople[supervision.candidateId].bank - supervision.amount };
    nextGangs[supervision.gangId] = { ...nextGangs[supervision.gangId], bank: nextGangs[supervision.gangId].bank + supervision.amount };
  }
  for (const id of winners) {
    if (nextPoliticians[id]) continue;
    nextPoliticians[id] = { id, offers: {} };
    if (nextPeople[id].role === 'gang-member') {
      leftGangs.push(id);
      leaveGang(nextGangs, nextPeople, id);
    }
    if (nextPeople[id].role === 'officer') {
      leftForce.push(id);
      delete nextOfficers[id];
    }
    nextPeople[id] = { ...nextPeople[id], role: 'politician' };
    for (const marketId of Object.keys(nextMarkets)) {
      const workers = nextMarkets[marketId].workers.filter((w) => w.personId !== id);
      if (workers.length !== nextMarkets[marketId].workers.length) nextMarkets[marketId] = { ...nextMarkets[marketId], workers };
    }
  }

  return {
    people: nextPeople,
    politicians: nextPoliticians,
    markets: nextMarkets,
    gangs: nextGangs,
    officers: nextOfficers,
    // A winner who was one of the council's public workers leaves that job.
    // The council enacts its mayor's platform (the top vote-getter's).
    council: enactPolicies({ ...council, councillors: winners, mayor, staff: council.staff.filter((w) => !winners.includes(w.personId)) }, mayor ? field.find((c) => c.id === mayor)!.platform : {}),
    result: { ...base, unseated, leftGangs, leftForce },
  };
}

/** A seed for one town's election on one day: the same world always gives the same vote. */
export function electionSeed(rngSeed: number, day: number, townId: string): number {
  let h = Math.imul(rngSeed ^ Math.imul(day, 0x85ebca6b), 0x9e3779b1) >>> 0;
  for (const ch of townId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
