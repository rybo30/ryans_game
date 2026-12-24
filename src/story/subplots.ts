/**
 * Subplots (the user's design, 2026-12-24): small pre-written stories that turn up on the map as the player walks about,
 * wherever the player's situation fits one. The player can step in or walk on by. Nothing pauses, and a subplot left
 * alone finishes without them.
 *
 * This file is the rules: when a subplot fits, which comes next, and what stepping in does to the world. The stories
 * themselves are in subplotDeck.ts, and scenes/SubplotStage.ts acts them out. Like the main story, subplots sit on top
 * of the simulation: they act on it only as any person could, and never make or lose a coin.
 */

import { withItem, type ItemId } from '../creatures/items';
import type { Creature } from '../creatures/creature';
import { savingsOf } from '../simulation/bankSimulation';
import { addNotoriety, isJailed } from '../simulation/justiceSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { intoPocket } from '../simulation/playerActions';
import { changePair } from '../simulation/relationships';
import type { WorldState } from '../simulation/world';
import type { CharacterAppearance } from '../world/appearance';
import type { StoryState } from './storyState';

export const SUBPLOT_RULES = {
  /** Playing time before the first subplot after the game is loaded, and between one ending and the next starting. */
  firstAfterMs: 45_000,
  gapMs: 90_000,
  /** The same subplot doesn't come round again for this many days. */
  repeatAfterDays: 4,
  /** How far, in steps, the player would have to walk to reach one: near enough to come across, not so near it pops up. */
  mostSteps: 30,
  /** None starts this near, in tiles, to where the main story wants the player. */
  clearOfGoalTiles: 10,
} as const;

/** Where a subplot happens: outside a tavern somebody runs (or a shop, in a town without one), in a town's street, or out in a reserve. */
export type Setting = 'tavern' | 'street' | 'reserve';

/** Someone in a subplot. The tavern's owner is a real person in the world; the rest exist only for the subplot. */
export type CastMember =
  | { key: string; kind: 'person'; name: string; occupation: string; appearance: CharacterAppearance; at: { x: number; y: number } }
  | { key: 'owner'; kind: 'owner'; at: { x: number; y: number } }
  | { key: 'wild'; kind: 'creature'; at: { x: number; y: number } };

export interface SubplotLine {
  /** Who says it, by their key in the cast. */
  who: string;
  text: string;
  /** A punch lands on someone as it's said. */
  punches?: string;
}

/** What an ending does to the world. */
export interface Effects {
  /** How much more (or less) the tavern's owner likes the player. */
  ownerLikes?: number;
  /** Coins the owner hands over, out of their own savings (as many as they have). */
  ownerPays?: number;
  notoriety?: number;
  items?: Partial<Record<ItemId, number>>;
}

export type Exit = 'walk' | 'limp' | 'run' | 'vanish';

export interface Ending {
  /** Remembered in the save. */
  id: string;
  lines: readonly SubplotLine[];
  effects?: Effects;
  /** How each of the cast leaves; anyone not named walks off. (The owner goes back to their day.) */
  exits?: Readonly<Record<string, Exit>>;
  notice?: string;
}

export interface Fight {
  /** Who the player is fighting, as the battle names them. Missing for a wild creature. */
  against?: string;
  /** The creatures they send out, as a share of the player's best creature's level. Missing: the wild creature in the cast. */
  foes?: readonly { speciesId: string; levelShare: number }[];
  /** Whether the wild creature can be won over. */
  canCatch?: boolean;
  won: Ending;
  lost: Ending;
  /** The wild creature joined the player. */
  caught?: Ending;
}

export type Step = { ending: Ending } | { fight: Fight };

export interface Option {
  id: string;
  label: string;
  /** Offered only to a player with a creature that can fight. */
  needsFighter?: boolean;
  /** What comes of it. `luck` is a number from 0 up to 1. */
  then: (luck: number) => Step;
}

export interface Subplot {
  id: string;
  setting: Setting;
  cast: readonly CastMember[];
  /** What the player overhears, a line at a time, until they step in. */
  lines: readonly SubplotLine[];
  /** The question when they do. */
  ask: string;
  options: readonly Option[];
  /** How it ends if the player never steps in. */
  ignored: Ending;
  /** What everyone caught in a blast from the player's creature says. */
  blasted: Readonly<Record<string, string>>;
}

/** What the game remembers of a subplot: how often it's been seen, when last, and how it ended. */
export interface SubplotMemory {
  times: number;
  day: number;
  ending: string;
}

/** The story with a subplot's ending remembered. */
export function rememberSubplot(story: StoryState, id: string, day: number, ending: string): StoryState {
  const times = (story.subplots?.[id]?.times ?? 0) + 1;
  return { ...story, subplots: { ...story.subplots, [id]: { times, day, ending } } };
}

/**
 * The next subplot to put on, out of the ones that fit where the player is: one seen least often, so none comes back
 * until the rest have had a turn, and never one seen in the last few days. Null if none will do.
 */
export function pickSubplot(fitting: readonly Subplot[], story: StoryState, day: number, luck: number): Subplot | null {
  const seen = (s: Subplot) => story.subplots?.[s.id];
  const ready = fitting.filter((s) => {
    const memory = seen(s);
    return !memory || day - memory.day >= SUBPLOT_RULES.repeatAfterDays;
  });
  if (ready.length === 0) return null;
  const fewest = Math.min(...ready.map((s) => seen(s)?.times ?? 0));
  const next = ready.filter((s) => (seen(s)?.times ?? 0) === fewest);
  return next[Math.min(next.length - 1, Math.floor(luck * next.length))];
}

/**
 * The places in a town that a drunk could be thrown out of: open, and run by someone who's about and isn't the player.
 * Its taverns; or, where nobody has opened one (most towns, for the first few months), its corner shops.
 */
export function tavernsIn(world: WorldState, townId: string): { marketId: string; buildingId: string; ownerId: string }[] {
  const open = Object.values(world.markets)
    .filter((m) => !m.wrecked && m.ownerId !== PLAYER_ID && townOfBuilding(m.buildingId) === townId)
    .filter((m) => world.people[m.ownerId] && !isJailed(world.people[m.ownerId]));
  const taverns = open.filter((m) => m.kind === 'tavern');
  return (taverns.length > 0 ? taverns : open.filter((m) => m.kind === 'shop'))
    .map((m) => ({ marketId: m.id, buildingId: m.buildingId, ownerId: m.ownerId }))
    .sort((a, b) => (a.marketId < b.marketId ? -1 : 1));
}

/** The creatures someone in a subplot sends out: a match for the player's best, at whatever level that is. */
export function foesFor(foes: NonNullable<Fight['foes']>, party: readonly Creature[]): Creature[] {
  const best = Math.max(1, ...party.map((c) => c.level));
  return foes.map(({ speciesId, levelShare }) => {
    const level = Math.max(2, Math.round(best * levelShare));
    return { speciesId, level, attack: level, health: level };
  });
}

/** The world after an ending. The owner pays only what they have, so no money is made or lost. */
export function applyEffects(world: WorldState, effects: Effects, ownerId: string | null): { world: WorldState; paid: number } {
  let next = world;
  let paid = 0;
  if (ownerId && next.people[ownerId]) {
    if (effects.ownerPays) {
      paid = Math.max(0, Math.min(effects.ownerPays, Math.floor(savingsOf(next, ownerId))));
      if (paid > 0) {
        next = intoPocket(next, paid, ownerId);
        const owner = next.people[ownerId];
        const player = next.people[PLAYER_ID];
        next = { ...next, people: { ...next.people, [ownerId]: { ...owner, bank: owner.bank - paid }, [PLAYER_ID]: { ...player, bank: player.bank + paid } } };
      }
    }
    if (effects.ownerLikes) next = { ...next, relationships: changePair(next.relationships ?? {}, ownerId, PLAYER_ID, effects.ownerLikes) };
  }
  let player = next.people[PLAYER_ID];
  if (effects.notoriety) player = addNotoriety(player, effects.notoriety);
  for (const [item, count] of Object.entries(effects.items ?? {})) player = { ...player, items: withItem(player.items, item as ItemId, count) };
  if (player !== next.people[PLAYER_ID]) next = { ...next, people: { ...next.people, [PLAYER_ID]: player } };
  return { world: next, paid };
}

/** Reads the subplots' part of a saved story. Throws on anything malformed. */
export function parseSubplots(raw: unknown): Record<string, SubplotMemory> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('story.subplots is not an object');
  const subplots: Record<string, SubplotMemory> = {};
  for (const [id, value] of Object.entries(raw)) {
    const { times, day, ending } = (value ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(times) || !Number.isInteger(day) || typeof ending !== 'string') throw new Error(`story.subplots.${id} is malformed`);
    subplots[id] = { times: times as number, day: day as number, ending };
  }
  return subplots;
}
