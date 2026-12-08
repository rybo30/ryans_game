/**
 * Teaching a creature a move (black-market items, 2026-12-08; see docs/BLACK_MARKET.md).
 *
 * - **Nuclear Material** always teaches Baby Nuke. A creature can't learn it twice.
 * - **Easy Street** teaches any move the owner picks, except moves that work outside battle. A creature can't learn a move it already knows.
 *
 * A creature knows at most MAX_MOVES moves. When it's full, the owner picks one to forget (`forgetId`).
 * Pure functions: they return the new creature, or the reason the teaching is refused.
 */

import { MAX_MOVES, movesOf, withMoves, type Creature } from './creature';
import { getMove, MOVES, type MoveDefinition } from './moves';

export const BABY_NUKE_ID = 'baby-nuke';

export type TeachResult = { ok: true; creature: Creature } | { ok: false; reason: string };

/** Teaches `moveId` to a creature, forgetting `forgetId` if it's full. */
function teach(creature: Creature, moveId: string, forgetId?: string): TeachResult {
  const known = movesOf(creature);
  if (known.includes(moveId)) return { ok: false, reason: `It already knows ${getMove(moveId).name}.` };
  let moves: string[] = [...known];
  if (moves.length >= MAX_MOVES) {
    if (forgetId === undefined || !known.includes(forgetId)) {
      return { ok: false, reason: `It knows ${MAX_MOVES} moves already. Pick one to forget.` };
    }
    moves = moves.filter((m) => m !== forgetId);
  }
  return { ok: true, creature: withMoves(creature, [...moves, moveId]) };
}

/** Nuclear Material: teaches Baby Nuke. Refused if the creature already knows it. */
export function teachBabyNuke(creature: Creature, forgetId?: string): TeachResult {
  return teach(creature, BABY_NUKE_ID, forgetId);
}

/** Easy Street: teaches the chosen move, which must be one that only works in battle. */
export function teachInBattleMove(creature: Creature, moveId: string, forgetId?: string): TeachResult {
  const move = getMove(moveId);
  if (move.usableOutsideBattle) return { ok: false, reason: `${move.name} works outside battle, so it can't be taught here.` };
  return teach(creature, moveId, forgetId);
}

/** The moves an Easy Street owner can pick from, with the stats shown on the picker (in-battle moves only). */
export function teachableMoves(): MoveDefinition[] {
  return MOVES.filter((m) => !m.usableOutsideBattle);
}

/** The stats the picker shows for a move: element, accuracy, and power (the damage it does, as a percentage of attack). */
export function moveStats(moveId: string): { name: string; type: string; accuracyPercent: number; powerPercent: number } {
  const move = getMove(moveId);
  return { name: move.name, type: move.type, accuracyPercent: move.accuracyPercent, powerPercent: move.damagePercent };
}
