import { describe, expect, it } from 'vitest';
import { genderOf } from '../npc/gender';
import { appearanceFor } from '../npc/townsfolk';
import { DEFAULT_PLAYER, hairOf, parseCharacter } from '../player/character';
import { createWorldState } from '../simulation/world';
import { HAT_STYLES, type HatStyle } from '../world/appearance';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH, characterArt } from './characterArt';

const DIRECTIONS = ['down', 'up', 'left', 'right'] as const;
/** What's actually seen: the last colour painted on each pixel. */
function pixels(gender: 'man' | 'woman' | 'non-binary', dir: (typeof DIRECTIONS)[number], hat?: HatStyle): string {
  const { hairStyle: _none, ...look } = DEFAULT_PLAYER.look;
  const grid = Array.from({ length: CHARACTER_HEIGHT }, () => Array<number>(CHARACTER_WIDTH).fill(-1));
  for (const { x, y, width, height, colour } of characterArt({ ...look, ...hairOf(gender), ...(hat ? { hat } : {}) }, dir)) {
    for (let row = y; row < y + height; row++) for (let col = x; col < x + width; col++) {
      expect(grid[row]?.[col], `${dir} ${col},${row}`).toBeDefined();
      grid[row][col] = colour;
    }
  }
  return JSON.stringify(grid);
}

describe('hair', () => {
  it('tells men, women and non-binary people apart from every side, whatever the hat', () => {
    for (const hat of [undefined, ...HAT_STYLES]) {
      for (const dir of DIRECTIONS) expect(new Set((['man', 'woman', 'non-binary'] as const).map((g) => pixels(g, dir, hat))).size, `${dir} ${hat}`).toBe(3);
    }
  });

  it('is right for a character saved before hair showed gender', () => {
    const { hairStyle: _none, ...look } = DEFAULT_PLAYER.look;
    expect(parseCharacter({ name: 'Wren', gender: 'woman', look }, 'c').look.hairStyle).toBe('long');
    expect(parseCharacter({ name: 'Wren', gender: 'man', look }, 'c').look).not.toHaveProperty('hairStyle');
  });
});

describe('the townsfolk', () => {
  it('have all three, and always the same hair', () => {
    const { people } = createWorldState(7);
    const styles = Object.keys(people).map((id) => appearanceFor(id, people[id]).hairStyle ?? 'short');
    const share = (style: string) => styles.filter((s) => s === style).length / styles.length;
    expect(share('short')).toBeGreaterThan(0.3);
    expect(share('long')).toBeGreaterThan(0.3);
    expect(share('mohawk')).toBeGreaterThan(0.02);
    for (const id of Object.keys(people).slice(0, 50)) expect(appearanceFor(id, { ...people[id] })).toEqual(appearanceFor(id, people[id]));
  });

  it('take it from their first name, unless it could be anyone’s', () => {
    expect(genderOf('Opal Ingram', 0)).toBe('woman');
    expect(genderOf('Edmund Voss', 0)).toBe('man');
    expect(new Set([0, 1, 2, 3].map((n) => genderOf('Quinn Rudd', n))).size).toBe(3);
  });
});

describe('a mask', () => {
  it('hides the skin and hair from every side', () => {
    const look = { skin: 0x111111, hair: 0x222222, shirt: 0x333333, legs: 0x444444, hairStyle: 'long', mask: 0x555555 } as const;
    for (const dir of ['down', 'up', 'left', 'right'] as const) {
      const colours = characterArt(look, dir).map((r) => r.colour);
      for (const hidden of [look.skin, look.hair, look.legs]) expect(colours).not.toContain(hidden);
      expect(colours.includes(look.mask)).toBe(dir !== 'up');
    }
  });
});
