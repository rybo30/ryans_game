/**
 * After the election (docs/STORYLINE.md; the user's design, 2026-12-30).
 * With the Council's five hybrids beaten, nothing keeps the Little Greys out
 * of the sky. They land in the square outside the Presidential building and
 * force the aliens they've been at war with for 500 years out of hiding: the
 * Council, the politicians and the island's guests are all Nordic-looking
 * vampires. The player picks a side for one last fight (finalFight.ts):
 *
 * - **The Greys win:** the vampires sign a treaty. They stop making hybrids
 *   and selling people, and stop fighting the tax on idle money. (That's the
 *   wealth tax, `WEALTH_RULES`, which has always been there and stays as it is.)
 * - **The vampires win:** the Greys are gone, their ships are stolen, and it's
 *   business as usual. A player who fought for them is bitten: in the
 *   simulation they're a vampire like the others, so no assassin can finish them.
 *
 * It comes whoever won the election. If the rival did, the Greys are too late
 * for the towns. Everyone here but the player and the crowd exists only in
 * the story, and no money moves.
 */

import type { MadeCharacter } from '../player/character';
import { appearanceFor, VAMPIRE_HAIR, VAMPIRE_SKIN } from '../npc/townsfolk';
import { PLAYER_ID } from '../simulation/people';
import { VAMPIRE_FAMILIES } from '../simulation/vampires';
import type { WorldState } from '../simulation/world';
import type { CharacterAppearance } from '../world/appearance';
import { TOWNS } from '../world/worldMap';
import { COUNCIL, POLICE_CHIEF } from './chapter9Lines';
import { storyWords } from './colosseum';
import { winnerOf, type EndSide } from './finalFight';
import { AFTER_THAT, BIGFOOT, COMMANDER, GREYS_WIN, LANDED, LINED_UP, OO, REVEAL, SWINGLE, THE_END, TREATY, VAMPIRES_WIN, type GraysLine } from './graysLines';
import { COUNCIL_BUILDING } from './island';
import { GUESTS } from './islandLines';
import type { StagedScene } from './martaOpening';
import { CLOUD_TOWNS, isStoryOver, wonElection } from './presidentRace';
import { RIVAL_ID, type Objective } from './rockBottom';
import { choose, isDone, markDone, type StoryState } from './storyState';

export const GRAYS_BEATS = { landed: 'end-greys-landed', over: 'end-greys-over' } as const;
/** Not a beat: it plays again if the game was closed before the fight was over. */
export const LINED_UP_SCENE = 'end-lined-up';
const SIDE = 'end-fight-side';
const WINNER = 'end-fight-winner';

export const endSide = (story: StoryState): EndSide | null => (story.choices[SIDE] as EndSide | undefined) ?? null;
export const endWinner = (story: StoryState): EndSide | null => (story.choices[WINNER] as EndSide | undefined) ?? null;
/** The election is over, and there's still something the player doesn't know. */
export const graysCome = (story: StoryState): boolean => isStoryOver(story) && !isDone(story, GRAYS_BEATS.over);
/** Whether the ships are standing in the square, and the vampires with them. */
export const areShipsThere = (story: StoryState): boolean => graysCome(story) && isDone(story, GRAYS_BEATS.landed);
/** They've told the player everything, and wait to hear which side they're on. */
export const sideWaits = (story: StoryState): boolean => areShipsThere(story) && endSide(story) === null;
export const pickSide = (story: StoryState, side: EndSide): StoryState => (sideWaits(story) ? choose(story, SIDE, side) : story);
/** The last fight is over. It stands, win or lose. */
export const foughtLast = (story: StoryState, playerWon: boolean): StoryState => {
  const side = endSide(story);
  return side ? choose(story, WINNER, winnerOf(side, playerWon)) : story;
};

const IDS: Readonly<Record<GraysLine['speaker'], string>> = {
  player: PLAYER_ID,
  chief: POLICE_CHIEF.id,
  commander: COMMANDER.id,
  oo: OO.id,
  bigfoot: BIGFOOT.id,
  sneed: COUNCIL[0].id,
  frost: COUNCIL[1].id,
  swingle: SWINGLE.id,
  rival: RIVAL_ID,
};
export const GREY_IDS: readonly string[] = [COMMANDER.id, OO.id];

/** Three of the vampires' families in this world, as the Chief reads them out. Older saves have none, and nobody mentions any. */
function familiesIn(world: WorldState): string | null {
  const theirs = Object.values(world.people).filter((p) => p.vampire).map((p) => p.name);
  const known = VAMPIRE_FAMILIES.filter((f) => theirs.some((name) => name.endsWith(` ${f}`))).slice(0, 3);
  return known.length === 3 ? `The ${known[0]}s! The ${known[1]}s! The ${known[2]}s` : null;
}

/** What plays next: they land and tell all; the two sides line up; and, once it's been fought, what the winners do. */
export function nextGraysScene(story: StoryState, player: MadeCharacter, world: WorldState): StagedScene | null {
  if (!graysCome(story) || sideWaits(story) || !COUNCIL_BUILDING) return null;
  const side = endSide(story);
  const winner = endWinner(story);
  const families = familiesIn(world);
  const rivalIsHere = !!world.people[RIVAL_ID];
  const all: readonly GraysLine[] = !side
    ? [...LANDED[wonElection(story) ? 'won' : 'lost'], ...REVEAL]
    : !winner
      ? LINED_UP[side]
      : winner === 'greys'
        ? [...GREYS_WIN[side], ...TREATY]
        : [...VAMPIRES_WIN, ...AFTER_THAT[side]];
  const lines = all.filter((l) => (rivalIsHere || !l.ifRival) && (families || !l.text.includes('{families}')));
  const towns = CLOUD_TOWNS.map((t) => TOWNS[t].name).join(' and ');
  return {
    beatId: !side ? GRAYS_BEATS.landed : !winner ? LINED_UP_SCENE : GRAYS_BEATS.over,
    buildingId: COUNCIL_BUILDING.id,
    actorIds: [COMMANDER, OO, POLICE_CHIEF, COUNCIL[0], COUNCIL[1], SWINGLE, BIGFOOT].map((c) => c.id).concat(rivalIsHere ? [RIVAL_ID] : []),
    lines: lines.map(({ speaker, text, effect }) => ({ speakerId: IDS[speaker], text: storyWords(text.replace('{towns}', towns).replace('{families}', families ?? ''), story, player), ...(effect ? { effect } : {}) })),
  };
}
export const isGraysScene = (scene: StagedScene): boolean => [GRAYS_BEATS.landed, GRAYS_BEATS.over, LINED_UP_SCENE].includes(scene.beatId as never);
export const startsLastFight = (scene: StagedScene): boolean => scene.beatId === LINED_UP_SCENE;
export const playedGraysScene = (story: StoryState, scene: StagedScene): StoryState => (startsLastFight(scene) ? story : markDone(story, scene.beatId));

/** The player fought for the vampires and won: they've been bitten. */
export const isBiteDue = (story: StoryState): boolean => endSide(story) === 'vampires' && endWinner(story) === 'vampires';
export const bitten = (world: WorldState): WorldState => ({ ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], vampire: true } } });
export const isBitten = (world: WorldState): boolean => !!world.people[PLAYER_ID]?.vampire;
export const paled = (player: MadeCharacter): MadeCharacter => ({ ...player, look: { ...player.look, skin: VAMPIRE_SKIN } });

/** What somebody looks like once the disguise is off: very pale and very blond. */
export const unmasked = ({ hat: _off, ...look }: CharacterAppearance, i: number): CharacterAppearance => ({ ...look, skin: VAMPIRE_SKIN, hair: VAMPIRE_HAIR[i % VAMPIRE_HAIR.length] });

/** The most of the world's own people in the square. */
const CROWD = 22;
/** Everybody who has to come out: the rest of the Council, the island's guests who can take a bang, and the world's own vampires (or its politicians, in a world from before there were any). */
export function whoComesOut(world: WorldState): CharacterAppearance[] {
  const guests = GUESTS.filter((g) => ['story-guest-bunt', 'story-guest-daz'].includes(g.id)).map((g) => g.appearance);
  const alive = Object.keys(world.people).filter((id) => id !== PLAYER_ID && world.people[id].jailedUntil === null).sort();
  const vampires = alive.filter((id) => world.people[id].vampire);
  const theirs = (vampires.length > 0 ? vampires : alive.filter((id) => world.politicians[id])).slice(0, CROWD);
  const HATS = ['top-hat', 'straw-hat', 'cap', 'beanie'] as const;
  // (A hat is as much of a disguise as most of them bothered with.)
  return [...COUNCIL.slice(2).map((c) => c.appearance), ...guests, ...theirs.map((id, i) => ({ ...appearanceFor(id, world.people[id]), hat: HATS[i % HATS.length] }))];
}

export function graysNotice(story: StoryState, player: MadeCharacter, world: WorldState): string {
  const end = THE_END[endWinner(story) ?? 'greys'][endSide(story) ?? 'greys'];
  return storyWords(world.people[RIVAL_ID] ? end : end.replace(', nobody eaten, and {rival} is doing the washing-up', ', and nobody eaten'), story, player);
}

export function graysObjective(story: StoryState): Objective | null {
  if (!graysCome(story) || !COUNCIL_BUILDING) return null;
  return {
    text: !isDone(story, GRAYS_BEATS.landed)
      ? 'Goal: there are strange lights in the sky over the Presidential building. Go and look.'
      : endWinner(story)
        ? 'Goal: go back to the square outside the Presidential building.'
        : 'Goal: the last fight. Bring your best creatures to the square outside the Presidential building.',
    targets: [{ buildingId: COUNCIL_BUILDING.id }],
  };
}
