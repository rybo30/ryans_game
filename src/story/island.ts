/**
 * The rest of Chapter 8 (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the player sails to the island and sneaks round the resort,
 * freeing its prisoners. A guard who spots them has to be fought. Each
 * group is got away in its own way (islandLines.ts): fought for with a host,
 * or simply told to go. The heart of it is the auction (the user's design,
 * 2026-12-30): a pavilion full of buyers, one woman on the block, and the
 * rest waiting in a pen. Beat the guard on the pen and they're free; then
 * the woman on the block is sold, and the player follows her and her buyer
 * out to the garden, and strikes from behind. Then the player chooses: one of their
 * creatures uses Baby Nuke on it, or they tell the Presidential Council,
 * who use it themselves. Either way everyone freed is safe, the island is a
 * crater, a toxic cloud rises, and the chapter ends.
 *
 * Everyone on the island exists only in the story.
 */

import { type Creature, movesOf } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { BABY_NUKE_ID } from '../creatures/teaching';
import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { AUCTION_BLOCK, JETTY, onIsland } from '../world/islandMap';
import { SUBMARINE_DOCK, SUBMARINE_HELM } from '../world/submarineRoom';
import { WORLD_BUILDINGS } from '../world/worldMap';
import { TUPPENCE } from './chapter8Lines';
import { COLOSSEUM, storyWords } from './colosseum';
import { RESEARCHER_ID } from './firstLegendary';
import { COUNCILLORS, FATE_PROMPT, GREEN_CLOUD, GROUPS, HOME, HOST_IDS, ISLAND_GUARDS, ISLAND_HOSTS, TELLING, TOLD, type IslandLine } from './islandLines';
import type { StagedScene } from './martaOpening';
import { hasCompanion } from './partnership';
import type { Objective } from './rockBottom';
import type { RoadTrainer } from './roadTrainers';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';
import { CHAPTER_8_BEATS } from './submarine';

interface Cell {
  x: number;
  y: number;
}

/** The Presidential building, in the capital. */
export const COUNCIL_BUILDING = WORLD_BUILDINGS.find((b) => b.kind === 'council') ?? null;

/** What the player did about the island: `nuked` or `reported`. A choice stands. */
export const FATE_KEY = 'ch8-island';
export type Fate = 'nuked' | 'reported';
export const ISLAND_BEATS = { telling: 'ch8-telling', launched: 'ch8-launched', ending: 'ch8-ending' } as const;

export const fateOf = (story: StoryState): Fate | null => (story.choices[FATE_KEY] as Fate | undefined) ?? null;
export const decideFate = (story: StoryState, fate: Fate) => (allFreed(story) ? choose(story, FATE_KEY, fate) : story);
/** Whether the player can sail to the island: they know of it, and its fate isn't settled. */
export const isIslandOpen = (story: StoryState) => story.chapter === 8 && isDone(story, CHAPTER_8_BEATS.rescued) && fateOf(story) === null;
/** Whether the island is a crater. */
export const isIslandGone = (story: StoryState) => story.chapter > 8 || isDone(story, ISLAND_BEATS.launched);

// --- the prisoners ---

/** Where each group is, the one who does the talking first. */
export const GROUP_SPOTS: Readonly<Record<string, readonly Cell[]>> = {
  kitchen: [onIsland(15, -5), onIsland(16, -5), onIsland(16, -6)],
  block: [AUCTION_BLOCK],
  pool: [onIsland(38, 22), onIsland(39, 22), onIsland(39, 21)],
  golf: [onIsland(13, 23), onIsland(12, 23), onIsland(12, 22)],
  terrace: [onIsland(40, 9), onIsland(41, 9), onIsland(41, 10)],
};
const freedBeat = (id: string) => `ch8-freed-${id}`;
export const groupsLeft = (story: StoryState) => GROUPS.filter((g) => !isDone(story, freedBeat(g.id)));
/** Whichever of the guests has to be beaten before this group can go. */
export const hostOf = (id: string): RoadTrainer | null => ISLAND_HOSTS[id] ?? null;
export const isIslandHost = (id: string) => HOST_IDS.includes(id);
/** The group a beaten host was holding. */
export const groupOfHost = (hostId: string) => GROUPS.find((g) => ISLAND_HOSTS[g.id]?.id === hostId)!;
/** The hosts already beaten: they're not on the island any more. */
export const hostsBeaten = (story: StoryState) => GROUPS.filter((g) => ISLAND_HOSTS[g.id] && isDone(story, freedBeat(g.id))).map((g) => ISLAND_HOSTS[g.id].id);
export const freeGroup = (story: StoryState, id: string) => markDone(story, freedBeat(id));
/** Whoever buys Lot Ten. */
export const BUYER: RoadTrainer = ISLAND_HOSTS.block;
/** Whether Lot Ten has been sold, and is being led away through the garden: once the pen is empty, until the player gets her back. */
export const isSold = (story: StoryState) => isIslandOpen(story) && isDone(story, freedBeat('kitchen')) && !isDone(story, freedBeat('block'));
/** The buyer's stroll round the garden, showing off, from the stage door on. */
export const BUYERS_WALK: readonly Cell[] = [onIsland(36, -6), onIsland(42, -6), onIsland(42, 4), onIsland(36, 4)];
export const allFreed = (story: StoryState) => groupsLeft(story).length === 0;

// --- the guards ---

/** Each guard's patrol: they walk from corner to corner, and round again. */
export const PATROLS: Readonly<Record<string, readonly Cell[]>> = {
  'story-guard-path': [onIsland(10, 16), onIsland(21, 16)],
  'story-guard-villa': [onIsland(14, 10), onIsland(31, 10)],
  'story-guard-pool': [onIsland(29, 18), onIsland(39, 18), onIsland(39, 24), onIsland(29, 24)],
  'story-guard-golf': [onIsland(11, 20), onIsland(22, 20)],
  'story-guard-terrace': [onIsland(36, 12), onIsland(40, 12)],
};
const guardBeat = (id: string) => `beat:${id}`;
export const isIslandGuard = (id: string) => ISLAND_GUARDS.some((g) => g.id === id);
export const guardsLeft = (story: StoryState): readonly RoadTrainer[] => ISLAND_GUARDS.filter((g) => !isDone(story, guardBeat(g.id)));
/** Beaten for good: they've gone for a lie down. */
export const beatGuard = (story: StoryState, id: string) => markDone(story, guardBeat(id));

// --- Baby Nuke ---

/** The creature that would use Baby Nuke: the strongest that knows it, or else the strongest (there's a jar of Nuclear Material in the cellar). */
export function nuker(party: readonly Creature[]): { creature: Creature; knows: boolean } | null {
  const byLevel = [...party].sort((a, b) => b.level - a.level);
  const knowing = byLevel.find((c) => movesOf(c).includes(BABY_NUKE_ID));
  const creature = knowing ?? byLevel[0];
  return creature ? { creature, knows: !!knowing } : null;
}
const nukerName = (party: readonly Creature[]) => {
  const found = nuker(party);
  return found ? getSpecies(found.creature.speciesId).name : 'Your creature';
};
export const withNuker = (line: string, party: readonly Creature[]) => line.replace('{creature}', nukerName(party));
/** Tuppence's question at the jetty. */
export const fateQuestion = (party: readonly Creature[]) => withNuker(nuker(party)?.knows ? FATE_PROMPT.knows : FATE_PROMPT.found, party);

/** Whether the island should go up now: decided, and (if the Council was told) they've fetched the button. */
export function isLaunchDue(story: StoryState): boolean {
  const fate = fateOf(story);
  return story.chapter === 8 && !isDone(story, ISLAND_BEATS.launched) && (fate === 'nuked' || (fate === 'reported' && isDone(story, ISLAND_BEATS.telling)));
}
export const launched = (story: StoryState) => markDone(story, ISLAND_BEATS.launched);

// --- the last scenes ---

/** The next of the last scenes: telling the Council, or how it ended, on their steps or the Colosseum's. Null while waiting. */
export function nextIslandScene(story: StoryState, player: MadeCharacter, isNear: (buildingId: string) => boolean): StagedScene | null {
  const fate = fateOf(story);
  const building = fate === 'reported' ? COUNCIL_BUILDING : COLOSSEUM;
  if (story.chapter !== 8 || !fate || !building || isLaunchDue(story) || !isNear(building.id)) return null;
  const ids: Record<IslandLine['speaker'], string> = { player: PLAYER_ID, researcher: RESEARCHER_ID, tuppence: TUPPENCE.id, sneed: COUNCILLORS[0].id, frost: COUNCILLORS[1].id };
  const over = isDone(story, ISLAND_BEATS.launched);
  const lines = !over ? TELLING : [...(fate === 'reported' ? TOLD : HOME), ...(hasCompanion(story) ? GREEN_CLOUD : [])];
  return {
    beatId: over ? ISLAND_BEATS.ending : ISLAND_BEATS.telling,
    buildingId: building.id,
    actorIds: [TUPPENCE.id, ...(fate === 'reported' ? COUNCILLORS.map((c) => c.id) : []), ...(hasCompanion(story) ? [RESEARCHER_ID] : [])],
    lines: lines.map(({ speaker, text }) => ({ speakerId: ids[speaker], text: storyWords(text, story, player) })),
  };
}
export const isIslandScene = (scene: StagedScene) => scene.beatId === ISLAND_BEATS.telling || scene.beatId === ISLAND_BEATS.ending;
export const endsChapter8 = (scene: StagedScene) => scene.beatId === ISLAND_BEATS.ending;

/** The story once one of these scenes has played to the end. The last ends Chapter 8. */
export function playedIslandScene(story: StoryState, scene: StagedScene): StoryState {
  const done = markDone(story, scene.beatId);
  return endsChapter8(scene) && done.chapter === 8 ? nextChapter(done) : done;
}

/** The goal, once Tuppence has told the player about the island. */
export function islandObjective(story: StoryState, here: { aboard: boolean; ashore: boolean; buyerAt?: Cell | null }): Objective | null {
  const fate = fateOf(story);
  if (story.chapter === 8 && fate) {
    const building = fate === 'reported' ? COUNCIL_BUILDING : COLOSSEUM;
    if (!building) return null;
    return { text: fate === 'reported' ? 'Goal: tell the Presidential Council about the island.' : 'Goal: see everyone home, at the Colosseum.', targets: [{ buildingId: building.id }] };
  }
  if (!isIslandOpen(story)) return null;
  const left = groupsLeft(story);
  const count = `(${GROUPS.length - left.length}/${GROUPS.length})`;
  if (here.ashore) {
    if (left.length === 0) return { text: `Goal: everyone is free! Get back to the submarine. ${count}`, targets: [{ tile: JETTY }] };
    const others = left.filter((g) => g.id !== 'block');
    if (isSold(story)) {
      const also = others.length > 0 ? ` Still to find after that: ${others.map((g) => g.where).join(', ')}.` : '';
      return { text: `Goal: ${BUYER.name} has bought Nell. Follow them into the garden and strike from behind, out of her sight ${count}.${also}`, targets: [{ tile: here.buyerAt ?? BUYERS_WALK[0] }, ...others.map((g) => ({ tile: GROUP_SPOTS[g.id][0] }))] };
    }
    return { text: `Goal: free the prisoners without being seen ${count}. Still to find: ${left.map((g) => g.where).join(', ')}.`, targets: left.map((g) => ({ tile: GROUP_SPOTS[g.id][0] })) };
  }
  if (here.aboard) return { text: 'Goal: set sail for the island. The wheel is at the front of the submarine.', targets: [{ tile: SUBMARINE_HELM }] };
  return { text: `Goal: take the submarine at the Blue Lagoon to the island, and free the prisoners ${count}.`, targets: [{ tile: SUBMARINE_DOCK }] };
}
