/**
 * Chapter 5's dialogue and its story-only gang (docs/STORYLINE.md, decided
 * with the user 2026-12-22). Claude's first draft, for Ryan to rewrite:
 * change any line or name here and it changes in the game.
 *
 * Placeholders, as in the other chapters: `{name}` the player's name,
 * `{owner}` the shop's owner.
 */

import type { StoryCharacter } from './chapter4Lines';

/** The gang, as the lines, the goal and the news say it. */
export const TOWN_HALL_GANG = { id: 'story-claw-and-order', name: 'Claw & Order' } as const;

/**
 * Claw & Order: a story-only gang of creature protectors, nothing to do
 * with the rival or the Weir Wolves. They aren't in the world and own
 * nothing in it, but the damage they do is real.
 */
export const CLAW_AND_ORDER: readonly StoryCharacter[] = [
  { id: 'story-claw-biscuit', name: 'Biscuit Malone', occupation: 'Claw & Order', appearance: { skin: 0xf1c27d, hair: 0xb5532a, shirt: 0x5b3a6e, legs: 0x23232b, hat: 'beanie' } },
  { id: 'story-claw-tiny', name: 'Tiny Pruitt', occupation: 'Claw & Order', appearance: { skin: 0x9c6640, hair: 0x1c1a19, shirt: 0x5b3a6e, legs: 0x3a3a44 } },
  { id: 'story-claw-ottoline', name: 'Ottoline Crabb', occupation: 'Claw & Order', appearance: { skin: 0xd19a66, hair: 0xdddddd, shirt: 0x5b3a6e, legs: 0x23232b, hat: 'cap' } },
];

export interface Ch5Line {
  /** `owner`, `player`, or one of the gang's ids. */
  speaker: string;
  text: string;
  effect?: 'wreck';
}

/** The gang wrecks the town's shops while the new councillor watches. */
export const SHOP_WRECKED: readonly Ch5Line[] = [
  { speaker: 'owner', text: "Councillor {name}! Do something! They're going to smash my shop!" },
  { speaker: 'story-claw-ottoline', text: "Nothing personal, {owner}. It's your council we can't stand." },
  { speaker: 'story-claw-tiny', text: 'We only hurt buildings. Buildings and feelings.' },
  { speaker: 'story-claw-biscuit', text: 'Claw & Order! Redecorate the high street!', effect: 'wreck' },
  { speaker: 'owner', text: 'My shop! I only finished paying for the shelves on Tuesday!' },
  { speaker: 'story-claw-ottoline', text: 'Ask your new friends at Town Hall what they do to creatures, councillor.' },
  { speaker: 'story-claw-biscuit', text: "We'll be back. Tiny, stop apologising to the door." },
  { speaker: 'owner', text: "I'm ruined. {name}, you're on the council. Just make me an offer. Any offer." },
];

/** The gang strikes again, if every offer ran out before the player bought one. */
export const SHOP_WRECKED_AGAIN: readonly Ch5Line[] = [
  { speaker: 'owner', text: 'Not again! Councillor, they came back!' },
  { speaker: 'story-claw-biscuit', text: 'We said we would. Claw & Order keeps its appointments!', effect: 'wreck' },
  { speaker: 'owner', text: "That's it. I'm done. Make me an offer, {name}. Please." },
];
