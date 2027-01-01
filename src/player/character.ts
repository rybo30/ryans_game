import type { EconomyId } from '../config/realAmerica';
import { HAIR_STYLES, HAT_STYLES, type CharacterAppearance, type HairStyle, type HatStyle } from '../world/appearance';

/**
 * Who a character is, as the player makes them on the character screen:
 * a name, a gender and a look. Used for the player at the start of a new
 * game, and later for the rival ("Do you remember me?", docs/STORYLINE.md).
 * Pure data and rules, no Phaser, so it can be saved and tested.
 */

export type Gender = 'man' | 'woman' | 'non-binary';

export interface MadeCharacter {
  name: string;
  gender: Gender;
  look: CharacterAppearance;
}

/** One choice on the character screen. */
export interface Option<T> {
  label: string;
  value: T;
}

export const GENDERS: readonly Option<Gender>[] = [
  { label: 'Man', value: 'man' },
  { label: 'Woman', value: 'woman' },
  { label: 'Non-binary', value: 'non-binary' },
];

/** How each gender's hair is drawn (the user, 2026-12-27), as the part of a look that says so. */
export function hairOf(gender: Gender): { hairStyle?: HairStyle } {
  if (gender === 'woman') return { hairStyle: 'long' };
  return gender === 'non-binary' ? { hairStyle: 'mohawk' } : {};
}

export const SKIN_TONES: readonly Option<number>[] = [
  { label: 'Light', value: 0xf6d5b8 },
  { label: 'Fair', value: 0xf1c27d },
  { label: 'Tan', value: 0xd19a66 },
  { label: 'Brown', value: 0x9c6640 },
  { label: 'Dark', value: 0x5e3b25 },
];

export const HAIR_COLOURS: readonly Option<number>[] = [
  { label: 'Brown', value: 0x4a2f1b },
  { label: 'Black', value: 0x1c1a19 },
  { label: 'Blonde', value: 0xe0c068 },
  { label: 'Red', value: 0xa8432a },
  { label: 'Grey', value: 0x9a9a9a },
  { label: 'White', value: 0xeeeeee },
  { label: 'Blue', value: 0x3b6fd1 },
  { label: 'Pink', value: 0xe36fae },
];

export const SHIRT_COLOURS: readonly Option<number>[] = [
  { label: 'Red', value: 0xd94f3d },
  { label: 'Blue', value: 0x3d6fd9 },
  { label: 'Green', value: 0x3f9a4a },
  { label: 'Yellow', value: 0xe8c547 },
  { label: 'Purple', value: 0x8a4fc4 },
  { label: 'Orange', value: 0xe8853a },
  { label: 'White', value: 0xe8e8e8 },
  { label: 'Black', value: 0x2a2a2a },
];

export const PANTS_COLOURS: readonly Option<number>[] = [
  { label: 'Navy', value: 0x2b2b3a },
  { label: 'Denim', value: 0x3e5c8a },
  { label: 'Black', value: 0x1e1e1e },
  { label: 'Khaki', value: 0xb59f72 },
  { label: 'Grey', value: 0x6e6e6e },
  { label: 'Brown', value: 0x5c3d24 },
  { label: 'Red', value: 0x8f2f2a },
];

export const HATS: readonly Option<HatStyle | null>[] = [
  { label: 'No hat', value: null },
  { label: 'Cap', value: 'cap' },
  { label: 'Beanie', value: 'beanie' },
  { label: 'Top hat', value: 'top-hat' },
  { label: 'Straw hat', value: 'straw-hat' },
];

/** The economies a new game can have (the user, 2026-12-31; config/realAmerica.ts). */
export const ECONOMIES: readonly Option<EconomyId | undefined>[] = [
  { label: 'Classic', value: undefined },
  { label: 'Real America', value: 'real-america' },
];

/** The rows of the character screen, top to bottom. (The economy's is for a new game only: see `someoneElse`.) */
export const FORM_ROWS = ['name', 'gender', 'skin', 'hair', 'shirt', 'pants', 'hat', 'economy', 'done'] as const;
export type FormRow = (typeof FORM_ROWS)[number];
type PickRow = Exclude<FormRow, 'name' | 'done'>;

const OPTIONS: { [row in PickRow]: readonly Option<unknown>[] } = {
  gender: GENDERS,
  skin: SKIN_TONES,
  hair: HAIR_COLOURS,
  shirt: SHIRT_COLOURS,
  pants: PANTS_COLOURS,
  hat: HATS,
  economy: ECONOMIES,
};

/** The longest name, in letters. */
export const NAME_MAX = 14;

/** The character screen as the player fills it in: the row they're on, the name so far, and each pick (an index into its options). */
export interface CharacterForm {
  row: number;
  name: string;
  picks: { [row in PickRow]: number };
  /** The screen is making somebody other than the player, so there's no economy to choose. */
  someoneElse?: boolean;
}

/** A blank form: no name yet, the first option of each list. */
export function newForm(): CharacterForm {
  return { row: 0, name: '', picks: { gender: 0, skin: 1, hair: 0, shirt: 0, pants: 0, hat: 0, economy: 0 } };
}

/** The row the form is on. */
export function rowOf(form: CharacterForm): FormRow {
  return FORM_ROWS[form.row];
}

/** Moves up (-1) or down (+1) a row, wrapping round. */
export function moveRow(form: CharacterForm, step: -1 | 1): CharacterForm {
  const next = { ...form, row: (form.row + step + FORM_ROWS.length) % FORM_ROWS.length };
  return form.someoneElse && rowOf(next) === 'economy' ? moveRow(next, step) : next;
}

/** Changes the pick on the current row to the previous (-1) or next (+1) option, wrapping round. Nothing on the name or done rows. */
export function cycle(form: CharacterForm, step: -1 | 1): CharacterForm {
  const row = rowOf(form);
  if (row === 'name' || row === 'done') return form;
  const count = OPTIONS[row].length;
  return { ...form, picks: { ...form.picks, [row]: (form.picks[row] + step + count) % count } };
}

/** The letters a name may have: letters, spaces, hyphens, apostrophes and full stops. */
const NAME_CHARACTER = /^[A-Za-z '.-]$/;

/** Types a key into the name (only on the name row, and only letters and the like, up to `NAME_MAX`). */
export function typeKey(form: CharacterForm, key: string): CharacterForm {
  if (rowOf(form) !== 'name' || !NAME_CHARACTER.test(key) || form.name.length >= NAME_MAX) return form;
  if (key === ' ' && (form.name === '' || form.name.endsWith(' '))) return form;
  return { ...form, name: form.name + key };
}

/** Removes the last letter of the name (only on the name row). */
export function backspace(form: CharacterForm): CharacterForm {
  return rowOf(form) === 'name' ? { ...form, name: form.name.slice(0, -1) } : form;
}

/** What's wrong with a name, or null if it will do. */
export function nameProblem(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed === '') return 'Type a name first.';
  if (!/[A-Za-z]/.test(trimmed)) return 'A name needs at least one letter.';
  if (trimmed.length > NAME_MAX) return `A name can be at most ${NAME_MAX} letters.`;
  return null;
}

/** The label of the current pick on a row, e.g. "Blue". */
export function pickLabel(form: CharacterForm, row: PickRow): string {
  return OPTIONS[row][form.picks[row]].label;
}

/** The economy picked for the new game (undefined: the ordinary one). */
export const economyOf = (form: CharacterForm): EconomyId | undefined => ECONOMIES[form.picks.economy].value;

/** The look the form describes, for the preview. */
export function lookOf(form: CharacterForm): CharacterAppearance {
  const hat = HATS[form.picks.hat].value;
  return {
    skin: SKIN_TONES[form.picks.skin].value,
    hair: HAIR_COLOURS[form.picks.hair].value,
    shirt: SHIRT_COLOURS[form.picks.shirt].value,
    legs: PANTS_COLOURS[form.picks.pants].value,
    ...(hat ? { hat } : {}),
    ...hairOf(GENDERS[form.picks.gender].value),
  };
}

/** The finished character, or what's wrong with the name. */
export function finish(form: CharacterForm): { ok: true; character: MadeCharacter } | { ok: false; problem: string } {
  const problem = nameProblem(form.name);
  if (problem) return { ok: false, problem };
  return { ok: true, character: { name: form.name.trim(), gender: GENDERS[form.picks.gender].value, look: lookOf(form) } };
}

/** The player's character in games from before the character screen: today's look, with a plain name. */
export const DEFAULT_PLAYER: MadeCharacter = {
  name: 'Player',
  gender: 'non-binary',
  look: { skin: 0xf1c27d, hair: 0x4a2f1b, shirt: 0xd94f3d, legs: 0x2b2b3a, ...hairOf('non-binary') },
};

/** How to refer to a character in story lines. */
export function pronounsOf(gender: Gender): { they: string; them: string; their: string } {
  if (gender === 'man') return { they: 'he', them: 'him', their: 'his' };
  if (gender === 'woman') return { they: 'she', them: 'her', their: 'her' };
  return { they: 'they', them: 'them', their: 'their' };
}

/** Reads a made character from a save. Throws on anything malformed, saying what. */
export function parseCharacter(raw: unknown, what: string): MadeCharacter {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`${what} is not an object`);
  const data = raw as Record<string, unknown>;
  if (typeof data.name !== 'string' || nameProblem(data.name)) throw new Error(`${what}.name is not a usable name`);
  if (!GENDERS.some((g) => g.value === data.gender)) throw new Error(`${what}.gender is not a known gender`);
  const gender = data.gender as Gender;
  // (The hair always follows the gender: characters made before 2026-12-27 have none saved.)
  const { hairStyle: _saved, ...look } = parseLook(data.look, `${what}.look`);
  return { name: data.name.trim(), gender, look: { ...look, ...hairOf(gender) } };
}

/** Reads a made look from a save. */
export function parseLook(lookRaw: unknown, what: string): CharacterAppearance {
  if (typeof lookRaw !== 'object' || lookRaw === null || Array.isArray(lookRaw)) throw new Error(`${what} is not an object`);
  const look = lookRaw as Record<string, unknown>;
  const colour = (key: string): number => {
    const value = look[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffff) throw new Error(`${what}.${key} is not a colour`);
    return value;
  };
  if (look.hat !== undefined && !HAT_STYLES.includes(look.hat as HatStyle)) throw new Error(`${what}.hat is not a known hat`);
  if (look.hairStyle !== undefined && !HAIR_STYLES.includes(look.hairStyle as HairStyle)) throw new Error(`${what}.hairStyle is not a known hair style`);
  return { skin: colour('skin'), hair: colour('hair'), shirt: colour('shirt'), legs: colour('legs'), ...(look.hat !== undefined ? { hat: look.hat as HatStyle } : {}), ...(look.hairStyle !== undefined ? { hairStyle: look.hairStyle as HairStyle } : {}) };
}
