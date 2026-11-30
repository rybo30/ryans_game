/** One option in a choice at the end of a conversation. */
export interface ChoiceOption {
  /** What the choice means to the game, e.g. a creature id. */
  id: string;
  /** What the player sees. */
  label: string;
}

/**
 * Steps through a list of dialogue lines one at a time. A conversation can
 * optionally end with a choice: while its last line is showing, the player
 * picks one of the options instead of simply closing the conversation.
 *
 * Contains no Phaser code so it can be unit tested.
 */
export class Conversation {
  private index = 0;
  private selected = 0;

  constructor(
    private readonly lines: readonly string[],
    readonly choices: readonly ChoiceOption[] = [],
  ) {
    if (lines.length === 0) throw new Error('A conversation needs at least one line');
  }

  /** The line currently being shown. */
  get line(): string {
    return this.lines[this.index];
  }

  /** Whether there are more lines after the current one. */
  get hasMore(): boolean {
    return this.index < this.lines.length - 1;
  }

  /** Whether the player is being asked to pick one of the choices right now. */
  get isChoosing(): boolean {
    return !this.hasMore && this.choices.length > 0;
  }

  /** Index of the highlighted choice. */
  get selectedIndex(): number {
    return this.selected;
  }

  /** The highlighted choice, or null if there are no choices. */
  get selectedChoice(): ChoiceOption | null {
    return this.choices[this.selected] ?? null;
  }

  /** Move the highlight up (-1) or down (+1), wrapping around the ends. */
  moveSelection(delta: number): void {
    const n = this.choices.length;
    if (n === 0) return;
    this.selected = (((this.selected + delta) % n) + n) % n;
  }

  /**
   * Move to the next line. Returns false if the current line was the last
   * one, meaning the conversation is over (or, if `isChoosing`, that the
   * player now needs to confirm a choice).
   */
  advance(): boolean {
    if (!this.hasMore) return false;
    this.index++;
    return true;
  }
}
