/**
 * Chapter 10's town-by-town campaign (agreed with the user, 2026-12-27).
 * Before the county votes, the player and the rival fight over six towns and
 * then the capital.
 *
 * - **A town** has a problem between two of its real people. The player
 *   hears one side, walks over to the other, and then says what they'd do.
 *   How that goes depends on what's really so: how brave the person is, who
 *   the town likes, what the player is known for.
 * - **The rival** takes a town of their own every time the player finishes
 *   with one, and says which is next. Going to that one instead means
 *   getting past the rival's heavies, but then the rival gets nothing.
 * - **The capital** has more people than the six put together, and is
 *   decided last, by a debate: three questions about the real county.
 * - **What it's worth:** a share of each town's voters are told how to vote
 *   on election night (presidentRace.ts).
 *
 * Money only changes hands, and strikes and boycotts are the simulation's
 * own (disputes.ts). No Phaser code here.
 */

import type { Creature } from '../creatures/creature';
import type { MadeCharacter } from '../player/character';
import { pays } from '../simulation/assassins';
import { canDispute, settleDispute, startDispute, type DisputeKind } from '../simulation/disputes';
import { politicsRoll } from '../simulation/gangElections';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { cashFor } from '../simulation/playerActions';
import { feel } from '../simulation/reasons';
import { scoreBetween } from '../simulation/relationships';
import { townStats } from '../simulation/townStats';
import type { WorldState } from '../simulation/world';
import { TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import {
  DEBATE_ENDS, DEBATE_OPENS, FIRST_RIDE, HEAVIES, HEAVIES_ARRIVE, HEAVIES_ASK, LAST_RIDE, NEXT_RIDE, OUTCOME_NOTICE, PROBLEMS, RIGHT_ANSWER, RIVAL_TAKES, WRONG_ANSWER,
  type Answer, type AnswerKind, type CampaignLine, type ProblemId,
} from './campaignLines';
import { POLICE_CHIEF } from './chapter9Lines';
import { rivalName, storyWords } from './colosseum';
import { COUNCIL_BUILDING } from './island';
import type { StagedScene } from './martaOpening';
import { levelAgainst } from './levelAgainst';
import { usualLimit } from './raceMoney';
import { CHAPTER_2_TOWN, CHAPTER_3_TOWN, RIVAL_ID, type Objective } from './rockBottom';
import { isDone, markDone, type StoryState } from './storyState';
import { canPlay, gangWith } from './subplots';

export const CAMPAIGN_RULES = {
  towns: 6,
  /** The share of a town's voters who go with whoever won it, in percent. */
  townPercent: 65,
  /** The share of the capital's voters who go with the winner of the debate, by how many answers were right. Under two right, the rival wins it. */
  debatePercent: [45, 30, 30, 45],
  /** What each kind of answer costs the player (or b pays them), in percent of the race's usual limit (raceMoney.ts). */
  costPercent: { pay: 80, 'buy-off': 40, side: 40 } as Partial<Record<AnswerKind, number>>,
  /** Whoever has less nerve than this gives in when they're leaned on. */
  timidBelow: 0.5,
  /** The most notorious anyone can be and still get away with owning up. */
  honestBelow: 30,
  /** How strong the rival's heavies are beside the player's best four, each time they turn up; and a town's gang. (Measured: a good team wins about 95% at 1.45, and past 1.65 a team without Legendaries nearly always loses.) */
  heavies: [1.45, 1.5, 1.55, 1.6, 1.65, 1.65],
  gang: 1.55,
  heavyTeam: ['ashlynx', 'hydroctopus', 'terragator', 'pterohawk', 'pyrowasp'],
  gangTeam: ['mastowolf', 'pyrowasp', 'cragwombat', 'stratojay'],
  /** How a and b feel about the player afterwards. */
  grateful: 25,
  cross: -20,
} as const;

/** How a town went: for the player, neither, for the rival after the player tried, or to the rival unopposed. */
export type TownOutcome = 'won' | 'split' | 'lost' | 'taken';
export const CAPITAL = COUNCIL_BUILDING?.townId ?? '';

const TOWNS_KEY = 'ch10-towns';
const NEXT_KEY = 'ch10-rival-next';
const DEBATE_KEY = 'ch10-debate';
const outcomeKey = (townId: string) => `ch10-town:${townId}`;
const problemKey = (townId: string) => `ch10-problem:${townId}`;
const castKey = (townId: string) => `ch10-cast:${townId}`;
const openedBeat = (townId: string) => `ch10-opened:${townId}`;
const heardBeat = (townId: string) => `ch10-heard:${townId}`;
const clearedBeat = (townId: string) => `ch10-cleared:${townId}`;
const HEAVIES_SCENE = 'ch10-heavies:';
const DEBATE_SCENE = 'ch10-debate-opens';

const note = (story: StoryState, key: string, value: string): StoryState => ({ ...story, choices: { ...story.choices, [key]: value } });
const without = (story: StoryState, key: string): StoryState => {
  const { [key]: _gone, ...choices } = story.choices;
  return { ...story, choices };
};

export const campaignTowns = (story: StoryState): string[] => (story.choices[TOWNS_KEY] ?? '').split(',').filter(Boolean);
export const outcomeOf = (story: StoryState, townId: string) => story.choices[outcomeKey(townId)] as TownOutcome | undefined;
export const townsLeft = (story: StoryState): string[] => campaignTowns(story).filter((t) => !outcomeOf(story, t));
/** Where the rival is off to next, or null once there's nowhere left. */
export const rivalNext = (story: StoryState): string | null => (townsLeft(story).includes(story.choices[NEXT_KEY] ?? '') ? story.choices[NEXT_KEY] : null);
export const debated = (story: StoryState): number | null => (story.choices[DEBATE_KEY] === undefined ? null : Number(story.choices[DEBATE_KEY]));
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

/** The race has begun: which six towns, what's wrong in each, and where the rival goes first. The same story if it's been done. */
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
  return towns.length > 0 ? note(next, NEXT_KEY, towns[0]) : next;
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

/** Whether the rival's heavies are in the way in this town. */
export const heaviesWait = (story: StoryState, townId: string): boolean => rivalNext(story) === townId && !isDone(story, clearedBeat(townId)) && !isDone(story, openedBeat(townId));

/** The next scene of the campaign, if the player is standing where it happens. */
export function nextCampaignScene(world: WorldState, story: StoryState, player: MadeCharacter, context: CampaignContext, heaviesMet: boolean): StagedScene | null {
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
  if (heaviesWait(story, townId)) {
    if (heaviesMet) return null;
    return { beatId: `${HEAVIES_SCENE}${townId}`, buildingId: place, actorIds: HEAVIES.map((h) => h.id), lines: HEAVIES_ARRIVE.map((l) => ({ speakerId: l.speaker === 'player' ? PLAYER_ID : HEAVIES[l.speaker].id, text: say(l.text, world, story, player, townId) })) };
  }
  const { opening, other, timid, bold } = PROBLEMS[problem];
  const clue = isTimid(world, cast.b) ? timid : bold;
  const lines: readonly CampaignLine[] = opened ? [...other, ...(clue ? [{ speaker: 'b' as const, text: clue }] : [])] : opening;
  const ids = { a: cast.a, b: cast.b, player: PLAYER_ID };
  return { beatId: (opened ? heardBeat : openedBeat)(townId), buildingId: place, actorIds: [opened ? cast.b : cast.a], lines: lines.map((l) => ({ speakerId: ids[l.speaker], text: say(l.text, world, story, player, townId, cast) })) };
}

const isTimid = (world: WorldState, id: string) => (world.people[id]?.traits.nerve ?? 1) < CAMPAIGN_RULES.timidBelow;

export const isCampaignScene = (scene: StagedScene): boolean => scene.beatId === DEBATE_SCENE || scene.beatId.startsWith(HEAVIES_SCENE) || scene.beatId.startsWith('ch10-opened:') || scene.beatId.startsWith('ch10-heard:');
export const isHeaviesScene = (scene: StagedScene): boolean => scene.beatId.startsWith(HEAVIES_SCENE);
export const isDebateScene = (scene: StagedScene): boolean => scene.beatId === DEBATE_SCENE;
export const isHeardScene = (scene: StagedScene): boolean => scene.beatId.startsWith('ch10-heard:');

const DISPUTES: Partial<Record<ProblemId, DisputeKind>> = { strike: 'strike', boycott: 'boycott' };

/** A scene has played. Hearing the first side fixes who's in it, and a strike or boycott really begins. (The heavies and the debate are done with when they're settled.) */
export function playedCampaignScene(world: WorldState, story: StoryState, scene: StagedScene): { world: WorldState; story: StoryState } {
  const townId = scene.beatId.slice(scene.beatId.indexOf(':') + 1);
  if (isHeaviesScene(scene) || isDebateScene(scene)) return { world, story };
  const found = townCast(world, story, townId);
  if (!found || isHeardScene(scene)) return { world, story: markDone(story, scene.beatId) };
  const { a, b, first, second, marketId } = found.cast;
  const kept = note(note(story, castKey(townId), [a, b, first, second, marketId ?? ''].join('|')), problemKey(townId), found.problem);
  const kind = DISPUTES[found.problem];
  return { world: kind && marketId ? startDispute(world, marketId, kind) : world, story: markDone(kept, scene.beatId) };
}

// --- the heavies ---

/** The rival's heavies: tougher every time they're met. */
export function heaviesTeam(story: StoryState, party: readonly Creature[]): Creature[] {
  const met = story.done.filter((d) => d.startsWith('ch10-cleared:')).length;
  const level = levelAgainst(party, CAMPAIGN_RULES.heavies[Math.min(met, CAMPAIGN_RULES.heavies.length - 1)]);
  return CAMPAIGN_RULES.heavyTeam.map((speciesId) => ({ speciesId, level, attack: level, health: level }));
}
export const heaviesMenu = (world: WorldState, story: StoryState, player: MadeCharacter, townId: string): Menu => ({
  line: say(HEAVIES_ASK, world, story, player, townId),
  choices: [{ id: `camp:heavies:${townId}`, label: 'Fight' }, { id: 'camp:later', label: 'Not yet' }],
});
/** The heavies have been beaten; or they've won, and the rival has the town. */
export const foughtHeavies = (world: WorldState, story: StoryState, townId: string, won: boolean): StoryState => (won ? markDone(story, clearedBeat(townId)) : settle(world, story, townId, 'lost').story);

// --- the decision ---

type Menu = { line: string; choices: { id: string; label: string }[] };

/** The town the player could decide on from where they are: they've heard both sides, and they're outside the second place. */
export function townToDecide(world: WorldState, story: StoryState, context: CampaignContext): string | null {
  const townId = context.townHere;
  if (!townId || !townsLeft(story).includes(townId) || !isDone(story, heardBeat(townId))) return null;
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
export function gangTeam(party: readonly Creature[]): Creature[] {
  const level = levelAgainst(party, CAMPAIGN_RULES.gang);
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

/** The player tells the town what they'd do. Null if they can't. */
export function decide(world: WorldState, story: StoryState, player: MadeCharacter, townId: string, kind: AnswerKind, wonFight = false): Decided | null {
  const found = townsLeft(story).includes(townId) && isDone(story, heardBeat(townId)) ? townCast(world, story, townId) : null;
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
  const outcome: Exclude<TownOutcome, 'taken'> = kind === 'side' ? 'lost' : kind === 'buy-off' || (kind === 'press' && !well) ? 'split' : well ? 'won' : 'lost';
  const line = say((well || !answer.bad ? answer.good : answer.bad).text, world, story, player, townId, cast);
  const speaker = world.people[(well || !answer.bad ? answer.good : answer.bad).speaker === 'a' ? cast.a : cast.b].name;
  const forA = kind === 'side' || kind === 'judge-b' ? CAMPAIGN_RULES.cross : outcome === 'won' ? CAMPAIGN_RULES.grateful : 0;
  const forB = kind === 'side' || kind === 'judge-b' ? CAMPAIGN_RULES.grateful : kind === 'press' || kind === 'fight' || kind === 'judge-a' ? CAMPAIGN_RULES.cross : 0;
  next = feel(next, [{ b: cast.a, delta: forA }, { b: cast.b, delta: forB }].filter((c) => c.delta !== 0).map((c) => ({ ...c, a: PLAYER_ID, what: c.delta > 0 ? 'helped' : 'crossed', by: PLAYER_ID })));
  if (DISPUTES[problem] && cast.marketId) {
    if (outcome === 'won') next = settleDispute(next, cast.marketId, 'gave-in');
    else if (kind === 'side') next = settleDispute(next, cast.marketId, 'held-out');
  }
  const done = settle(next, story, townId, outcome);
  const own = say(OUTCOME_NOTICE[outcome], next, story, player, townId, cast, { votes: votesIn(next, townId) });
  const taken = done.taken ? [say(RIVAL_TAKES[campaignTowns(story).indexOf(done.taken) % RIVAL_TAKES.length], next, story, player, done.taken)] : [];
  return { world: next, story: done.story, speaker, line, notices: [own, ...taken] };
}

/** A town is decided, and the rival takes the one they were off to, unless this was it. */
export function settle(world: WorldState, story: StoryState, townId: string, outcome: TownOutcome): { story: StoryState; taken: string | null } {
  const target = rivalNext(story);
  let next = note(story, outcomeKey(townId), outcome);
  const taken = target && target !== townId ? target : null;
  if (taken) next = note(next, outcomeKey(taken), 'taken');
  // They go for the biggest town left.
  const left = townsLeft(next).sort((x, y) => votersIn(world, y).length - votersIn(world, x).length || (x < y ? -1 : 1));
  return { story: left.length > 0 ? note(next, NEXT_KEY, left[0]) : without(next, NEXT_KEY), taken };
}

/** A town whose people have all gone can't be won: it's in two minds for good. (So nothing ever gets stuck.) */
export function skipEmptyTowns(world: WorldState, story: StoryState): StoryState {
  const empty = townsLeft(story).filter((t) => !townCast(world, story, t));
  return empty.reduce((s, t) => {
    const next = note(s, outcomeKey(t), 'split');
    const [left] = townsLeft(next);
    return rivalNext(next) ? next : left ? note(next, NEXT_KEY, left) : without(next, NEXT_KEY);
  }, story);
}

// --- Tuppence's van ---

/** A town whose problem the player has heard half of (or all), and not settled. */
export const townUnderWay = (story: StoryState): string | null => townsLeft(story).find((t) => isDone(story, openedBeat(t))) ?? null;

/** Where the van can go, and what Tuppence says (`before`: something longer to say first). Null once the campaign is over. */
export function rideMenu(world: WorldState, story: StoryState, player: MadeCharacter): (Menu & { before?: string }) | null {
  const left = townsLeft(story);
  if (isDebateDue(story)) return { line: say(LAST_RIDE, world, story, player, CAPITAL), choices: [{ id: `camp:ride:${CAPITAL}`, label: 'To the debate' }, { id: 'camp:later', label: 'Not yet' }] };
  if (left.length === 0) return null;
  const next = rivalNext(story);
  const fresh = left.length === campaignTowns(story).length;
  return {
    ...(fresh ? { before: say(FIRST_RIDE, world, story, player, next ?? left[0]) } : {}),
    line: say(NEXT_RIDE, world, story, player, next ?? left[0]),
    choices: [
      ...left.map((t) => {
        const problem = PROBLEMS[townCast(world, story, t)?.problem ?? 'smear'].title;
        return { id: `camp:ride:${t}`, label: `${TOWNS[t].name}: ${problem}, ${votesIn(world, t)} votes${t === next ? ` (${rivalName(story)} is on the way)` : ''}` };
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

// --- the debate ---

export interface Question {
  ask: string;
  options: string[];
  right: number;
}

/** Three questions about the real county, the same all day: every answer is on the town screen (T). */
export function debateQuestions(world: WorldState, story: StoryState): Question[] {
  const roll = politicsRoll('debate', world.day, 'questions');
  const pick = <T,>(all: readonly T[]): T => all[Math.min(all.length - 1, Math.floor(roll() * all.length))];
  const shuffled = <T,>(all: readonly T[]): T[] => {
    const left = [...all];
    return all.map(() => left.splice(Math.min(left.length - 1, Math.floor(roll() * left.length)), 1)[0]);
  };
  const towns = campaignTowns(story).filter((t) => TOWNS[t]);
  const stats = Object.fromEntries(towns.map((t) => [t, townStats(world, t)]));
  const name = (t: string) => TOWNS[t].name;
  const asked = (ask: string, right: string, wrong: readonly string[]): Question => {
    const options = shuffled([right, ...wrong]);
    return { ask, options, right: options.indexOf(right) };
  };
  /** A number, and two that are plainly not it. */
  const howMany = (ask: string, n: number): Question => {
    const near = [Math.round(n * 0.55), Math.round(n * 1.6), Math.round(n * 2.2)].map((x, i) => (x === n ? n + i + 1 : x));
    return asked(ask, String(n), shuffled([...new Set(near)].filter((x) => x !== n)).slice(0, 2).map(String));
  };
  /** Which of three towns has the most of something: only asked where there's a clear winner. */
  const whichTown = (ask: string, of: (t: string) => number): Question | null => {
    const three = shuffled(towns).slice(0, 3).sort((x, y) => of(y) - of(x));
    return three.length === 3 && of(three[0]) > of(three[1]) ? asked(ask, name(three[0]), three.slice(1).map(name)) : null;
  };
  const [one, two] = shuffled(towns);
  const first = howMany(`How many people live in ${name(one)}?`, stats[one].population);
  const second = whichTown('Which of these towns has the most gang members?', (t) => stats[t].gangMembers) ?? whichTown('Which of these towns has the most people?', (t) => stats[t].population) ?? howMany(`How many people live in ${name(two)}?`, stats[two].population);
  const last = pick([0, 1]) === 0 ? null : whichTown('Which of these towns has the most businesses?', (t) => stats[t].businesses);
  return [first, second, last ?? howMany(`How many businesses are there in ${name(two)}?`, stats[two].businesses)];
}

/** One of the three questions. `note`: what came of the last. */
export function debateMenu(world: WorldState, story: StoryState, index: number, right: number, said = ''): Menu {
  const question = debateQuestions(world, story)[index];
  return { line: `${said ? `${said} ` : ''}Question ${index + 1}: ${question.ask}`, choices: question.options.map((o, i) => ({ id: `camp:debate:${index}:${right}:${i}`, label: o })) };
}

/** The player's answer to one question: what the Chief says, and how many they've got right so far. */
export function answerDebate(world: WorldState, story: StoryState, player: MadeCharacter, index: number, right: number, option: number): { right: number; said: string } {
  const question = debateQuestions(world, story)[index];
  const ok = option === question.right;
  return { right: right + (ok ? 1 : 0), said: say((ok ? RIGHT_ANSWER : WRONG_ANSWER)[index], world, story, player, CAPITAL, undefined, { answer: question.options[question.right] }) };
}

export function endDebate(world: WorldState, story: StoryState, player: MadeCharacter, right: number): { story: StoryState; line: string } {
  const votes = votesIn(world, CAPITAL, CAMPAIGN_RULES.debatePercent[right]);
  return { story: note(story, DEBATE_KEY, String(right)), line: say(DEBATE_ENDS[right >= 2 ? 'won' : 'lost'], world, story, player, CAPITAL, undefined, { right, votes }) };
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
  give(CAPITAL, CAMPAIGN_RULES.debatePercent[right], right >= 2 ? PLAYER_ID : RIVAL_ID);
  return told;
}

/** Where the campaign points the player, or null when there's nothing left of it. */
export function campaignObjective(world: WorldState, story: StoryState): Objective | null {
  if (campaignTowns(story).length === 0) return null;
  if (isDebateDue(story)) return { text: `Goal: debate ${rivalName(story)} outside the Presidential building. They'll ask about the towns, so press T and read up.`, targets: COUNCIL_BUILDING ? [{ buildingId: COUNCIL_BUILDING.id }] : [] };
  const left = townsLeft(story);
  if (left.length === 0) return null;
  const under = townUnderWay(story);
  if (under && townCast(world, story, under)) {
    const { cast, problem } = townCast(world, story, under)!;
    const heard = isDone(story, heardBeat(under));
    return { text: heard ? `Goal: decide what to tell ${TOWNS[under].name} about ${PROBLEMS[problem].title}.` : `Goal: hear ${world.people[cast.b].name}'s side of it in ${TOWNS[under].name}.`, targets: [{ buildingId: cast.second }] };
  }
  const all = campaignTowns(story).map((t) => outcomeOf(story, t));
  const mine = all.filter((o) => o === 'won').length;
  const theirs = all.filter((o) => o === 'lost' || o === 'taken').length;
  const next = rivalNext(story);
  return {
    text: `Goal: win over the towns (you ${mine}, ${rivalName(story)} ${theirs}, ${left.length} to go).${next ? ` ${rivalName(story)} takes ${TOWNS[next].name} next, unless you get there first.` : ''}`,
    targets: left.flatMap((t) => {
      const to = rideTo(world, story, t);
      return to ? [{ buildingId: to }] : [];
    }),
  };
}
