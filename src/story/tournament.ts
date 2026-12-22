/**
 * The end of Chapter 7 (docs/STORYLINE.md, decided with the user
 * 2026-12-22): with all four Legendaries caught, the player wins the
 * Colosseum's tournament, and the rival attacks straight afterwards.
 * Whether the researcher stays depends only on that fight: beat the rival
 * and they stay, lose and they leave with the rival. It's fought once, and
 * the result stands.
 *
 * The researcher watches from the stands throughout: no help in the ring.
 * A lost round costs nothing (the Colosseum's vet heals everyone) and can be
 * tried again. No coins change hands: the prize is a sandwich.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { TOWNS } from '../world/worldMap';
import { COLOSSEUM, PENGUIN, rivalName, storyWords } from './colosseum';
import { RESEARCHER_ID, researcherOf } from './firstLegendary';
import type { StagedScene } from './martaOpening';
import { allFourCaught, SHOWDOWN_KEY, talkDue } from './partnership';
import { RIVAL_ID, type Objective } from './rockBottom';
import type { RoadTrainer } from './roadTrainers';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';
import {
  AFTER_LOSING_ROUND,
  ANNOUNCER,
  BETWEEN_ROUNDS,
  LAST_CRATE,
  RESEARCHER_LEAVES,
  RESEARCHER_STAYS,
  RIVAL_WAITING,
  TOURNAMENT_AGAIN,
  TOURNAMENT_FIGHTERS,
  TOURNAMENT_FIRST,
  TOURNAMENT_WON,
  type TournamentLine,
} from './tournamentLines';

export const TOURNAMENT_BEATS = { entered: 'ch7-tournament-entered', won: 'ch7-tournament-won', ending: 'ch7-ending' } as const;
/** These two aren't beats: they play each time the player comes back. */
export const TOURNAMENT_AGAIN_SCENE = 'ch7-tournament-again';
export const RIVAL_WAITING_SCENE = 'ch7-rival-waiting';

// --- the rounds ---

const roundBeat = (id: string) => `beat:${id}`;
export const isTournamentFighter = (id: string) => TOURNAMENT_FIGHTERS.some((f) => f.id === id);
/** The fighter to face next; null once all are beaten. */
export const nextFighter = (story: StoryState): RoadTrainer | null => TOURNAMENT_FIGHTERS.find((f) => !isDone(story, roundBeat(f.id))) ?? null;
export const roundsWon = (story: StoryState) => TOURNAMENT_FIGHTERS.filter((f) => isDone(story, roundBeat(f.id))).length;
/** Beaten for good, even if the player loses the next round. */
export const wonRound = (story: StoryState, id: string) => markDone(story, roundBeat(id));

/** What the announcer says after a round, as the vet heals everyone. */
export function roundLine(story: StoryState, player: MadeCharacter, won: boolean): string {
  return storyWords(won ? BETWEEN_ROUNDS[Math.min(roundsWon(story), BETWEEN_ROUNDS.length) - 1] ?? BETWEEN_ROUNDS[0] : AFTER_LOSING_ROUND, story, player);
}

// --- the rival's attack ---

/** The rival's five, then the penguin, full of the last of the juice. */
const FIVE = ['pterohawk', 'magmascorpion', 'cragboar', 'mosacroc', 'quetzalowl'] as const;
/** How strong they are, against the average level of the player's best four: a hard fight that a full team usually wins (see the test). */
const FIVE_STRENGTH = 0.95;
const PENGUIN_STRENGTH = 1.5;

const bestFour = (party: readonly Creature[]) => {
  const levels = party.map((c) => c.level).sort((a, b) => b - a).slice(0, 4);
  return levels.length === 0 ? 1 : levels.reduce((sum, l) => sum + l, 0) / 4;
};
const atLevel = (speciesId: string, level: number): Creature => ({ ...createCreature(getSpecies(speciesId)), level, attack: level, health: level });

/** The level of the rival's five (and of the penguin, before the juice). */
export const fiveLevel = (party: readonly Creature[]) => Math.max(1, Math.round(bestFour(party) * FIVE_STRENGTH));

/** The rival's team for this party, in the order they come out. */
export function showdownTeam(party: readonly Creature[]): Creature[] {
  return [...FIVE.map((id) => atLevel(id, fiveLevel(party))), atLevel(PENGUIN, Math.max(2, Math.round(bestFour(party) * PENGUIN_STRENGTH)))];
}

export const lastCrateLines = (story: StoryState, player: MadeCharacter) => LAST_CRATE.map((line) => storyWords(line, story, player));

/** The story once the fight is over: the result stands. */
export const foughtRival = (story: StoryState, won: boolean) => choose(story, SHOWDOWN_KEY, won ? 'won' : 'lost');

// --- the scenes ---

export function isTournamentScene(scene: StagedScene): boolean {
  return [...Object.values(TOURNAMENT_BEATS), TOURNAMENT_AGAIN_SCENE, RIVAL_WAITING_SCENE].includes(scene.beatId);
}
export const startsRound = (scene: StagedScene) => scene.beatId === TOURNAMENT_BEATS.entered || scene.beatId === TOURNAMENT_AGAIN_SCENE;
export const startsShowdown = (scene: StagedScene) => scene.beatId === TOURNAMENT_BEATS.won || scene.beatId === RIVAL_WAITING_SCENE;

/** Whether the tournament is on: all four caught, and nothing left to say about it. */
const isOn = (story: StoryState, player: MadeCharacter) => story.chapter === 7 && allFourCaught(story) && talkDue(story, player) === null;

/**
 * The next scene, when it's ready: at the Colosseum's door (the rounds
 * follow); the tournament won, and the rival's attack; then, wherever the
 * player is, how it ended. Null while waiting. `justLost`: the player has
 * lost a round, and hasn't walked away yet.
 */
export function nextTournamentScene(
  story: StoryState,
  player: MadeCharacter,
  here: { isNear: (buildingId: string) => boolean; hasCreature: boolean; justLost: boolean },
): StagedScene | null {
  if (!COLOSSEUM || !isOn(story, player)) return null;
  const buildingId = COLOSSEUM.id;
  const ids = { player: PLAYER_ID, rival: RIVAL_ID, researcher: RESEARCHER_ID, announcer: ANNOUNCER.id };
  const staged = (beatId: string, actorIds: string[], lines: readonly TournamentLine[]): StagedScene => ({
    beatId,
    buildingId,
    actorIds,
    lines: lines.map(({ speaker, text }) => ({ speakerId: ids[speaker], text: storyWords(text, story, player) })),
  });
  const outcome = story.choices[SHOWDOWN_KEY];
  if (outcome !== undefined) return staged(TOURNAMENT_BEATS.ending, [RIVAL_ID, RESEARCHER_ID], outcome === 'won' ? RESEARCHER_STAYS : RESEARCHER_LEAVES);
  if (!here.isNear(buildingId) || !here.hasCreature || here.justLost) return null;
  if (isDone(story, TOURNAMENT_BEATS.won)) return staged(RIVAL_WAITING_SCENE, [RIVAL_ID], RIVAL_WAITING);
  const fighter = nextFighter(story);
  if (!fighter) return staged(TOURNAMENT_BEATS.won, [ANNOUNCER.id, RIVAL_ID], TOURNAMENT_WON);
  const again = isDone(story, TOURNAMENT_BEATS.entered);
  return staged(again ? TOURNAMENT_AGAIN_SCENE : TOURNAMENT_BEATS.entered, [RESEARCHER_ID, ANNOUNCER.id, fighter.id], again ? TOURNAMENT_AGAIN : TOURNAMENT_FIRST);
}

/** The story once one of these scenes has played to the end. The last ends Chapter 7. */
export function playedTournamentScene(story: StoryState, scene: StagedScene): StoryState {
  if (scene.beatId === TOURNAMENT_AGAIN_SCENE || scene.beatId === RIVAL_WAITING_SCENE) return story;
  const done = markDone(story, scene.beatId);
  return scene.beatId === TOURNAMENT_BEATS.ending && done.chapter === 7 ? nextChapter(done) : done;
}

/** The goal: win the tournament. Null at any other time. */
export function tournamentObjective(story: StoryState, player: MadeCharacter): Objective | null {
  if (!COLOSSEUM || !isOn(story, player) || story.choices[SHOWDOWN_KEY] !== undefined) return null;
  const targets = [{ buildingId: COLOSSEUM.id }];
  if (isDone(story, TOURNAMENT_BEATS.won)) return { text: `Goal: ${rivalName(story)} is waiting for you at the Colosseum. Only one of you can win.`, targets };
  const town = COLOSSEUM.townId ? TOWNS[COLOSSEUM.townId]?.name : null;
  return {
    text: `Goal: win the Colosseum tournament${town ? ` in ${town}` : ''} (${roundsWon(story)}/${TOURNAMENT_FIGHTERS.length}). Bring your Legendaries. ${researcherOf(story)?.name ?? 'The researcher'} will be in the stands.`,
    targets,
  };
}
