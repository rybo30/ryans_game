/**
 * The player's kennel (the user, 2026-12-04; see kennelSimulation.ts): the
 * player carries up to 6 creatures and boards the rest, managing them from
 * the creatures panel (C) from anywhere. Their boarded creatures stay at the
 * kennel they were first boarded at, while it's open; otherwise they go to
 * the cheapest kennel near where the player is, or the nearest anywhere. The
 * board is paid each day at closing (see endDay). No Phaser code.
 */

import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { cheapestKennel, KENNEL_RULES, kennelOpen, openKennels } from './kennelSimulation';
import { nearestTowns } from './migrationSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import type { WorldState } from './world';

/** Why a creature couldn't move: no kennel anywhere, it's the last one carried, the party is full, or there's no such creature. */
export type KennelRefusal = 'no-kennel' | 'last-one' | 'party-full' | 'none-there';

export type KennelOutcome = { done: true; kennelId: string | null } | { done: false; reason: KennelRefusal };

/** The kennel the player's creatures board at, or would: where they are, else the cheapest near the player, else the nearest anywhere. */
export function playerKennel(world: WorldState): string | null {
  const player = world.people[PLAYER_ID];
  if (!player) return null;
  if (kennelOpen(world.markets, player.kennel?.at)) return player.kennel!.at;
  const kennels = openKennels(world.markets);
  if (kennels.length === 0) return null;
  const others = nearestTowns(player.townId, world.towns);
  return (
    cheapestKennel(world.markets, kennels, [player.townId, ...others.slice(0, KENNEL_RULES.nearbyTowns)], townOfBuilding) ??
    cheapestKennel(world.markets, kennels, [player.townId, ...others], townOfBuilding)
  );
}

/** The player's boarded creatures (strongest first). */
export function boardedCreatures(world: WorldState): readonly Creature[] {
  return world.people[PLAYER_ID]?.kennel?.creatures ?? [];
}

/** The player's world with these creatures carried and boarded (no kennel place once nothing is boarded). */
function withPlayerCreatures(world: WorldState, carried: Creature[], boarded: Creature[], at: string | null): WorldState {
  const { kennel: _was, ...player } = world.people[PLAYER_ID];
  const next = { ...player, creatures: carried, ...(boarded.length > 0 ? { kennel: { at, creatures: boarded } } : {}) };
  return { ...world, people: { ...world.people, [PLAYER_ID]: next } };
}

/** The player sends the party creature at `index` to the kennel (never their last one). */
export function boardCreature(world: WorldState, index: number): { world: WorldState; outcome: KennelOutcome } {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const no = (reason: KennelRefusal) => ({ world, outcome: { done: false as const, reason } });
  if (index < 0 || index >= party.length) return no('none-there');
  if (party.length <= 1) return no('last-one');
  const kennelId = playerKennel(world);
  if (!kennelId) return no('no-kennel');
  const boarded = [...boardedCreatures(world), party[index]];
  return { world: withPlayerCreatures(world, party.filter((_, i) => i !== index), boarded, kennelId), outcome: { done: true, kennelId } };
}

/** The player brings the boarded creature at `index` back into the party, if there's room. */
export function fetchCreature(world: WorldState, index: number): { world: WorldState; outcome: KennelOutcome } {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const boarded = boardedCreatures(world);
  const no = (reason: KennelRefusal) => ({ world, outcome: { done: false as const, reason } });
  if (index < 0 || index >= boarded.length) return no('none-there');
  if (party.length >= MAX_PARTY_SIZE) return no('party-full');
  const at = world.people[PLAYER_ID].kennel?.at ?? null;
  return { world: withPlayerCreatures(world, [...party, boarded[index]], boarded.filter((_, i) => i !== index), at), outcome: { done: true, kennelId: at } };
}

/** A Legendary the player has just won over (or a creature the story gives back): into the party, or with a full one to the kennel, or held for the player if there's no kennel anywhere. It can't be lost for want of room. */
export function keepLegendary(world: WorldState, creature: Creature): { world: WorldState; carried: boolean } {
  const party = [...(world.people[PLAYER_ID].creatures ?? [])];
  const boarded = [...boardedCreatures(world)];
  const at = playerKennel(world);
  if (party.length < MAX_PARTY_SIZE) return { world: withPlayerCreatures(world, [...party, creature], boarded, world.people[PLAYER_ID].kennel?.at ?? null), carried: true };
  return { world: withPlayerCreatures(world, party, [...boarded, creature], at), carried: false };
}

/** A creature the player has just caught with a full party goes straight to the kennel. Null if there's no kennel anywhere. */
export function sendToKennel(world: WorldState, creature: Creature): WorldState | null {
  const kennelId = playerKennel(world);
  if (!kennelId) return null;
  return withPlayerCreatures(world, [...(world.people[PLAYER_ID].creatures ?? [])], [...boardedCreatures(world), creature], kennelId);
}
