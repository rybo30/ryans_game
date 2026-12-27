/**
 * What's true in the world that a subplot can react to (the user, 2026-12-25). A story can wait for one before it turns
 * up at all (`needs`), a beat can wait for one (`waitsFor`), and lines and options can depend on them (`if`, `unless`).
 */

import { canDispute } from '../simulation/disputes';
import { canBeTarget } from '../simulation/assassins';
import { warsOf } from '../simulation/gangWars';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { gangWith, type Cast } from './subplots';

export type Fact =
  /** There's a gang war in the town the player is in. */
  | '@war'
  /** The part called `builder` works for the player. */
  | '@your-firm'
  /** There could be a strike, or a boycott, at a business of the part called `owner`. */
  | '@can-strike'
  | '@can-boycott'
  /** The strike or boycott at the business of the part called `owner` is over; and how it went. */
  | '@settled'
  | '@gave-in'
  | '@held-out'
  /** The part called `target` could really be killed by the part called `killer`, for the part called `client`. */
  | '@can-be-killed';

export function factsFor(world: WorldState, cast: Cast, townId: string): Fact[] {
  const facts: Fact[] = [];
  if (warsOf(world).some((w) => w.townId === townId)) facts.push('@war');
  const markets = Object.values(world.markets);
  if (cast.builder && markets.some((m) => m.ownerId === PLAYER_ID && m.workers.some((w) => w.personId === cast.builder))) facts.push('@your-firm');
  if (cast.owner) {
    const theirs = markets.filter((m) => m.ownerId === cast.owner);
    if (theirs.some((m) => canDispute(m, 'strike'))) facts.push('@can-strike');
    if (theirs.some((m) => canDispute(m, 'boycott'))) facts.push('@can-boycott');
    if (!theirs.some((m) => m.dispute)) {
      facts.push('@settled');
      const terms = theirs.find((m) => m.terms)?.terms;
      if (terms) facts.push(`@${terms.outcome}`);
    }
  }
  const { target, killer, client } = cast;
  if (target && killer && client && world.people[client] && gangWith(world, killer) && canBeTarget(world, target)) facts.push('@can-be-killed');
  return facts;
}
