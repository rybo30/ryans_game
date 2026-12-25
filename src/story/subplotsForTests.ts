import { STORY_CHARACTERS } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import type { Ending, Fight, Subplot, SubplotLine } from './subplots';

/** Every ending the player can bring about in a scene (for the tests). */
export function chosenEndings(subplot: Subplot): Ending[] {
  const fromFight = (f: Fight): Ending[] => [f.won, f.lost, ...(f.caught ? [f.caught] : []), ...(f.next ? fromFight(f.next.fight) : [])];
  return subplot.options.flatMap((o) => [0, 0.99].flatMap((luck) => { const step = o.then(luck); return 'ending' in step ? [step.ending] : fromFight(step.fight); }));
}

/** Every ending a scene can come to. */
export function endingsOf(subplot: Subplot): Ending[] {
  return [subplot.ignored, ...chosenEndings(subplot)];
}

/** Everything a line might say. */
export const wordsIn = (line: SubplotLine): readonly string[] => (typeof line.text === 'string' ? [line.text] : line.text);

/** A new county with one of each business the subplots need that it takes a few weeks for people to open (some shops change trade). */
export function grownWorld(world: WorldState): WorldState {
  const kinds = ['tavern', 'barber', 'clothing', 'press', 'cafe', 'builder'] as const;
  const owners = new Set<string>();
  const shops = Object.values(world.markets).filter((m) => m.kind === 'shop' && !STORY_CHARACTERS.has(m.ownerId) && !owners.has(m.ownerId) && owners.add(m.ownerId));
  return { ...world, markets: { ...world.markets, ...Object.fromEntries(kinds.map((kind, i) => [shops[i].id, { ...shops[i], kind }])) } };
}
