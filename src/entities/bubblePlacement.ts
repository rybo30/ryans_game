/**
 * Where a speech bubble goes, so that its words are always readable: above
 * the speaker's head if it fits on screen there, under their feet if not,
 * and never past an edge of the screen. No Phaser code.
 */

export interface View {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BubblePlace {
  /** The middle of the bubble's bottom edge. */
  x: number;
  y: number;
  /** Whether the tail is on top of the bubble (it's under the speaker) or below it. */
  under: boolean;
  /** How far the tail is from the bubble's middle, so it still points at the speaker. */
  tailX: number;
}

/** How far above (or below) the middle of the speaker the bubble's near edge is. */
const HEAD_ROOM = 10;
/** The least space between a bubble and the edge of the screen (the tail's own length, and a little). */
const EDGE = 4;
/** How near the tail can come to the bubble's rounded corners. */
const TAIL_INSET = 6;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

export function placeBubble(speaker: { x: number; y: number }, size: { width: number; height: number }, view: View): BubblePlace {
  const half = size.width / 2;
  const x = clamp(speaker.x, view.left + EDGE + half, view.right - EDGE - half);
  const above = speaker.y - HEAD_ROOM;
  const under = above - size.height < view.top + EDGE;
  const y = clamp(under ? speaker.y + HEAD_ROOM + size.height : above, view.top + EDGE + size.height, view.bottom - EDGE);
  const reach = Math.max(0, half - TAIL_INSET);
  return { x, y, under, tailX: clamp(speaker.x - x, -reach, reach) };
}

/** Whether someone is on screen, or no more than `margin` pixels off it. */
export function isNearView(at: { x: number; y: number }, view: View, margin: number): boolean {
  return at.x > view.left - margin && at.x < view.right + margin && at.y > view.top - margin && at.y < view.bottom + margin;
}
