/**
 * Chapter 10's town-by-town campaign (agreed with the user, 2026-12-27;
 * changed by the user 2026-12-31: no more fighting the rival's heavies, and a
 * debate in every town). Before the county votes, the player and the rival
 * argue over six towns and then the capital.
 *
 * - **A town** has a problem between two of its real people. The player
 *   hears one side, walks over to the other, and then says what they'd do.
 *   How that goes depends on what's really so: how brave the person is, who
 *   the town likes, what the player is known for.
 * - **Then the town's debate:** the rival turns up, and the locals ask three
 *   questions about their own town. The problem and the debate together
 *   decide who the town votes for, and the crowd like the player more or
 *   less for it.
 * - **The capital** has more people than the six put together, and is
 *   decided last, by the Great Debate: five questions about the whole county.
 * - **What it's worth:** a share of each town's voters are told how to vote
 *   on election night (presidentRace.ts).
 *
 * Every answer in the debates is on the statistics screen (T). Money only
 * changes hands, and strikes and boycotts are the simulation's own
 * (disputes.ts). No Phaser code here.
 */

import type { Creature } from '../creatures/creature';
import { KIND_LABELS } from '../npc/townStatsPanel';
import type { MadeCharacter } from '../player/character';
import { pays } from '../simulation/assassins';
import { canDispute, settleDispute, startDispute, type DisputeKind } from '../simulation/disputes';
import { politicsRoll } from '../simulation/gangElections';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { cashFor } from '../simulation/playerActions';
import { feel } from '../simulation/reasons';
import { scoreBetween } from '../simulation/relationships';
import { allTownStats, BUSINESS_KINDS, countyStats, townStats } from '../simulation/townStats';
import type { WorldState } from '../simulation/world';
import { TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import {
  CROWD_NOTICE, DEBATE_ENDS, DEBATE_OPENS, FIRST_RIDE, LAST_RIDE, LOCAL_ASKS, NEEDS, NEXT_RIDE, OUTCOME_NOTICE, PROBLEMS, READ_UP, RIGHT_ANSWER, RIVAL_FUMBLES, RIVAL_SCORES, SOLVED_NOTICE, TOWN_DEBATE_ENDS, TOWN_DEBATE_OPENS, WRONG_ANSWER,
  type Answer, type AnswerKind, type CampaignLine, type LocalTopic, type ProblemId,
} from './campaignLines';
import { POLICE_CHIEF } from './chapter9Lines';
import { rivalName, storyWords } from './colosseum';
import { COUNCIL_BUILDING } from './island';
import type { StagedScene } from './martaOpening';
import { usualLimit } from './raceMoney';
import { CHAPTER_2_TOWN, CHAPTER_3_TOWN, RIVAL_ID, type Objective } from './rockBottom';
import { isDone, markDone, type StoryState } from './storyState';
import { canPlay, gangWith } from './subplots';

export const CAMPAIGN_RULES = {
  towns: 6,
  /** The share of a town's voters who go with whoever won it, in percent. */
  townPercent: 65,
  /** Questions in a town's debate. */
  townQuestions: 3,
  /** What solving the problem is worth towards a town. Each right answer in its debate is worth 1 more. */
  solvedPoints: { won: 2, split: 1, lost: 0 },
  /** The points that win a town. One short of it, nobody does. */
  pointsToWin: 3,
  /** The most people in a town's crowd, and how much each likes the player more or less for every answer. */
  crowd: 15,
  impressed: 6,
  unimpressed: -4,
  /** The share of the capital's voters who go with the winner of the Great Debate, by how many of the five answers were right. */
  debatePercent: [45, 40, 30, 30, 40, 45],
  /** Right answers that win the Great Debate. */
  debateToWin: 3,
  /** What each kind of answer costs the player (or b pays them), in percent of the race's usual limit (raceMoney.ts). */
  costPercent: { pay: 80, 'buy-off': 40, side: 40 } as Partial<Record<AnswerKind, number>>,
  /** Whoever has less nerve than this gives in when they're leaned on. */
  timidBelow: 0.5,
  /** The most notorious anyone can be and still get away with owning up. */
  honestBelow: 30,
  /** The level of a town's gang. Fixed, whatever the player has: they're local toughs, and never above 50 (the user, 2026-12-31). */
  gang: 45,
  gangTeam: ['mastowolf', 'pyrowasp', 'cragwombat', 'stratojay'],
  /** How a and b feel about the player afterwards. */
  grateful: 25,
  cross: -20,
} as const;

/** How a town went: for the player, neither, for the rival after the player tried, or to the rival unopposed (nobody went; or, in older saves, the rival got there first). */
export type TownOutcome = 'won' | 'split' | 'lost' | 'taken';
type Solved = Exclude<TownOutcome, 'taken'>;
export const CAPITAL = COUNCIL_BUILDING?.townId ?? '';

const TOWNS_KEY = 'ch10-towns';
/** How many of the Great Debate's five were right. (`ch10-debate` was out of three, before 2026-12-31.) */
const DEBATE_KEY = 'ch10-great-debate';
const OLD_DEBATE_KEY = 'ch10-debate';
const OUT_OF_FIVE = [0, 1, 3, 5];
const outcomeKey = (townId: string) => `ch10-town:${townId}`;
const solvedKey = (townId: string) => `ch10-solved:${townId}`;
const problemKey = (townId: string) => `ch10-problem:${townId}`;
const castKey = (townId: string) => `ch10-cast:${townId}`;
const openedBeat = (townId: string) => `ch10-opened:${townId}`;
const heardBeat = (townId: string) => `ch10-heard:${townId}`;
const TOWN_DEBATE_SCENE = 'ch10-town-debate:';
const DEBATE_SCENE = 'ch10-debate-opens';

const note = (story: StoryState, key: string, value: string): StoryState => ({ ...story, choices: { ...story.choices, [key]: value } });
export const campaignTowns = (story: StoryState): string[] => (story.choices[TOWNS_KEY] ?? '').split(',').filter(Boolean);
export const outcomeOf = (story: StoryState, townId: string) => story.choices[outcomeKey(townId)] as TownOutcome | undefined;
export const townsLeft = (story: StoryState): string[] => campaignTowns(story).filter((t) => !outcomeOf(story, t));
/** How the player did with a town's problem, once they've decided. */
export const solvedOf = (story: StoryState, townId: string) => story.choices[solvedKey(townId)] as Solved | undefined;
/** How many of the Great Debate's questions the player got right, or null before it. */
export function debated(story: StoryState): number | null {
  if (story.choices[DEBATE_KEY] !== undefined) return Number(story.choices[DEBATE_KEY]);
  return story.choices[OLD_DEBATE_KEY] === undefined ? null : (OUT_OF_FIVE[Number(story.choices[OLD_DEBATE_KEY])] ?? 0);
}
/** Every town is spoken for, and the debate is still to come. */
export const isDebateDue = (story: StoryState): boolean => campaignTowns(story).length > 0 && townsLeft(story).length === 0 && debated(story) === null;

const votersIn = (world: WorldState, townId: string) => Object.keys(world.people).filter((id) => id !== PLAYER_ID && world.people[id].townId === townId && world.people[id].jailedUntil === null).sort();

// --- who has what problem ---

interface TownCast {
  a: string;
  b: string;
  /** The two buildings where they're found. */
  first: string;
  second: string;
  marketId?: string;
}

const REAL_BUILDINGS = new Set(WORLD_BUILDINGS.map((b) => b.id));
const ORDER: readonly ProblemId[] = ['homeless', 'squeeze', 'strike', 'boycott', 'smear', 'feud'];

/** Two real people and two places for a problem in a town, or null if it hasn't got that problem. */
export function castFor(world: WorldState, townId: string, problem: ProblemId): TownCast | null {
  const about = votersIn(world, townId).filter((id) => canPlay(world, id));
  const markets = Object.values(world.markets)
    .filter((m) => townOfBuilding(m.buildingId) === townId && REAL_BUILDINGS.has(m.buildingId) && !m.wrecked)
    .sort((x, y) => (x.id < y.id ? -1 : 1));
  const places = [...new Set(markets.map((m) => m.buildingId))];
  const at = (a: string | undefined, b: string | undefined, first: string | undefined, marketId?: string): TownCast | null => {
    if (!a || !b || a === b || !first) return null;
    const home = world.people[b].homeId;
    const own = markets.filter((m) => m.ownerId === b).map((m) => m.buildingId);
    const second = [...(home && townOfBuilding(home) === townId && REAL_BUILDINGS.has(home) ? [home] : []), ...own, ...places].find((id) => id !== first);
    return second ? { a, b, first, second, ...(marketId ? { marketId } : {}) } : null;
  };
  const free = (id: string) => about.includes(id);
  const nobody = about.filter((id) => !gangWith(world, id) && !world.politicians[id]);
  switch (problem) {
    case 'strike': {
      const market = markets.find((m) => canDispute(m, 'strike') && free(m.ownerId) && m.workers.some((w) => free(w.personId) && w.personId !== m.ownerId));
      return market ? at(market.workers.find((w) => free(w.personId) && w.personId !== market.ownerId)!.personId, market.ownerId, market.buildingId, market.id) : null;
    }
    case 'boycott': {
      const market = markets.find((m) => canDispute(m, 'boycott') && free(m.ownerId) && !m.workers.some((w) => w.personId === m.ownerId));
      const buyer = market && nobody.find((id) => id !== market.ownerId && !market.workers.some((w) => w.personId === id));
      return market ? at(buyer, market.ownerId, market.buildingId, market.id) : null;
    }
    case 'squeeze': {
      const thug = about.find((id) => gangWith(world, id) && !gangWith(world, id)!.memberIds.includes(PLAYER_ID));
      const shop = markets.find((m) => nobody.includes(m.ownerId));
      return at(shop?.ownerId, thug, shop?.buildingId);
    }
    case 'homeless': {
      const council = [world.councils[townId]?.mayor, ...Object.keys(world.politicians).sort()].find((id) => !!id && free(id));
      return at(about.find((id) => world.people[id].homeless && !world.politicians[id]), council ?? undefined, places[0]);
    }
    case 'smear':
      return at(nobody[0], nobody[1], places[0]);
    case 'feud': {
      const owners = [...new Set(markets.map((m) => m.ownerId))].filter(free);
      const [a, b] = owners.length > 1 ? owners : nobody.slice(-2);
      return at(a, b, markets.find((m) => m.ownerId === a)?.buildingId ?? places[0]);
    }
  }
}

/** The people in a town's problem: the ones the story remembers, if they're all still about, or else new ones. */
export function townCast(world: WorldState, story: StoryState, townId: string): { problem: ProblemId; cast: TownCast } | null {
  const chosen = story.choices[problemKey(townId)] as ProblemId | undefined;
  const kept = story.choices[castKey(townId)];
  if (chosen && kept) {
    const [a, b, first, second, marketId] = kept.split('|');
    if (canPlay(world, a) && canPlay(world, b)) return { problem: chosen, cast: { a, b, first, second, ...(marketId ? { marketId } : {}) } };
  }
  for (const problem of [...(chosen ? [chosen] : []), 'smear', 'feud'] as ProblemId[]) {
    const cast = castFor(world, townId, problem);
    if (cast) return { problem, cast };
  }
  return null;
}

/** The race has begun: which six towns, and what's wrong in each. The same story if it's been done. */
export function startCampaign(world: WorldState, story: StoryState): StoryState {
  if (story.choices[TOWNS_KEY] !== undefined) return story;
  const size = (id: string) => votersIn(world, id).length;
  const able = Object.keys(TOWNS).filter((id) => id !== CAPITAL && townCast(world, story, id));
  const known = [CHAPTER_2_TOWN, CHAPTER_3_TOWN].filter((id) => able.includes(id));
  const others = able.filter((id) => !known.includes(id)).sort((x, y) => size(y) - size(x) || (x < y ? -1 : 1));
  const towns = [...known, ...others].slice(0, CAMPAIGN_RULES.towns).sort((x, y) => size(y) - size(x) || (x < y ? -1 : 1));
  let next = note(story, TOWNS_KEY, towns.join(','));
  // Each town gets a problem of its own, the rarest settled first; any left over share what fits.
  const waiting = [...towns];
  for (const problem of ORDER) {
    const i = waiting.findIndex((t) => castFor(world, t, problem));
    if (i >= 0) next = note(next, problemKey(waiting.splice(i, 1)[0]), problem);
  }
  for (const t of waiting) {
    const used = (p: ProblemId) => towns.filter((x) => next.choices[problemKey(x)] === p).length;
    const [least] = ORDER.filter((p) => castFor(world, t, p)).sort((x, y) => used(x) - used(y));
    next = note(next, problemKey(t), least ?? 'smear');
  }
  return next;
}

// --- words ---

const likes = (world: WorldState, id: string) => Object.keys(world.people).filter((p) => p !== id && scoreBetween(world.relationships ?? {}, p, id) > 0).length;

function say(text: string, world: WorldState, story: StoryState, player: MadeCharacter, townId: string, cast?: TownCast, more: Readonly<Record<string, string | number>> = {}): string {
  const words: Record<string, string | number> = {
    town: TOWNS[townId]?.name ?? '',
    ...(cast ? { a: world.people[cast.a].name, b: world.people[cast.b].name, likesA: likes(world, cast.a), likesB: likes(world, cast.b) } : {}),
    ...more,
  };
  return storyWords(Object.entries(words).reduce((t, [key, value]) => t.replaceAll(`{${key}}`, String(value)), text), story, player);
}

/** About how many votes a town is worth to whoever wins it. */
export const votesIn = (world: WorldState, townId: string, percent: number = CAMPAIGN_RULES.townPercent): number => Math.floor((votersIn(world, townId).length * percent) / 100);

// --- the scenes ---

export interface CampaignContext {
  townHere: string | null;
  isNear: (buildingId: string) => boolean;
}

/** The next scene of the campaign, if the player is standing where it happens. */
export function nextCampaignScene(world: WorldState, story: StoryState, player: MadeCharacter, context: CampaignContext): StagedScene | null {
  if (isDebateDue(story)) {
    if (!COUNCIL_BUILDING || !context.isNear(COUNCIL_BUILDING.id)) return null;
    const ids = { chief: POLICE_CHIEF.id, rival: RIVAL_ID, player: PLAYER_ID };
    return { beatId: DEBATE_SCENE, buildingId: COUNCIL_BUILDING.id, actorIds: [POLICE_CHIEF.id, RIVAL_ID], lines: DEBATE_OPENS.map((l) => ({ speakerId: ids[l.speaker], text: say(l.text, world, story, player, CAPITAL) })) };
  }
  const townId = context.townHere;
  if (!townId || !townsLeft(story).includes(townId)) return null;
  const found = townCast(world, story, townId);
  if (!found) return null;
  const { problem, cast } = found;
  const opened = isDone(story, openedBeat(townId));
  const place = opened ? cast.second : cast.first;
  if (isDone(story, heardBeat(townId)) || !context.isNear(place)) return null;
  const { opening, other, timid, bold } = PROBLEMS[problem];
  const clue = isTimid(world, cast.b) ? timid : bold;
  const lines: readonly CampaignLine[] = opened ? [...other, ...(clue ? [{ speaker: 'b' as const, text: clue }] : [])] : opening;
  const ids = { a: cast.a, b: cast.b, player: PLAYER_ID };
  return { beatId: (opened ? heardBeat : openedBeat)(townId), buildingId: place, actorIds: [opened ? cast.b : cast.a], lines: lines.map((l) => ({ speakerId: ids[l.speaker], text: say(l.text, world, story, player, townId, cast) })) };
}

const isTimid = (world: WorldState, id: string) => (world.people[id]?.traits.nerve ?? 1) < CAMPAIGN_RULES.timidBelow;

export const isCampaignScene = (scene: StagedScene): boolean => scene.beatId === DEBATE_SCENE || isTownDebateScene(scene) || scene.beatId.startsWith('ch10-opened:') || scene.beatId.startsWith('ch10-heard:');
export const isTownDebateScene = (scene: StagedScene): boolean => scene.beatId.startsWith(TOWN_DEBATE_SCENE);
export const isDebateScene = (scene: StagedScene): boolean => scene.beatId === DEBATE_SCENE;
export const isHeardScene = (scene: StagedScene): boolean => scene.beatId.startsWith('ch10-heard:');

const DISPUTES: Partial<Record<ProblemId, DisputeKind>> = { strike: 'strike', boycott: 'boycott' };

/** A scene has played. Hearing the first side fixes who's in it, and a strike or boycott really begins. (The debates are done with when they're settled.) */
export function playedCampaignScene(world: WorldState, story: StoryState, scene: StagedScene): { world: WorldState; story: StoryState } {
  const townId = scene.beatId.slice(scene.beatId.indexOf(':') + 1);
  if (isTownDebateScene(scene) || isDebateScene(scene)) return { world, story };
  const found = townCast(world, story, townId);
  if (!found || isHeardScene(scene)) return { world, story: markDone(story, scene.beatId) };
  const { a, b, first, second, marketId } = found.cast;
  const kept = note(note(story, castKey(townId), [a, b, first, second, marketId ?? ''].join('|')), problemKey(townId), found.problem);
  const kind = DISPUTES[found.problem];
  return { world: kind && marketId ? startDispute(world, marketId, kind) : world, story: markDone(kept, scene.beatId) };
}

// --- the decision ---

type Menu = { line: string; choices: { id: string; label: string }[] };

/** The town the player could decide on from where they are: they've heard both sides, and they're outside the second place. */
export function townToDecide(world: WorldState, story: StoryState, context: CampaignContext): string | null {
  const townId = context.townHere;
  if (!townId || !townsLeft(story).includes(townId) || !isDone(story, heardBeat(townId)) || solvedOf(story, townId)) return null;
  const found = townCast(world, story, townId);
  return found && context.isNear(found.cast.second) ? townId : null;
}

/** What an answer costs the player, or brings them. */
export function answerCoins(world: WorldState, story: StoryState, townId: string, kind: AnswerKind): number {
  const full = Math.max(1, Math.round((usualLimit(story) * (CAMPAIGN_RULES.costPercent[kind] ?? 0)) / 100));
  if (CAMPAIGN_RULES.costPercent[kind] === undefined) return 0;
  if (kind !== 'side') return full;
  const found = townCast(world, story, townId);
  return found ? Math.min(full, cashFor(world, found.cast.b)) : 0;
}

export function decisionMenu(world: WorldState, story: StoryState, player: MadeCharacter, townId: string, canFight: boolean): Menu | null {
  const found = townCast(world, story, townId);
  if (!found) return null;
  const { ask, answers } = PROBLEMS[found.problem];
  const have = cashFor(world, PLAYER_ID);
  const priced = (answer: Answer) => {
    const coins = answerCoins(world, story, townId, answer.kind);
    const label = say(answer.label, world, story, player, townId, found.cast);
    if (answer.kind === 'side') return coins > 0 ? `${label} (you get ${coins} coins)` : label;
    if (answer.kind === 'honest') return `${label} (notoriety ${world.people[PLAYER_ID].notoriety})`;
    return coins > 0 ? `${label} (${coins} coins)` : label;
  };
  return {
    line: say(ask, world, story, player, townId, found.cast),
    choices: [
      ...answers
        .filter((x) => (x.kind === 'fight' ? canFight : x.kind === 'side' || answerCoins(world, story, townId, x.kind) <= have))
        .map((x) => ({ id: `camp:answer:${townId}:${x.kind}`, label: priced(x) })),
      { id: 'camp:later', label: 'Let me think' },
    ],
  };
}

/** The gang the player takes on over a squeezed town. */
export function gangTeam(): Creature[] {
  const level = CAMPAIGN_RULES.gang;
  return CAMPAIGN_RULES.gangTeam.map((speciesId) => ({ speciesId, level, attack: level, health: level }));
}

/** Whether an answer goes down well. (A fight is up to the player: `wonFight`.) */
function goesWell(world: WorldState, townId: string, cast: TownCast, kind: AnswerKind, wonFight: boolean): boolean {
  const lead = likes(world, cast.a) - likes(world, cast.b);
  switch (kind) {
    case 'press':
      return isTimid(world, cast.b);
    case 'gamble':
      return politicsRoll(townId, world.day, 'free-houses')() < 0.5;
    case 'honest':
      return world.people[PLAYER_ID].notoriety < CAMPAIGN_RULES.honestBelow;
    case 'judge-a':
      return lead >= 0;
    case 'judge-b':
      return lead <= 0;
    case 'fight':
      return wonFight;
    default:
      return true;
  }
}

export interface Decided {
  world: WorldState;
  story: StoryState;
  /** What's said to it, and by whom. */
  speaker: string;
  line: string;
  notices: string[];
}

/** The player tells the town what they'd do. Its debate comes next. Null if they can't. */
export function decide(world: WorldState, story: StoryState, player: MadeCharacter, townId: string, kind: AnswerKind, wonFight = false): Decided | null {
  const found = townsLeft(story).includes(townId) && isDone(story, heardBeat(townId)) && !solvedOf(story, townId) ? townCast(world, story, townId) : null;
  const answer = found && PROBLEMS[found.problem].answers.find((x) => x.kind === kind);
  if (!found || !answer) return null;
  const { cast, problem } = found;
  const coins = answerCoins(world, story, townId, kind);
  let next = world;
  try {
    if (kind === 'side') next = coins > 0 ? pays(next, cast.b, PLAYER_ID, coins) : next;
    else if (coins > 0) next = pays(next, PLAYER_ID, kind === 'buy-off' || problem === 'boycott' ? cast.b : cast.a, coins);
  } catch {
    return null;
  }
  const well = goesWell(world, townId, cast, kind, wonFight);
  // Being turned down by somebody stubborn isn't the player's fault: the town's in two minds. Everything else that goes wrong costs it.
  const outcome: Solved = kind === 'side' ? 'lost' : kind === 'buy-off' || (kind === 'press' && !well) ? 'split' : well ? 'won' : 'lost';
  const line = say((well || !answer.bad ? answer.good : answer.bad).text, world, story, player, townId, cast);
  const speaker = world.people[(well || !answer.bad ? answer.good : answer.bad).speaker === 'a' ? cast.a : cast.b].name;
  const forA = kind === 'side' || kind === 'judge-b' ? CAMPAIGN_RULES.cross : outcome === 'won' ? CAMPAIGN_RULES.grateful : 0;
  const forB = kind === 'side' || kind === 'judge-b' ? CAMPAIGN_RULES.grateful : kind === 'press' || kind === 'fight' || kind === 'judge-a' ? CAMPAIGN_RULES.cross : 0;
  next = feel(next, [{ b: cast.a, delta: forA }, { b: cast.b, delta: forB }].filter((c) => c.delta !== 0).map((c) => ({ ...c, a: PLAYER_ID, what: c.delta > 0 ? 'helped' : 'crossed', by: PLAYER_ID })));
  if (DISPUTES[problem] && cast.marketId) {
    if (outcome === 'won') next = settleDispute(next, cast.marketId, 'gave-in');
    else if (kind === 'side') next = settleDispute(next, cast.marketId, 'held-out');
  }
  const notices = [SOLVED_NOTICE[outcome], READ_UP].map((text) => say(text, next, story, player, townId, cast));
  return { world: next, story: note(story, solvedKey(townId), outcome), speaker, line, notices };
}

/** A town has made up its mind. */
export const settle = (story: StoryState, townId: string, outcome: TownOutcome): StoryState => note(story, outcomeKey(townId), outcome);

/** A town whose people have all gone can't be won: it's in two minds for good. (So nothing ever gets stuck.) */
export function skipEmptyTowns(world: WorldState, story: StoryState): StoryState {
  const empty = townsLeft(story).filter((t) => !townCast(world, story, t));
  return empty.reduce((s, t) => settle(s, t, 'split'), story);
}

// --- Tuppence's van ---

/** A town whose problem the player has heard half of (or all), and not settled. */
export const townUnderWay = (story: StoryState): string | null => townsLeft(story).find((t) => isDone(story, openedBeat(t))) ?? null;

/** Where the van can go, and what Tuppence says (`before`: something longer to say first). Null once the campaign is over. */
export function rideMenu(world: WorldState, story: StoryState, player: MadeCharacter): (Menu & { before?: string }) | null {
  const left = townsLeft(story);
  if (isDebateDue(story)) return { line: say(LAST_RIDE, world, story, player, CAPITAL), choices: [{ id: `camp:ride:${CAPITAL}`, label: 'To the debate' }, { id: 'camp:later', label: 'Not yet' }] };
  if (left.length === 0) return null;
  const fresh = left.length === campaignTowns(story).length;
  return {
    ...(fresh ? { before: say(FIRST_RIDE, world, story, player, left[0]) } : {}),
    line: say(NEXT_RIDE, world, story, player, left[0]),
    choices: [
      ...left.map((t) => {
        const problem = PROBLEMS[townCast(world, story, t)?.problem ?? 'smear'].title;
        return { id: `camp:ride:${t}`, label: `${TOWNS[t].name}: ${problem}, ${votesIn(world, t)} votes${solvedOf(story, t) ? ' (ready for the debate)' : ''}` };
      }),
      { id: 'camp:later', label: "I'll walk" },
    ],
  };
}

/** The building the van stops outside. */
export function rideTo(world: WorldState, story: StoryState, townId: string): string | null {
  if (townId === CAPITAL) return COUNCIL_BUILDING?.id ?? null;
  const found = townsLeft(story).includes(townId) ? townCast(world, story, townId) : null;
  return found ? (isDone(story, openedBeat(townId)) ? found.cast.second : found.cast.first) : null;
}

// --- the debates ---

export interface Question {
  ask: string;
  options: string[];
  right: number;
}

/** Makes questions, the same all day for the same `id`. */
function questioner(world: WorldState, id: string) {
  const roll = politicsRoll(id, world.day, 'questions');
  const shuffled = <T,>(all: readonly T[]): T[] => {
    const left = [...all];
    return all.map(() => left.splice(Math.min(left.length - 1, Math.floor(roll() * left.length)), 1)[0]);
  };
  const asked = (ask: string, right: string, wrong: readonly string[]): Question => {
    const options = shuffled([right, ...wrong]);
    return { ask, options, right: options.indexOf(right) };
  };
  /** A number, and two that are plainly not it. */
  const howMany = (ask: string, n: number, unit = ''): Question => {
    const near = shuffled([0.55, 1.6, 2.2].map((times) => Math.round(n * times)).filter((x) => Math.abs(x - n) >= 2));
    const wrong = [...new Set([...near, n + 3, n + 6])].slice(0, 2);
    return asked(ask, `${n}${unit}`, wrong.map((x) => `${x}${unit}`));
  };
  /** Which of three there's most of. Only asked where there's a clear winner. */
  const mostOf = (ask: string, all: readonly { name: string; n: number }[]): Question | null => {
    const three = shuffled(all).slice(0, 3).sort((x, y) => y.n - x.n);
    return three.length === 3 && three[0].n > three[1].n ? asked(ask, three[0].name, three.slice(1).map((x) => x.name)) : null;
  };
  return { shuffled, asked, howMany, mostOf };
}

// --- a town's debate ---

const TOPICS: readonly LocalTopic[] = ['people', 'found', 'gang', 'businesses', 'need', 'homeless', 'police', 'wage'];

/** Three questions about one town, all on the statistics screen (T) while the player's there. Each of the six towns starts at a different topic. */
export function townQuestions(world: WorldState, story: StoryState, townId: string): Question[] {
  const stats = townStats(world, townId);
  const { shuffled, asked, howMany } = questioner(world, townId);
  const turn = turnOf(story, townId);
  const make = (topic: LocalTopic, ask: string): Question | null => {
    switch (topic) {
      case 'people':
        return howMany(ask, stats.population);
      case 'businesses':
        return howMany(ask, stats.businesses);
      case 'gang':
        return howMany(ask, stats.gangMembers);
      case 'homeless':
        return howMany(ask, stats.homeless);
      case 'police':
        return howMany(ask, stats.officers);
      case 'wage':
        return howMany(ask, stats.averageWage, ' coins');
      case 'found': {
        const [here] = shuffled(BUSINESS_KINDS.filter((k) => stats.businessesByKind[k] > 0));
        const not = shuffled(BUSINESS_KINDS.filter((k) => stats.businessesByKind[k] === 0));
        return here && not.length > 1 ? asked(ask, KIND_LABELS[here], not.slice(0, 2).map((k) => KIND_LABELS[k])) : null;
      }
      case 'need': {
        // (The gangs, the homeless and the jobless are all counted on the same screen: whichever there's most of.)
        const [most, next, last] = [{ name: NEEDS.gangs, n: stats.gangMembers }, { name: NEEDS.homes, n: stats.homeless }, { name: NEEDS.jobs, n: stats.jobless }].sort((x, y) => y.n - x.n);
        return most.n > next.n ? asked(ask, most.name, [next.name, last.name]) : null;
      }
    }
  };
  const first = turn * CAMPAIGN_RULES.townQuestions;
  return TOPICS.map((_, i) => {
    const at = first + i;
    const topic = TOPICS[at % TOPICS.length];
    return make(topic, LOCAL_ASKS[topic][Math.floor(at / TOPICS.length) % 2].replaceAll('{town}', TOWNS[townId].name));
  })
    .filter((q): q is Question => q !== null)
    .slice(0, CAMPAIGN_RULES.townQuestions);
}

/** The town whose debate the player could start from where they are: its problem is dealt with, and they're outside the second place. */
export function townToDebate(world: WorldState, story: StoryState, context: CampaignContext): string | null {
  const townId = context.townHere;
  if (!townId || !townsLeft(story).includes(townId) || !solvedOf(story, townId)) return null;
  const found = townCast(world, story, townId);
  return found && context.isNear(found.cast.second) ? townId : null;
}

const turnOf = (story: StoryState, townId: string) => Math.max(0, campaignTowns(story).indexOf(townId));

/** The rival turns up, and the town gathers. */
export function townDebateScene(world: WorldState, story: StoryState, player: MadeCharacter, townId: string): StagedScene | null {
  const found = townCast(world, story, townId);
  if (!found || !solvedOf(story, townId)) return null;
  const { a, b, second } = found.cast;
  const ids = { a, rival: RIVAL_ID, player: PLAYER_ID };
  const lines = TOWN_DEBATE_OPENS[turnOf(story, townId) % TOWN_DEBATE_OPENS.length];
  return { beatId: `${TOWN_DEBATE_SCENE}${townId}`, buildingId: second, actorIds: [a, b, RIVAL_ID], lines: lines.map((l) => ({ speakerId: ids[l.speaker], text: say(l.text, world, story, player, townId, found.cast) })) };
}

/** The people who've come to listen: the same ones all day. */
function crowdIn(world: WorldState, townId: string): string[] {
  const roll = politicsRoll(townId, world.day, 'crowd');
  return votersIn(world, townId).map((id) => ({ id, at: roll() })).sort((x, y) => x.at - y.at).slice(0, CAMPAIGN_RULES.crowd).map(({ id }) => id);
}

/** One of a town's questions, and which of the locals asks it. `said`: what came of the last. */
export function townDebateMenu(world: WorldState, story: StoryState, townId: string, index: number, right: number, said = ''): Menu & { speaker: string } {
  const question = townQuestions(world, story, townId)[index];
  const cast = townCast(world, story, townId)?.cast;
  const others = crowdIn(world, townId).filter((id) => id !== cast?.a && id !== cast?.b);
  const asker = [cast?.a, others[0] ?? cast?.b, cast?.b][index];
  return {
    speaker: (asker && world.people[asker]?.name) || TOWNS[townId].name,
    line: `${said ? `${said} ` : ''}${question.ask}`,
    choices: question.options.map((o, i) => ({ id: `camp:town-debate:${townId}:${index}:${right}:${i}`, label: o })),
  };
}

/** The player's answer to a town's question: how it goes down, and how many they've got right so far. */
export function answerTown(world: WorldState, story: StoryState, player: MadeCharacter, townId: string, index: number, right: number, option: number): { right: number; said: string } {
  const question = townQuestions(world, story, townId)[index];
  const ok = option === question.right;
  const lines = ok ? RIVAL_FUMBLES : RIVAL_SCORES;
  const line = lines[(turnOf(story, townId) * CAMPAIGN_RULES.townQuestions + index) % lines.length];
  return { right: right + (ok ? 1 : 0), said: say(line, world, story, player, townId, undefined, { answer: question.options[question.right] }) };
}

/** Who a town goes with: how its problem went, and how many answers were right. */
export function townVerdict(solved: Solved, right: number): Solved {
  const points = CAMPAIGN_RULES.solvedPoints[solved] + right;
  return points >= CAMPAIGN_RULES.pointsToWin ? 'won' : points === CAMPAIGN_RULES.pointsToWin - 1 ? 'split' : 'lost';
}

/** The town's debate is over: it makes up its mind, and the crowd go home liking the player more, or less. */
export function endTownDebate(world: WorldState, story: StoryState, player: MadeCharacter, townId: string, right: number): Decided | null {
  const solved = solvedOf(story, townId);
  const found = townCast(world, story, townId);
  if (!solved || !found || outcomeOf(story, townId)) return null;
  const outcome = townVerdict(solved, right);
  const crowd = crowdIn(world, townId);
  const delta = right * CAMPAIGN_RULES.impressed + (CAMPAIGN_RULES.townQuestions - right) * CAMPAIGN_RULES.unimpressed;
  const next = feel(world, crowd.map((id) => ({ a: PLAYER_ID, b: id, delta, what: delta > 0 ? ('spoke-well' as const) : ('spoke-badly' as const), by: PLAYER_ID })));
  const words = (text: string) => say(text, next, story, player, townId, found.cast, { right, votes: votesIn(next, townId), count: crowd.length });
  return {
    world: next,
    story: settle(story, townId, outcome),
    speaker: world.people[found.cast.a].name,
    line: words(TOWN_DEBATE_ENDS[outcome][turnOf(story, townId) % 2]),
    notices: [OUTCOME_NOTICE[outcome], CROWD_NOTICE[delta > 0 ? 'up' : 'down']].map(words),
  };
}

// --- the Great Debate ---

/** Five questions about the whole county, the same all day: every answer is on the statistics screen (T). */
export function debateQuestions(world: WorldState): Question[] {
  const county = countyStats(world, Object.values(allTownStats(world)));
  const { shuffled, howMany, mostOf } = questioner(world, 'debate');
  const [oneCount, otherCount] = shuffled([
    howMany('How many businesses are there in the whole county?', county.businesses),
    howMany('How many gang members are there in the whole county?', county.gangMembers),
    howMany('How many police are there in the whole county?', county.officers),
    howMany('How many people in the county have nowhere to live?', county.homeless),
  ]);
  const people = mostOf('Which does the county have the most of?', [{ name: 'Police', n: county.officers }, { name: 'Gang members', n: county.gangMembers }, { name: 'Homeless people', n: county.homeless }]);
  const trades = mostOf('And which of THESE does the county have the most of?', BUSINESS_KINDS.map((k) => ({ name: KIND_LABELS[k], n: county.businessesByKind[k] })));
  return [
    howMany('How many people live in the whole county?', county.population),
    people ?? otherCount,
    trades ?? howMany('How many shops are there in the whole county?', county.shops),
    oneCount,
    howMany('What does the average worker in this county earn a day?', county.averageWage, ' coins'),
  ];
}

/** One of the five questions. `said`: what came of the last. */
export function debateMenu(world: WorldState, index: number, right: number, said = ''): Menu {
  const question = debateQuestions(world)[index];
  return { line: `${said ? `${said} ` : ''}Question ${index + 1}: ${question.ask}`, choices: question.options.map((o, i) => ({ id: `camp:debate:${index}:${right}:${i}`, label: o })) };
}

/** The player's answer to one question: what the Chief says, and how many they've got right so far. */
export function answerDebate(world: WorldState, story: StoryState, player: MadeCharacter, index: number, right: number, option: number): { right: number; said: string } {
  const question = debateQuestions(world)[index];
  const ok = option === question.right;
  return { right: right + (ok ? 1 : 0), said: say((ok ? RIGHT_ANSWER : WRONG_ANSWER)[index], world, story, player, CAPITAL, undefined, { answer: question.options[question.right] }) };
}

export function endDebate(world: WorldState, story: StoryState, player: MadeCharacter, right: number): { story: StoryState; line: string } {
  const votes = votesIn(world, CAPITAL, CAMPAIGN_RULES.debatePercent[right]);
  return { story: note(story, DEBATE_KEY, String(right)), line: say(DEBATE_ENDS[right >= CAMPAIGN_RULES.debateToWin ? 'won' : 'lost'], world, story, player, CAPITAL, undefined, { right, votes }) };
}

// --- election night, and the goal ---

/** Everyone the campaign has told how to vote, and whom for. A town nobody went to is the rival's, and so is a capital with no debate. `taken`: voters who are spoken for already. */
export function campaignVotes(world: WorldState, story: StoryState, taken: Readonly<Record<string, string>>): Record<string, string> {
  if (campaignTowns(story).length === 0) return {};
  const told: Record<string, string> = {};
  const give = (townId: string, percent: number, to: string) => {
    const roll = politicsRoll(townId, world.day, 'campaign');
    const voters = votersIn(world, townId).map((id) => ({ id, at: roll() })).sort((x, y) => x.at - y.at);
    const free = voters.filter(({ id }) => !taken[id]);
    for (const { id } of free.slice(0, Math.floor((free.length * percent) / 100))) told[id] = to;
  };
  for (const t of campaignTowns(story)) {
    const outcome = outcomeOf(story, t) ?? 'taken';
    if (outcome !== 'split') give(t, CAMPAIGN_RULES.townPercent, outcome === 'won' ? PLAYER_ID : RIVAL_ID);
  }
  const right = debated(story) ?? 0;
  give(CAPITAL, CAMPAIGN_RULES.debatePercent[right], right >= CAMPAIGN_RULES.debateToWin ? PLAYER_ID : RIVAL_ID);
  return told;
}

/** Where the campaign points the player, or null when there's nothing left of it. */
export function campaignObjective(world: WorldState, story: StoryState): Objective | null {
  if (campaignTowns(story).length === 0) return null;
  if (isDebateDue(story)) return { text: `Goal: debate ${rivalName(story)} outside the Presidential building. It's five questions about the whole county, so press T and read up.`, targets: COUNCIL_BUILDING ? [{ buildingId: COUNCIL_BUILDING.id }] : [] };
  const left = townsLeft(story);
  if (left.length === 0) return null;
  const under = townUnderWay(story);
  if (under && townCast(world, story, under)) {
    const { cast, problem } = townCast(world, story, under)!;
    const heard = isDone(story, heardBeat(under));
    if (solvedOf(story, under)) return { text: `Goal: debate ${rivalName(story)} in ${TOWNS[under].name}. The locals ask about their town, so press T here and read up.`, targets: [{ buildingId: cast.second }] };
    return { text: heard ? `Goal: decide what to tell ${TOWNS[under].name} about ${PROBLEMS[problem].title}.` : `Goal: hear ${world.people[cast.b].name}'s side of it in ${TOWNS[under].name}.`, targets: [{ buildingId: cast.second }] };
  }
  const all = campaignTowns(story).map((t) => outcomeOf(story, t));
  const mine = all.filter((o) => o === 'won').length;
  const theirs = all.filter((o) => o === 'lost' || o === 'taken').length;
  return {
    text: `Goal: win over the towns (you ${mine}, ${rivalName(story)} ${theirs}, ${left.length} to go). Solve each town's problem, then win its debate.`,
    targets: left.flatMap((t) => {
      const to = rideTo(world, story, t);
      return to ? [{ buildingId: to }] : [];
    }),
  };
}
