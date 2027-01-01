/**
 * Chapter 3, Making Connections (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the player reaches Millwick, and one of its councillors (a
 * real person in the world) meets them and leads them to two of the Weir
 * Wolves, a story-only gang making trouble outside a real Millwick tavern.
 * The player beats both, and hears that somebody is trafficking creatures.
 * Then the councillor turns on the player, and the rival walks up: they're
 * partners. Last, the gang's lookout offers the player a killing, and once
 * that's settled Chapter 3 ends (the user, 2026-12-29).
 *
 * Only the killing changes the world: the councillor and the tavern are only
 * read, and the gang exists only in the story (their creatures are fought
 * fresh each time, and pay nothing). The story remembers who the councillor
 * and the hideout are, so they stay the same all chapter.
 */

import { canBeKilled, feeFor, shareOf, worthOf } from '../simulation/assassins';
import { playersJob, takeStoryJob, type Job } from '../simulation/playerHits';
import { cashFor } from '../simulation/playerActions';
import { isJailed } from '../simulation/justiceSimulation';
import { knownAs, PLAYER_ID, townOfBuilding } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingById, gateOf, WORLD_BUILDINGS } from '../world/worldMap';
import type { MadeCharacter } from '../player/character';
import { fillLine, type LineWords } from './chapter2Lines';
import { DIMMY, DOUBLE_CROSS, GANG_FLEES, GANG_NAME, HIDEOUT_AGAIN, HIDEOUT_FIRST, MILLWICK_WELCOME, WEIR_WOLVES, WOLF_JOB, WOLF_JOB_AGAIN, WOLF_JOB_ASK, WOLF_JOB_ASK_BROKE, WOLF_JOB_CLIENT, WOLF_JOB_REFUSED, WOLF_JOB_TAKEN, type Ch3Line } from './chapter3Lines';
import type { StagedScene } from './martaOpening';
import type { RoadTrainer } from './roadTrainers';
import { CHAPTER_3_TOWN, chapter2Words, RIVAL_ID, type Objective } from './rockBottom';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';

/** Chapter 3's beats: each scene, marked done once it has played to the end. */
export const CHAPTER_3_BEATS = {
  welcome: 'millwick-welcome',
  wolfJob: 'weir-wolves-job',
  hideout: 'millwick-hideout',
  gangFlees: 'weir-wolves-flee',
  doubleCross: 'millwick-double-cross',
  client: 'weir-wolves-client',
} as const;

/** The hideout scene again, after a lost fight: not a beat, it plays each time the player comes back. */
export const HIDEOUT_AGAIN_SCENE = 'millwick-hideout-again';

/** The story's record of the day the player first reached Millwick in Chapter 3 (rockBottom.ts writes it). */
const REACHED_MILLWICK = 'reached-millwick';
/** The story's record of Millwick's councillor in Chapter 3. */
const POLITICIAN_KEY = 'ch3-politician';
/** The story's record of the hideout: the building the gang makes trouble outside. */
const HIDEOUT_KEY = 'ch3-hideout';

/** Whether a scene is one of Chapter 3's. */
export function isChapter3Scene(scene: StagedScene): boolean {
  return scene.beatId === HIDEOUT_AGAIN_SCENE || (Object.values(CHAPTER_3_BEATS) as string[]).includes(scene.beatId);
}

// --- the cast: the councillor and the hideout, both real ---

/** Whether this person can play the councillor: a politician, in the world, not in jail. */
function canPlayPolitician(world: WorldState, id: string | undefined): id is string {
  return !!id && !!world.people[id] && !!world.politicians[id] && !isJailed(world.people[id]);
}

/**
 * The councillor: the one the story remembers, while they're still a
 * politician and free; otherwise the first of Millwick's (by id), or, if
 * Millwick has none, anyone's. Null if there are no politicians at all.
 */
export function chapter3Politician(world: WorldState, story: StoryState): string | null {
  const remembered = story.choices[POLITICIAN_KEY];
  if (canPlayPolitician(world, remembered)) return remembered;
  const all = Object.keys(world.politicians).sort().filter((id) => canPlayPolitician(world, id));
  return all.find((id) => world.people[id].townId === CHAPTER_3_TOWN) ?? all[0] ?? null;
}

/**
 * The hideout: the building the story remembers, or else Millwick's first
 * tavern (by id), or, with none open, its first food shop (or any business), run by someone ordinary (not the player or a politician, and
 * not the pit or the bank). If Millwick has no such shop, its first
 * storefront at street level. Until the player has met the gang there, a
 * remembered building whose business has closed, or been bought by the player
 * or a politician, is given up for another.
 */
export function chapter3Hideout(world: WorldState, story: StoryState): string | null {
  const remembered = story.choices[HIDEOUT_KEY];
  if (remembered && isDone(story, CHAPTER_3_BEATS.hideout)) return remembered;
  const shops = Object.keys(world.markets)
    .sort()
    .map((id) => world.markets[id])
    .filter((m) => townOfBuilding(m.buildingId) === CHAPTER_3_TOWN && buildingById(m.buildingId).kind === 'storefront' && !buildingById(m.buildingId).floor)
    .filter((m) => m.kind !== 'pit' && m.kind !== 'bank' && m.ownerId !== PLAYER_ID && world.people[m.ownerId]?.role !== 'politician');
  if (remembered && shops.some((m) => m.buildingId === remembered)) return remembered;
  if (shops.length > 0) return (shops.find((m) => m.kind === 'tavern') ?? shops.find((m) => m.kind === 'shop') ?? shops[0]).buildingId;
  return WORLD_BUILDINGS.find((b) => b.townId === CHAPTER_3_TOWN && b.kind === 'storefront' && !b.floor)?.id ?? null;
}

/** What the lines call the hideout. */
const placeWord = (world: WorldState, hideout: string): string => (Object.values(world.markets).some((m) => m.buildingId === hideout && m.kind === 'tavern') ? 'tavern' : 'shop');

/** The story, remembering the councillor and the hideout once the player has reached Millwick in Chapter 3 (the hideout may still move: see above). */
export function noteChapter3Cast(world: WorldState, story: StoryState): StoryState {
  if (story.chapter !== 3 || story.choices[REACHED_MILLWICK] === undefined) return story;
  let next = story;
  const politician = chapter3Politician(world, next);
  if (politician) next = choose(next, POLITICIAN_KEY, politician);
  const hideout = chapter3Hideout(world, next);
  if (hideout && next.choices[HIDEOUT_KEY] !== hideout) next = { ...next, choices: { ...next.choices, [HIDEOUT_KEY]: hideout } };
  return next;
}

/**
 * Who should be at the hideout now, and where it is: the councillor, who
 * leads the player there (`leading`) until they've met the gang and then
 * stays, and whichever of the gang are still standing. Null before the
 * councillor's welcome and after the double-cross.
 */
export function atTheHideout(world: WorldState, story: StoryState): { buildingId: string; politicianId: string; gangIds: string[]; leading: boolean } | null {
  if (story.chapter !== 3 || !isDone(story, CHAPTER_3_BEATS.welcome) || isDone(story, CHAPTER_3_BEATS.doubleCross)) return null;
  const politicianId = chapter3Politician(world, story);
  const buildingId = chapter3Hideout(world, story);
  if (!politicianId || !buildingId) return null;
  return { buildingId, politicianId, gangIds: WEIR_WOLVES.filter((f) => !isDone(story, gangBeat(f.id))).map((f) => f.id), leading: !isDone(story, CHAPTER_3_BEATS.hideout) };
}

// --- the gang: story-only, fought one after another ---

/** The story beat for beating one of the gang. */
function gangBeat(fighterId: string): string {
  return `beat:${fighterId}`;
}

/** The gang member to fight next, members first and the leader last; null once all are beaten. */
export function nextGangFighter(story: StoryState): RoadTrainer | null {
  return WEIR_WOLVES.find((f) => !isDone(story, gangBeat(f.id))) ?? null;
}

/** How many of the gang the player has beaten. */
export function gangBeaten(story: StoryState): number {
  return WEIR_WOLVES.filter((f) => isDone(story, gangBeat(f.id))).length;
}

/** The story after beating one of the gang: beaten for good, even if the player loses the next fight. */
export function beatGangMember(story: StoryState, fighterId: string): StoryState {
  return markDone(story, gangBeat(fighterId));
}

/** Whether this id is one of the gang's (a story character, never a person in the world). */
export function isGangId(id: string): boolean {
  return WEIR_WOLVES.some((f) => f.id === id);
}

// --- the Weir Wolves' job (the user, 2026-12-27): really killing a real person, for the councillor ---

/** The gang's id on the contract: there's no such gang in the world. */
export const WOLVES_ID = 'weir-wolves';
/** The story's record of whom the job was, what the player said, and how it ended. */
const JOB_TARGET = 'ch3-job-target';
const JOB_ANSWER = 'ch3-job-answer';
const JOB_ENDING = 'ch3-job-ending';

/** The job: the councillor wants whoever in Millwick has the most worth having, short of the hideout's owner. Null if there's nobody. */
export function wolfJob(world: WorldState, story: StoryState): Job | null {
  const hirerId = chapter3Politician(world, story);
  if (!hirerId || playersJob(world)) return null;
  const hideout = chapter3Hideout(world, story);
  const owners = [...new Set(Object.values(world.markets).filter((m) => m.kind !== 'bank' && m.kind !== 'pit').map((m) => m.ownerId))]
    .filter((id) => world.people[id]?.townId === CHAPTER_3_TOWN && id !== PLAYER_ID && id !== hirerId && !world.politicians[id] && canBeKilled(world, id))
    .filter((id) => !Object.values(world.markets).some((m) => m.ownerId === id && m.buildingId === hideout));
  const worth = new Map(owners.map((id) => [id, worthOf(world, id)]));
  const targetId = owners.sort((a, b) => worth.get(b)! - worth.get(a)! || a.localeCompare(b))[0];
  return targetId ? { hirerId, targetId } : null;
}

/** How the job was settled: said no to, done, or the target warned. Null while it isn't (a try that came to nothing doesn't count). */
export function wolfJobEnding(story: StoryState): 'refused' | 'done' | 'warned' | null {
  if (story.choices[JOB_ANSWER] === 'refused') return 'refused';
  const ending = story.choices[JOB_ENDING];
  return ending === 'done' || ending === 'warned' ? ending : null;
}

/** Whether the player is on the Weir Wolves' job right now. */
const onWolfJob = (world: WorldState) => playersJob(world)?.gangId === WOLVES_ID;

/** Dimmy's question, once the scene has played. Null if the job has fallen through. */
export function wolfJobQuestion(world: WorldState, story: StoryState): { line: string; choices: { id: string; label: string }[] } | null {
  const job = wolfJob(world, story);
  if (!job) return null;
  const pay = Math.min(shareOf(feeFor(world, job.targetId)), cashFor(world, job.hirerId));
  return { line: fillJob(pay > 0 ? WOLF_JOB_ASK : WOLF_JOB_ASK_BROKE, world.people[job.targetId].name, pay), choices: [{ id: 'wolf:yes', label: 'I’m in' }, { id: 'wolf:no', label: 'I don’t kill people' }] };
}

const fillJob = (text: string, target: string, coins = 0, where = '') => text.replaceAll('{target}', target).replaceAll('{coins}', `${coins} ${coins === 1 ? 'coin' : 'coins'}`).replaceAll('{where}', where);

/** The player's answer. `where`: where to find the target, for Dimmy to say. */
export function answerWolfJob(world: WorldState, story: StoryState, yes: boolean, where: (id: string) => string): { world: WorldState; story: StoryState; lines: string[] } {
  const job = wolfJob(world, story);
  if (!job) return { world, story, lines: [] };
  const { name } = world.people[job.targetId];
  const asked = markDone(story, CHAPTER_3_BEATS.wolfJob);
  // (Not `choose`: after a try that came to nothing there's a new target, and a new answer.)
  const answered: StoryState = { ...asked, choices: { ...asked.choices, [JOB_TARGET]: name, [JOB_ANSWER]: yes ? 'took' : 'refused' } };
  if (!yes) return { world, story: answered, lines: [...WOLF_JOB_REFUSED] };
  return { world: takeStoryJob(world, WOLVES_ID, job), story: answered, lines: WOLF_JOB_TAKEN.map((l) => fillJob(l, name, 0, where(job.targetId))) };
}

/** The story once the player has done the job, or warned the target. */
export function noteWolfJob(story: StoryState, how: 'done' | 'warned'): StoryState {
  if (story.choices[JOB_ANSWER] !== 'took' || wolfJobEnding(story)) return story;
  return { ...story, choices: { ...story.choices, [JOB_ENDING]: how } };
}

// --- the scenes ---

/** What the player and the scene need to know to start one. */
export interface Chapter3Context {
  townHere: string | null;
  /** Whether the player is near this building's door. */
  isNear: (buildingId: string) => boolean;
  /** Whether they're right at it: near enough to walk up to whoever's outside. */
  isAt: (buildingId: string) => boolean;
  /** The Millwick building whose door is nearest the player (where the councillor walks up to them). */
  nearestBuilding: () => string | null;
  /** Whether the last scene's people have finished walking off (Dimmy waits for them to go). */
  streetClear?: boolean;
  /** How the player's creatures are: none can fight, some can, or every one is at full health. */
  party: 'down' | 'hurt' | 'healed';
  /**
   * The player has lost to the gang and hasn't left the hideout since: with
   * creatures to heal ('hurt'), or having given up with none hurt ('unhurt').
   */
  justLost: 'hurt' | 'unhurt' | null;
}

/** The words Chapter 3's lines are filled with. */
function chapter3Words(world: WorldState, story: StoryState, player: MadeCharacter, politicianId: string): LineWords {
  return { ...chapter2Words(story, player), politician: knownAs(world.people[politicianId]) };
}

function staged(beatId: string, buildingId: string, actorIds: string[], lines: readonly Ch3Line[], politicianId: string, words: LineWords, place = 'shop'): StagedScene {
  const speakerOf = (speaker: string) => (speaker === 'politician' ? politicianId : speaker === 'rival' ? RIVAL_ID : speaker === 'player' ? PLAYER_ID : speaker);
  return { beatId, buildingId, actorIds, lines: lines.map((line) => ({ speakerId: speakerOf(line.speaker), text: fillLine(line.text.replaceAll('{place}', place), words) })) };
}

/**
 * Chapter 3's next scene, when it's ready. In order: the councillor meets
 * the player as soon as they're in Millwick; then, at the hideout's door,
 * the gang (the fights follow that scene); once both are beaten, the gang
 * runs off; then the double-cross; then, once the player has walked away,
 * Dimmy's job, offered again if a try comes to nothing; and, once that's
 * done (or the target warned), the client. Null while waiting.
 *
 * After a lost fight the gang waits (the user, 2026-12-25: it used to start
 * again at once, before the player could heal). They're ready again as soon as
 * every creature is healed, so there's no need to wander off into Millwick;
 * or, with only some healed (or if they gave up unhurt), once the player walks away and comes back.
 */
export function nextChapter3Scene(world: WorldState, story: StoryState, player: MadeCharacter, context: Chapter3Context): StagedScene | null {
  if (story.chapter !== 3 || story.choices[REACHED_MILLWICK] === undefined) return null;
  const politicianId = chapter3Politician(world, story);
  const hideout = chapter3Hideout(world, story);
  if (!politicianId || !hideout) return null;
  const words = chapter3Words(world, story, player, politicianId);
  const gangIds = WEIR_WOLVES.map((f) => f.id);
  const place = placeWord(world, hideout);
  if (!isDone(story, CHAPTER_3_BEATS.welcome)) {
    if (context.townHere !== CHAPTER_3_TOWN) return null;
    const buildingId = context.nearestBuilding();
    return buildingId ? staged(CHAPTER_3_BEATS.welcome, buildingId, [politicianId], MILLWICK_WELCOME, politicianId, words, place) : null;
  }
  if (isDone(story, CHAPTER_3_BEATS.doubleCross)) {
    if (context.townHere !== CHAPTER_3_TOWN || context.isNear(hideout) || context.streetClear === false) return null;
    const buildingId = context.nearestBuilding();
    if (!buildingId) return null;
    const ending = wolfJobEnding(story);
    if (ending === 'done' || ending === 'warned') {
      const target = story.choices[JOB_TARGET] ?? 'them';
      return staged(CHAPTER_3_BEATS.client, buildingId, [politicianId], WOLF_JOB_CLIENT[ending].map((l) => ({ ...l, text: fillJob(l.text, target) })), politicianId, words);
    }
    const job = ending ? null : wolfJob(world, story);
    if (!job) return null;
    const lines = isDone(story, CHAPTER_3_BEATS.wolfJob) ? WOLF_JOB_AGAIN : WOLF_JOB;
    return staged(CHAPTER_3_BEATS.wolfJob, buildingId, [DIMMY.id], lines.map((l) => ({ ...l, text: fillJob(l.text, world.people[job.targetId].name) })), politicianId, words);
  }
  if (nextGangFighter(story)) {
    if (!context.isAt(hideout)) return null;
    const first = !isDone(story, CHAPTER_3_BEATS.hideout);
    const stillWaiting = context.justLost === 'unhurt' || (context.justLost === 'hurt' && context.party !== 'healed');
    if (!first && (context.party === 'down' || stillWaiting)) return null;
    const standing = WEIR_WOLVES.filter((f) => !isDone(story, gangBeat(f.id))).map((f) => f.id);
    return staged(first ? CHAPTER_3_BEATS.hideout : HIDEOUT_AGAIN_SCENE, hideout, [politicianId, ...standing], first ? HIDEOUT_FIRST : HIDEOUT_AGAIN, politicianId, words, place);
  }
  if (!context.isNear(hideout)) return null;
  if (!isDone(story, CHAPTER_3_BEATS.gangFlees)) return staged(CHAPTER_3_BEATS.gangFlees, hideout, [...gangIds, politicianId], GANG_FLEES, politicianId, words);
  return staged(CHAPTER_3_BEATS.doubleCross, hideout, [politicianId, RIVAL_ID], DOUBLE_CROSS, politicianId, words);
}

/** The story once a Chapter 3 scene has played to the end. The client's ends the chapter. */
export function playedChapter3Scene(story: StoryState, scene: StagedScene): StoryState {
  // (The job is done with once it's answered.)
  if (scene.beatId === HIDEOUT_AGAIN_SCENE || scene.beatId === CHAPTER_3_BEATS.wolfJob) return story;
  const played = markDone(story, scene.beatId);
  return scene.beatId === CHAPTER_3_BEATS.client ? endChapter3(played) : played;
}

/** Chapter 3 over, with no scene to end it: the player said no to the job, or there's nobody in Millwick left to do it to. */
export function checkChapter3End(world: WorldState, story: StoryState): StoryState {
  if (story.chapter !== 3 || !isDone(story, CHAPTER_3_BEATS.doubleCross)) return story;
  const ending = wolfJobEnding(story);
  return ending === 'refused' || (!ending && !playersJob(world) && !wolfJob(world, story)) ? endChapter3(story) : story;
}

/** The story moved on to Chapter 4. */
export function endChapter3(story: StoryState): StoryState {
  return story.chapter === 3 ? nextChapter(story) : story;
}

// --- the goal on screen ---

/**
 * Chapter 3's goal: the road east to Millwick; then (the councillor walks
 * up straight away) to the tavern, to beat the gang; then, after the
 * double-cross, Dimmy's job. Null outside Chapter 3.
 */
export function chapter3Objective(world: WorldState, story: StoryState): Objective | null {
  if (story.chapter !== 3) return null;
  if (story.choices[REACHED_MILLWICK] === undefined) {
    return {
      text: 'Goal: Crestview has taken everything. Head east along the road to Millwick and start again. Trainers on the road pay if you beat them.',
      targets: [{ tile: gateOf(CHAPTER_3_TOWN, 'west') }],
    };
  }
  const politicianId = chapter3Politician(world, story);
  const hideout = chapter3Hideout(world, story);
  if (!isDone(story, CHAPTER_3_BEATS.welcome) || !politicianId || !hideout) return { text: "Goal: you've reached Millwick. Someone is hurrying over to meet you.", targets: [] };
  const politician = knownAs(world.people[politicianId]);
  // (A save from before 2026-12-29 may have taken it before the fights: those come first.)
  const job = isDone(story, CHAPTER_3_BEATS.doubleCross) && onWolfJob(world) ? playersJob(world) : null;
  if (job && world.people[job.targetId]) {
    const at = Object.values(world.markets).find((m) => m.ownerId === job.targetId && townOfBuilding(m.buildingId) === CHAPTER_3_TOWN);
    return {
      text: `Goal: you've been paid to get rid of ${world.people[job.targetId].name} by day ${job.dueDay}. Do it, or warn them.`,
      targets: at ? [{ buildingId: at.buildingId, personId: job.targetId }] : [],
    };
  }
  if (isDone(story, CHAPTER_3_BEATS.doubleCross)) {
    if (wolfJobEnding(story)) return { text: 'Goal: somebody in Millwick wants a word about that job.', targets: [{ buildingId: hideout }] };
    if (playersJob(world)) return { text: 'Goal: finish the job you already have. Then somebody in Millwick has another one for you.', targets: [] };
    return { text: 'Goal: you are not welcome here. Walk away down the street in Millwick. A bush is trying to get your attention.', targets: [] };
  }
  const market = Object.values(world.markets).find((m) => m.buildingId === hideout);
  const outside = market && world.people[market.ownerId] ? ` outside ${knownAs(world.people[market.ownerId])}'s ${placeWord(world, hideout)}` : '';
  if (nextGangFighter(story)) {
    const where = isDone(story, CHAPTER_3_BEATS.hideout) ? `${politician} is waiting there.` : `Follow ${politician}, or the arrow.`;
    return {
      // (The arrow is always to the door, never to the councillor: the user, 2026-12-29, followed them round town for good.)
      text: `Goal: get rid of ${GANG_NAME}${outside} (${gangBeaten(story)}/${WEIR_WOLVES.length} beaten). ${where}`,
      targets: [{ buildingId: hideout }],
    };
  }
  return { text: `Goal: ${GANG_NAME} are beaten. Go back to the ${placeWord(world, hideout)}.`, targets: [{ buildingId: hideout }] };
}
