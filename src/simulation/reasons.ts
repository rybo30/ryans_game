/**
 * Why people feel as they do (the user, 2026-12-29: "why they hate you").
 * relationships.ts keeps one score for each pair; this keeps what the score
 * came from, for the relationships screen (npc/relationshipsPage.ts), added
 * up so that years of it stay small. Between two NPCs only what they hold
 * against each other is kept. Feelings from before this was kept have no
 * reason. Nothing in the simulation depends on any of it. No Phaser code.
 */

import { isPlayer } from './people';
import { applyChanges, applyInteractions, interactionOf, pairKey, RELATIONSHIP_RULES, type PairChange, type Relationships } from './relationships';
import { GANG_POLITICS_RULES } from '../config/economy';
import { WORK_RULES } from './workSimulation';
import type { WorldEvent, WorldState } from './world';

export const CAUSES = [
  'fired', 'pay-cut', 'rent-rise', 'robbed', 'extorted', 'demanded-job', 'demanded-cut', 'forced-sale', 'wrecked', 'leaned-on',
  'sent-assassin', 'spoilt-killing', 'never-did-it', 'killed-friend', 'paid-for-friend', 'would-not-say', 'gave-name', 'toppled', 'opposed', 'crossed', 'fell-out',
  'saved-life', 'told-who', 'backed', 'gave-business', 'helped', 'pulled-together', 'fair-pay', 'spoke-well', 'spoke-badly',
] as const;
export type Cause = (typeof CAUSES)[number];

export interface Reason {
  what: Cause;
  /** Which of the two did it. */
  by: string;
  times: number;
  /** What it has done to the score, all told. */
  points: number;
  /** The last day it happened. */
  day: number;
}
/** By pair (`pairKey`), the biggest first. */
export type Reasons = Record<string, readonly Reason[]>;

/** A change to how two people feel about each other, and what one of them did to cause it. */
export interface Feeling extends PairChange {
  what: Cause;
  by: string;
}

/** The most reasons kept for one pair. */
const MOST = 6;

/** The reasons, with these added (one copy, however many there are). */
function remember(reasons: Reasons, feelings: readonly (Feeling & { day: number })[]): Reasons {
  if (feelings.length === 0) return reasons;
  const next: Record<string, readonly Reason[]> = { ...reasons };
  for (const { a, b, delta, what, by, day } of feelings) {
    if (a === b || delta === 0 || (delta > 0 && !isPlayer(a) && !isPlayer(b))) continue;
    const key = pairKey(a, b);
    const had = next[key] ?? [];
    const before = had.find((r) => r.what === what && r.by === by);
    const now: Reason = { what, by, times: (before?.times ?? 0) + 1, points: (before?.points ?? 0) + delta, day };
    next[key] = [...had.filter((r) => r !== before), now].sort((x, y) => Math.abs(y.points) - Math.abs(x.points)).slice(0, MOST);
  }
  return next;
}

function withReasons(world: WorldState, relationships: Relationships, reasons: Reasons): WorldState {
  const { reasons: _old, ...rest } = world;
  return { ...rest, relationships, ...(Object.keys(reasons).length > 0 ? { reasons } : {}) };
}

/** Somebody did something, and it changes how they and somebody else feel about each other. */
export const feel = (world: WorldState, feelings: readonly Feeling[]): WorldState => withReasons(world, applyChanges(world.relationships ?? {}, feelings), remember(world.reasons ?? {}, feelings.map((f) => ({ ...f, day: world.day }))));

/** What an event does to people's feelings, and why. */
function feelingsFrom(event: WorldEvent): Feeling[] {
  if (event.type === 'gang-vote') return event.leaned.map(({ byId, id }) => ({ a: byId, b: id, delta: GANG_POLITICS_RULES.leanedOn, what: 'leaned-on', by: byId }));
  const change = interactionOf(event);
  if (!change) return [];
  // (In all of these it's the second of the two who did it: the employer, the landlord, the thug.)
  const what: Cause | null = event.type === 'job' ? (event.change === 'pay-cut' ? 'pay-cut' : 'fired') : event.type === 'rent-set' ? 'rent-rise' : event.type === 'threat' ? (CAUSES.find((c) => c === event.act) ?? null) : null;
  return what ? [{ ...change, what, by: change.b }] : [];
}

/** The reasons, with whatever these events add. */
const remembered = (reasons: Reasons, events: readonly WorldEvent[]): Reasons => remember(reasons, events.flatMap((e) => feelingsFrom(e).map((f) => ({ ...f, day: e.day }))));

/** Feelings and reasons after these events, which aren't recorded here. */
export const feltBy = (world: WorldState, events: readonly WorldEvent[]): WorldState => withReasons(world, applyInteractions(world.relationships ?? {}, events), remembered(world.reasons ?? {}, events));

/** The same at the end of a day, with the player's own fair wages, paid or earned (`applyFairWages`). */
export function reasonsAfter(world: Pick<WorldState, 'reasons' | 'day'>, events: readonly WorldEvent[], markets: WorldState['markets']): Reasons {
  const paid = Object.values(markets).flatMap((m) =>
    m.workers.filter((w) => w.wage >= WORK_RULES.livingCost && (isPlayer(m.ownerId) || isPlayer(w.personId))).map((w) => ({ a: w.personId, b: m.ownerId, delta: RELATIONSHIP_RULES.fairWagePerDay, what: 'fair-pay' as const, by: m.ownerId, day: world.day })),
  );
  return remember(remembered(world.reasons ?? {}, events), paid);
}

/** The reasons still worth keeping: both people are about, and (between NPCs) there's still bad blood. */
export function liveReasons(reasons: Reasons, relationships: Relationships): Reasons {
  return Object.fromEntries(Object.entries(reasons).filter(([key]) => (key.split('|').some(isPlayer) ? relationships[key] !== undefined : (relationships[key] ?? 0) < 0)));
}
