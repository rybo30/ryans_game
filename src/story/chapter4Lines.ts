/**
 * Chapter 4's dialogue and its one story-only character (docs/STORYLINE.md,
 * decided with the user 2026-12-22). Claude's first draft, for Ryan to
 * rewrite: change any line here and it changes in the game.
 *
 * Placeholders, as in the other chapters: `{name}` the player's name,
 * `{player-they}` `{player-them}` `{player-their}` the player's pronouns.
 */

import type { CharacterAppearance } from '../world/appearance';

/** A story-only character: drawn in scenes, never a person in the world. */
export interface StoryCharacter {
  id: string;
  name: string;
  occupation: string;
  appearance: CharacterAppearance;
}

/** The old catcher who tells the player the Legendary rumour. */
export const OLD_CATCHER: StoryCharacter = {
  id: 'story-old-catcher',
  name: 'Old Wick Marrow',
  occupation: 'Retired catcher',
  appearance: { skin: 0xd19a66, hair: 0xdddddd, shirt: 0x6b5a3a, legs: 0x3e3e2e, hat: 'straw-hat' },
};

export interface Ch4Line {
  /** `catcher` or `player`. */
  speaker: 'catcher' | 'player';
  text: string;
}

/** The rumour: the old catcher walks up after the player first owns a business in Chapter 4. */
export const LEGEND_RUMOUR: readonly Ch4Line[] = [
  { speaker: 'catcher', text: "A business owner now, eh? Then you've got time to listen to an old catcher." },
  { speaker: 'catcher', text: "Forty years I caught creatures. Never saw anything like what I saw in the reserve last spring." },
  { speaker: 'catcher', text: 'Big as a house. Glowing. The ground shook when it walked, and the trees leaned out of its way.' },
  { speaker: 'player', text: 'Which reserve?' },
  { speaker: 'catcher', text: "Ha! If I knew for certain, I'd be rich. And so would every councillor in the county." },
  { speaker: 'catcher', text: "Keep it quiet, {name}. Men in suits have been asking the same questions. And they don't ask nicely." },
];
