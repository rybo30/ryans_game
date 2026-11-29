/**
 * Steps through a list of dialogue lines one at a time.
 * Contains no Phaser code so it can be unit tested.
 */
export class Conversation {
  private index = 0;

  constructor(private readonly lines: readonly string[]) {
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

  /**
   * Move to the next line. Returns false if the current line was the last
   * one, meaning the conversation is over.
   */
  advance(): boolean {
    if (!this.hasMore) return false;
    this.index++;
    return true;
  }
}
