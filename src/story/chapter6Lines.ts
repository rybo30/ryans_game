/**
 * Chapter 6's dialogue (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the researcher the player falls for, met on the way to the
 * first Legendary. Claude's first draft, for Ryan to rewrite: change any
 * line here and it changes in the game.
 *
 * Placeholders: `{name}` the player's name, `{researcher}` theirs,
 * `{legend}` the Legendary's, `{rival}` the rival's.
 */

import type { Side } from './townHallChoice';

/** Over the screen where the player makes the researcher. */
export const RESEARCHER_MENU_TITLE = 'Someone is up ahead, whispering to a tree. Who are they?';
export const RESEARCHER_JOB = 'Creature researcher';
export const SPECIAL_FOOD_NAME = 'Special food';

/** The first meeting. What the researcher makes of the player's choice at Town Hall goes third. */
export const MEETING: readonly string[] = [
  "Shh! Don't move. ...Sorry, not you. There's an Aquacrab asleep in my hood.",
  "I'm {researcher}. I check the health of every creature in the reserves. They never say thank you.",
  '{opinion}',
  'Something enormous is asleep in the hollow behind me. I tried to measure its snore. It broke the machine.',
  "It's {legend}. A Legendary. There is only one in the whole world, and it is dribbling on my notes.",
  "If the wrong people find it, it ends up in a cage. So I have to ask. Why are you here?",
];

export const OPINION: Readonly<Record<Side, string>> = {
  gang: "Wait, you're {name}! Your Town Hall fell down, and you went for a walk. I like your priorities.",
  politicians: "Wait, you're {name}! You saved all those politicians. Well. Nobody's perfect.",
};

/** What the player can say, and what the researcher says back. The answer is remembered, for the romance later. */
export const ANSWERS = [
  { id: 'care', label: 'To keep it safe', reply: 'Good answer. I had a very large net ready for a bad one.' },
  { id: 'charm', label: 'For it. But the company is better', reply: "Oh! I, um. I've dropped my clipboard. ...I'm holding my clipboard." },
  { id: 'blunt', label: 'To catch it first', reply: 'Honest. Terrifying, but honest. I can work with that.' },
] as const;

/** After the answer: the special food, and the player's creatures patched up. */
export const GIFT: readonly string[] = [
  "Take my special food. It took me four years to get the recipe right. {legend} won't touch anything else.",
  "Just walk up and offer it. No need to hurt it. It's more stomach than monster, really.",
  "I've patched up your creatures. Come back any time they're hurt. Or if they're not. I'm usually here.",
];

export const PATCH_UP = 'Oh, you poor things! Not you, {name}. Well, a bit you. There, all better. Try again!';
export const WAITING = "It's still asleep in the hollow. Walk up and offer my special food. And {name}? Be careful.";

/** Straight after the catch. */
export const CAUGHT: readonly string[] = [
  "It ate it! It ATE it! Four years, {name}! I'm not crying, I'm allergic to success.",
  "Look at that. It trusts you. I think I do too. Scientifically speaking.",
  "Keep it safe. And come and find me again, won't you? For the research.",
  "Oh! This was nailed to my tree. 'TONIGHT AT THE COLOSSEUM: {rival} FLATTENS {name}.' Do you know about this?",
];
export const AFTERWARDS = "I'm still writing this up. So far it just says 'WOW' forty times. How is {legend}?";
