/**
 * W-shaped subplots (the user's design, 2026-12-24): a small story in five short beats that starts high, falls, rises,
 * falls to its lowest and finishes high, in at least two different kinds of place. Each beat is a subplot scene like any
 * other (subplots.ts), and turns up the same way, wherever the player is when a place for it is near.
 *
 * The parts are played by real people in the world, who keep them from beat to beat. What the player does changes the
 * lines, the rewards and the ending, but every way through a beat leads to the same next one, so a story stays small
 * enough to write. The player can drop out at any beat by leaving it alone: the story ends there without them.
 */

import type { Creature } from '../creatures/creature';
import type { WorldState } from '../simulation/world';
import type { Fact } from './facts';
import type { StoryState } from './storyState';
import { rememberSubplot, type Cast, type Casting, type Ending, type Subplot } from './subplots';

export const TALE_RULES = {
  /** Playing time between one beat and the next turning up. */
  gapMs: 45_000,
  /** A story the player hasn't been back to for this many days is over. */
  forgottenAfterDays: 12,
} as const;

export interface WStory {
  id: string;
  /** The part the story is about. If something happens to them, it's over; anyone else can be replaced. */
  lead: string;
  roles: Readonly<Record<string, Casting>>;
  /** It only turns up while this is so, and then ahead of the others. */
  needs?: Fact;
  /** Start high, fall, rise, lowest, finish high. */
  beats: readonly [Subplot, Subplot, Subplot, Subplot, Subplot];
}

/** A W-shaped story under way, as it's saved. */
export interface TaleState {
  id: string;
  /** The beat to come, from 1 (the first has been played) to 4. */
  beat: number;
  cast: Record<string, string>;
  /** The creature in it, the same one all the way through. */
  creature: { speciesId: string; level: number; attack: number } | null;
  /** How each beat so far ended. */
  path: string[];
  /** The day of the last beat. */
  day: number;
}

/** The story after one of a W's beats: on to the next, or over (it was the last, the player left them to it, or it ended early). */
export function afterBeat(story: StoryState, tale: WStory, beat: number, ending: Ending, cast: Cast, creature: Creature | null, day: number): StoryState {
  const { tale: before, ...rest } = story;
  const last = beat >= tale.beats.length - 1;
  if (last || ending.over || ending === tale.beats[beat].ignored) return rememberSubplot(rest, tale.id, day, ending.id);
  return {
    ...rest,
    tale: {
      id: tale.id,
      beat: beat + 1,
      cast: { ...cast },
      creature: creature && { speciesId: creature.speciesId, level: creature.level, attack: creature.attack },
      path: [...(beat > 0 ? (before?.path ?? []) : []), ending.id],
      day,
    },
  };
}

/** The beat a story has got to: the one it was on, or a later one if events have overtaken it (a strike that's over, say). */
export function beatNow(tale: WStory, beat: number, facts: readonly string[]): number {
  let now = beat;
  while (now < tale.beats.length - 1 && tale.beats[now].skipIf && facts.includes(tale.beats[now].skipIf!)) now++;
  return now;
}

/** The story without a tale that can't go on: its lead has died, it's no longer in the game, or it was left too long. */
export function dropStaleTale(story: StoryState, tales: readonly WStory[], world: WorldState): StoryState {
  const { tale, ...rest } = story;
  if (!tale) return story;
  const def = tales.find((t) => t.id === tale.id);
  if (def && world.people[tale.cast[def.lead]] && world.day - tale.day <= TALE_RULES.forgottenAfterDays) return story;
  return rememberSubplot(rest, tale.id, world.day, 'dropped');
}

/** Reads a story under way from a save. Throws on anything malformed. */
export function parseTale(raw: unknown): TaleState {
  const bad = (what: string) => new Error(`story.tale.${what} is malformed`);
  if (typeof raw !== 'object' || raw === null) throw new Error('story.tale is not an object');
  const { id, beat, cast, creature, path, day } = raw as Record<string, unknown>;
  if (typeof id !== 'string') throw bad('id');
  if (!Number.isInteger(beat) || (beat as number) < 1 || (beat as number) > 4) throw bad('beat');
  if (typeof cast !== 'object' || cast === null || !Object.values(cast).every((v) => typeof v === 'string')) throw bad('cast');
  if (!Array.isArray(path) || !path.every((p) => typeof p === 'string')) throw bad('path');
  if (!Number.isInteger(day)) throw bad('day');
  let kept: TaleState['creature'] = null;
  if (creature !== null) {
    const { speciesId, level, attack } = (creature ?? {}) as Record<string, unknown>;
    if (typeof speciesId !== 'string' || !Number.isInteger(level) || typeof attack !== 'number') throw bad('creature');
    kept = { speciesId, level: level as number, attack };
  }
  return { id, beat: beat as number, cast: { ...(cast as Record<string, string>) }, creature: kept, path: [...path], day: day as number };
}
