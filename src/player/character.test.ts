import { describe, expect, it } from 'vitest';
import {
  backspace,
  cycle,
  economyOf,
  DEFAULT_PLAYER,
  finish,
  FORM_ROWS,
  HATS,
  lookOf,
  moveRow,
  NAME_MAX,
  nameProblem,
  newForm,
  parseCharacter,
  pickLabel,
  pronounsOf,
  rowOf,
  SHIRT_COLOURS,
  typeKey,
  type CharacterForm,
} from './character';

const onRow = (row: (typeof FORM_ROWS)[number], form: CharacterForm = newForm()): CharacterForm => ({ ...form, row: FORM_ROWS.indexOf(row) });
const typed = (text: string, form: CharacterForm = newForm()) => [...text].reduce(typeKey, form);

describe('the character screen', () => {
  it('starts on the name row with nothing typed', () => {
    const form = newForm();
    expect(rowOf(form)).toBe('name');
    expect(form.name).toBe('');
  });

  it('moves between rows, wrapping round', () => {
    expect(rowOf(moveRow(newForm(), 1))).toBe('gender');
    expect(rowOf(moveRow(newForm(), -1))).toBe('done');
  });

  it('picks the economy of a new game, ordinary unless changed, but not while making somebody else', () => {
    expect(economyOf(newForm())).toBeUndefined();
    expect(economyOf(cycle(onRow('economy'), 1))).toBe('real-america');
    expect(rowOf(moveRow(onRow('hat'), 1))).toBe('economy');
    expect(rowOf(moveRow(onRow('hat', { ...newForm(), someoneElse: true }), 1))).toBe('done');
    expect(rowOf(moveRow(onRow('done', { ...newForm(), someoneElse: true }), -1))).toBe('hat');
  });

  it('types a name of letters, up to the most allowed, and deletes', () => {
    expect(typed('Ryan').name).toBe('Ryan');
    expect(typed('R2-D2!').name).toBe('R-D');
    expect(typed('  Mae  Lee').name).toBe('Mae Lee');
    expect(typed('A'.repeat(NAME_MAX + 5)).name).toHaveLength(NAME_MAX);
    expect(backspace(typed('Ryan')).name).toBe('Rya');
  });

  it('only types and deletes on the name row', () => {
    const form = onRow('shirt', typed('Ryan'));
    expect(typeKey(form, 'x').name).toBe('Ryan');
    expect(backspace(form).name).toBe('Ryan');
  });

  it('changes each pick with left and right, wrapping round, and leaves the other rows alone', () => {
    const shirt = onRow('shirt');
    expect(pickLabel(cycle(shirt, 1), 'shirt')).toBe(SHIRT_COLOURS[1].label);
    expect(pickLabel(cycle(shirt, -1), 'shirt')).toBe(SHIRT_COLOURS[SHIRT_COLOURS.length - 1].label);
    expect(cycle(shirt, 1).picks.hair).toBe(shirt.picks.hair);
    expect(cycle(onRow('name'), 1)).toEqual(onRow('name'));
  });

  it('puts the picks into the look, with a hat only when one is chosen', () => {
    expect(lookOf(newForm())).not.toHaveProperty('hat');
    const capped = cycle(onRow('hat'), 1);
    expect(lookOf(capped).hat).toBe(HATS[1].value);
    expect(lookOf(cycle(onRow('shirt'), 1)).shirt).toBe(SHIRT_COLOURS[1].value);
  });

  it('finishes only with a name', () => {
    expect(finish(newForm())).toEqual({ ok: false, problem: expect.stringMatching(/name/) });
    const done = finish(cycle(onRow('gender', typed('Ryan ')), 1));
    expect(done).toEqual({ ok: true, character: { name: 'Ryan', gender: 'woman', look: { ...lookOf(newForm()), hairStyle: 'long' } } });
  });

  it('turns away names with no letters', () => {
    expect(nameProblem('   ')).not.toBeNull();
    expect(nameProblem("'.-")).not.toBeNull();
    expect(nameProblem('Jo')).toBeNull();
  });

  it('knows how to refer to each gender', () => {
    expect(pronounsOf('man').they).toBe('he');
    expect(pronounsOf('woman').their).toBe('her');
    expect(pronounsOf('non-binary').them).toBe('them');
  });
});

describe('a saved character', () => {
  it('reads back what was saved', () => {
    const made = { name: 'Ryan', gender: 'man' as const, look: { skin: 1, hair: 2, shirt: 3, legs: 4, hat: 'top-hat' as const } };
    expect(parseCharacter(JSON.parse(JSON.stringify(made)), 'character')).toEqual(made);
    expect(parseCharacter(DEFAULT_PLAYER, 'character')).toEqual(DEFAULT_PLAYER);
  });

  it('rejects a malformed one, saying what is wrong', () => {
    const good = { name: 'Ryan', gender: 'man', look: { skin: 1, hair: 2, shirt: 3, legs: 4 } };
    const bad: [unknown, RegExp][] = [
      [null, /not an object/],
      [{ ...good, name: '' }, /name/],
      [{ ...good, gender: 'wizard' }, /gender/],
      [{ ...good, look: { ...good.look, shirt: -1 } }, /shirt/],
      [{ ...good, look: { ...good.look, hat: 'crown' } }, /hat/],
    ];
    for (const [raw, error] of bad) expect(() => parseCharacter(raw, 'character')).toThrow(error);
  });
});
