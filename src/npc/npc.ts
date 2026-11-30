import { STARTER_IDS, getSpecies } from '../creatures/creatures';
import type { ChoiceOption } from '../dialogue/Conversation';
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
  /** If set, this NPC offers the player a starter creature until they have one. */
  starterOffer?: StarterOffer;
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

export interface StarterOffer {
  /** Lines leading up to the offer. The last one is the question. */
  lines: readonly string[];
  /** Lines after the player picks. `{creature}` is replaced with the creature's name. */
  afterChoice: readonly string[];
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

/** What the NPC will say next, and any choice the player has to make at the end. */
export interface NpcConversation {
  lines: readonly string[];
  choices: readonly ChoiceOption[];
}

/**
 * The NPC's next conversation. If the NPC has a starter to offer and the
 * player has none yet, the offer is added to the end of their usual lines.
 */
export function conversationFor(
  npc: NpcDefinition,
  state: NpcState,
  playerHasStarter: boolean,
): NpcConversation {
  const lines = dialogueFor(npc, state);
  if (!npc.starterOffer || playerHasStarter) return { lines, choices: [] };
  return { lines: [...lines, ...npc.starterOffer.lines], choices: starterChoices() };
}

/** The starter creatures as menu options, e.g. "Dragon (Fire)". */
export function starterChoices(): ChoiceOption[] {
  return STARTER_IDS.map((id) => {
    const species = getSpecies(id);
    const type = species.type[0].toUpperCase() + species.type.slice(1);
    return { id, label: `${species.name} (${type})` };
  });
}

/** What the NPC says after the player picks a starter. */
export function starterChosenLines(offer: StarterOffer, speciesId: string): string[] {
  const name = getSpecies(speciesId).name;
  return offer.afterChoice.map((line) => line.replaceAll('{creature}', name));
}
