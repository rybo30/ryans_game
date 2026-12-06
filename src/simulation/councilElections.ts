/**
 * Council elections, run on a town's election day (see elections.ts for when
 * they fall and the vote rules). Everyone living in the town who is there on
 * the day can vote, and the town's current councillors always stand again.
 *
 * Who stands and how people vote is a placeholder for now: each other adult
 * stands with a small chance (more with ambition), and each voter picks a
 * candidate at random. Choosing policies and deciding to run come later.
 *
 * The result sets the town's councillors and mayor, and decides who holds
 * the office. A councillor who is voted out loses the office (it is what
 * lets a councillor undercut a damaged shop, see politicsSimulation.ts), and
 * becomes an ordinary owner or unemployed. A new councillor gets the office
 * from that day. Being on the council is kept in `world.politicians`.
 */

import { SeededRandom } from './random';
import { isPlayer, type PersonState } from './people';
import type { PoliticianState } from './politicsSimulation';
import type { CouncilState } from './councilSimulation';
import { castBallot, countVotes, nominates, seatsFor } from './elections';
import type { FoodMarketState } from './foodMarketSimulation';

/** Who may stand this time: ordinary people. Gang members and officers may stand too, once leaving their gang or force is built (see the design notes). */
const CAN_STAND = ['unemployed', 'worker', 'shop-owner'];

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
}

/** Runs one town's council election. Returns the town's people, politicians and council after it, and the result. */
export function runCouncilElection(input: {
  townId: string;
  day: number;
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
}): { people: Record<string, PersonState>; politicians: Record<string, PoliticianState>; markets: Record<string, FoodMarketState>; council: CouncilState; result: CouncilElectionResult } {
  const { townId, day, people, politicians, council, markets } = input;
  const random = new SeededRandom(input.seed >>> 0);
  const roll = () => random.next();

  const electors = Object.keys(people).filter((id) => people[id].townId === townId).sort();
  const incumbents = Object.keys(politicians).filter((id) => people[id]?.townId === townId).sort();

  // Who stands: the councillors, and anyone else the placeholder nominates (the player stands only by choice).
  const nominees = electors.filter((id) => {
    const draw = roll();
    return !incumbents.includes(id) && !isPlayer(id) && CAN_STAND.includes(people[id].role) && nominates(people[id].traits.ambition, draw);
  });
  const candidates = [...incumbents, ...nominees];

  // Every elector votes for one candidate, if there's anyone to vote for.
  const ballots = candidates.length === 0 ? [] : electors.map(() => castBallot(candidates, roll()));
  const seats = seatsFor(input.buildings);
  const { winners, mayor } = countVotes(ballots, candidates, seats);
  const base = { townId, day, electors: electors.length, candidates, winners, mayor };

  // No one elected: the council stays as it was.
  if (winners.length === 0) return { people: { ...people }, politicians: { ...politicians }, markets: { ...markets }, council, result: { ...base, unseated: [] } };

  const unseated = incumbents.filter((id) => !winners.includes(id));
  const nextPoliticians: Record<string, PoliticianState> = { ...politicians };
  const nextPeople: Record<string, PersonState> = { ...people };
  for (const id of unseated) {
    delete nextPoliticians[id];
    if (people[id].role === 'politician') {
      nextPeople[id] = { ...people[id], role: input.ownsBusiness(id) ? 'shop-owner' : 'unemployed' };
    }
  }
  // A new councillor takes the politician's role, and leaves any job.
  const nextMarkets: Record<string, FoodMarketState> = { ...markets };
  for (const id of winners) {
    if (nextPoliticians[id]) continue;
    nextPoliticians[id] = { id, offers: {} };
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
    // A winner who was one of the council's public workers leaves that job.
    council: { ...council, councillors: winners, mayor, staff: council.staff.filter((w) => !winners.includes(w.personId)) },
    result: { ...base, unseated },
  };
}

/** A seed for one town's election on one day: the same world always gives the same vote. */
export function electionSeed(rngSeed: number, day: number, townId: string): number {
  let h = Math.imul(rngSeed ^ Math.imul(day, 0x85ebca6b), 0x9e3779b1) >>> 0;
  for (const ch of townId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}
