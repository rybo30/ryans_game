/**
 * The player's guards (the user, 2026-12-25): any creature but a Legendary can stand guard at a business the player owns.
 * It fights whoever comes to collect, like any owner's guard (guardSimulation.ts), and learns a little from every day on
 * duty besides. If it loses, the gang takes it: it isn't mixed in with the thief's own creatures but kept here by name, so
 * it can't be sold on or lost, and the player can track down whoever has it and win it back.
 *
 * Whoever holds one hands it on to another of the gang if they die, leave or go to the cells. With nobody left to hold it,
 * it finds its own way home.
 */

import { isLegendary } from '../creatures/creatures';
import type { Creature } from '../creatures/creature';
import { strength } from '../creatures/fight';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { gangBeast } from './guardSimulation';
import { isPlayer, PLAYER_ID, type PersonState } from './people';
import { turnAway } from './gangSimulation';
import { record } from './playerActions';
import type { Defender } from './playerFights';
import type { GuardFightEvent, StolenGuardEvent, WorldState } from './world';

/** A guard of the player's that a gang walked off with. */
export interface StolenGuard {
  creature: Creature;
  gangId: string;
  /** The gang member who has it. */
  holderId: string;
  /** The business it was guarding, and the day it was taken. */
  marketId: string;
  day: number;
}

/** Where a creature is before it's stationed: with the player, or at the kennel. */
export type GuardSource = { from: 'party' | 'kennel'; index: number };
export type StationRefusal = 'not-yours' | 'none-there' | 'legendary' | 'last-one';

export const stolenGuards = (world: Pick<WorldState, 'stolenGuards'>): readonly StolenGuard[] => world.stolenGuards ?? [];

/** The player with one more creature: carried if there's room, otherwise boarded (or held for them, if there's no kennel). */
export function takenHome(player: PersonState, creature: Creature, partySize: number): PersonState {
  const carried = player.creatures ?? [];
  if (carried.length < partySize) return { ...player, creatures: [...carried, creature] };
  return { ...player, kennel: { at: player.kennel?.at ?? null, creatures: [...(player.kennel?.creatures ?? []), creature] } };
}

const withPlayer = (world: WorldState, player: PersonState): WorldState => ({ ...world, people: { ...world.people, [PLAYER_ID]: player } });

/** Every creature the player could station, the strongest first. */
export function guardChoices(world: WorldState): { source: GuardSource; creature: Creature }[] {
  const player = world.people[PLAYER_ID];
  const party = (player?.creatures ?? []).map((creature, index) => ({ source: { from: 'party' as const, index }, creature }));
  const boarded = (player?.kennel?.creatures ?? []).map((creature, index) => ({ source: { from: 'kennel' as const, index }, creature }));
  return [...(party.length > 1 ? party : []), ...boarded].filter((c) => !isLegendary(c.creature.speciesId)).sort((a, b) => strength(b.creature) - strength(a.creature));
}

/** Puts a creature on guard at one of the player's businesses. One already there comes home. */
export function stationGuard(world: WorldState, marketId: string, source: GuardSource): { world: WorldState; refused?: StationRefusal; creature?: Creature } {
  const market = world.markets[marketId];
  const player = world.people[PLAYER_ID];
  if (!player || market?.ownerId !== PLAYER_ID) return { world, refused: 'not-yours' };
  const carried = player.creatures ?? [];
  const boarded = player.kennel?.creatures ?? [];
  const creature = (source.from === 'party' ? carried : boarded)[source.index];
  if (!creature) return { world, refused: 'none-there' };
  if (isLegendary(creature.speciesId)) return { world, refused: 'legendary' };
  if (source.from === 'party' && carried.length <= 1) return { world, refused: 'last-one' };
  const without = (list: readonly Creature[]) => list.filter((_, i) => i !== source.index);
  const { kennel, ...rest } = player;
  const left = source.from === 'kennel' ? without(boarded) : boarded;
  let next: PersonState = { ...rest, creatures: source.from === 'party' ? without(carried) : [...carried], ...(kennel && left.length > 0 ? { kennel: { ...kennel, creatures: [...left] } } : {}) };
  if (market.guard) next = takenHome(next, market.guard, MAX_PARTY_SIZE);
  return { world: { ...withPlayer(world, next), markets: { ...world.markets, [marketId]: { ...market, guard: creature } } }, creature };
}

/** Brings a guard home from one of the player's businesses. */
export function recallGuard(world: WorldState, marketId: string): { world: WorldState; creature: Creature | null } {
  const market = world.markets[marketId];
  if (market?.ownerId !== PLAYER_ID || !market.guard) return { world, creature: null };
  const { guard, ...rest } = market;
  return { world: { ...withPlayer(world, takenHome(world.people[PLAYER_ID], guard, MAX_PARTY_SIZE)), markets: { ...world.markets, [marketId]: rest } }, creature: guard };
}

// --- the gang at the door ---

/** What the collectors at the door would fight the player with: the strongest creature standing that each of them has. */
export function collectorsTeam(world: WorldState, collectorIds: readonly string[]): Defender[] {
  return collectorIds.flatMap((id): Defender[] => {
    const best = isPlayer(id) ? null : gangBeast([id], world.people);
    return best ? [{ kind: 'carried', personId: id, index: best.index, creature: best.creature }] : [];
  });
}

/** Foes after a battle, put back with whoever they belong to. */
function putBack(world: WorldState, foes: readonly Defender[], after: readonly Creature[]): WorldState {
  const people = { ...world.people };
  foes.forEach((foe, i) => {
    if (foe.kind !== 'carried' || !after[i] || !people[foe.personId]?.creatures?.[foe.index]) return;
    people[foe.personId] = { ...people[foe.personId], creatures: people[foe.personId].creatures!.map((c, at) => (at === foe.index ? after[i] : c)) };
  });
  return { ...world, people };
}

/**
 * The player has fought the collectors at one of their own businesses. The loser pays, as with any guard: if the player
 * won, the gang hands over what it came for and stays away until its next round. If not, the visit goes on.
 */
export function endDefence(world: WorldState, { gangId, marketId, demand }: { gangId: string; marketId: string; demand: number }, won: boolean, foes: readonly Defender[], after: readonly Creature[], by: Creature): { world: WorldState; paid: number } {
  const next = putBack(world, foes, after);
  const gang = next.gangs[gangId];
  if (!won || !gang || next.markets[marketId]?.ownerId !== PLAYER_ID) return { world: next, paid: 0 };
  const paid = Math.min(demand, Math.max(0, gang.bank));
  const player = next.people[PLAYER_ID];
  const first = foes[0];
  const event: GuardFightEvent = {
    type: 'guard-fight',
    day: world.day,
    marketId,
    ownerId: PLAYER_ID,
    gangId,
    gangName: gang.name,
    guard: by,
    winner: first ? 'guard' : 'no-beast',
    inPerson: true,
    ...(first?.kind === 'carried' ? { memberId: first.personId, beast: first.creature } : {}),
    paid,
  };
  return { world: record({ ...withPlayer(next, { ...player, bank: player.bank + paid }), gangs: { ...next.gangs, [gangId]: turnAway({ ...gang, bank: gang.bank - paid }, marketId, world.day) } }, [event]), paid };
}

// --- getting one back ---

/** The guards of the player's that someone is holding. */
export const heldBy = (world: Pick<WorldState, 'stolenGuards'>, personId: string): StolenGuard[] => stolenGuards(world).filter((s) => s.holderId === personId);

/** Who fights to keep a stolen guard: the thief's strongest creature standing, and then the stolen one itself. */
export function rescueTeam(world: WorldState, stolen: StolenGuard): Defender[] {
  const own = collectorsTeam(world, [stolen.holderId]);
  return stolen.creature.health > 0 ? [...own, { kind: 'carried', personId: stolen.holderId, index: -1, creature: stolen.creature }] : own;
}

const eventOf = (world: WorldState, stolen: StolenGuard, act: StolenGuardEvent['act'], holderId = stolen.holderId): StolenGuardEvent => ({
  type: 'stolen-guard',
  day: world.day,
  marketId: stolen.marketId,
  ownerId: PLAYER_ID,
  act,
  speciesId: stolen.creature.speciesId,
  level: stolen.creature.level,
  holderId,
});

/** The player has fought for a stolen guard: won, and it comes home, on its feet; lost, and the thief keeps it. */
export function endRescue(world: WorldState, stolen: StolenGuard, won: boolean, foes: readonly Defender[], after: readonly Creature[]): { world: WorldState; event: StolenGuardEvent | null } {
  const own = foes.filter((f) => f.kind === 'carried' && f.index >= 0);
  const next = putBack(world, own, after);
  if (!won || !stolenGuards(next).includes(stolen)) return { world: next, event: null };
  const creature = { ...stolen.creature, health: Math.max(1, Math.ceil(stolen.creature.level / 2)) };
  const event = eventOf(world, stolen, 'won-back');
  return { world: record(withStolen(withPlayer(next, takenHome(next.people[PLAYER_ID], creature, MAX_PARTY_SIZE)), stolenGuards(next).filter((s) => s !== stolen)), [event]), event };
}

function withStolen(world: WorldState, list: readonly StolenGuard[]): WorldState {
  const { stolenGuards: _was, ...rest } = world;
  return list.length > 0 ? { ...rest, stolenGuards: [...list] } : rest;
}

/** The night, for stolen guards: they rest, are passed on if their holder can't keep them, and come home if nobody can. The same world if there are none. */
export function keepStolenGuards(world: WorldState): { world: WorldState; events: StolenGuardEvent[] } {
  if (stolenGuards(world).length === 0) return { world, events: [] };
  const events: StolenGuardEvent[] = [];
  const kept: StolenGuard[] = [];
  let next = world;
  for (const stolen of stolenGuards(world)) {
    const creature = { ...stolen.creature, health: stolen.creature.level };
    const members = (next.gangs[stolen.gangId]?.memberIds ?? []).filter((id) => !isPlayer(id) && next.people[id]);
    const free = members.filter((id) => next.people[id].jailedUntil === null);
    if (free.includes(stolen.holderId)) kept.push({ ...stolen, creature });
    else if (members.length > 0) {
      const holderId = [...free].sort()[0] ?? (members.includes(stolen.holderId) ? stolen.holderId : [...members].sort()[0]);
      if (holderId !== stolen.holderId) events.push(eventOf(world, stolen, 'passed-on', holderId));
      kept.push({ ...stolen, creature, holderId });
    } else {
      next = withPlayer(next, takenHome(next.people[PLAYER_ID], creature, MAX_PARTY_SIZE));
      events.push(eventOf(world, stolen, 'came-home'));
    }
  }
  next = withStolen(next, kept);
  return { world: events.length > 0 ? record(next, events) : next, events };
}
