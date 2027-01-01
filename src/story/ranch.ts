/**
 * The end of Chapter 6 (docs/STORYLINE.md; the user's design, 2026-12-27).
 * Granny Poppy, beaten, tells the player about a secret ranch behind
 * Hollowford, and they choose whether she walks away. It's a resort where
 * the rich and the powerful meet in masks (2026-12-30). In a cloak and mask
 * of their own, the player fights their way through it from the inside: ten
 * guards and the three who live there, with the whole masked company in the
 * great hall turning round to stare. In
 * the lab the Council's hybrids are being made; not one is finished, and
 * they fade away with the machines. The doctor's papers give away the other
 * ranches, an island and the last three Legendaries. Then two men in suits
 * arrive with a creature nobody could beat, and Chapter 6 ends with a
 * warning. Once those two are beaten in Chapter 8, the player can go back
 * and flatten the place.
 *
 * Everyone here exists only in the story, and no money moves.
 */

import type { Creature } from '../creatures/creature';
import { outsideBattleMove } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import type { ElementType } from '../creatures/elements';
import { BABY_NUKE_ID } from '../creatures/teaching';
import type { ChoiceOption } from '../dialogue/Conversation';
import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { MUSEUM_DOOR, RANCH_DESK, RANCH_GAPS } from '../world/ranchMap';
import { CREW } from './chapter8Lines';
import { COLOSSEUM, juicedCreature, storyWords } from './colosseum';
import { firstLegendary, RESEARCHER_ID } from './firstLegendary';
import { JUICE_BEATS } from './juiceGang';
import { THIRD_LEGENDARY } from './juiceGangLines';
import type { StagedScene } from './martaOpening';
import { DOCTOR_ID, FLATTEN_LATER, FLATTEN_STAMP, GERALD, HOUSEKEEPER_ID, MUSEUM, PAPERS, RANCH_HANDS, SUITS_ARRIVE, SUITS_KEEP, SUITS_WARN, type RanchLine } from './ranchLines';
import type { RanchPrice } from './ranchPrice';
import type { Objective } from './rockBottom';
import type { RoadTrainer } from './roadTrainers';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';

export const RANCH_BEATS = { password: 'ch6-ranch-password', unmasked: 'ch6-ranch-unmasked', papers: 'ch6-ranch-papers', suitsFought: 'ch6-suits-fought', warned: 'ch6-suits-warned', flattened: 'ranch-flattened' } as const;
/** Not a beat: it plays again if the game was closed before the fight. */
export const SUITS_SCENE = 'ch6-suits-arrive';

/** What the player did about Granny Poppy. The Squeeze remember it in Chapter 10. */
const GRANNY_KEY = 'ch6-granny';
export type GrannyFate = 'spared' | 'finished';
export const grannyFate = (story: StoryState): GrannyFate | null => (story.choices[GRANNY_KEY] as GrannyFate | undefined) ?? null;
/** She has told all, and waits to hear what happens to her. */
export const grannyWaits = (story: StoryState) => story.chapter === 6 && isDone(story, JUICE_BEATS.reveal) && grannyFate(story) === null;
export const decideGranny = (story: StoryState, fate: GrannyFate) => (grannyWaits(story) ? choose(story, GRANNY_KEY, fate) : story);

const beaten = (id: string) => `beat:${id}`;
/** Whether the player has met the two in suits, and lost to them. */
export const metSuits = (story: StoryState) => isDone(story, RANCH_BEATS.warned);

/**
 * `hidden`: just a museum. `raid`: Chapter 6, and full of guards. `sealed`:
 * the suits have shut it. `open`: the suits are beaten, and it's the
 * player's to flatten. `flat`: they have.
 */
export type RanchState = 'hidden' | 'raid' | 'sealed' | 'open' | 'flat';
export function ranchState(story: StoryState): RanchState {
  if (isDone(story, RANCH_BEATS.flattened)) return 'flat';
  if (metSuits(story)) return CREW.slice(0, 2).every((smith) => isDone(story, beaten(smith.id))) ? 'open' : 'sealed';
  return story.chapter === 6 && grannyFate(story) !== null ? 'raid' : 'hidden';
}
/** Whether the museum's door opens, and the juice van is waiting. */
export const isRanchOpen = (story: StoryState) => ['raid', 'open', 'flat'].includes(ranchState(story));

// --- the guards ---

export const isRanchHand = (id: string) => RANCH_HANDS.some((h) => h.id === id);
export const beatRanchHand = (story: StoryState, id: string) => markDone(story, beaten(id));
/** Everyone still standing, nearest the door first, and the gap each one holds. */
export function handsOnRanch(story: StoryState): { guard: RoadTrainer; tile: { x: number; y: number } }[] {
  if (ranchState(story) !== 'raid') return [];
  return RANCH_HANDS.map((guard, i) => ({ guard, tile: RANCH_GAPS[i] })).filter(({ guard }) => !isDone(story, beaten(guard.id)));
}
export const nextRanchHand = (story: StoryState): RoadTrainer | null => handsOnRanch(story)[0]?.guard ?? null;
/** Whether the machines are still running, with the unfinished hybrids alive in their tanks. */
export const machinesRun = (story: StoryState) => ranchState(story) === 'hidden' || (ranchState(story) === 'raid' && !isDone(story, beaten(DOCTOR_ID)));

// --- the masks ---

/** Whether whoever is behind the hatch still has to be told a password. (Not by someone who fought their way in before there was one.) */
export const hatchAsks = (story: StoryState) => ranchState(story) === 'raid' && !isDone(story, RANCH_BEATS.password) && handsOnRanch(story).length === RANCH_HANDS.length;
export const saidPassword = (story: StoryState) => markDone(story, RANCH_BEATS.password);
/** Whether the player is still in the cloak and mask from the door: until the great hall finds them out. */
export const isMasked = (story: StoryState) => ranchState(story) === 'raid' && isDone(story, RANCH_BEATS.password) && !isUnmasked(story);
export const isUnmasked = (story: StoryState) => isDone(story, RANCH_BEATS.unmasked);
/** Whether the great hall will stop and stare when the player walks in: once, before the housekeeper has been beaten. */
export const hallStares = (story: StoryState) => ranchState(story) === 'raid' && !isUnmasked(story) && !isDone(story, beaten(HOUSEKEEPER_ID));
export const unmask = (story: StoryState) => markDone(story, RANCH_BEATS.unmasked);

// --- the papers ---

export const papersWait = (story: StoryState) => ranchState(story) === 'raid' && !machinesRun(story) && !isDone(story, RANCH_BEATS.papers);
export const readPapers = (story: StoryState) => (papersWait(story) ? markDone(story, RANCH_BEATS.papers) : story);
export function papersLines(story: StoryState, player: MadeCharacter): string[] {
  const uncaught = firstLegendary(story)?.element === 'fire' ? 'water' : 'fire';
  return PAPERS.map((line) => storyWords(line.replace('{third}', THIRD_LEGENDARY[uncaught]), story, player));
}

// --- the two in suits ---

/**
 * Gerald, for a one-on-one with the player's strongest: more health than its
 * best hit, and an attack that knocks it out whatever he does. He never
 * misses, so it's over in a turn, and it can't be won. His level says so at a
 * glance: nobody should think they nearly had him.
 */
export function suitsFight(party: readonly Creature[]): { mine: Creature; gerald: Creature } | null {
  if (party.length === 0) return null;
  const mine = party.reduce((best, c) => (c.level > best.level ? c : best));
  const enough = juicedCreature([mine], GERALD.speciesId);
  return { mine, gerald: { ...enough, level: Math.max(GERALD.level, enough.level), health: Math.max(GERALD.level, enough.health), attack: Math.max(GERALD.level, enough.attack) } };
}
export const lostToSuits = (story: StoryState) => markDone(story, RANCH_BEATS.suitsFought);

/** The suits arriving, once the papers are read, and their warning after the fight, with what they keep. Null while waiting. */
export function nextRanchScene(story: StoryState, player: MadeCharacter, here: { inside: boolean; hasCreature: boolean; price: RanchPrice['kind'] }): StagedScene | null {
  if (ranchState(story) !== 'raid' || !isDone(story, RANCH_BEATS.papers) || !here.inside || !here.hasCreature || !COLOSSEUM) return null;
  const over = isDone(story, RANCH_BEATS.suitsFought);
  const ids: Record<RanchLine['speaker'], string> = { player: PLAYER_ID, researcher: RESEARCHER_ID, smith: CREW[0].id, 'other-smith': CREW[1].id };
  return {
    beatId: over ? RANCH_BEATS.warned : SUITS_SCENE,
    // (Nowhere near: everyone gathers round the player.)
    buildingId: COLOSSEUM.id,
    actorIds: [CREW[0].id, CREW[1].id, RESEARCHER_ID],
    lines: (over ? [...SUITS_WARN, ...SUITS_KEEP[here.price]] : SUITS_ARRIVE).map(({ speaker, text }) => ({ speakerId: ids[speaker], text: storyWords(text, story, player) })),
  };
}
export const isRanchScene = (scene: StagedScene) => scene.beatId === SUITS_SCENE || scene.beatId === RANCH_BEATS.warned;
export const startsSuitsFight = (scene: StagedScene) => scene.beatId === SUITS_SCENE;
/** The story once one of these scenes has played. The warning ends Chapter 6. */
export function playedRanchScene(story: StoryState, scene: StagedScene): StoryState {
  if (scene.beatId !== RANCH_BEATS.warned) return story;
  const done = markDone(story, scene.beatId);
  return done.chapter === 6 ? nextChapter(done) : done;
}

// --- flattening it ---

/** The ways to bring it down: any power that works outside a battle but Baby Nuke, which is for the island. Someone with none can still have it stamped on. */
export function flattenChoices(party: readonly Creature[]): ChoiceOption[] {
  const name = (c: Creature) => getSpecies(c.speciesId).name;
  const powers = party.flatMap((c, i) => {
    const move = outsideBattleMove(c);
    return move && move.id !== BABY_NUKE_ID ? [{ id: `ranch:use:${i}`, label: `${name(c)}: ${move.name}` }] : [];
  });
  const strongest = suitsFight(party)?.mine;
  const stamp = strongest ? [{ id: `ranch:use:${party.indexOf(strongest)}`, label: FLATTEN_STAMP.replace('{creature}', name(strongest)) }] : [];
  return [...(powers.length > 0 ? powers : stamp), { id: 'ranch:later', label: FLATTEN_LATER }];
}
/** What it looks like: the power's element, or a stamp. */
export function flattenLook(creature: Creature): ElementType {
  const move = outsideBattleMove(creature);
  return move && move.id !== BABY_NUKE_ID ? move.type : 'earth';
}
export const flattenRanch = (story: StoryState) => (ranchState(story) === 'open' ? markDone(story, RANCH_BEATS.flattened) : story);

// --- the goal ---

export function ranchObjective(story: StoryState, here: { inside: boolean }): Objective | null {
  if (ranchState(story) !== 'raid') return null;
  if (!here.inside) return { text: `Goal: find the secret ranch. It hides behind ${MUSEUM}, down a path in the trees north of Hollowford. Granny Poppy's van is by the juice bar.`, targets: [{ tile: MUSEUM_DOOR }] };
  const left = handsOnRanch(story);
  if (left.length > 0) return { text: `Goal: fight your way to the back of the ranch (${RANCH_HANDS.length - left.length}/${RANCH_HANDS.length}). ${left[0].guard.name} is next.`, targets: [{ tile: left[0].tile }] };
  if (papersWait(story)) return { text: "Goal: read the papers on the doctor's desk.", targets: [{ tile: RANCH_DESK }] };
  return { text: 'Goal: get out of here with those papers.', targets: [] };
}
