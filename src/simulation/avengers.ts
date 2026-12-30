/**
 * Friends of the dead (the user, 2026-12-27: "friends of the fallen NPC
 * hating the assassin and looking to track them down to see who hired
 * them"). Everybody fond of somebody who's been assassinated turns on the
 * killer at once, and the closest go looking. An NPC killer is found
 * overnight, and may say who paid. Whoever that is has made a real enemy,
 * who may well go to a gang about it in turn (assassins.ts). The player is
 * found in the street, and decides what to say. No Phaser code here.
 */

import { ASSASSIN_RULES } from '../config/economy';
import { politicsRoll } from './gangElections';
import { isPlayer, PLAYER_ID, STORY_CHARACTERS } from './people';
import { record } from './playerActions';
import { feel, type Cause } from './reasons';
import { scoreBetween } from './relationships';
import type { AvengerEvent, WorldEvent, WorldState } from './world';

/** Somebody looking for whoever killed a friend of theirs. */
export interface Avenger {
  id: string;
  /** Their friend's name: there's nobody left to look it up on. */
  victim: string;
  killerId: string;
  hirerId: string;
  /** The day it happened. */
  since: number;
}

type Out = { world: WorldState; events: WorldEvent[] };

export const avengersIn = (world: Pick<WorldState, 'assassins'>): readonly Avenger[] => world.assassins?.avengers ?? [];

/** What one person did changes how another feels about them. */
const feels = (world: WorldState, byId: string, toId: string, delta: number, what: Cause): WorldState => (byId === toId || !world.people[byId] || !world.people[toId] ? world : feel(world, [{ a: byId, b: toId, delta, what, by: byId }]));

/** The world with these avengers in it, and no others. */
function withAvengers(world: WorldState, avengers: readonly Avenger[]): WorldState {
  const { avengers: _old, ...rest } = world.assassins ?? { contracts: [], safeUntil: {} };
  if (avengers.length > 0) return { ...world, assassins: { ...rest, avengers: [...avengers] } };
  if (rest.contracts.length > 0 || Object.keys(rest.safeUntil).length > 0) return { ...world, assassins: rest };
  const { assassins: _none, ...bare } = world;
  return bare;
}

/** Nobody is looking for the player any more, or for anybody the player paid: they died (assassins.ts), and that settles it. */
export const forgiven = (world: WorldState): WorldState => withAvengers(world, avengersIn(world).filter((a) => !isPlayer(a.killerId) && !isPlayer(a.hirerId)));

/** Whoever was fond of somebody, the fondest first. (Call it while they're still alive.) */
export function friendsOf(world: WorldState, id: string, except: readonly string[]): string[] {
  return Object.keys(world.relationships ?? {})
    .flatMap((key) => {
      const [a, b] = key.split('|');
      return a === id ? [b] : b === id ? [a] : [];
    })
    .filter((f) => world.people[f] && !isPlayer(f) && !STORY_CHARACTERS.has(f) && !except.includes(f) && scoreBetween(world.relationships ?? {}, f, id) >= ASSASSIN_RULES.fondOf)
    .sort((a, b) => scoreBetween(world.relationships ?? {}, b, id) - scoreBetween(world.relationships ?? {}, a, id) || a.localeCompare(b));
}

/** The friends find out what's happened. */
export function mourn(world: WorldState, friends: readonly string[], victim: string, killerId: string, hirerId: string): WorldState {
  let next = world;
  for (const id of friends) next = feels(next, killerId, id, ASSASSIN_RULES.killedMyFriend, 'killed-friend');
  const busy = new Set(avengersIn(next).map((a) => a.id));
  const setOut = friends.filter((id) => next.people[id] && !busy.has(id)).slice(0, ASSASSIN_RULES.mostAvengers);
  return setOut.length === 0 ? next : withAvengers(next, [...avengersIn(next), ...setOut.map((id) => ({ id, victim, killerId, hirerId, since: world.day }))]);
}

/** Somebody has found the killer, and learned who paid, or hasn't. */
export function foundOut(world: WorldState, avenger: Avenger, told: boolean): Out {
  const alone = avenger.hirerId === avenger.killerId;
  let next = withAvengers(world, avengersIn(world).filter((a) => a.id !== avenger.id));
  if (told && !alone) next = feels(next, avenger.hirerId, avenger.id, ASSASSIN_RULES.unforgiven, 'paid-for-friend');
  const event: AvengerEvent = { type: 'avenger', day: world.day, marketId: null, ownerId: avenger.id, killerId: avenger.killerId, hirerId: avenger.hirerId, victim: avenger.victim, told: told && !alone };
  return { world: record(next, [event]), events: [event] };
}

/** Whoever is looking for the player today. Nobody turns up on the day itself. */
export const afterPlayer = (world: WorldState): Avenger | null => avengersIn(world).find((a) => isPlayer(a.killerId) && a.since < world.day && world.people[a.id] && world.people[a.id].jailedUntil === null) ?? null;

/** What the player told them: who paid; nothing; or nothing, until they lost the fight about it. */
export function answerAvenger(world: WorldState, avenger: Avenger, answer: 'told' | 'silent' | 'beaten-out'): Out {
  const out = foundOut(world, avenger, answer !== 'silent');
  let next = out.world;
  // They know a hired hand when they see one: it's whoever paid they want. (And whoever paid hears about it.)
  if (answer === 'told') next = feels(next, PLAYER_ID, avenger.id, ASSASSIN_RULES.toldMe, 'told-who');
  if (answer === 'silent') next = feels(next, PLAYER_ID, avenger.id, ASSASSIN_RULES.wouldntSay, 'would-not-say');
  if (answer !== 'silent') next = feels(next, PLAYER_ID, avenger.hirerId, ASSASSIN_RULES.spoiltIt, 'gave-name');
  return { world: next, events: out.events };
}

/** The night's part of it. (`ended`: the day has already moved on.) */
export function runAvengers(ended: WorldState): Out {
  const day = ended.day - 1;
  let world = ended;
  const events: WorldEvent[] = [];
  for (const avenger of avengersIn(ended)) {
    if (!world.people[avenger.id] || !world.people[avenger.killerId] || day - avenger.since >= ASSASSIN_RULES.looksForDays) {
      world = withAvengers(world, avengersIn(world).filter((a) => a.id !== avenger.id));
      continue;
    }
    if (isPlayer(avenger.killerId) || day <= avenger.since) continue;
    const roll = politicsRoll(avenger.id, day, 'avenger');
    if (roll() * 100 >= ASSASSIN_RULES.findsPercent) continue;
    const out = foundOut({ ...world, day }, avenger, roll() * 100 < ASSASSIN_RULES.talksPercent);
    world = { ...out.world, day: ended.day };
    events.push(...out.events);
  }
  return { world, events };
}
