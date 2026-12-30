/**
 * The end of Chapter 9 (docs/STORYLINE.md, decided with the user
 * 2026-12-23): the five-on-one battle with the Council's hybrids. They're a
 * lower level than the Legendaries, but each is two creatures in one, with
 * moves super effective against two types, and a glow that soaks up most
 * damage until an Air move blows it out. Air is the way to win: nothing is
 * super effective against it, either.
 *
 * It's meant to be forgiving (the user: "we can always make it harder
 * later"): everyone is healed first, the researcher helps if they stayed,
 * medicine works, and a beaten hybrid stays beaten when the player comes
 * back. To make it harder, raise HYBRID_LEVEL or lower GLOW_PERCENT.
 */

import type { Ally } from '../battle/battle';
import { createCreature, isKnockedOut, type Creature } from '../creatures/creature';
import { getSpecies, HYBRIDS } from '../creatures/creatures';
import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { COUNCIL_CHAMBER } from '../world/councilRoom';
import { COUNCIL, POLICE_CHIEF, type Chapter9Line } from './chapter9Lines';
import { storyWords } from './colosseum';
import { CLIMBS_OUT, COUNCIL_BEATEN, ONE_IS_YOURS, PETS_AGAIN, PETS_OUT } from './hybridLines';
import { COUNCIL_BUILDING } from './island';
import { CHAPTER_9_BEATS } from './manhunt';
import type { StagedScene } from './martaOpening';
import { companionAlly } from './partnership';
import { RIVAL_ID, type Objective } from './rockBottom';
import { isDone, markDone, nextChapter, type StoryState } from './storyState';

/** Just below the first Legendary (the user: lower than the Legendaries). It was 70 while they were 80 to 95. */
export const HYBRID_LEVEL = 48;

export const HYBRID_BEATS = { met: 'ch9-hybrids-met', ending: 'ch9-ending' } as const;
/** Not a beat: it plays each time the player comes back for another go. */
export const HYBRIDS_AGAIN_SCENE = 'ch9-hybrids-again';

const beatenBeat = (speciesId: string) => `beat:${speciesId}`;
/** The battle is on: the Council has sent for its pets, and the chapter isn't over. */
const isOn = (story: StoryState) => story.chapter === 9 && isDone(story, CHAPTER_9_BEATS.council);

/** The hybrids not yet beaten, in the order they come out, fresh and glowing. */
export const hybridsLeft = (story: StoryState): Creature[] =>
  HYBRIDS.filter((h) => !isDone(story, beatenBeat(h.id))).map((h) => ({ ...createCreature(h), level: HYBRID_LEVEL, attack: HYBRID_LEVEL, health: HYBRID_LEVEL, glow: true }));

/** After a battle: whichever were knocked out stay beaten, win or lose. */
export const foughtHybrids = (story: StoryState, foes: readonly Creature[]): StoryState =>
  foes.filter(isKnockedOut).reduce((s, c) => markDone(s, beatenBeat(c.speciesId)), story);

/** The researcher's help, if they stayed: only their creature. (With them picking up the fallen, any team at all wins.) */
export function hybridAlly(story: StoryState): Ally | undefined {
  const ally = companionAlly(story, false);
  return ally && { ...ally, revives: 0 };
}

/** A line with the names of the creature the men in suits kept, and the hybrid it's in. */
export const takenWords = (text: string, taken: NonNullable<StoryState['taken']>) =>
  text.replaceAll('{creature}', getSpecies(taken.creature.speciesId).name).replaceAll('{hybrid}', getSpecies(taken.hybridId).name);

/** The next scene in the chamber: the pets come out (again), or, once all five are beaten, how it ends. */
export function nextHybridScene(story: StoryState, player: MadeCharacter, here: { inChamber: boolean; hasCreature: boolean }): StagedScene | null {
  if (!isOn(story) || !COUNCIL_BUILDING || !here.inChamber || !here.hasCreature) return null;
  const [sneed, frost, grasp, thorne, quill] = COUNCIL.map((c) => c.id);
  const ids: Record<Exclude<Chapter9Line['speaker'], 'tuppence'>, string> = { player: PLAYER_ID, rival: RIVAL_ID, chief: POLICE_CHIEF.id, sneed, frost, grasp, thorne, quill };
  const over = hybridsLeft(story).length === 0;
  const met = isDone(story, HYBRID_BEATS.met);
  const { taken } = story;
  const about = (lines: readonly Chapter9Line[]) => (taken ? lines.map((l) => ({ ...l, text: takenWords(l.text, taken) })) : []);
  const everyone = [...COUNCIL.map((c) => c.id), RIVAL_ID];
  return {
    beatId: over ? HYBRID_BEATS.ending : met ? HYBRIDS_AGAIN_SCENE : HYBRID_BEATS.met,
    buildingId: COUNCIL_BUILDING.id,
    actorIds: over ? [...everyone, POLICE_CHIEF.id] : everyone,
    lines: (over ? [...about(CLIMBS_OUT), ...COUNCIL_BEATEN] : met ? PETS_AGAIN : [...PETS_OUT, ...about(ONE_IS_YOURS)]).map(({ speaker, text }) => ({ speakerId: ids[speaker as keyof typeof ids], text: storyWords(text, story, player) })),
  };
}
export const isHybridScene = (scene: StagedScene) => [HYBRID_BEATS.met, HYBRID_BEATS.ending, HYBRIDS_AGAIN_SCENE].includes(scene.beatId as never);
/** Every one of these scenes but the last leads straight into the battle. */
export const startsHybridBattle = (scene: StagedScene) => scene.beatId === HYBRID_BEATS.met || scene.beatId === HYBRIDS_AGAIN_SCENE;

/** The story once one of these scenes has played. The last ends Chapter 9. */
export function playedHybridScene(story: StoryState, scene: StagedScene): StoryState {
  if (scene.beatId === HYBRIDS_AGAIN_SCENE) return story;
  const done = markDone(story, scene.beatId);
  return scene.beatId === HYBRID_BEATS.ending && done.chapter === 9 ? nextChapter(done) : done;
}

export function hybridObjective(story: StoryState, here: { inside: boolean }): Objective | null {
  if (!isOn(story) || !COUNCIL_BUILDING) return null;
  const left = hybridsLeft(story).length;
  return {
    text: left === 0 ? 'Goal: have a word with the Council.' : `Goal: beat the Council's hybrids (${HYBRIDS.length - left}/${HYBRIDS.length}). Bring Air creatures: a gust blows out the glow.`,
    targets: [here.inside ? { tile: COUNCIL_CHAMBER } : { buildingId: COUNCIL_BUILDING.id }],
  };
}
