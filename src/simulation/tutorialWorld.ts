/**
 * The tutorial world: just Tin Street and Crestview, with the Tin Street
 * story seed. Used for the tutorial, and by tests about the rules, which
 * are easier to follow (and quicker to run) in a small world. The same
 * rules run every town of a full world.
 */
import { createWorldState, type WorldState } from './world';
import type { StorySeed } from './worldGenerator';

/** The towns the tutorial world is made of. */
export const TUTORIAL_TOWNS: readonly string[] = ['crestview', 'tin-street'];

/** A new tutorial world from a seed. */
export function tutorialWorld(seed: number, options: { story?: StorySeed | null } = {}): WorldState {
  return createWorldState(seed, { ...options, towns: TUTORIAL_TOWNS });
}
