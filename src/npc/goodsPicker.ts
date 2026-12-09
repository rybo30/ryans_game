/**
 * The pickers for Nuclear Material and Easy Street (2026-12-08): choose a creature, then (for Easy Street) a move from
 * those that only work in battle, with its element, accuracy and power, then a move to forget if the creature is full.
 * The rules are in simulation/playerStore.ts (useTeachingGood). No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { MAX_MOVES, movesOf } from '../creatures/creature';
import { getMove } from '../creatures/moves';
import { getSpecies } from '../creatures/creatures';
import { moveStats, teachableMoves } from '../creatures/teaching';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import type { TeachGoodRefusal } from '../simulation/playerStore';

export type PickerChoice =
  | { kind: 'creature'; goodId: string; index: number }
  | { kind: 'move'; goodId: string; index: number; moveId: string }
  | { kind: 'forget'; goodId: string; index: number; moveId: string | null; forgetId: string }
  | { kind: 'back' };

const NONE = '-';

export function pickerChoiceId(choice: PickerChoice): string {
  switch (choice.kind) {
    case 'creature': return `good-pick:${choice.goodId}:${choice.index}`;
    case 'move': return `good-move:${choice.goodId}:${choice.index}:${choice.moveId}`;
    case 'forget': return `good-forget:${choice.goodId}:${choice.index}:${choice.moveId ?? NONE}:${choice.forgetId}`;
    case 'back': return 'good-back';
  }
}

export function readPickerChoice(id: string): PickerChoice | null {
  const [kind, goodId, index, a, b] = id.split(':');
  if (kind === 'good-back') return { kind: 'back' };
  const i = Number(index);
  if (!goodId || !Number.isInteger(i) || i < 0) return null;
  if (kind === 'good-pick' && a === undefined) return { kind: 'creature', goodId, index: i };
  if (kind === 'good-move' && a) return { kind: 'move', goodId, index: i, moveId: a };
  if (kind === 'good-forget' && a && b) return { kind: 'forget', goodId, index: i, moveId: a === NONE ? null : a, forgetId: b };
  return null;
}

/** The creatures the player can teach: the party, with their moves. */
export function teachCreatureMenu(world: WorldState, goodId: string): { line: string; choices: ChoiceOption[] } {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const choices: ChoiceOption[] = party.map((c, index) => {
    const moves = movesOf(c).map((m) => getMove(m).name);
    return {
      id: pickerChoiceId({ kind: 'creature', goodId, index }),
      label: `${getSpecies(c.speciesId).name} Lv${c.level} · ${moves.length > 0 ? moves.join(', ') : 'no moves'}`,
    };
  });
  choices.push({ id: pickerChoiceId({ kind: 'back' }), label: 'Back' });
  const what = goodId === 'nuclear-material' ? 'Nuclear Material teaches Baby Nuke. Which creature?' : 'Easy Street teaches one move of your choice. Which creature?';
  return { line: party.length === 0 ? "You don't have a creature to teach." : what, choices };
}

/** The moves Easy Street can teach this creature: in-battle moves it doesn't know yet, with their stats. */
export function teachMoveMenu(world: WorldState, goodId: string, index: number): { line: string; choices: ChoiceOption[] } {
  const creature = world.people[PLAYER_ID]?.creatures?.[index];
  const known = creature ? movesOf(creature) : [];
  const choices: ChoiceOption[] = teachableMoves()
    .filter((m) => !known.includes(m.id))
    .map((m) => {
      const s = moveStats(m.id);
      return {
        id: pickerChoiceId({ kind: 'move', goodId, index, moveId: m.id }),
        label: `${s.name} · ${s.type} · ${s.accuracyPercent}% accuracy · ${s.powerPercent}% power`,
      };
    });
  choices.push({ id: pickerChoiceId({ kind: 'back' }), label: 'Back' });
  return { line: 'Which move should it learn? It only works in battle, and it costs half its health.', choices };
}

/** The moves a full creature can forget to make room. */
export function teachForgetMenu(world: WorldState, goodId: string, index: number, moveId: string | null): { line: string; choices: ChoiceOption[] } {
  const creature = world.people[PLAYER_ID]?.creatures?.[index];
  const moves = creature ? movesOf(creature) : [];
  const choices: ChoiceOption[] = moves.map((m) => ({
    id: pickerChoiceId({ kind: 'forget', goodId, index, moveId, forgetId: m }),
    label: `Forget ${getMove(m).name}`,
  }));
  choices.push({ id: pickerChoiceId({ kind: 'back' }), label: 'Back' });
  return { line: `It already knows ${MAX_MOVES} moves. Which one should it forget?`, choices };
}

/** What a refused use says. */
export function teachRefusalLine(reason: TeachGoodRefusal, text?: string): string {
  switch (reason) {
    case 'no-good': return "You don't have that any more.";
    case 'no-creature': return 'That creature is gone.';
    case 'not-teaching': return 'That does not teach moves.';
    case 'needs-move': return 'Pick a move first.';
    case 'needs-forget': return 'Pick a move to forget first.';
    case 'refused': return text ?? 'It cannot learn that.';
  }
}

/** Whether a party creature already knows its full set of moves (so it must forget one to learn another). */
export function isFull(world: WorldState, index: number): boolean {
  const creature = world.people[PLAYER_ID]?.creatures?.[index];
  return creature !== undefined && movesOf(creature).length >= MAX_MOVES;
}
