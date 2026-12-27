/**
 * Chapter 6's Colosseum fight (docs/STORYLINE.md, decided with the user
 * 2026-12-22): once the player has the first Legendary, the rival calls
 * them out at the Colosseum in the capital and beats them, because the
 * rival's last creature is full of black-market juice.
 *
 * The player can't win, and it's worked out, not left to luck: the juiced
 * creature never misses and knocks out anything in one hit, so each of the
 * player's creatures hits it at most once, and it has more health than all
 * those hits together (`juicedCreature`). Nothing is taken: no money moves,
 * and the researcher heals the player's creatures afterwards.
 */

import { createCreature, movesOf, moveDamage, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { getMove } from '../creatures/moves';
import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import { fillLine } from './chapter2Lines';
import { BRAG, CHALLENGE, CHALLENGE_AGAIN, COMFORT, JUICING, type ColosseumLine } from './colosseumLines';
import { chapter6Line, isFirstCaught, RESEARCHER_ID } from './firstLegendary';
import type { StagedScene } from './martaOpening';
import { chapter2Words, RIVAL_ID, rivalOf, type Objective } from './rockBottom';
import { isDone, markDone, type StoryState } from './storyState';

export const COLOSSEUM_BEATS = {
  challenge: 'ch6-colosseum-challenge',
  lost: 'ch6-colosseum-lost',
  brag: 'ch6-colosseum-brag',
  comfort: 'ch6-colosseum-comfort',
} as const;
/** The challenge again, after backing down: not a beat, it plays each time the player comes back. */
export const CHALLENGE_AGAIN_SCENE = 'ch6-colosseum-challenge-again';

/** The Colosseum: the world's one arena, in its biggest city. */
export const COLOSSEUM = WORLD_BUILDINGS.find((b) => b.kind === 'arena') ?? null;

export function isColosseumScene(scene: StagedScene): boolean {
  return scene.beatId === CHALLENGE_AGAIN_SCENE || (Object.values(COLOSSEUM_BEATS) as string[]).includes(scene.beatId);
}

/** Whether a scene ends with the fight. */
export const startsColosseumFight = (scene: StagedScene) => scene.beatId === COLOSSEUM_BEATS.challenge || scene.beatId === CHALLENGE_AGAIN_SCENE;

// --- the rival's team ---

/** The rival's two honest creatures, sent out first, and the penguin. */
const HONEST = ['pterohawk', 'magmascorpion'] as const;
export const PENGUIN = 'pelagipenguin';
/** The honest ones are as strong as the player's strongest, but no stronger than this, so a team with the Legendary always sees the penguin. */
const HONEST_LEVEL_CAP = 14;

const strongest = (party: readonly Creature[]) => Math.max(1, ...party.map((c) => c.level));

function atLevel(speciesId: string, level: number, attack = level): Creature {
  return { ...createCreature(getSpecies(speciesId)), level, attack, health: level };
}

/** The level of the rival's honest creatures (and of the penguin, before the juice). */
export const honestLevel = (party: readonly Creature[]) => Math.min(HONEST_LEVEL_CAP, strongest(party));

/**
 * The penguin (or whichever creature), juiced so that this party can't beat it: more health than
 * one of the best hits from every creature in it (rounded up to a round 50),
 * and an attack whose weakest hit knocks any of them out.
 */
export function juicedCreature(party: readonly Creature[], speciesId: string = PENGUIN): Creature {
  const penguin = atLevel(speciesId, 1);
  const hits = party.reduce((sum, c) => sum + Math.max(...movesOf(c).map((id) => moveDamage(c, getMove(id), penguin))), 0);
  // Its weakest hit, in percent of its attack: its weakest move, on a creature that resists it.
  const weakest = Math.min(...movesOf(penguin).map((id) => getMove(id).damagePercent)) / 2;
  return atLevel(speciesId, Math.ceil((hits + 1) / 50) * 50, Math.ceil((strongest(party) * 100) / weakest));
}

/** The rival's team for this party, in the order they come out. */
export function rivalTeam(party: readonly Creature[]): Creature[] {
  return [...HONEST.map((id) => atLevel(id, honestLevel(party))), juicedCreature(party)];
}

// --- the scenes ---

/** A Chapter 6 line with everyone's names filled in. */
export function storyWords(line: string, story: StoryState, player: MadeCharacter): string {
  const cast = chapter2Words(story, player);
  return chapter6Line(fillLine(line, { ...cast, rival: cast.rival ?? 'Your rival' }), story, player.name);
}

/** The rival's name, or what to call them if they were never made. */
export const rivalName = (story: StoryState) => rivalOf(story)?.name ?? 'Your rival';

/** What the battle says as the penguin is juiced. */
export const juicingLines = (story: StoryState, player: MadeCharacter) => JUICING.map((line) => storyWords(line, story, player));

/**
 * The Colosseum's next scene, when it's ready: the challenge at its door
 * (the fight follows); after the loss, the rival bragging; then the
 * researcher. Null while waiting. `backedDown`: the player has just backed
 * out of the fight, and hasn't walked away yet.
 */
export function nextColosseumScene(
  story: StoryState,
  player: MadeCharacter,
  here: { isNear: (buildingId: string) => boolean; hasCreature: boolean; backedDown: boolean },
): StagedScene | null {
  if (!COLOSSEUM || story.chapter !== 6 || !isFirstCaught(story)) return null;
  const buildingId = COLOSSEUM.id;
  const staged = (beatId: string, actorId: string, lines: readonly ColosseumLine[]): StagedScene => ({
    beatId,
    buildingId,
    actorIds: [actorId],
    lines: lines.map(({ speaker, text }) => ({
      speakerId: speaker === 'player' ? PLAYER_ID : speaker === 'rival' ? RIVAL_ID : RESEARCHER_ID,
      text: storyWords(text, story, player),
    })),
  });
  if (!isDone(story, COLOSSEUM_BEATS.lost)) {
    if (!here.isNear(buildingId) || !here.hasCreature || here.backedDown) return null;
    return isDone(story, COLOSSEUM_BEATS.challenge) ? staged(CHALLENGE_AGAIN_SCENE, RIVAL_ID, CHALLENGE_AGAIN) : staged(COLOSSEUM_BEATS.challenge, RIVAL_ID, CHALLENGE);
  }
  if (!isDone(story, COLOSSEUM_BEATS.brag)) return staged(COLOSSEUM_BEATS.brag, RIVAL_ID, BRAG);
  if (!isDone(story, COLOSSEUM_BEATS.comfort)) return staged(COLOSSEUM_BEATS.comfort, RESEARCHER_ID, COMFORT);
  return null;
}

/** The story once a Colosseum scene has played to the end. */
export function playedColosseumScene(story: StoryState, scene: StagedScene): StoryState {
  return scene.beatId === CHALLENGE_AGAIN_SCENE ? story : markDone(story, scene.beatId);
}

/** The story once the fight is lost. */
export const lostAtColosseum = (story: StoryState) => markDone(story, COLOSSEUM_BEATS.lost);

/** The goal: get to the Colosseum. Null before the first Legendary is caught, and once the fight is lost. */
export function colosseumObjective(story: StoryState): Objective | null {
  if (!COLOSSEUM || story.chapter !== 6 || !isFirstCaught(story) || isDone(story, COLOSSEUM_BEATS.lost)) return null;
  const town = COLOSSEUM.townId ? TOWNS[COLOSSEUM.townId]?.name : null;
  return { text: `Goal: ${rivalName(story)} is waiting to fight you at the Colosseum${town ? ` in ${town}` : ''}. Bring your best creatures.`, targets: [{ buildingId: COLOSSEUM.id }] };
}
