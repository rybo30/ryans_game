/**
 * The dialogue for the fights over the player's frozen businesses in
 * Chapter 9 (pitLots.ts). Claude's first draft, for Ryan to rewrite:
 * change any line here and it changes in the game. `{name}` is the
 * player, `{town}` a town and `{count}` how many businesses.
 */

import type { StoryCharacter } from './chapter4Lines';

/** Tuppence, straight after the getaway. */
export const FROZEN = [
  "Turn that radio up, love. ...Oh. Oh, that's not nice.",
  "The Council's frozen everything you own! Every shop! They're giving it all away at the fighting pits. Winner takes the lot!",
  "And they've shut the Presidential building so they can go and WATCH. You won't get in to warn anybody until it's all over.",
  "So fight for it! Nobody at a pit has ever told a policeman anything. Not even the time.",
];
export const RIDE = 'Hop in the back, love. Which pit first?';
export const RIDE_AGAIN = 'Back in the van! Where next?';
export const RIDE_BACK = "That's the last of them! The Council will be back in their chairs by now. Shall we go and ruin their afternoon?";
export const DRIVING = 'Tuppence takes the back roads. Some of them are fields.';

export const PIT_PROMPT = 'Fight for your businesses';
export const DOOR_SHUT = "The doors are locked. A sign says 'CLOSED: GONE TO THE PITS'. The Council won't be back until your businesses have all been fought for.";

export interface Champion extends StoryCharacter {
  /** In the order they come out. */
  team: readonly string[];
  challenge: string;
  /** Said if the player wins, and if they lose. */
  beaten: string;
  gloats: string;
}

/** The Council's champions, easiest first: whichever pit the player goes to first gets the first. */
export const CHAMPIONS: readonly Champion[] = [
  {
    id: 'story-champion-gerald',
    name: 'Gerald',
    occupation: 'Temporary champion',
    appearance: { skin: 0xf1c27d, hair: 0xa8432a, shirt: 0x8a8a8a, legs: 0x4a4a4a },
    team: ['vulcanstag', 'hydroctopus', 'terragator', 'pterohawk', 'pyrowasp'],
    challenge: "I'm from the agency. They said 'light office work'. Is that a LION?",
    beaten: "I'm putting this on my timesheet.",
    gloats: 'I won? I WON! Does this mean I get the job?',
  },
  {
    id: 'story-champion-velma',
    name: 'Velma Vault',
    occupation: 'Repossessions',
    appearance: { skin: 0x8d5524, hair: 0x1c1a19, shirt: 0x5a1f2f, legs: 0x1c1c22, hairStyle: 'long' },
    team: ['ashlynx', 'hydroctopus', 'cragwombat', 'zephyralbatross', 'vulcanstag'],
    challenge: "I took a man's front door once. While he was knocking on it.",
    beaten: 'Fine. Keep your shops. I still have the door.',
    gloats: "Sign here, here, and here. That's a lovely pen. I'll be taking the pen.",
  },
  {
    id: 'story-champion-ash',
    name: 'Ash Ledger',
    occupation: 'Tax wrestler',
    appearance: { skin: 0xd19a66, hair: 0x8a4fc4, shirt: 0x2f5d3a, legs: 0x1c1c22, hairStyle: 'mohawk' },
    team: ['pyrowasp', 'pelagicorca', 'stonepangolin', 'cyclofalcon', 'mosacroc'],
    challenge: 'Two things are certain in life. I am the OTHER one.',
    beaten: "You've been carrying the one this whole time, haven't you?",
    gloats: "And after deductions, that leaves you with... let's see... trousers.",
  },
  {
    id: 'story-champion-baron',
    name: 'The Baron of Beige',
    occupation: 'Wrestles under a stage name',
    appearance: { skin: 0xe0ac69, hair: 0xdddddd, shirt: 0xc8b48a, legs: 0xc8b48a },
    team: ['vulcanram', 'stonepangolin', 'pelagicorca', 'stratojay', 'terragator', 'aquacrab'],
    challenge: 'FEAR THE BEIGE! It goes with EVERYTHING!',
    beaten: 'Undone... by a bold colour...',
    gloats: 'Another victory for sensible neutrals!',
  },
  {
    id: 'story-champion-mother',
    name: 'Mother Ironside',
    occupation: "The Captain's mum",
    appearance: { skin: 0xf6d5b8, hair: 0xdddddd, shirt: 0x23305c, legs: 0x1b2140, hairStyle: 'long' },
    team: ['terrabison', 'pelagiseal', 'zephyrhawk', 'cinderfox', 'aquacrab', 'stonepangolin'],
    challenge: "You're the one who hurt my little boy's feelings on that submarine. He had to have soup.",
    beaten: "Well. You've got manners, at least. You waited for me to put my glasses down.",
    gloats: "That's for my boy. Now wash your hands.",
  },
];
