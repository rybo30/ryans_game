/**
 * Chapter 7's dialogue (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the researcher travels with the player to catch the other
 * three Legendaries. Claude's first draft, for Ryan to rewrite: change any
 * line here and it changes in the game.
 *
 * Placeholders: `{name}`, `{rival}`, `{researcher}`, `{legend}` (the first
 * Legendary the player caught).
 */

import type { ElementType } from '../creatures/elements';

/** What the researcher says as the two of them first see each Legendary. */
export const SIGHTINGS: Readonly<Record<ElementType, readonly string[]>> = {
  earth: ["{name}. That's not a rock.", "That's its elbow. Titanolith! It's been asleep so long there are smaller rocks living on it."],
  air: ['Shh. Tempestrix! It built this whole nest itself. And, yes, that is a van.', 'If it sneezes, hold on to a tree. Or me. Either is fine.'],
  fire: ["Volcanoth! It's snoring smoke rings. I had marshmallows ready for this exact moment.", 'I ate them on the way. Sorry.'],
  water: ['Abyssaur! Look at its little light! It drank a boat, {name}. A whole boat.', "I'm not scared. I'm just standing behind you for the view."],
};

export interface WalkTalk {
  lines: readonly string[];
  answers: readonly { id: string; label: string; reply: string }[];
}

/**
 * After each catch, the two of them talk. In this order, whichever
 * Legendary comes first. What the player answers is remembered, for the end
 * of the chapter.
 */
export const WALK_TALKS: readonly WalkTalk[] = [
  {
    lines: [
      'It ate out of your hand! They never do that. They usually eat the hand.',
      'You know, before you came along I talked to trees all day. They were good listeners. No jokes, though.',
      'Do you like it? Travelling together, I mean?',
    ],
    answers: [
      { id: 'warm', label: 'Best part of my day', reply: "Mine too! I mean, noted. I'm noting it. In the notebook. Twice." },
      { id: 'tease', label: 'You do snore a bit', reply: 'That is the Aquacrab! ...Mostly the Aquacrab.' },
      { id: 'cool', label: "It's useful", reply: "Useful! That's... yes. That's what everyone says about plasters." },
    ],
  },
  {
    lines: [
      "Three Legendaries. My old professor said I'd never even find one. I'm going to send him a photo. Of my face.",
      "{rival} wrote to me, you know. Offered me a job. A big laboratory, and a hat.",
      'What do you think I should say?',
    ],
    answers: [
      { id: 'warm', label: 'Stay. I need you', reply: "Oh. Good. Because I'd already used the letter to line the Aquacrab's hood." },
      { id: 'tease', label: 'Is it a good hat?', reply: "It's a VERY good hat, {name}. That's what makes me so suspicious." },
      { id: 'cool', label: "That's up to you", reply: "Right. Yes. Up to me. I'll... have a think, then." },
    ],
  },
  {
    lines: [
      "That's all of them. All four! Nobody has ever done that. There isn't even a word for it. I checked.",
      "So the research is finished. I don't really have a reason to follow you around any more.",
      '...Do I?',
    ],
    answers: [
      { id: 'warm', label: 'You never needed one', reply: "Then I'm staying. For no reason at all. It's the best reason I've ever had." },
      { id: 'tease', label: 'Who else has plasters?', reply: "Ha! So it's true. You only love me for my plasters. ...I said love. Ignore that. Look, a bird!" },
      { id: 'cool', label: "There's still {rival}", reply: "{rival}. Yes. Right. Work first. I'll get my foam finger." },
    ],
  },
];

/** What the researcher says if the player turns round to talk to them. */
export const CHATTER: readonly string[] = [
  "I'm right behind you. Not in a creepy way. In a scientific way.",
  'The Aquacrab likes you. It pinched me and not you. That means a lot.',
  'If anyone gets hurt, I have forty plasters and one very strong opinion about rest.',
  "I've named this chapter of my notes 'Us'. As in the expedition. Us, the expedition.",
];

/** Over their head as they heal the player's creatures: after a knockout, or just some scratches. `{creature}` is one that fell. */
export const PATCHED_UP = { fallen: 'Up you get, {creature}! Good as new.', hurt: 'All patched up!' } as const;
