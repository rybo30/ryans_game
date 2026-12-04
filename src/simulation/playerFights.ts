/**
 * The player against NPCs' creatures (creatures step 6; the user,
 * 2026-12-04; see docs/CREATURES.md):
 *
 * - **Every threat can become a battle.** When the player robs, extorts,
 *   demands a job, demands a cut or forces a sale, and the target has a
 *   creature on its feet, it fights for them first. At a business its guard
 *   steps up; without one, the owner's strongest pet. In the street, the
 *   victim's strongest pet.
 * - **One each:** the player's first creature standing against theirs, on
 *   the usual battle screen. Running means backing down.
 * - **Win**, and the threat goes ahead as it would have (a demand for a cut
 *   or a sale can still be held out against).
 * - **Lose or back down**, and you walk away with nothing: the threat fails,
 *   they've been leaned on (no more threats for a while, as after any
 *   threat), and your name for crime grows anyway, since you tried. You
 *   never lose a creature or coins.
 * - Their creature stays hurt (NPCs take theirs to the vet), and learns from
 *   a win like any creature.
 */

import type { Creature } from '../creatures/creature';
import { experienceFor, gainExperience } from '../creatures/experience';
import { strength } from '../creatures/fight';
import { guardReady } from './guardSimulation';
import { addNotoriety } from './justiceSimulation';
import { isPlayer, PLAYER_ID } from './people';
import { leanedOn, PLAYER_RULES, record } from './playerActions';
import type { ThreatEvent, WorldState } from './world';

/** The threats that can turn into a battle (a `ThreatEvent`'s act, bar wrecking). */
export type ThreatAct = Exclude<ThreatEvent['act'], 'wrecked'>;

/** The name for crime the player earns from a threat, whether it works or a creature sees them off. */
export const THREAT_NOTORIETY: Record<ThreatAct, number> = {
  robbed: PLAYER_RULES.notorietyForRobbery,
  extorted: PLAYER_RULES.notorietyForExtortion,
  'demanded-job': PLAYER_RULES.notorietyForDemandingJob,
  'demanded-cut': PLAYER_RULES.notorietyForDemandingCut,
  'forced-sale': PLAYER_RULES.notorietyForForcingSale,
};

/** The creature that fights for someone the player threatens: a business's guard, or one of a person's own. */
export type Defender =
  | { kind: 'guard'; marketId: string; creature: Creature }
  | { kind: 'pet'; personId: string; index: number; creature: Creature };

/**
 * Who fights for `ownerId` when the player threatens them (at `marketId`,
 * or in the street when null): the business's guard if it's on its feet,
 * otherwise their own strongest creature standing. Null if nothing will.
 */
export function defenderAgainst(world: WorldState, ownerId: string, marketId: string | null): Defender | null {
  const market = marketId ? world.markets[marketId] : undefined;
  if (market && guardReady(market.guard)) return { kind: 'guard', marketId: market.id, creature: market.guard };
  if (isPlayer(ownerId)) return null;
  let best: Defender | null = null;
  (world.people[ownerId]?.creatures ?? []).forEach((creature, index) => {
    if (creature.health <= 0) return;
    if (!best || strength(creature) > strength(best.creature)) best = { kind: 'pet', personId: ownerId, index, creature };
  });
  return best;
}

/**
 * The defender after the battle, put back where it came from. If it won,
 * it learns from the health it took off the player's creature.
 */
export function afterDefence(world: WorldState, defender: Defender, after: Creature, defenderWon: boolean, healthTaken: number): WorldState {
  const creature = defenderWon ? gainExperience(after, experienceFor(healthTaken)).creature : after;
  if (defender.kind === 'guard') {
    const market = world.markets[defender.marketId];
    if (!market) return world;
    return { ...world, markets: { ...world.markets, [market.id]: { ...market, guard: creature } } };
  }
  const person = world.people[defender.personId];
  if (!person?.creatures?.[defender.index]) return world;
  const creatures = person.creatures.map((c, i) => (i === defender.index ? creature : c));
  return { ...world, people: { ...world.people, [defender.personId]: { ...person, creatures } } };
}

/**
 * The player's threat failed: the target's creature saw them off (or they
 * backed down). The target has been leaned on, the player's name for crime
 * grows anyway, and the news reports it.
 */
export function seenOff(world: WorldState, act: ThreatAct, ownerId: string, marketId: string | null, defender: Creature): { world: WorldState; event: ThreatEvent } {
  const owner = world.people[ownerId];
  const player = world.people[PLAYER_ID];
  if (!owner || !player) throw new Error(`No threat between the player and ${ownerId}`);
  const event: ThreatEvent = { type: 'threat', day: world.day, marketId, ownerId, byId: PLAYER_ID, act, amount: 0, seenOffBy: defender.speciesId };
  const next: WorldState = {
    ...world,
    people: { ...world.people, [ownerId]: leanedOn(owner, world.day), [PLAYER_ID]: addNotoriety(player, THREAT_NOTORIETY[act]) },
  };
  return { world: record(next, [event]), event };
}
