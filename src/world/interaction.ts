import { DIRECTION_VECTORS, type Direction } from './direction';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The point just in front of an actor, used to decide what they are
 * interacting with. `distance` is measured from the centre of the actor's
 * collision box in the direction they are facing.
 */
export function interactionPoint(center: Point, facing: Direction, distance: number): Point {
  const v = DIRECTION_VECTORS[facing];
  return { x: center.x + v.x * distance, y: center.y + v.y * distance };
}

/** A rectangle grown by `margin` on every side. */
export function inflateRect(rect: Rect, margin: number): Rect {
  return {
    x: rect.x - margin,
    y: rect.y - margin,
    width: rect.width + margin * 2,
    height: rect.height + margin * 2,
  };
}

/** Whether a point lies inside a rectangle (edges included). */
export function rectContains(rect: Rect, p: Point): boolean {
  return p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
}
