import type { Ending, Fight, Subplot } from './subplots';

/** Every ending the player can bring about in a scene (for the tests). */
export function chosenEndings(subplot: Subplot): Ending[] {
  const fromFight = (f: Fight) => [f.won, f.lost, ...(f.caught ? [f.caught] : [])];
  return subplot.options.flatMap((o) => [0, 0.99].flatMap((luck) => { const step = o.then(luck); return 'ending' in step ? [step.ending] : fromFight(step.fight); }));
}

/** Every ending a scene can come to. */
export function endingsOf(subplot: Subplot): Ending[] {
  return [subplot.ignored, ...chosenEndings(subplot)];
}
