import { beforeEach, describe, expect, it } from 'vitest';
import { DirectionInput } from './DirectionInput';

describe('DirectionInput', () => {
  let input: DirectionInput;

  beforeEach(() => {
    input = new DirectionInput();
  });

  it('has no direction when nothing is held', () => {
    expect(input.current).toBeNull();
  });

  it('maps arrow keys and WASD to directions', () => {
    const cases: [string, string][] = [
      ['ArrowUp', 'up'], ['KeyW', 'up'],
      ['ArrowDown', 'down'], ['KeyS', 'down'],
      ['ArrowLeft', 'left'], ['KeyA', 'left'],
      ['ArrowRight', 'right'], ['KeyD', 'right'],
    ];
    for (const [code, dir] of cases) {
      input.clear();
      input.press(code);
      expect(input.current, code).toBe(dir);
    }
  });

  it('ignores non-movement keys', () => {
    expect(input.press('Space')).toBe(false);
    expect(input.current).toBeNull();
  });

  it('reports which presses were movement keys', () => {
    expect(input.press('ArrowLeft')).toBe(true);
  });

  it('uses the most recently pressed key when several are held', () => {
    input.press('ArrowLeft');
    input.press('ArrowDown');
    expect(input.current).toBe('down');
  });

  it('falls back to the previously held key when the newest is released', () => {
    input.press('ArrowLeft');
    input.press('ArrowDown');
    input.release('ArrowDown');
    expect(input.current).toBe('left');
  });

  it('keeps the newest direction when an older key is released', () => {
    input.press('ArrowLeft');
    input.press('ArrowDown');
    input.release('ArrowLeft');
    expect(input.current).toBe('down');
  });

  it('keeps moving while another key for the same direction is held', () => {
    input.press('KeyW');
    input.press('ArrowUp');
    input.release('ArrowUp');
    expect(input.current).toBe('up');
  });

  it('moves a re-pressed key to the front without duplicating it', () => {
    input.press('ArrowLeft');
    input.press('ArrowDown');
    input.press('ArrowLeft'); // e.g. key repeat or a missed keyup
    expect(input.current).toBe('left');
    input.release('ArrowLeft');
    expect(input.current).toBe('down');
  });

  it('ignores releasing a key that was not held', () => {
    input.press('ArrowRight');
    input.release('ArrowUp');
    expect(input.current).toBe('right');
  });

  it('stops when every key is released', () => {
    input.press('ArrowLeft');
    input.press('ArrowDown');
    input.release('ArrowLeft');
    input.release('ArrowDown');
    expect(input.current).toBeNull();
  });

  it('clear() releases everything', () => {
    input.press('ArrowLeft');
    input.press('KeyW');
    input.clear();
    expect(input.current).toBeNull();
  });
});
