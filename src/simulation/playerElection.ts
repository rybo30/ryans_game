/**
 * The player's part in council elections (2026-12-08). The player plans
 * their campaign between votes: whether they put their name on the ballot,
 * and at most one bribe to a gang in that town to supervise the vote. The
 * vote itself is in councilElections.ts, which takes this plan as input.
 * The plan is used at the next vote in its town and then cleared, so the
 * player plans again for each election.
 *
 * Any town (the user, 2026-12-22): the player can stand in any town's
 * election, not only where they live, but holds one seat at a time. If they
 * win a second seat, they choose which to keep (`keepSeat`), and give up
 * the other.
 *
 * Pure functions: they return a new world, or a problem, and change nothing.
 */

import type { PersonState } from './people';
import { PLAYER_ID } from './people';
import type { GangState } from './gangSimulation';
import type { SeatBid } from './voting';
import { savingsOf, type BankVault } from './bankSimulation';
import type { CouncilState } from './councilSimulation';

export interface PlayerCampaign {
  /** The town whose next vote the plan is for. Missing (older saves): the player's own town. */
  townId?: string;
  /** Whether the player stands in the town's next council election. */
  stands: boolean;
  /** The bribe to one gang with members in town, to supervise the vote. Paid only if that gang backs the player. */
  bid: { gangId: string; amount: number } | null;
  /** What the player spends on adverts (electionAds.ts), paid win or lose. Missing: nothing. */
  ads?: number;
}

export type CampaignProblem = 'jailed' | 'no-such-gang' | 'gang-not-in-town' | 'bad-amount' | 'too-poor';

/** The minimal world shape the campaign needs (kept loose so the world type can hold the plan without a cycle). */
interface CampaignWorld {
  people: Readonly<Record<string, PersonState>>;
  gangs: Readonly<Record<string, GangState>>;
  /** With the banks, what the player has saved there counts too. */
  banks?: Readonly<Record<string, BankVault>>;
  playerCampaign?: PlayerCampaign;
  councils?: Readonly<Record<string, CouncilState>>;
}

/** Everything the player could spend on a campaign: their pocket and their bank accounts. */
export const campaignFunds = (world: CampaignWorld): number => savingsOf({ people: world.people, banks: world.banks ?? {} }, PLAYER_ID);
const adsOf = (world: CampaignWorld) => (world.playerCampaign?.ads ? { ads: world.playerCampaign.ads } : {});

/** The town the player's plan is for: the plan's own, or else where the player lives. */
export function campaignTown(world: CampaignWorld): string {
  return world.playerCampaign?.townId ?? world.people[PLAYER_ID]?.townId ?? '';
}

/** The towns whose council seats the player holds (one, after they've chosen), in order. */
export function playerSeats(world: CampaignWorld): string[] {
  return Object.keys(world.councils ?? {})
    .filter((townId) => (world.councils![townId].councillors ?? []).includes(PLAYER_ID))
    .sort();
}

/**
 * The player keeps their seat in this town and gives up every other: off
 * those councils (a mayor's office goes to the next councillor). Unchanged
 * if they don't hold a seat there.
 */
export function keepSeat<W extends CampaignWorld>(world: W, townId: string): W {
  if (!playerSeats(world).includes(townId)) return world;
  const councils = { ...world.councils! };
  for (const other of playerSeats(world)) {
    if (other === townId) continue;
    const council = councils[other];
    const councillors = (council.councillors ?? []).filter((id) => id !== PLAYER_ID);
    const mayor = council.mayor === PLAYER_ID ? (councillors[0] ?? null) : council.mayor;
    councils[other] = { ...council, councillors, mayor };
  }
  return { ...world, councils };
}

/** Why a bribe to this gang can't be offered, for the vote in this town (the plan's), or null if it can. */
export function bribeProblem(world: CampaignWorld, gangId: string, amount: number, townId: string = campaignTown(world)): CampaignProblem | null {
  const player = world.people[PLAYER_ID];
  if (!player || player.jailedUntil !== null) return 'jailed';
  const gang = world.gangs[gangId];
  if (!gang) return 'no-such-gang';
  if (!gang.memberIds.some((id) => world.people[id]?.townId === townId && world.people[id]?.jailedUntil === null)) return 'gang-not-in-town';
  if (!Number.isInteger(amount) || amount < 1) return 'bad-amount';
  if (amount + (world.playerCampaign?.ads ?? 0) > campaignFunds(world)) return 'too-poor';
  return null;
}

/**
 * Puts the player's name on the ballot in a town's next vote (the plan's
 * town, unless another is given), or takes it off. Keeps any bribe already
 * planned for that town; a plan for another town is replaced.
 */
export function setStanding<W extends CampaignWorld>(world: W, stands: boolean, townId: string = campaignTown(world)): { world: W; problem: CampaignProblem | null } {
  const player = world.people[PLAYER_ID];
  if (!player || player.jailedUntil !== null) return { world, problem: 'jailed' };
  const bid = campaignTown(world) === townId ? (world.playerCampaign?.bid ?? null) : null;
  return { world: { ...world, playerCampaign: { townId, stands, bid, ...(campaignTown(world) === townId ? adsOf(world) : {}) } }, problem: null };
}

/** Plans a bribe to one gang (or, with `gangId` null, drops the bribe). Keeps whether the player stands. */
export function setBribe<W extends CampaignWorld>(world: W, gangId: string | null, amount: number): { world: W; problem: CampaignProblem | null } {
  const townId = campaignTown(world);
  if (gangId === null) return { world: { ...world, playerCampaign: { townId, stands: world.playerCampaign?.stands ?? false, bid: null, ...adsOf(world) } }, problem: null };
  const problem = bribeProblem(world, gangId, amount, townId);
  if (problem) return { world, problem };
  return { world: { ...world, playerCampaign: { townId, stands: world.playerCampaign?.stands ?? false, bid: { gangId, amount }, ...adsOf(world) } }, problem: null };
}

/** Plans how much to spend on adverts (0 for none), on top of any bribe. */
export function setAds<W extends CampaignWorld>(world: W, coins: number): { world: W; problem: CampaignProblem | null } {
  const player = world.people[PLAYER_ID];
  if (!player || player.jailedUntil !== null) return { world, problem: 'jailed' };
  if (!Number.isInteger(coins) || coins < 0) return { world, problem: 'bad-amount' };
  if (coins > 0 && coins + (world.playerCampaign?.bid?.amount ?? 0) > campaignFunds(world)) return { world, problem: 'too-poor' };
  const { ads: _old, ...plan } = world.playerCampaign ?? { stands: false, bid: null };
  return { world: { ...world, playerCampaign: { ...plan, townId: campaignTown(world), ...(coins > 0 ? { ads: coins } : {}) } }, problem: null };
}

/**
 * The player's plan as the vote takes it, for the plan's town only (older
 * plans, with no town, are for the player's own).
 */
export function campaignInputFor(campaign: PlayerCampaign | undefined, playerTownId: string | undefined, townId: string): { playerStands: string[]; bids: SeatBid[]; ads: Record<string, number> } {
  if (!campaign || (campaign.townId ?? playerTownId) !== townId) return { playerStands: [], bids: [], ads: {} };
  return {
    playerStands: campaign.stands ? [PLAYER_ID] : [],
    bids: campaign.bid ? [{ gangId: campaign.bid.gangId, candidateId: PLAYER_ID, amount: campaign.bid.amount }] : [],
    ads: campaign.stands && campaign.ads ? { [PLAYER_ID]: campaign.ads } : {},
  };
}
