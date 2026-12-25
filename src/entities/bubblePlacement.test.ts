import { describe, expect, it } from 'vitest';
import { isNearView, placeBubble } from './bubblePlacement';

const VIEW = { left: 100, right: 420, top: 200, bottom: 380 };
const SIZE = { width: 90, height: 40 };

describe('where a speech bubble goes', () => {
  it("is just above the speaker's head when there's room", () => {
    expect(placeBubble({ x: 260, y: 300 }, SIZE, VIEW)).toEqual({ x: 260, y: 290, under: false, tailX: 0 });
  });

  it('goes under a speaker at the top of the screen, pointing up at them', () => {
    const place = placeBubble({ x: 260, y: 215 }, SIZE, VIEW);
    expect(place.under).toBe(true);
    expect(place.y - SIZE.height).toBeGreaterThan(215);
  });

  it('is wholly on screen wherever the speaker is, even off it', () => {
    for (let x = 0; x <= 520; x += 10) {
      for (let y = 100; y <= 480; y += 10) {
        const place = placeBubble({ x, y }, SIZE, VIEW);
        expect(place.x - SIZE.width / 2).toBeGreaterThanOrEqual(VIEW.left);
        expect(place.x + SIZE.width / 2).toBeLessThanOrEqual(VIEW.right);
        expect(place.y - SIZE.height).toBeGreaterThanOrEqual(VIEW.top);
        expect(place.y).toBeLessThanOrEqual(VIEW.bottom);
        expect(Math.abs(place.tailX)).toBeLessThan(SIZE.width / 2);
      }
    }
  });

  it('tells who is on screen or nearly', () => {
    expect(isNearView({ x: 260, y: 190 }, VIEW, 16)).toBe(true);
    expect(isNearView({ x: 260, y: 150 }, VIEW, 16)).toBe(false);
  });
});
