/** Shorthand for writing scenes, so a story's file is mostly its words. */

import type { CastMember, Effects, Ending, Exit, Fight, Option, SubplotLine } from '../subplots';

type Rest = Partial<Omit<Ending, 'id' | 'lines'>>;

/** Someone says something. With `if` (or `unless`), only if the story came that way. */
export const say = (who: string, text: SubplotLine['text'], when: Pick<SubplotLine, 'if' | 'unless' | 'punches'> = {}): SubplotLine => ({ who, text, ...when });

/** An ending: its id, what's said, what it does, and the notice afterwards. */
export const end = (id: string, lines: readonly SubplotLine[], effects: Effects = {}, notice?: string, rest: Rest = {}): Ending => ({ id, lines, effects, ...(notice ? { notice } : {}), ...rest });

/** Something the player can do that always comes out the same way. */
export const does = (id: string, label: string, ending: Ending, when: Partial<Option> = {}): Option => ({ id, label, ...when, then: () => ({ ending }) });

/** Something that might work: `chance` from 0 to 1 that it does. */
export const tries = (id: string, label: string, chance: number, works: Ending, fails: Ending, when: Partial<Option> = {}): Option => ({ id, label, ...when, then: (luck) => ({ ending: luck < chance ? works : fails }) });

/** A fight. */
export const fights = (id: string, label: string, against: string, foes: NonNullable<Fight['foes']>, won: Ending, lost: Ending): Option => ({ id, label, needsFighter: true, then: () => ({ fight: { against, foes, won, lost } }) });

/** Two fights back to back: `first` ends with a taunt from whoever's next. Losing either is losing. */
export const fightsBoth = (id: string, label: string, first: Pick<Fight, 'against' | 'foes'>, taunt: SubplotLine, second: Pick<Fight, 'against' | 'foes'>, won: Ending, lost: Ending): Option => ({
  id,
  label,
  needsFighter: true,
  then: () => ({ fight: { ...first, won, lost, next: { taunt, fight: { ...second, won, lost } } } }),
});

/** A wild creature in the scene. */
export const creature = (x: number, y = 0): CastMember => ({ key: 'wild', kind: 'creature', at: { x, y } });

const at = (x: number, y = 0) => ({ x, y });
/** A real person in the scene, and where they stand. */
export const person = (key: string, x: number, y = 0): CastMember => ({ key, kind: 'real', at: at(x, y) });
/** Whoever runs the business it happens outside. */
export const owner = (key: string, x: number, y = 0): CastMember => ({ key, kind: 'owner', at: at(x, y) });
export const limps = (...who: string[]): { exits: Record<string, Exit> } => ({ exits: Object.fromEntries(who.map((w) => [w, 'limp' as const])) });
export const runs = (...who: string[]): { exits: Record<string, Exit> } => ({ exits: Object.fromEntries(who.map((w) => [w, 'run' as const])) });
