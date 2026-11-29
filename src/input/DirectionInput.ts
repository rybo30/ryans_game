export type Direction = 'up' | 'down' | 'left' | 'right';

/** Keyboard codes (KeyboardEvent.code) for each direction. */
export const KEY_DIRECTIONS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

/**
 * Tracks which movement keys are held and resolves them to a single
 * direction for four-way movement: the most recently pressed key wins, and
 * releasing it falls back to whichever held key was pressed before it.
 *
 * Contains no Phaser code so it can be reused and unit tested.
 */
export class DirectionInput {
  /** Held movement key codes, oldest first. */
  private held: string[] = [];

  /** Record a key press. Returns false if the key is not a movement key. */
  press(code: string): boolean {
    if (!(code in KEY_DIRECTIONS)) return false;
    this.release(code);
    this.held.push(code);
    return true;
  }

  release(code: string): void {
    this.held = this.held.filter((c) => c !== code);
  }

  /** Release everything, e.g. when the window loses focus. */
  clear(): void {
    this.held = [];
  }

  /** The direction to move in, or null if nothing is held. */
  get current(): Direction | null {
    const last = this.held[this.held.length - 1];
    return last === undefined ? null : KEY_DIRECTIONS[last];
  }
}
