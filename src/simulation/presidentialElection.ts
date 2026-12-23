/**
 * The presidential election (the user's design, 2026-12-23): on the county's
 * Federal election day everyone in every town votes at once, one vote each,
 * and whoever gets the most votes is County President until the next one.
 *
 * It uses the town elections' own rules (voting.ts, platforms.ts,
 * electionDecisions.ts), but county-wide:
 *
 * - **Who stands:** the President, a few ambitious mayors, and the player if
 *   they put their name down. They can stand every time.
 * - **How people vote:** for whoever's views are closest to their own, moved
 *   by how they feel about each candidate. Candidates vote for themselves.
 * - **Gangs:** a candidate can bribe any number of gangs. Each gang takes the
 *   highest offer that can be paid, and works every town it has members in.
 *   Members vote for their paymaster, and each fights one voter there, who
 *   backs the paymaster too if they lose. Where two bribed gangs share a
 *   town, they fight over it, as in a town's own vote.
 *
 * Being President is a title for now: it changes no policy, and it's held
 * beside any council seat. Pure functions; money only moves.
 */

import { DECISION_RULES, PRESIDENT_RULES } from '../config/economy';
import { bidAmount, strengthsOf } from './electionDecisions';
import { countVotes, electionsOn } from './elections';
import { feelingsAfterAds, type ElectionAds } from './electionAds';
import type { CouncilState } from './councilSimulation';
import type { GangState } from './gangSimulation';
import { PLAYER_ID, isPlayer, type PersonState } from './people';
import { ballotFor, preferencesOf } from './platforms';
import type { SpecialTaxes } from './presidentTaxes';
import { SeededRandom } from './random';
import type { Relationships } from './relationships';
import { appealOf, fightStrength, pickSupervisor, winsFight, type SeatBid } from './voting';
export { PRESIDENT_RULES };

type People = Readonly<Record<string, PersonState>>;
type Gangs = Readonly<Record<string, GangState>>;

/** Who holds the office, and the day they won it. */
export interface PresidentState {
  id: string;
  since: number;
  /** The special taxes they have set (presidentTaxes.ts). */
  taxes?: SpecialTaxes;
  /** What those have raised since they took office, and their own cut of it, in coins. */
  raised?: number;
  kept?: number;
}

/** The player's plan for the next presidential election: used at the vote, then cleared. */
export interface PresidentialCampaign {
  stands: boolean;
  /** What the player offers each gang, by gang id. Paid only to the gangs that back them. */
  bids: Readonly<Record<string, number>>;
  /** What the player spends on adverts (electionAds.ts), paid win or lose. Missing: nothing. */
  ads?: number;
}

export interface PresidentialResult {
  day: number;
  electors: number;
  /** Every candidate with their votes, the winner first. */
  tally: { id: string; votes: number }[];
  winner: string | null;
  /** Who held the office before the vote. */
  previous: string | null;
  /** The gangs that took a bribe: whom each backed, and for how much. */
  backings: SeatBid[];
  /** Voters who lost a fight to a gang member, and voted as they were told. */
  lostFights: number;
  /** The candidates who paid for adverts, and how much. Missing if none did. */
  ads?: ElectionAds[];
}

/** The President, or null if there is none (nobody elected yet, or they've since died). */
export const presidentOf = (world: { president?: PresidentState; people: People }): string | null =>
  world.president && world.people[world.president.id] ? world.president.id : null;

const isFree = (person: PersonState | undefined): person is PersonState => !!person && person.jailedUntil === null;

/** The NPCs who stand: the President again, and up to a few mayors, the ambitious likelier. Someone always does, if there's a mayor. */
export function presidentialNominees(people: People, councils: Readonly<Record<string, CouncilState>>, president: string | null, seed: number): string[] {
  const random = new SeededRandom(seed >>> 0);
  const mayors = [...new Set(Object.values(councils).map((c) => c.mayor))]
    .filter((id): id is string => !!id && id !== president && !isPlayer(id) && isFree(people[id]))
    .sort();
  const keen = mayors
    .map((id) => ({ id, stands: random.next() < (PRESIDENT_RULES.mayorRunPercent / 100) * (0.5 + people[id].traits.ambition), order: random.next() }))
    .sort((a, b) => a.order - b.order);
  const standing = keen.filter((m) => m.stands).slice(0, PRESIDENT_RULES.maxMayors).map((m) => m.id);
  const incumbent = president && !isPlayer(president) && isFree(people[president]) ? [president] : [];
  if (standing.length + incumbent.length === 0 && mayors.length > 0) {
    standing.push([...mayors].sort((a, b) => people[b].traits.ambition - people[a].traits.ambition || (a < b ? -1 : 1))[0]);
  }
  return [...incumbent, ...standing];
}

/** The bribes the NPC candidates offer: the ruthless ones with money split it between the county's strongest gangs. `wealth` is all they have, the bank included. */
export function presidentialBids(candidates: readonly string[], people: People, gangs: Gangs, wealth: (id: string) => number): SeatBid[] {
  const strength = (gang: GangState) => strengthsOf(gang.memberIds.filter((id) => isFree(people[id])), people).reduce((sum, s) => sum + s, 0);
  const strongest = Object.values(gangs)
    .map((gang) => ({ id: gang.id, strength: strength(gang) }))
    .filter((g) => g.strength > 0)
    .sort((a, b) => b.strength - a.strength || (a.id < b.id ? -1 : 1));
  return candidates.flatMap((id) => {
    const person = people[id];
    if (!person || isPlayer(id) || strongest.length === 0 || person.traits.ruthlessness < DECISION_RULES.bribeRuthlessness || wealth(id) < DECISION_RULES.minBribe) return [];
    const budget = bidAmount({ ...person, bank: wealth(id) });
    const reach = Math.min(strongest.length, Math.max(1, Math.floor(budget / PRESIDENT_RULES.smallestShare)));
    const amount = Math.floor(budget / reach);
    return amount > 0 ? strongest.slice(0, reach).map((g) => ({ gangId: g.id, candidateId: id, amount })) : [];
  });
}

/** Each gang's best offer, the biggest settled first; an offer its candidate can no longer cover falls through to the next. */
export function settleBids(bids: readonly SeatBid[], purse: (id: string) => number): SeatBid[] {
  const left = new Map<string, number>();
  const taken: SeatBid[] = [];
  const order = [...bids].filter((b) => b.amount > 0).sort((a, b) => b.amount - a.amount || (a.gangId + a.candidateId < b.gangId + b.candidateId ? -1 : 1));
  for (const bid of order) {
    const money = left.get(bid.candidateId) ?? purse(bid.candidateId);
    if (taken.some((t) => t.gangId === bid.gangId) || money < bid.amount) continue;
    left.set(bid.candidateId, money - bid.amount);
    taken.push(bid);
  }
  return taken.sort((a, b) => (a.gangId < b.gangId ? -1 : 1));
}

/** The county votes. Bribes are paid from the candidates' pockets into the gangs' own banks. */
export function runPresidentialElection(input: {
  day: number;
  seed: number;
  people: People;
  gangs: Gangs;
  candidates: readonly string[];
  bids: readonly SeatBid[];
  previous: string | null;
  relationships?: Relationships;
  /** Adverts, already sure of a company to run them. The caller pays the companies. */
  ads?: readonly ElectionAds[];
  /** Voters somebody has already told how to vote, and whom for. */
  told?: Readonly<Record<string, string>>;
}): { people: Record<string, PersonState>; gangs: Record<string, GangState>; result: PresidentialResult } {
  const { day, people, gangs } = input;
  const random = new SeededRandom(input.seed >>> 0);
  const roll = () => random.next();
  const electors = Object.keys(people).filter((id) => isFree(people[id])).sort();
  const candidates = [...new Set(input.candidates)].filter((id) => isFree(people[id]));
  const ads = (input.ads ?? []).filter((a) => a.coins > 0 && candidates.includes(a.candidateId) && a.coins <= people[a.candidateId].bank);
  const spentOnAds = (id: string) => ads.reduce((sum, a) => sum + (a.candidateId === id ? a.coins : 0), 0);
  const feelings = feelingsAfterAds(input.relationships ?? {}, ads, electors, input.seed);
  const working = (gangId: string) => gangs[gangId].memberIds.filter((id) => isFree(people[id]));
  const backings = settleBids(input.bids.filter((b) => candidates.includes(b.candidateId) && gangs[b.gangId] && working(b.gangId).length > 0), (id) => people[id].bank - spentOnAds(id));

  // Gang members vote for their paymaster. (A candidate in a gang still votes for themselves.)
  const told = new Map<string, string>(candidates.map((id) => [id, id]));
  for (const { gangId, candidateId } of backings) for (const id of working(gangId)) if (!told.has(id)) told.set(id, candidateId);
  for (const [id, candidateId] of Object.entries(input.told ?? {})) if (!told.has(id) && candidates.includes(candidateId)) told.set(id, candidateId);
  let lostFights = 0;
  const towns = [...new Set(electors.map((id) => people[id].townId))].sort();
  for (const townId of towns) {
    const here = backings
      .map((b) => ({ bid: b, members: working(b.gangId).filter((id) => people[id].townId === townId) }))
      .filter((g) => g.members.length > 0);
    if (here.length === 0) continue;
    const won = pickSupervisor(here.map((g) => g.bid), here.map((g) => ({ id: g.bid.gangId, memberStrengths: strengthsOf(g.members, people) })), roll())!;
    const { members } = here.find((g) => g.bid.gangId === won.gangId)!;
    const voters = electors.filter((id) => people[id].townId === townId && !told.has(id));
    // They start on whoever's nearest the front of the queue: somewhere different each time.
    const first = Math.floor(roll() * voters.length);
    for (let i = 0; i < Math.min(members.length, voters.length); i++) {
      const voter = voters[(first + i) % voters.length];
      if (winsFight(fightStrength(people[voter]), fightStrength(people[members[i]]), roll())) continue;
      told.set(voter, won.candidateId);
      lostFights++;
    }
  }

  const field = candidates.map((id) => ({ id, platform: preferencesOf(people[id]), appeal: appealOf(people[id]) }));
  const ballots = candidates.length === 0 ? [] : electors.map((id) => told.get(id) ?? ballotFor(people[id], field, roll(), id, feelings));
  const { ranked, winners } = countVotes(ballots, candidates, 1);
  const tally = [...ranked, ...candidates.filter((id) => !ranked.some((r) => r.id === id)).map((id) => ({ id, votes: 0 }))];

  const nextPeople = { ...people };
  const nextGangs = { ...gangs };
  for (const { candidateId, coins } of ads) nextPeople[candidateId] = { ...nextPeople[candidateId], bank: nextPeople[candidateId].bank - coins };
  for (const { gangId, candidateId, amount } of backings) {
    nextPeople[candidateId] = { ...nextPeople[candidateId], bank: nextPeople[candidateId].bank - amount };
    nextGangs[gangId] = { ...nextGangs[gangId], bank: nextGangs[gangId].bank + amount };
  }
  return { people: nextPeople, gangs: nextGangs, result: { day, electors: electors.length, tally, winner: winners[0] ?? null, previous: input.previous, backings, lostFights, ...(ads.length > 0 ? { ads: [...ads] } : {}) } };
}

// --- the player's campaign ---

/** The next day the county votes, counting from today. */
export function nextPresidentialVote(day: number): number {
  let next = day;
  while (!electionsOn(next, []).federal) next++;
  return next;
}

export type PresidentialProblem = 'jailed' | 'no-such-gang' | 'bad-amount' | 'too-poor';
interface CampaignWorld {
  people: People;
  gangs: Gangs;
  presidentialCampaign?: PresidentialCampaign;
}

/** Everything the player has offered, added up. */
export const totalOffered = (plan: PresidentialCampaign | undefined): number => Object.values(plan?.bids ?? {}).reduce((sum, n) => sum + n, 0);

const adsOf = (world: CampaignWorld) => (world.presidentialCampaign?.ads ? { ads: world.presidentialCampaign.ads } : {});

/** Puts the player's name down for President, or takes it off (and every offer with it). */
export function runForPresident<W extends CampaignWorld>(world: W, stands: boolean): { world: W; problem: PresidentialProblem | null } {
  if (!isFree(world.people[PLAYER_ID])) return { world, problem: 'jailed' };
  return { world: { ...world, presidentialCampaign: stands ? { stands, ...adsOf(world), bids: world.presidentialCampaign?.bids ?? {} } : { stands, bids: {} } }, problem: null };
}

/** Why the player can't offer a gang this much, with all their other offers and `wealth` (their pocket and the bank), or null if they can. */
export function offerProblem(world: CampaignWorld, gangId: string, amount: number, wealth: number): PresidentialProblem | null {
  if (!isFree(world.people[PLAYER_ID])) return 'jailed';
  if (!world.gangs[gangId]) return 'no-such-gang';
  if (!Number.isInteger(amount) || amount < 0) return 'bad-amount';
  const others = (world.presidentialCampaign?.ads ?? 0) + totalOffered(world.presidentialCampaign) - (world.presidentialCampaign?.bids[gangId] ?? 0);
  return amount > 0 && others + amount > wealth ? 'too-poor' : null;
}

/** Sets what the player offers a gang (0 takes the offer back). */
export function offerGang<W extends CampaignWorld>(world: W, gangId: string, amount: number, wealth: number): { world: W; problem: PresidentialProblem | null } {
  const problem = offerProblem(world, gangId, amount, wealth);
  if (problem) return { world, problem };
  const { [gangId]: _old, ...bids } = world.presidentialCampaign?.bids ?? {};
  return { world: { ...world, presidentialCampaign: { stands: world.presidentialCampaign?.stands ?? false, ...adsOf(world), bids: amount > 0 ? { ...bids, [gangId]: amount } : bids } }, problem: null };
}

/** Sets what the player will spend on adverts (0 for none), on top of every offer to a gang. */
export function setPresidentialAds<W extends CampaignWorld>(world: W, coins: number, wealth: number): { world: W; problem: PresidentialProblem | null } {
  if (!isFree(world.people[PLAYER_ID])) return { world, problem: 'jailed' };
  if (!Number.isInteger(coins) || coins < 0) return { world, problem: 'bad-amount' };
  if (coins > 0 && totalOffered(world.presidentialCampaign) + coins > wealth) return { world, problem: 'too-poor' };
  const { ads: _old, ...plan } = world.presidentialCampaign ?? { stands: false, bids: {} };
  return { world: { ...world, presidentialCampaign: { ...plan, ...(coins > 0 ? { ads: coins } : {}) } }, problem: null };
}

/** The player's plan as the vote takes it. Bribes count only if they stand. */
export function presidentialInput(plan: PresidentialCampaign | undefined): { stands: string[]; bids: SeatBid[] } {
  if (!plan?.stands) return { stands: [], bids: [] };
  return { stands: [PLAYER_ID], bids: Object.entries(plan.bids).map(([gangId, amount]) => ({ gangId, candidateId: PLAYER_ID, amount })) };
}
