/**
 * Chapter 2's dialogue, as Ryan wrote it (docs/dialogue/CHAPTER_2.md).
 * Change any line here and it changes in the game; nothing else needs to.
 *
 * These words in a line are swapped for the real thing as it's said:
 * - `{name}`: the player's name
 * - `{rival}`: the name the player gave the rival
 * - `{they}` `{them}` `{their}`: the rival's pronouns
 * - `{player-they}` `{player-them}` `{player-their}`: the player's pronouns
 * - `{owner}`: the Crestview owner in the scene
 */

import { pronounsOf, type Gender } from '../player/character';

/** Who says a line: the scene decides which real person that is. */
export type Ch2Speaker = 'knuckles' | 'rival' | 'player' | 'owner';

export interface Ch2Line {
  speaker: Ch2Speaker;
  text: string;
  /** Where something happens in the world as the line is said. */
  effect?: 'take-everything';
}

/** Scene 1: Knuckles Barr at the pit door, the first time the player walks up. */
export const KNUCKLES_GREETING: readonly Ch2Line[] = [
  { speaker: 'knuckles', text: 'Well... Well... Well...' },
  { speaker: 'knuckles', text: "It's been a long time since anyone's seen you around here." },
  { speaker: 'knuckles', text: "You're looking to fight in the Pits?" },
];

/** Scene 2, before the naming menu (no `{rival}` or rival pronouns yet). */
export const RIVAL_ASKS: readonly Ch2Line[] = [{ speaker: 'rival', text: 'Do you remember me?' }];

/** Scene 2, after the naming menu. */
export const RIVAL_MEETS: readonly Ch2Line[] = [
  { speaker: 'rival', text: "Nice fight! You might need some more practice before you're ready for the Colosseum." },
  { speaker: 'player', text: "Thanks! I'm ready for anything and anyone." },
  { speaker: 'rival', text: "Yeah... We'll see..." },
];

/** Scene 3: the betrayal. The owners, with the rival's help, take the player's pocket money and every business and building they own. */
export const BETRAYAL: readonly Ch2Line[] = [
  { speaker: 'rival', text: 'Is this the one who threatened you today?' },
  { speaker: 'owner', text: "Yep, that's {player-them}!" },
  { speaker: 'rival', text: 'Hahaha, I thought you were smarter than this!' },
  { speaker: 'rival', text: "Take everything in {player-their} pockets. I'll make sure {player-they} can't go anywhere.", effect: 'take-everything' },
  { speaker: 'owner', text: 'You think you can just steal from us and get away with it?' },
  { speaker: 'rival', text: "You're pathetic. Not even a challenge." },
  // (Claude's closing lines, 2026-12-20, with the user's go-ahead: the scene ends Chapter 2.)
  { speaker: 'owner', text: "And don't come back! We have a residents' association!" },
  { speaker: 'rival', text: 'The road east is that way, {name}. Millwick takes anybody. Even you.' },
];

/** What a line's placeholders are filled with. Anything left out stays as written. */
export interface LineWords {
  name: string;
  playerGender: Gender;
  rival?: string;
  rivalGender?: Gender;
  owner?: string;
  /** Chapter 3's councillor in Millwick. */
  politician?: string;
}

/** A line with its placeholders filled in. */
export function fillLine(text: string, words: LineWords): string {
  const player = pronounsOf(words.playerGender);
  const rival = words.rivalGender ? pronounsOf(words.rivalGender) : null;
  const swaps: Record<string, string | undefined> = {
    name: words.name,
    rival: words.rival,
    owner: words.owner,
    politician: words.politician,
    they: rival?.they,
    them: rival?.them,
    their: rival?.their,
    'player-they': player.they,
    'player-them': player.them,
    'player-their': player.their,
  };
  return text.replace(/\{([a-z-]+)\}/g, (whole, key: string) => swaps[key] ?? whole);
}
