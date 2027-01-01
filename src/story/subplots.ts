/**
 * Subplots (the user's design, 2026-12-24): small pre-written stories that turn up on the map as the player walks about,
 * wherever the player's situation fits one. The player can step in or walk on by. Nothing pauses, and a subplot left
 * alone finishes without them.
 *
 * This file is the rules: when a subplot fits, which comes next, and what stepping in does to the world. The stories
 * themselves are in subplotDeck.ts, and scenes/SubplotStage.ts acts them out. Like the main story, subplots sit on top
 * of the simulation: they act on it only as any person could, and never make or lose a coin.
 */

import { MONEY } from '../config/economy';
import { withItem, type ItemId } from '../creatures/items';
import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { savingsOf } from '../simulation/bankSimulation';
import { addNotoriety, isJailed } from '../simulation/justiceSimulation';
import { canDispute, settleDispute, startDispute, type DisputeKind, type DisputeOutcome } from '../simulation/disputes';
import type { BusinessKind } from '../simulation/foodMarketSimulation';
import { PLAYER_ID, STORY_CHARACTERS, townOfBuilding, type Role } from '../simulation/people';
import { canBeKilled, killed } from '../simulation/assassins';
import { intoPocket } from '../simulation/playerActions';
import { otherSide, sideOf, warOfGang, warsOf, type WarSide } from '../simulation/gangWars';
import { feel, type Feeling } from '../simulation/reasons';
import type { WorldState } from '../simulation/world';
import type { Fact } from './facts';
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

/**
 * Where a subplot happens: in a town's street, out in a reserve, or outside a business of some kind that somebody runs.
 * (Where a town has no tavern, one of its shops stands in.)
 */
export type Setting = 'street' | 'reserve' | BusinessKind;

/**
 * A sort of person who could play a part: someone of a role; the owner of a kind of business ('owner:barber'); someone
 * who works for whoever plays another part ('worksFor:boss'); another of their gang ('gangOf:a'); or a member of a
 * different gang ('rivalOf:a'), one theirs is at war with if there is one; a member of one side of the war in this town
 * ('warSide:attack'); or someone employed by a kind of business in this town ('staffOf:builder'), or by the player's own, wherever it is.
 */
export type Sort = Role | `owner:${BusinessKind}` | `worksFor:${string}` | `gangOf:${string}` | `rivalOf:${string}` | `warSide:${WarSide}` | `staffOf:${BusinessKind}`;

/**
 * Who can play a part: the first of these sorts of people there's anyone of (in the town first, then anywhere). Parts
 * are played by real people in the world, never made up for it (the user, 2026-12-24).
 */
export type Casting = readonly Sort[];

/**
 * Someone in a subplot. 'real' is a real person, cast by the subplot's `roles`; 'owner' is the real person who runs the
 * business it happens outside (in a later beat of a story, it happens outside theirs).
 */
export type CastMember =
  | { key: string; kind: 'real' | 'owner'; at: { x: number; y: number } }
  | { key: 'wild'; kind: 'creature'; at: { x: number; y: number } };

/** The real people in a subplot: their ids, by the part they play. */
export type Cast = Readonly<Record<string, string>>;

/** Something only said (or offered) if the story came this way: after a beat that ended so, or if none did. */
export interface Conditional {
  if?: string;
  unless?: string;
}

/** Those that suit how the story has gone (`path`: how each beat so far ended). */
export function suiting<T extends Conditional>(all: readonly T[], path: readonly string[]): T[] {
  return all.filter((x) => (!x.if || path.includes(x.if)) && !(x.unless && path.includes(x.unless)));
}

export interface SubplotLine extends Conditional {
  /** Who says it, by their key in the cast. */
  who: string;
  /** What they say; or, given several, any one of them that hasn't been said yet in the scene. */
  text: string | readonly string[];
  /** A punch lands on someone as it's said. */
  punches?: string;
}

/** What an ending does to the world. */
export interface Effects {
  /** How feelings change between two of the cast, by part ('player' for the player). */
  feelings?: readonly (readonly [string, string, number])[];
  /** Coins that change hands, out of the payer's own savings (as many as they have). */
  pays?: readonly { from: string; to: string; coins: number }[];
  /** The staff walk out, or the customers stay away, at the business of the part called `owner` (see simulation/disputes.ts). */
  dispute?: DisputeKind;
  /** The owner gives in, or wins, there and then. */
  settles?: DisputeOutcome;
  /** Who the creature in it belongs to from now on (not the player: they win one over in a fight). */
  keeps?: string;
  notoriety?: number;
  /** How much more notorious others in it become, by part: real trouble, since nobody hires the notorious. */
  disgraces?: readonly (readonly [string, number])[];
  items?: Partial<Record<ItemId, number>>;
  /** Somebody in it is really killed, for somebody who gets everything they had, by a gang member (see simulation/assassins.ts). By part. Only where '@can-be-killed'. */
  kills?: { target: string; hirer: string; by: string };
}

/** ('ghost': they've been killed, and float off.) */
export type Exit = 'walk' | 'limp' | 'run' | 'vanish' | 'ghost';

export interface Ending {
  /** Remembered in the save. */
  id: string;
  lines: readonly SubplotLine[];
  effects?: Effects;
  /** How each of the cast leaves; anyone not named walks off. (The owner goes back to their day.) */
  exits?: Readonly<Record<string, Exit>>;
  notice?: string;
  /** In a W-shaped story (wStory.ts): it ends here, whatever beat this is. */
  over?: boolean;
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
  /** Winning only brings on the next fight, straight after: `won` is then what the next one's `won` says. Someone says `taunt` in between. */
  next?: { taunt: SubplotLine; fight: Fight };
}

export type Step = { ending: Ending } | { fight: Fight };

export interface Option extends Conditional {
  id: string;
  label: string;
  /** Offered only to a player with a creature that can fight. */
  needsFighter?: boolean;
  /** Offered only to a player with this many coins. */
  needsCoins?: number;
  /** What comes of it. `luck` is a number from 0 up to 1. */
  then: (luck: number) => Step;
}

export interface Subplot {
  id: string;
  /** Where it can happen, the best place first. */
  setting: readonly Setting[];
  /** Only outside a business where there could be a strike (or boycott). */
  disputable?: DisputeKind;
  /** In a W-shaped story: this beat doesn't turn up until this is so. */
  waitsFor?: Fact;
  /** In a W-shaped story: this beat is passed over once this is so, because events have overtaken it. */
  skipIf?: Fact;
  /** Who can play each part. (In a W-shaped story, the story says.) */
  roles?: Readonly<Record<string, Casting>>;
  cast: readonly CastMember[];
  /** Parts that are talked about but aren't there. */
  names?: readonly string[];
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
export function pickSubplot<T extends { id: string }>(fitting: readonly T[], story: StoryState, day: number, luck: number): T | null {
  const seen = (s: T) => story.subplots?.[s.id];
  const ready = fitting.filter((s) => {
    const memory = seen(s);
    return !memory || day - memory.day >= SUBPLOT_RULES.repeatAfterDays;
  });
  if (ready.length === 0) return null;
  const fewest = Math.min(...ready.map((s) => seen(s)?.times ?? 0));
  const next = ready.filter((s) => (seen(s)?.times ?? 0) === fewest);
  return next[Math.min(next.length - 1, Math.floor(luck * next.length))];
}

/** The businesses of a kind in a town that a subplot could happen outside: open, and run by someone who's about and isn't the player. */
export function placesIn(world: WorldState, townId: string, kind: BusinessKind): { kind: BusinessKind; buildingId: string; ownerId: string }[] {
  const open = Object.values(world.markets)
    .filter((m) => !m.wrecked && m.ownerId !== PLAYER_ID && townOfBuilding(m.buildingId) === townId)
    .filter((m) => world.people[m.ownerId] && !isJailed(world.people[m.ownerId]));
  const found = open.filter((m) => m.kind === kind);
  // Most towns have no tavern for the first few months.
  return (found.length > 0 || kind !== 'tavern' ? found : open.filter((m) => m.kind === 'shop'))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((m) => ({ kind: m.kind, buildingId: m.buildingId, ownerId: m.ownerId }));
}

/** Whether someone can play a part now: alive, free, and not the player or one of the main story's people. */
export function canPlay(world: WorldState, id: string): boolean {
  const person = world.people[id];
  return !!person && id !== PLAYER_ID && !STORY_CHARACTERS.has(id) && !isJailed(person);
}

/** The gang someone is in, or undefined. */
export const gangWith = (world: WorldState, id: string) => Object.values(world.gangs).find((g) => g.memberIds.includes(id));

/** Tests whether someone is of a sort, given who's playing the other parts. (The player's own gang is left out: they'd be fighting themselves.) */
function isSort(world: WorldState, sort: Sort, cast: Cast, townId: string): (id: string) => boolean {
  const [what, of] = sort.split(':') as [string, string | undefined];
  const other = of === undefined ? undefined : cast[of];
  if (what === 'owner') {
    const owners = new Set(Object.values(world.markets).filter((m) => m.kind === of && !m.wrecked).map((m) => m.ownerId));
    return (id) => owners.has(id);
  }
  if (what === 'staffOf') {
    const firms = Object.values(world.markets).filter((m) => m.kind === of && m.workers.length > 0);
    const players = firms.filter((m) => m.ownerId === PLAYER_ID);
    const staff = new Set((players.length > 0 ? players : firms.filter((m) => townOfBuilding(m.buildingId) === townId)).flatMap((m) => m.workers.map((w) => w.personId)));
    return (id) => staff.has(id);
  }
  if (what === 'worksFor') {
    const staff = new Set(Object.values(world.markets).filter((m) => m.ownerId === other).flatMap((m) => m.workers.map((w) => w.personId)));
    return (id) => staff.has(id);
  }
  const playable = Object.values(world.gangs).filter((g) => !g.memberIds.includes(PLAYER_ID));
  if (what === 'gangOf' || what === 'rivalOf') {
    const theirs = other === undefined ? undefined : gangWith(world, other);
    if (!theirs) return () => false;
    if (what === 'gangOf') return (id) => theirs.memberIds.includes(id);
    // (Somebody with a friend to bring along, since the scene is two against two.)
    const rivals = playable.filter((g) => g.id !== theirs.id && g.memberIds.length > 1);
    const war = warOfGang(world, theirs.id);
    const enemies = war ? new Set(sideOf(world, war.war, otherSide(war.side)).map((g) => g.id)) : new Set<string>();
    const atWar = rivals.filter((g) => enemies.has(g.id));
    const members = new Set((atWar.length > 0 ? atWar : rivals).flatMap((g) => g.memberIds));
    return (id) => members.has(id);
  }
  if (what === 'warSide') {
    const war = warsOf(world).find((w) => w.townId === townId);
    const members = new Set((war ? sideOf(world, war, of as WarSide) : []).filter((g) => playable.includes(g)).flatMap((g) => g.memberIds));
    return (id) => members.has(id);
  }
  if (what === 'gang-member') {
    const members = new Set(playable.flatMap((g) => g.memberIds));
    return (id) => members.has(id);
  }
  return (id) => world.people[id].role === what;
}

/**
 * Finds real people for the parts not yet cast, from the town if possible. Null if there's nobody for one of them.
 * `mayPlay` rules out anyone else the main story needs. `luck` gives a number from 0 up to 1.
 */
export function castParts(world: WorldState, roles: Readonly<Record<string, Casting>>, already: Cast, townId: string, mayPlay: (id: string) => boolean, luck: () => number): Cast | null {
  const cast: Record<string, string> = { ...already };
  for (const [part, kinds] of Object.entries(roles)) {
    if (cast[part]) continue;
    const taken = new Set(Object.values(cast));
    const free = Object.keys(world.people).filter((id) => !taken.has(id) && canPlay(world, id) && mayPlay(id)).sort();
    let found: string[] = [];
    for (const sort of kinds) {
      const suited = free.filter(isSort(world, sort, cast, townId));
      const local = suited.filter((id) => world.people[id].townId === townId);
      found = local.length > 0 ? local : suited;
      if (found.length > 0) break;
    }
    if (found.length === 0) return null;
    cast[part] = found[Math.min(found.length - 1, Math.floor(luck() * found.length))];
  }
  return cast;
}

/** The creatures someone in a subplot sends out: a match for the player's best, at whatever level that is. */
export function foesFor(foes: NonNullable<Fight['foes']>, party: readonly Creature[]): Creature[] {
  const best = Math.max(1, ...party.map((c) => c.level));
  return foes.map(({ speciesId, levelShare }) => {
    const level = Math.max(2, Math.round(best * levelShare));
    return { speciesId, level, attack: level, health: level };
  });
}

/** The world after an ending, and the coins that changed hands. Whoever pays, pays only what they have, so no money is made or lost. */
export function applyEffects(world: WorldState, effects: Effects, cast: Cast, creature: Creature | null = null): { world: WorldState; paid: number } {
  let next = world;
  let paid = 0;
  /** The person playing a part, if they're still in the world. */
  const who = (part: string): string | null => {
    const id = part === 'player' ? PLAYER_ID : cast[part];
    return id && next.people[id] ? id : null;
  };
  for (const { from, to, coins } of effects.pays ?? []) {
    const payer = who(from);
    const payee = who(to);
    if (!payer || !payee || payer === payee) continue;
    const amount = Math.max(0, Math.min(coins * MONEY.times, Math.floor(savingsOf(next, payer))));
    if (amount === 0) continue;
    paid += amount;
    next = intoPocket(next, amount, payer);
    next = {
      ...next,
      people: {
        ...next.people,
        [payer]: { ...next.people[payer], bank: next.people[payer].bank - amount },
        [payee]: { ...next.people[payee], bank: next.people[payee].bank + amount },
      },
    };
  }
  const changes = (effects.feelings ?? []).flatMap(([a, b, delta]): Feeling[] => {
    const [one, other] = [who(a), who(b)];
    return one && other ? [{ a: one, b: other, delta, what: delta > 0 ? 'pulled-together' : 'fell-out', by: other === PLAYER_ID ? other : one }] : [];
  });
  if (changes.length > 0) next = feel(next, changes);
  const owner = who('owner');
  const theirs = Object.values(next.markets).filter((m) => m.ownerId === owner).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (effects.dispute) {
    const { dispute } = effects;
    // (Where the one leading the strike works, if they own several.)
    const able = theirs.filter((m) => canDispute(m, dispute));
    const at = able.find((m) => m.workers.some((w) => Object.values(cast).includes(w.personId))) ?? able[0];
    if (at) next = startDispute(next, at.id, dispute);
  }
  if (effects.settles) for (const m of theirs) if (m.dispute) next = settleDispute(next, m.id, effects.settles);
  const keeper = effects.keeps ? who(effects.keeps) : null;
  if (keeper && keeper !== PLAYER_ID && creature) {
    const had = next.people[keeper].creatures ?? [];
    if (had.length < MAX_PARTY_SIZE) next = { ...next, people: { ...next.people, [keeper]: { ...next.people[keeper], creatures: [...had, creature] } } };
  }
  for (const [part, amount] of effects.disgraces ?? []) {
    const id = who(part);
    if (id) next = { ...next, people: { ...next.people, [id]: addNotoriety(next.people[id], amount) } };
  }
  let player = next.people[PLAYER_ID];
  if (effects.notoriety) player = addNotoriety(player, effects.notoriety);
  for (const [item, count] of Object.entries(effects.items ?? {})) player = { ...player, items: withItem(player.items, item as ItemId, count) };
  if (player !== next.people[PLAYER_ID]) next = { ...next, people: { ...next.people, [PLAYER_ID]: player } };
  if (effects.kills) {
    const [targetId, hirerId, assassinId] = [who(effects.kills.target), who(effects.kills.hirer), who(effects.kills.by)];
    const gang = assassinId && gangWith(next, assassinId);
    if (targetId && hirerId && gang && canBeKilled(next, targetId)) next = killed(next, { hirerId, targetId, gangId: gang.id, assassinId, fee: 0, why: 'paid', dueDay: next.day, waited: 0 }).world;
  }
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
