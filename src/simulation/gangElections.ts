/**
 * Politics inside a gang (step 2 of gang politics, the user, 2026-12-24): elections, threats for votes, and coups. NPCs
 * and the player follow the same rules. (What the player does is in playerGang.ts.)
 *
 * - **Votes.** Every gang votes on its boss every 50 days, on a day of its own, and at once when it loses one. The boss
 *   stands again against the strongest ambitious members, and the player if they've put their name down. Every member has
 *   one vote, cast for whoever they like, whoever is strong, and a boss who has done well by them. A tie keeps the boss.
 * - **Threats.** A ruthless candidate leans on the most timid members, who vote as they're told and don't forget it. The
 *   player picks who to lean on; a bold member laughs, and votes for anyone else.
 * - **Coups.** Members side with the boss or the plotter (`backsPlotter`). An NPC's coup goes to the side with more
 *   people. The player's is a battle against the boss and every loyal member the player's backers don't keep busy.
 * - **The price.** Whoever loses is robbed of the money on them and thrown out. (An NPC boss brought down by their own
 *   members is killed, as before: see runPack in world.ts. The player never is.)
 *
 * Coins only move: what's taken goes into the gang's kitty. Rolls come from the gang and the day, not the world's own
 * dice, so the same night always plays out the same.
 */

import { GANG_POLITICS_RULES } from '../config/economy';
import type { FoodMarketState } from './foodMarketSimulation';
import { BOSS_RULES, ordersOf } from './gangBoss';
import { LEADER_RULES, leaderScore } from './gangLeaders';
import type { GangState } from './gangSimulation';
import { isJailed } from './justiceSimulation';
import { isPlayer, PLAYER_ID, type PersonState } from './people';
import { pickWeighted, SeededRandom } from './random';
import { scoreBetween, type Relationships } from './relationships';
export { GANG_POLITICS_RULES };

/** The player's campaign for the gang's next vote. Cleared once it's held. */
export interface GangCampaign {
  stands: boolean;
  /** The members the player has leaned on: true if they'll vote for the player, false if they laughed. */
  leaned: Record<string, boolean>;
}

/** What a gang's politics depend on. */
export interface GangScene {
  gang: GangState;
  people: Readonly<Record<string, PersonState>>;
  markets: Readonly<Record<string, FoodMarketState>>;
  relationships: Relationships;
}

function hash(text: string): number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
  return seed >>> 0;
}

/** The dice for one gang's politics on one day. */
export function politicsRoll(gangId: string, day: number, what = ''): () => number {
  const random = new SeededRandom(hash(`${gangId}:${day}:${what}`));
  random.next();
  return () => random.next();
}

// --- when ---

/** The next day, `day` included, on which a gang votes for its boss. */
export function nextGangVote(gangId: string, day: number): number {
  const every = GANG_POLITICS_RULES.voteEveryDays;
  const offset = hash(gangId) % every;
  const next = day + ((offset - (day % every) + every) % every);
  return next < every ? next + every : next;
}

// --- voting ---

/** The members who can take part: here, and not in the cells. */
export const free = (scene: GangScene) => scene.gang.memberIds.filter((id) => scene.people[id] && !isJailed(scene.people[id]));

/** The strongest first, by the score members have always gone by. */
export function byStrength(scene: GangScene, ids: readonly string[]): string[] {
  const score = new Map(ids.map((id) => [id, leaderScore(id, scene.people, scene.markets)]));
  return [...ids].sort((a, b) => score.get(b)! - score.get(a)! || a.localeCompare(b));
}

/** Who stands. With a boss: the boss, their strongest ambitious members, and the player if they said so. Without: the strongest few, and the player on the same terms. */
export function gangCandidates(scene: GangScene): string[] {
  const members = byStrength(scene, free(scene));
  const boss = scene.gang.leaderId ?? null;
  const rivals = members.filter((id) => id !== boss && !isPlayer(id) && scene.people[id].traits.ambition >= GANG_POLITICS_RULES.ambitionToStand).slice(0, GANG_POLITICS_RULES.challengers);
  const player = boss !== PLAYER_ID && members.includes(PLAYER_ID) && scene.gang.campaign?.stands ? [PLAYER_ID] : [];
  if (boss === null || !scene.gang.memberIds.includes(boss)) return [...members.filter((id) => !isPlayer(id)).slice(0, GANG_POLITICS_RULES.challengers + 1), ...player];
  return [...(members.includes(boss) ? [boss] : []), ...rivals, ...player];
}

export interface GangVote {
  winner: string | null;
  /** Everyone who stood, the winner first. */
  tally: { id: string; votes: number }[];
  /** The members the NPC candidates leaned on, and who did it. */
  leaned: { byId: string; id: string }[];
}

/** A gang votes for its boss. */
export function holdGangVote(scene: GangScene, roll: () => number): GangVote {
  const { gang, people, markets, relationships } = scene;
  const candidates = gangCandidates(scene);
  const boss = gang.leaderId ?? null;
  const voters = free(scene).sort();
  // The ruthless lean on the timid, who vote as they're told.
  const told = new Map<string, string>();
  const leaned: GangVote['leaned'] = [];
  for (const [id, gaveIn] of Object.entries(gang.campaign?.leaned ?? {})) if (gaveIn && candidates.includes(PLAYER_ID)) told.set(id, PLAYER_ID);
  for (const by of candidates) {
    if (isPlayer(by) || people[by].traits.ruthlessness <= BOSS_RULES.highTrait) continue;
    const timid = voters
      .filter((id) => !candidates.includes(id) && !told.has(id) && !isPlayer(id) && people[id].traits.nerve < GANG_POLITICS_RULES.timidNerve)
      .sort((a, b) => people[a].traits.nerve - people[b].traits.nerve || a.localeCompare(b));
    for (const id of timid.slice(0, GANG_POLITICS_RULES.leansPerCandidate)) {
      told.set(id, by);
      leaned.push({ byId: by, id });
    }
  }
  const scores = new Map(candidates.map((id) => [id, Math.max(0, leaderScore(id, people, markets))]));
  const strongest = Math.max(1, ...scores.values());
  const appeal = (voter: string, id: string): number => {
    if (id === PLAYER_ID && gang.campaign?.leaned[voter] === false) return 0;
    const record = id === boss ? ((gang.leaderMood ?? 0) / LEADER_RULES.moodLimit) * GANG_POLITICS_RULES.moodWeight + GANG_POLITICS_RULES.skimAppeal[ordersOf(gang).skim] : 0;
    return Math.max(GANG_POLITICS_RULES.leastAppeal, 1 + (scores.get(id)! / strongest) * GANG_POLITICS_RULES.strengthWeight + (scoreBetween(relationships, voter, id) / 100) * GANG_POLITICS_RULES.loveWeight + record);
  };
  const votes = new Map(candidates.map((id) => [id, 0]));
  for (const voter of voters) {
    // (The player only votes for themselves.)
    const pick = candidates.includes(voter) ? voter : isPlayer(voter) ? null : (told.get(voter) ?? pickWeighted(candidates.map((id) => ({ item: id, weight: appeal(voter, id) })), roll));
    if (pick !== null) votes.set(pick, votes.get(pick)! + 1);
  }
  const tally = [...votes].map(([id, n]) => ({ id, votes: n })).sort((a, b) => b.votes - a.votes || Number(b.id === boss) - Number(a.id === boss) || scores.get(b.id)! - scores.get(a.id)! || a.id.localeCompare(b.id));
  return { winner: tally[0]?.id ?? null, tally, leaned };
}

// --- coups ---

/** Whether a member would side with someone against the boss: who they like better, who's stronger, and how the boss has done. */
export function backsPlotter(scene: GangScene, memberId: string, plotterId: string): boolean {
  const { gang, people, markets, relationships } = scene;
  const boss = gang.leaderId;
  if (!boss || memberId === boss) return false;
  if (memberId === plotterId) return true;
  const R = GANG_POLITICS_RULES;
  const love = scoreBetween(relationships, memberId, plotterId) - scoreBetween(relationships, memberId, boss);
  const gap = leaderScore(plotterId, people, markets) - leaderScore(boss, people, markets);
  const strength = Math.max(-R.coupStrengthLimit, Math.min(R.coupStrengthLimit, gap));
  const lean = isPlayer(plotterId) ? gang.campaign?.leaned[memberId] : undefined;
  return love + strength - (gang.leaderMood ?? 0) * R.coupMoodWeight - R.skimAppeal[ordersOf(gang).skim] * R.coupSkimWeight + (lean === true ? R.coupLean : lean === false ? -R.coupLean : 0) > 0;
}

/** Who stands where in a coup: the plotter's backers and the boss's (neither counted among them). The player, if they aren't in it, stays out. */
export function coupSides(scene: GangScene, plotterId: string): { backers: string[]; loyal: string[] } {
  const others = free(scene).filter((id) => id !== plotterId && id !== scene.gang.leaderId && !isPlayer(id)).sort();
  const backers = others.filter((id) => backsPlotter(scene, id, plotterId));
  return { backers, loyal: others.filter((id) => !backers.includes(id)) };
}

/** The NPC who makes a grab for the job tonight, if the members have cooled on the boss and one of them has the nerve and the ambition. */
export function plotterTonight(scene: GangScene, roll: () => number): string | null {
  const { gang, people } = scene;
  const R = GANG_POLITICS_RULES;
  if (!gang.leaderId || (gang.leaderMood ?? 0) > R.coupMood || roll() * 100 >= R.coupChancePercent) return null;
  const bold = free(scene).filter((id) => id !== gang.leaderId && !isPlayer(id) && people[id].traits.nerve >= R.coupNerve && people[id].traits.ambition >= R.ambitionToStand);
  return byStrength(scene, bold)[0] ?? null;
}

/** An NPC's coup succeeds when more people stand with the plotter than with the boss. */
export function coupSucceeds(scene: GangScene, plotterId: string): boolean {
  const { backers, loyal } = coupSides(scene, plotterId);
  return backers.length > loyal.length;
}

/** Someone loses: robbed of the money on them, and out of the gang (and its house). */
export function throwOut(gang: GangState, person: PersonState, id: string): { gang: GangState; person: PersonState; robbed: number } {
  const robbed = Math.max(0, person.bank);
  const sleptThere = gang.homeId !== null && person.homeId === gang.homeId;
  const { [id]: _gone, ...lastProvided } = gang.lastProvided;
  const { campaign, ...rest } = gang;
  return {
    gang: { ...rest, ...(campaign && !isPlayer(id) ? { campaign } : {}), bank: gang.bank + robbed, memberIds: gang.memberIds.filter((m) => m !== id), lastProvided, ...(gang.leaderId === id ? { leaderId: null, leaderMood: 0 } : {}) },
    person: { ...person, bank: person.bank - robbed, role: 'unemployed', ...(sleptThere ? { homeId: null, homeless: true } : {}) },
    robbed,
  };
}
