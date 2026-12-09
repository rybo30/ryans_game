/**
 * The player's part in council elections (2026-12-08). The player plans
 * their campaign between votes: whether they put their name on the ballot,
 * and at most one bribe to a gang in their town to supervise the vote. The
 * vote itself is in councilElections.ts, which takes this plan as input.
 * The plan is used at the next vote in the player's town and then cleared,
 * so the player plans again for each election.
 *
 * Pure functions: they return a new world, or a problem, and change nothing.
 */

import type { PersonState } from './people';
import { PLAYER_ID } from './people';
import type { GangState } from './gangSimulation';
import type { SeatBid } from './voting';

export interface PlayerCampaign {
  /** Whether the player stands in the town's next council election. */
  stands: boolean;
  /** The bribe to one gang with members in town, to supervise the vote. Paid only if that gang backs the player. */
  bid: { gangId: string; amount: number } | null;
}

export type CampaignProblem = 'jailed' | 'no-such-gang' | 'gang-not-in-town' | 'bad-amount' | 'too-poor';

/** The minimal world shape the campaign needs (kept loose so the world type can hold the plan without a cycle). */
interface CampaignWorld {
  people: Readonly<Record<string, PersonState>>;
  gangs: Readonly<Record<string, GangState>>;
  playerCampaign?: PlayerCampaign;
}

/** Why a bribe to this gang can't be offered, or null if it can. */
export function bribeProblem(world: CampaignWorld, gangId: string, amount: number): CampaignProblem | null {
  const player = world.people[PLAYER_ID];
  if (!player || player.jailedUntil !== null) return 'jailed';
  const gang = world.gangs[gangId];
  if (!gang) return 'no-such-gang';
  if (!gang.memberIds.some((id) => world.people[id]?.townId === player.townId && world.people[id]?.jailedUntil === null)) return 'gang-not-in-town';
  if (!Number.isInteger(amount) || amount < 1) return 'bad-amount';
  if (amount > player.bank) return 'too-poor';
  return null;
}

/** Puts the player's name on the ballot, or takes it off. Keeps any bribe already planned. */
export function setStanding<W extends CampaignWorld>(world: W, stands: boolean): { world: W; problem: CampaignProblem | null } {
  const player = world.people[PLAYER_ID];
  if (!player || player.jailedUntil !== null) return { world, problem: 'jailed' };
  return { world: { ...world, playerCampaign: { stands, bid: world.playerCampaign?.bid ?? null } }, problem: null };
}

/** Plans a bribe to one gang (or, with `gangId` null, drops the bribe). Keeps whether the player stands. */
export function setBribe<W extends CampaignWorld>(world: W, gangId: string | null, amount: number): { world: W; problem: CampaignProblem | null } {
  if (gangId === null) return { world: { ...world, playerCampaign: { stands: world.playerCampaign?.stands ?? false, bid: null } }, problem: null };
  const problem = bribeProblem(world, gangId, amount);
  if (problem) return { world, problem };
  return { world: { ...world, playerCampaign: { stands: world.playerCampaign?.stands ?? false, bid: { gangId, amount } } }, problem: null };
}

/**
 * The player's plan as the vote takes it, for the player's own town only:
 * a player who lives elsewhere has no part in this town's vote.
 */
export function campaignInputFor(campaign: PlayerCampaign | undefined, playerTownId: string | undefined, townId: string): { playerStands: string[]; bids: SeatBid[] } {
  if (!campaign || playerTownId !== townId) return { playerStands: [], bids: [] };
  return {
    playerStands: campaign.stands ? [PLAYER_ID] : [],
    bids: campaign.bid ? [{ gangId: campaign.bid.gangId, candidateId: PLAYER_ID, amount: campaign.bid.amount }] : [],
  };
}
