/**
 * The one-scene subplots (the user's ideas, 2026-12-24). To add one: write it here and put it in SUBPLOTS. The longer,
 * W-shaped ones are in wStoryDeck.ts.
 *
 * In any text, a part's key in braces is the first name of whoever is playing it (so {owner}, {drunk}), {place} and
 * {PLACE} are what sort of place it is, {a.gang} is the name of a's gang ({a.Gang} to start a sentence) and {a.town} their
 * town, and {creature} is the creature's kind. Anyone at all may be playing a part, so
 * the lines never say "he" or "she". Positions are in tiles from the middle of the scene.
 */

import type { Subplot } from './subplots';

const LAST_ORDERS: Subplot = {
  id: 'last-orders',
  setting: ['tavern'],
  roles: { drunk: ['unemployed', 'worker', 'catcher', 'shop-owner', 'politician'] },
  cast: [
    { key: 'owner', kind: 'owner', at: { x: 0, y: 0 } },
    { key: 'drunk', kind: 'real', at: { x: 2, y: 0 } },
  ],
  lines: [
    { who: 'drunk', text: "You can't cut ME off! I'm your besht cushtomer!" },
    { who: 'owner', text: "You're my loudest customer, {drunk}. Go home." },
    { who: 'drunk', text: "I've only had... *counts fingers* ...all of them!" },
    { who: 'owner', text: 'Easy now. Have a glass of water. On the house.' },
    { who: 'drunk', text: 'WATER?! In a {PLACE}?!' },
    { who: 'drunk', text: 'Take THISH!', punches: 'owner' },
    { who: 'owner', text: 'Ow! My nose! That was my good nose!' },
    { who: 'drunk', text: "There'sh plenty more where that came from! Both of you! Hold shtill!" },
    { who: 'owner', text: "There's only one of me, {drunk}." },
  ],
  ask: '{drunk} has just remembered about fists. {owner} is looking round for help.',
  options: [
    {
      id: 'owner',
      label: 'Stand up for {owner}',
      needsFighter: true,
      then: () => ({
        fight: {
          against: '{drunk}',
          foes: [{ speciesId: 'cragwombat', levelShare: 0.85 }],
          won: {
            id: 'helped-owner',
            lines: [
              { who: 'drunk', text: "I wash jusht leaving. I've got a... a thing. A bed." },
              { who: 'owner', text: "Thank you! Here, take this. And you're drinking free next time. WATER, free." },
            ],
            effects: { feelings: [['owner', 'player', 20]], pays: [{ from: 'owner', to: 'player', coins: 15 }] },
            notice: '{owner} gave you {paid} coins, and won’t forget it.',
          },
          lost: {
            id: 'lost-to-drunk',
            lines: [
              { who: 'drunk', text: 'Undefeated! Shomebody write that down!' },
              { who: 'owner', text: 'Well, you tried. More than anyone else did.' },
            ],
            effects: { feelings: [['owner', 'player', 10]] },
          },
        },
      }),
    },
    {
      id: 'drunk',
      label: 'Back {drunk} up',
      needsFighter: true,
      then: () => ({
        fight: {
          against: '{owner}',
          foes: [{ speciesId: 'mastowolf', levelShare: 0.95 }],
          won: {
            id: 'helped-drunk',
            lines: [
              { who: 'owner', text: 'All right, all right! Take the till money and GO!' },
              { who: 'drunk', text: 'You are my besht friend. What wash your name?' },
            ],
            effects: { feelings: [['owner', 'player', -30]], pays: [{ from: 'owner', to: 'player', coins: 25 }], notoriety: 10 },
            notice: '{owner} paid you {paid} coins to go away. Word gets around.',
          },
          lost: {
            id: 'lost-to-owner',
            lines: [
              { who: 'owner', text: "You're BOTH barred!" },
              { who: 'drunk', text: 'Barred? Then where do I shleep?' },
            ],
            effects: { feelings: [['owner', 'player', -20]], notoriety: 5 },
          },
        },
      }),
    },
    {
      id: 'calm',
      label: 'Calm them both down',
      then: (luck) =>
        luck < 0.6
          ? {
              ending: {
                id: 'calmed',
                lines: [
                  { who: 'drunk', text: "You're right. I'm shorry. I love you, {owner}. I love thish WALL." },
                  { who: 'owner', text: 'Go home, {drunk}. Not that way. That way.' },
                ],
                effects: { feelings: [['owner', 'player', 10]] },
                notice: 'You talked them down. {owner} likes you a little more.',
              },
            }
          : {
              ending: {
                id: 'calm-failed',
                lines: [
                  { who: 'drunk', text: "Who ashked YOU?! I'm taking my cushtom elshewhere!" },
                  { who: 'owner', text: "Best news I've had all week. Thanks for trying." },
                ],
                effects: { feelings: [['owner', 'player', 5]] },
              },
            },
    },
  ],
  ignored: {
    id: 'ignored',
    lines: [
      { who: 'drunk', text: 'Oh. The ground is shpinning. Good night.' },
      { who: 'owner', text: 'Every single night.' },
    ],
  },
  blasted: { owner: 'My {PLACE}! Take it, take the money!', drunk: "I'm never drinking again. Ow. Ow. Ow." },
};

/** Insults anybody could throw at anybody. Which come up, and from whom, is different every time. */
const INSULTS = [
  'You couldn’t menace a bus queue!',
  'I’ve been mugged by better dressed pigeons!',
  'My nan’s knitting group is tougher than you!',
  'You smell like a wet library!',
  'Is that your face, or did you lose a bet?',
  'I’ve seen scarier things in a salad!',
  'You’d get lost in a corridor!',
  'Your getaway car has a learner sticker!',
  'You wrote “thank you” on a ransom note!',
  'Who does your threats? They need more commas!',
  'You’ve got the menace of a damp biscuit!',
  'I heard you wait for the green man on a getaway!',
  'You robbed a shop and left a TIP!',
  'You couldn’t find trouble with a map!',
  'Even your shadow walks a bit behind you!',
  'Your creature told mine you cry at adverts!',
  'You brought a packed lunch to a turf war!',
  'I’ve had tougher yoghurts!',
  'You’re the reason instructions have pictures!',
  'Your secret hideout has a WELCOME mat!',
] as const;

/** Feeble replies. */
const COMEBACKS = ['That’s... that’s actually quite hurtful.', 'I was going to say that about YOU!', 'You take that back! Or say it slower, I’m writing it down!', 'It was ONE time!', 'Who told you that?!', 'Joke’s on you, I’m into that!', 'My therapist said you’d say that!'] as const;

/** Two of the world's real gangs, at each other's throats. (They were made-up gangs at first; the user, 2026-12-25: funnier if they're real.) */
const TURF_WAR: Subplot = {
  id: 'turf-war',
  setting: ['street'],
  roles: { a: ['gang-member'], a2: ['gangOf:a'], b: ['rivalOf:a'], b2: ['gangOf:b'] },
  cast: [
    { key: 'a', kind: 'real', at: { x: -2, y: 0 } },
    { key: 'a2', kind: 'real', at: { x: -3, y: 1 } },
    { key: 'b', kind: 'real', at: { x: 2, y: 0 } },
    { key: 'b2', kind: 'real', at: { x: 3, y: 1 } },
  ],
  lines: [
    { who: 'a', text: ['This street belongs to {a.gang}!', 'You’re standing on {a.gang}’s pavement!', 'Nobody told {a.gang} we had visitors!'] },
    { who: 'b', text: ['{a.Gang}? Is that a gang or a book club?', '{a.Gang}? I thought that was a band!', 'Ooh, {a.gang}. I’m shaking. It’s cold.'] },
    { who: 'a2', text: ['At least we’re not {b.gang}! Who picked THAT name?', '{b.Gang}! Did you lose a vote?', 'Say “{b.gang}” out loud and try not to laugh!'] },
    { who: 'b2', text: INSULTS },
    { who: 'a', text: INSULTS },
    { who: 'b', text: COMEBACKS },
    { who: 'a2', text: INSULTS },
    { who: 'b2', text: INSULTS },
    { who: 'b', text: ['Right. That’s it. Hold my sandwich.', 'Say that again, but closer!', 'I’ve run out of insults! You know what that means!'] },
  ],
  ask: '{a.Gang} and {b.gang} have nearly run out of insults. Then it’ll be creatures.',
  options: [
    {
      id: 'calm',
      label: 'Tell them all to calm down',
      then: (luck) => ({
        ending:
          luck < 0.5
            ? {
                id: 'calmed',
                lines: [
                  { who: 'a', text: 'Fine. I’ve got a thing at four anyway.' },
                  { who: 'b', text: 'Same time next week?' },
                ],
                effects: { items: { medicine: 1 }, feelings: [['a', 'b', 5]] },
                notice: '{a2} slipped you a medicine: “For your nerves.”',
              }
            : {
                id: 'calm-failed',
                lines: [
                  { who: 'b', text: 'Who even IS this?' },
                  { who: 'a', text: 'First thing we’ve ever agreed on.' },
                ],
                effects: { feelings: [['a', 'b', 5]] },
              },
      }),
    },
    {
      id: 'insult',
      label: 'Insult the lot of them, better',
      then: (luck) => ({
        ending:
          luck < 0.6
            ? {
                id: 'out-insulted',
                lines: [
                  { who: 'a', text: 'That was... that was BEAUTIFUL.' },
                  { who: 'b2', text: 'I’m going home to think about my life.' },
                  { who: 'a2', text: 'Can you write that one down for us?' },
                ],
                effects: { feelings: [['a', 'player', 10], ['b', 'player', 10]], items: { revive: 1 } },
                notice: 'Both gangs respect that. {a} gave you a revive.',
              }
            : {
                id: 'too-far',
                lines: [
                  { who: 'b', text: 'Whoa. You can’t say that about somebody’s MUM.' },
                  { who: 'a', text: 'Too far. We’re all leaving. Together.' },
                ],
                effects: { feelings: [['a', 'player', -10], ['b', 'player', -10], ['a', 'b', 10]] },
                notice: 'You’ve brought them together. They both hate you.',
              },
      }),
    },
    {
      id: 'side-a',
      label: 'Side with {a.gang}',
      needsFighter: true,
      then: () => ({
        fight: {
          against: '{b.Gang}',
          foes: [
            { speciesId: 'stratoswift', levelShare: 0.7 },
            { speciesId: 'pyrowasp', levelShare: 0.75 },
          ],
          won: {
            id: 'won-for-a',
            lines: [
              { who: 'b', text: 'We’re not running away! We’re leaving QUICKLY!' },
              { who: 'a', text: 'Lovely work. Here. Tell people it was us.' },
            ],
            effects: { items: { medicine: 1, revive: 1 }, notoriety: 5, feelings: [['a', 'player', 15], ['a2', 'player', 10], ['b', 'player', -15], ['b2', 'player', -10]] },
            exits: { b: 'limp', b2: 'limp' },
            notice: '{a} gave you a medicine and a revive. Brawling in the street has raised your notoriety.',
          },
          lost: {
            id: 'lost-for-a',
            lines: [
              { who: 'b', text: 'And tell your friends! Do you HAVE friends?' },
              { who: 'a', text: 'We’ve never seen this person before.' },
            ],
            effects: { notoriety: 5, feelings: [['b', 'player', -5]] },
          },
        },
      }),
    },
    {
      id: 'side-b',
      label: 'Side with {b.gang}',
      needsFighter: true,
      then: () => ({
        fight: {
          against: '{a.Gang}',
          foes: [
            { speciesId: 'terratortoise', levelShare: 0.7 },
            { speciesId: 'mosacroc', levelShare: 0.75 },
          ],
          won: {
            id: 'won-for-b',
            lines: [
              { who: 'a', text: 'Retreat! Slowly! With DIGNITY! Ow!' },
              { who: 'b', text: 'You’re all right, you. Have these.' },
            ],
            effects: { items: { medicine: 1, revive: 1 }, notoriety: 5, feelings: [['b', 'player', 15], ['b2', 'player', 10], ['a', 'player', -15], ['a2', 'player', -10]] },
            exits: { a: 'limp', a2: 'limp' },
            notice: '{b} gave you a medicine and a revive. Brawling in the street has raised your notoriety.',
          },
          lost: {
            id: 'lost-for-b',
            lines: [
              { who: 'a', text: 'And THAT is why it’s our street.' },
              { who: 'b', text: 'We were winning until you helped.' },
            ],
            effects: { notoriety: 5, feelings: [['a', 'player', -5]] },
          },
        },
      }),
    },
    {
      id: 'everyone',
      label: 'Fight the lot of them',
      needsFighter: true,
      then: () => ({
        fight: {
          against: 'Both gangs',
          foes: [
            { speciesId: 'terratortoise', levelShare: 0.5 },
            { speciesId: 'stratoswift', levelShare: 0.55 },
            { speciesId: 'pyrowasp', levelShare: 0.6 },
            { speciesId: 'mosacroc', levelShare: 0.65 },
          ],
          won: {
            id: 'beat-everyone',
            lines: [
              { who: 'a', text: 'All of us?! At ONCE?!' },
              { who: 'b2', text: 'I’m retraining as a florist.' },
            ],
            effects: { items: { medicine: 2, revive: 2 }, notoriety: 10, feelings: [['a', 'player', -10], ['b', 'player', -10]] },
            exits: { a: 'limp', a2: 'limp', b: 'limp', b2: 'limp' },
            notice: 'They dropped 2 medicine and 2 revives on the way out. Your notoriety went up.',
          },
          lost: {
            id: 'lost-to-everyone',
            lines: [
              { who: 'a2', text: 'That was fun. We should do this more often.' },
              { who: 'b', text: 'Honestly? Great for morale.' },
            ],
            effects: { notoriety: 5, feelings: [['a', 'b', 10]] },
          },
        },
      }),
    },
  ],
  ignored: {
    id: 'ignored',
    lines: [
      { who: 'a2', text: 'The last bus is here. It’s the LAST BUS.' },
      { who: 'a', text: 'This isn’t over! It’s just late!' },
      { who: 'b', text: 'Budge up. We’re on that bus too.' },
    ],
  },
  blasted: { a: 'My good jacket!', a2: 'I only came for the insults!', b: 'I’d like to go home now!', b2: 'That was NOT in the plan!' },
};

/** Every one-scene subplot there is. */
export const SUBPLOTS: readonly Subplot[] = [LAST_ORDERS, TURF_WAR];
