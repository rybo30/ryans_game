/**
 * What each town remembers (the user, 2026-12-25: "let the world leave
 * clues"). The world's event log holds under a day of news once 25 towns
 * are busy, so every night each town's few most interesting events are
 * kept as short stories, for a few days. The local paper (npc/newspaper.ts),
 * gossip (npc/gossip.ts) and traces in the street (npc/traces.ts) are all
 * made from them. Nothing in the simulation reads them: they change nothing.
 */

import { STORY_RULES } from '../config/economy';
import { buildingById, TOWNS, WORLD_LAYOUT } from '../world/worldMap';
import { businessWord } from './farmSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import type { WorldEvent, WorldState } from './world';

/** Every kind of story, the biggest first. */
export const STORY_KINDS = [
  'uprising',
  'boss-killed',
  'assassinated',
  'hit-failed',
  'war-declared',
  'war-won',
  'council-elected',
  'war-night',
  'coup',
  'wrecked',
  'guard-won',
  'guard-lost',
  'player-threat',
  'arrested',
  'nothing-found',
  'robbed',
  'closed',
  'gang-formed',
  'looked-away',
  'busted',
  'opened',
  'sold',
  'home-lost',
  'finished',
  'joke-goods',
  'passed-away',
  'born',
] as const;
export type StoryKind = (typeof STORY_KINDS)[number];

/** Something that happened in a town, in as few words as will do (it's saved). */
export interface TownStory {
  day: number;
  townId: string;
  kind: StoryKind;
  /** Where it happened, if it was at a building. */
  buildingId?: string;
  /** What the place is: "shop", "café". */
  place?: string;
  /** Whom it happened to, and their name then (they may be gone by the time it's told). */
  who?: string;
  name?: string;
  /** The gang behind it, or whoever else it took. */
  by?: string;
  /** The creature in it. */
  speciesId?: string;
}

export const storiesOf = (world: Pick<WorldState, 'stories'>, townId?: string): readonly TownStory[] =>
  (world.stories ?? []).filter((s) => townId === undefined || s.townId === townId);

/** What an event is as a town's story, or null if it isn't worth telling. `before` is the world as the day began: some people in the news are gone after it. */
export function storyFrom(event: WorldEvent, before: WorldState, after: WorldState): TownStory | null {
  const market = event.marketId ? (before.markets[event.marketId] ?? after.markets[event.marketId]) : undefined;
  const person = (id: string | null | undefined) => (id ? (after.people[id] ?? before.people[id]) : undefined);
  const make = (kind: StoryKind, extra: Partial<TownStory> = {}): TownStory | null => {
    const at = extra.buildingId ?? market?.buildingId;
    // (A new street isn't a building.)
    const buildingId = at && isBuilding(at) ? at : undefined;
    const who = extra.who ?? event.ownerId ?? undefined;
    const townId = extra.townId ?? (buildingId ? townOfBuilding(buildingId) : person(who)?.townId);
    if (!townId || !TOWNS[townId]) return null;
    const name = person(who)?.name;
    return {
      day: event.day,
      townId,
      kind,
      ...(buildingId ? { buildingId } : {}),
      ...(event.marketId && market ? { place: businessWord(event.marketId) } : {}),
      ...(who ? { who } : {}),
      ...(name ? { name } : {}),
      ...(extra.by ? { by: extra.by } : {}),
      ...(extra.speciesId ? { speciesId: extra.speciesId } : {}),
    };
  };
  switch (event.type) {
    case 'killed': {
      const dead = before.people[event.ownerId];
      const buildingId = dead?.homeId ?? Object.values(before.markets).find((m) => m.ownerId === event.ownerId)?.buildingId;
      return make('boss-killed', { by: event.gangName, ...(dead ? { townId: dead.townId } : {}), ...(buildingId && dead && townOfBuilding(buildingId) === dead.townId ? { buildingId } : {}) });
    }
    case 'gang-war':
      if (event.act === 'declared') return make('war-declared', { townId: event.townId, by: event.attackerName });
      if (event.act === 'won') return make('war-won', { townId: event.townId, by: event.side === 'attack' ? event.attackerName : event.defenderName });
      if (event.act === 'night') return make('war-night', { townId: event.townId, by: event.side === 'attack' ? event.attackerName : event.defenderName, ...(event.wrecked?.length ? { buildingId: before.markets[event.wrecked[0]]?.buildingId } : {}) });
      return null;
    case 'assassination':
      if (event.outcome === 'killed') return make('assassinated', { by: after.people[event.hirerId]?.name ?? before.people[event.hirerId]?.name, ...(event.townId ? { townId: event.townId } : {}), ...(event.buildingId && townOfBuilding(event.buildingId) === event.townId ? { buildingId: event.buildingId } : {}) });
      return event.outcome === 'robbed' ? null : make('hit-failed', { by: person(event.assassinId)?.name });
    case 'uprising':
      return event.act === 'signed' || event.act === 'lost' ? make('uprising') : null;
    case 'gang-coup':
      return make('coup', { by: event.gangName });
    case 'council-election':
      return event.mayor ? make('council-elected', { townId: event.townId, who: event.mayor }) : null;
    case 'protection':
      return event.punishment === 'wrecked' ? make('wrecked', { by: event.gangName }) : event.punishment ? make('robbed', { by: event.gangName }) : null;
    case 'guard-fight':
      if (event.winner === 'no-beast' || event.inPerson) return event.inPerson ? make('guard-won', { by: event.gangName, speciesId: event.guard.speciesId }) : null;
      return make(event.winner === 'guard' ? 'guard-won' : 'guard-lost', { by: event.gangName, speciesId: event.guard.speciesId });
    case 'threat':
      return event.byId === PLAYER_ID && !event.seenOffBy ? make('player-threat') : null;
    case 'investigation':
      return event.arrestedId ? make('arrested', { by: event.gangName }) : make('nothing-found', { by: event.officerName });
    case 'police-visit':
      return event.lookedAway ? make('looked-away', { by: event.officerName }) : null;
    case 'shop-closed':
      return make('closed', event.buildingId ? { buildingId: event.buildingId } : {});
    case 'shop-opened':
      return make('opened');
    case 'business-bought':
      return make('sold', { by: person(event.buyerId)?.name });
    case 'gang-formed':
      return make('gang-formed', { by: event.gangName });
    case 'smuggling':
      return event.outcome === 'busted' ? make('busted', { townId: event.townId }) : null;
    case 'home-lost':
      return make('home-lost', { townId: event.townId, buildingId: event.buildingId });
    case 'building-finished':
      return !isBuilding(event.buildingId) ? null : make('finished', { townId: event.townId, buildingId: event.buildingId });
    case 'joke-goods':
      // (Somebody's always selling them: only worth a mention now and then.)
      if (pickNumber(event.gangId, event.day) % STORY_RULES.jokeGoodsOneIn !== 0) return null;
      return make('joke-goods', { by: event.gangName, ...(event.ownerId ? {} : { townId: before.gangs[event.gangId] ? before.people[before.gangs[event.gangId].memberIds[0]]?.townId : undefined }) });
    case 'passed-away':
      return make('passed-away', { townId: event.townId, ...(before.people[event.ownerId]?.homeId ? { buildingId: before.people[event.ownerId].homeId! } : {}) });
    case 'born':
      return make('born', { townId: event.townId });
    default:
      return null;
  }
}

/** Whether this is a building still standing on the map. */
export function isBuilding(id: string): boolean {
  try {
    return buildingById(id) !== undefined;
  } catch {
    return false;
  }
}

const isPlayers = (s: TownStory) => s.who === PLAYER_ID;
const rank = (s: TownStory) => STORY_KINDS.indexOf(s.kind) - (isPlayers(s) ? 100 : 0);

/** The world with the day's best stories kept for each town (one of each kind, the player's own first), and old ones forgotten. `dawn` is the world as the day began, holding whatever the player did that day. */
export function keepStories(dawn: WorldState, ended: WorldState, events: readonly WorldEvent[]): WorldState {
  const today = dawn.day;
  const byTown = new Map<string, TownStory[]>();
  for (const event of [...dawn.events.filter((e) => e.day === today), ...events]) {
    const story = storyFrom(event, dawn, ended);
    if (story) byTown.set(story.townId, [...(byTown.get(story.townId) ?? []), story]);
  }
  const best = [...byTown.keys()].sort().flatMap((town) => {
    const kinds = new Set<StoryKind>();
    return byTown
      .get(town)!
      .sort((a, b) => rank(a) - rank(b))
      .filter((s) => (kinds.has(s.kind) ? false : (kinds.add(s.kind), true)))
      .slice(0, STORY_RULES.perTownADay);
  });
  const kept = (ended.stories ?? []).filter((s) => s.day > today - STORY_RULES.keptDays && s.day !== today);
  const stories = [...kept, ...best];
  const { stories: _old, ...rest } = ended;
  return stories.length > 0 ? { ...rest, stories } : rest;
}

/** Whereabouts in its town a building is, as someone there would say it: "on the north side". */
export function whereabouts(buildingId: string): string {
  if (!isBuilding(buildingId)) return 'in town';
  const door = buildingById(buildingId).door;
  const box = townBox(townOfBuilding(buildingId));
  if (!box) return 'round the corner';
  const dx = (door.x - box.x) / box.width - 0.5;
  const dy = (door.y - box.y) / box.height - 0.5;
  if (Math.abs(dx) < 0.17 && Math.abs(dy) < 0.17) return 'in the middle of town';
  return Math.abs(dx) > Math.abs(dy) ? `on the ${dx < 0 ? 'west' : 'east'} side` : `on the ${dy < 0 ? 'north' : 'south'} side`;
}

function townBox(townId: string): { x: number; y: number; width: number; height: number } | null {
  const piece = WORLD_LAYOUT.find((p) => p.id === townId);
  return piece ? { x: piece.at.x, y: piece.at.y, width: piece.rows[0]?.length ?? 1, height: piece.rows.length } : null;
}

/** The same whole number for the same words, for picking between ways of saying things without any luck involved. */
export function pickNumber(...words: (string | number)[]): number {
  let h = 2166136261;
  for (const c of words.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}
export const pickOne = <T>(items: readonly T[], ...words: (string | number)[]): T => items[pickNumber(...words) % items.length];
