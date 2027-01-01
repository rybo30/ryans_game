/**
 * The player as the one who gets hired (the user, 2026-12-27: "can someone
 * ever hire the user?"). A gang passes on work from people who really do hate
 * somebody and can really pay: the same price, split the same way, and the
 * same tenth of what the target had. The player finds them, and either does
 * it, with the target's creatures hurt before the fight unless they see it
 * coming, or tells them. A killer is known for it for good. No Phaser code.
 */

import { ASSASSIN_RULES } from '../config/economy';
import { countyOf } from '../world/worldMap';
import { ambushed, callOff, canBeKilled, contractsIn, feeFor, pays, shareOf, soured, takeJob, withContract, type Contract } from './assassins';
import type { GangState } from './gangSimulation';
import { isJailed } from './justiceSimulation';
import { isPlayer, PLAYER_ID, STORY_CHARACTERS } from './people';
import { cashFor } from './playerActions';
import type { Defender } from './playerFights';
import type { WorldState } from './world';

export interface Job {
  hirerId: string;
  targetId: string;
}

/** The job the player has taken on, if they have. */
export const playersJob = (world: Pick<WorldState, 'assassins'>): Contract | null => contractsIn(world).find((c) => isPlayer(c.assassinId)) ?? null;

/** The work a gang has for the player: people in this county who hate somebody in it, and can pay. The worst feelings first. */
export function jobsGoing(world: WorldState, gang: GangState, townId: string): Job[] {
  const scores = world.relationships ?? {};
  const jobs: (Job & { score: number })[] = [];
  const local = (id: string) => world.people[id] && countyOf(world.people[id].townId) === countyOf(townId);
  for (const [key, score] of Object.entries(scores)) {
    if (score > ASSASSIN_RULES.wouldPay) continue;
    const [a, b] = key.split('|');
    if (isPlayer(a) || isPlayer(b) || !local(a) || !local(b)) continue;
    // (Whichever of them is the more ruthless is the one who'd ask.)
    const [hirerId, targetId] = world.people[a].traits.ruthlessness >= world.people[b].traits.ruthlessness ? [a, b] : [b, a];
    const hirer = world.people[hirerId];
    if (hirer.role === 'officer' || STORY_CHARACTERS.has(hirerId) || isJailed(hirer) || gang.memberIds.includes(targetId) || contractsIn(world).some((c) => c.hirerId === hirerId)) continue;
    if (!canBeKilled(world, targetId) || cashFor(world, hirerId) < feeFor(world, targetId)) continue;
    jobs.push({ hirerId, targetId, score });
  }
  const seen = new Set<string>();
  return jobs
    .sort((a, b) => a.score - b.score || a.targetId.localeCompare(b.targetId) || a.hirerId.localeCompare(b.hirerId))
    .filter((j) => !seen.has(j.targetId) && seen.add(j.targetId))
    .map(({ hirerId, targetId }) => ({ hirerId, targetId }));
}

/** The player takes the job, and their part of the money. */
export function takeOn(world: WorldState, gang: GangState, job: Job, townId: string): WorldState {
  if (playersJob(world) || !jobsGoing(world, gang, townId).some((j) => j.hirerId === job.hirerId && j.targetId === job.targetId)) throw new Error(`${gang.id} has no such job for the player`);
  return takeJob(world, gang.id, job.hirerId, job.targetId, PLAYER_ID, world.day + ASSASSIN_RULES.daysToDoIt);
}

/** A job from a gang that's only in the story (chapter 3's): a real client pays the player their part, and there's no gang to pay the rest to. */
export function takeStoryJob(world: WorldState, gangId: string, job: Job): WorldState {
  const share = Math.max(0, Math.min(shareOf(feeFor(world, job.targetId)), cashFor(world, job.hirerId)));
  const fee = Math.ceil((share * 100) / ASSASSIN_RULES.sharePercent);
  return withContract(pays(world, job.hirerId, PLAYER_ID, share), { ...job, gangId, assassinId: PLAYER_ID, fee, why: 'paid', dueDay: world.day + ASSASSIN_RULES.daysToDoIt, waited: 0 });
}

/** What the target has to fight with, hurt already unless they saw the player coming. */
export function targetsTeam(world: WorldState, contract: Contract, spotted: boolean, roll: () => number): Defender[] {
  const theirs = world.people[contract.targetId]?.creatures ?? [];
  const facing = spotted ? theirs : ambushed(theirs, roll);
  return facing.flatMap((creature, index) => (creature.health > 0 ? [{ kind: 'carried' as const, personId: contract.targetId, index, creature }] : []));
}

/** The player tells the target instead, and gives the money back. */
export function warnTarget(world: WorldState, contract: Contract): WorldState {
  const next = callOff(world, contract).world;
  const thanked = soured(next, PLAYER_ID, contract.targetId, ASSASSIN_RULES.savedMyLife, 'saved-life');
  return soured(soured(thanked, PLAYER_ID, contract.hirerId, ASSASSIN_RULES.spoiltIt, 'spoilt-killing'), contract.hirerId, contract.targetId, ASSASSIN_RULES.unforgiven, 'sent-assassin');
}
