import type { CharacterAppearance } from '../world/appearance';
import type { Direction } from '../world/direction';

/**
 * Everything fixed about an NPC: who they are, where they live, and what
 * they can say. Contains no Phaser code so it can later be shared with the
 * world simulation and a multiplayer server.
 */
export interface NpcDefinition {
  /** Stable unique id, also used for texture keys and save data. */
  id: string;
  name: string;
  occupation: string;
  /** Tile the NPC stands on. */
  home: { x: number; y: number };
  /** Direction the NPC faces while idle. */
  facing: Direction;
  appearance: CharacterAppearance;
  dialogue: NpcDialogue;
}

export interface NpcDialogue {
  /** Lines for the first time the player talks to this NPC. */
  firstMeeting: readonly string[];
  /**
   * Lines for later conversations, used in order. Once they run out, the
   * last entry repeats.
   */
  returning: readonly (readonly string[])[];
}

/** What an NPC remembers. Changes as the player interacts with them. */
export interface NpcState {
  timesTalkedTo: number;
}

export function createNpcState(): NpcState {
  return { timesTalkedTo: 0 };
}

/** The lines the NPC will say in their next conversation. */
export function dialogueFor(npc: NpcDefinition, state: NpcState): readonly string[] {
  const { firstMeeting, returning } = npc.dialogue;
  if (state.timesTalkedTo === 0 || returning.length === 0) return firstMeeting;
  return returning[Math.min(state.timesTalkedTo - 1, returning.length - 1)];
}

/** The NPC's state after finishing a conversation with the player. */
export function recordConversation(state: NpcState): NpcState {
  return { ...state, timesTalkedTo: state.timesTalkedTo + 1 };
}
