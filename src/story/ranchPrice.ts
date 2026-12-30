/**
 * What it costs to be let out of the secret ranch (the user, 2026-12-30).
 * The player has just wrecked the unfinished hybrids, so the men in suits
 * keep the weakest creature the player is carrying: it gets up and walks
 * off with them, and nobody says why. In Chapter 9 it's part of one of the
 * Council's five, and it climbs out once they're beaten.
 *
 * A Legendary is never taken. Someone with nothing else gives up every
 * building they own instead (their businesses stay theirs), to real
 * politicians, who put the rents up.
 */

import type { Creature } from '../creatures/creature';
import { MAX_MOVES, movesOf, withMoves } from '../creatures/creature';
import { getSpecies, HYBRIDS, isLegendary } from '../creatures/creatures';
import { EXPERIENCE_RULES } from '../creatures/experience';
import { withCreatures } from '../simulation/creatureOwnership';
import { hasRealEstate, takeRealEstate } from '../simulation/directedActions';
import { PLAYER_ID } from '../simulation/people';
import { boardedCreatures, fetchCreature, keepLegendary } from '../simulation/playerKennel';
import type { WorldState } from '../simulation/world';
import type { StoryState } from './storyState';

/** The levels (and attack) a creature has gained when it comes back. */
export const CHANGED_LEVELS = 10;
/** How many politicians share out the player's buildings, and what they charge, as a percentage of the usual rent. */
const LANDLORDS = 3;
const NEW_RENT_PERCENT = 150;

/** The two each hybrid is made from: a creature goes into one of its own kind if there is one. */
const MADE_FROM: Readonly<Record<string, readonly string[]>> = {
  bearnacle: ['aquacrab', 'flarebear'],
  crocamel: ['mosacroc', 'stonecamel'],
  coop: ['dragon', 'rhino'],
  jaggededge: ['sharky', 'rhino'],
  tigron: ['sharky', 'dragon'],
};

export type RanchPrice = { kind: 'creature'; index: number; creature: Creature } | { kind: 'buildings' } | { kind: 'nothing' };

/** What they'll take: the lowest level carried that isn't a Legendary (the weaker attack, if level). The player's only creature anywhere is left alone. */
export function ranchPrice(world: WorldState): RanchPrice {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const only = party.length + boardedCreatures(world).length <= 1;
  const [weakest] = party
    .map((creature, index) => ({ creature, index }))
    .filter(({ creature }) => !isLegendary(creature.speciesId))
    .sort((a, b) => a.creature.level - b.creature.level || a.creature.attack - b.creature.attack);
  if (weakest && !only) return { kind: 'creature', ...weakest };
  return hasRealEstate(world, PLAYER_ID) ? { kind: 'buildings' } : { kind: 'nothing' };
}

/** The hybrid a creature ends up in: one of its own kind, or else its own type, or else the last. */
export function hybridFor(creature: Creature): string {
  const { type } = getSpecies(creature.speciesId);
  const match = HYBRIDS.find((h) => MADE_FROM[h.id]?.includes(creature.speciesId)) ?? HYBRIDS.find((h) => h.type === type || h.secondType === type);
  return (match ?? HYBRIDS[HYBRIDS.length - 1]).id;
}

/** The richest politicians in the county (or the richest people, if there are no politicians). */
function newLandlords(world: WorldState): string[] {
  const others = Object.entries(world.people).filter(([id]) => id !== PLAYER_ID);
  const politicians = others.filter(([, p]) => p.role === 'politician');
  return (politicians.length > 0 ? politicians : others)
    .sort(([a, x], [b, y]) => y.bank - x.bank || a.localeCompare(b))
    .slice(0, LANDLORDS)
    .map(([id]) => id);
}

/** The world and story once it's been paid. `buildings`: how many were handed over. */
export function payRanchPrice(world: WorldState, story: StoryState): { world: WorldState; story: StoryState; price: RanchPrice; buildings: number } {
  const price = ranchPrice(world);
  if (price.kind === 'creature') {
    let next = withCreatures(world, PLAYER_ID, (world.people[PLAYER_ID].creatures ?? []).filter((_, i) => i !== price.index));
    // Nobody is sent home with nothing beside them: their strongest comes from the kennel.
    if ((next.people[PLAYER_ID].creatures ?? []).length === 0) {
      const boarded = boardedCreatures(next);
      const best = boarded.reduce((b, c, i) => (c.level > boarded[b].level ? i : b), 0);
      next = fetchCreature(next, best).world;
    }
    return { world: next, story: { ...story, taken: { creature: price.creature, hybridId: hybridFor(price.creature) } }, price, buildings: 0 };
  }
  if (price.kind === 'nothing') return { world, story, price, buildings: 0 };
  const done = takeRealEstate(world, PLAYER_ID, newLandlords(world), NEW_RENT_PERCENT);
  return { world: done.world, story, price, buildings: done.buildingIds.length };
}

/** The creature as it climbs out: stronger, and it has picked up one of the hybrid's moves. */
export function changed({ creature, hybridId }: NonNullable<StoryState['taken']>): { creature: Creature; learned: string | null } {
  const level = Math.min(EXPERIENCE_RULES.maxLevel, creature.level + CHANGED_LEVELS);
  const { exp: _exp, defeats: _defeats, ...rest } = creature;
  const stronger: Creature = { ...rest, level, attack: creature.attack + CHANGED_LEVELS, health: level };
  const known = movesOf(creature);
  const learned = getSpecies(hybridId).moveIds.find((m) => !known.includes(m)) ?? null;
  if (!learned) return { creature: stronger, learned };
  return { creature: withMoves(stronger, [...known.slice(0, MAX_MOVES - 1), learned]), learned };
}

/** Given back once the five are beaten: into the party, or the kennel if there's no room. */
export function giveBack(world: WorldState, story: StoryState): { world: WorldState; story: StoryState; carried: boolean } {
  if (!story.taken) return { world, story, carried: false };
  const { taken, ...rest } = story;
  return { ...keepLegendary(world, changed(taken).creature), story: rest };
}
