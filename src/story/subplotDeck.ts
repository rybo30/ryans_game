/**
 * The one-scene subplots (the user's ideas, 2026-12-24). To add one: write it here and put it in SUBPLOTS. The longer,
 * W-shaped ones are in wStoryDeck.ts.
 *
 * In any text, a part's key in braces is the first name of whoever is playing it (so {owner}, {drunk}), {place} and
 * {PLACE} are what sort of place it is, and {creature} is the creature's kind. Anyone at all may be playing a part, so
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

const TURF_WAR: Subplot = {
  id: 'turf-war',
  setting: ['street'],
  cast: [
    { key: 'mavis', kind: 'person', name: 'Mavis Crumb', occupation: 'Boss of the Mothballs', appearance: { skin: 0xf1c27d, hair: 0xd8d8d8, shirt: 0x8a5a8a, legs: 0x4a4a5a }, at: { x: -2, y: 0 } },
    { key: 'reg', kind: 'person', name: 'Reg Tweedy', occupation: 'The Mothballs', appearance: { skin: 0xd19a66, hair: 0xbfbfbf, shirt: 0x8a5a8a, legs: 0x5a4a3a, hat: 'cap' }, at: { x: -3, y: -1 } },
    { key: 'doris', kind: 'person', name: 'Doris Pike', occupation: 'The Mothballs', appearance: { skin: 0x9c6640, hair: 0xe8e8e8, shirt: 0x8a5a8a, legs: 0x4a4a5a }, at: { x: -3, y: 1 } },
    { key: 'chase', kind: 'person', name: 'Chase Sterling', occupation: 'Founder of the Disruptors', appearance: { skin: 0xf6d5b8, hair: 0x3a2a1a, shirt: 0x2a9d8f, legs: 0x1e1e1e }, at: { x: 2, y: 0 } },
    { key: 'tiff', kind: 'person', name: 'Tiff Banks', occupation: 'The Disruptors', appearance: { skin: 0xd19a66, hair: 0xe36fae, shirt: 0x2a9d8f, legs: 0x1e1e1e }, at: { x: 3, y: -1 } },
    { key: 'zed', kind: 'person', name: 'Zed Okoro', occupation: 'The Disruptors', appearance: { skin: 0x5c3a21, hair: 0x1c1a19, shirt: 0x2a9d8f, legs: 0x1e1e1e }, at: { x: 3, y: 1 } },
  ],
  lines: [
    { who: 'mavis', text: "This is Mothballs turf. Has been since before your mother was born. I know. I was there." },
    { who: 'chase', text: "Turf is a legacy concept. We're reimagining menace." },
    { who: 'doris', text: 'You couldn’t menace a bus queue!' },
    { who: 'tiff', text: 'Okay, wow. That shawl is a choice.' },
    { who: 'reg', text: 'I KNITTED that shawl!' },
    { who: 'zed', text: 'We’ve got a mission statement. What have YOU got?' },
    { who: 'mavis', text: 'A hip that tells me when there’s going to be trouble. And it’s killing me.' },
    { who: 'chase', text: 'Let’s circle back to that. WITH VIOLENCE.' },
    { who: 'doris', text: 'Hold my teeth, Reg.' },
  ],
  ask: 'The Mothballs and the Disruptors are about to go for each other in the middle of the street.',
  options: [
    {
      id: 'calm',
      label: 'Tell them all to calm down',
      then: (luck) =>
        luck < 0.5
          ? {
              ending: {
                id: 'calmed',
                lines: [
                  { who: 'mavis', text: 'Hmph. It IS nearly time for my programme.' },
                  { who: 'chase', text: 'We’ll call it a strategic partnership. Pending legal.' },
                ],
                effects: { items: { medicine: 1 } },
                notice: 'Doris slipped you a medicine: “For your nerves, love.”',
              },
            }
          : {
              ending: {
                id: 'calm-failed',
                lines: [
                  { who: 'tiff', text: 'Who even IS this?' },
                  { who: 'mavis', text: 'First thing we’ve ever agreed on. Come on, this street’s got too many busybodies.' },
                  { who: 'chase', text: 'Agreed. Same time tomorrow? I’ll send an invite.' },
                ],
              },
            },
    },
    {
      id: 'mothballs',
      label: 'Side with the Mothballs',
      needsFighter: true,
      then: () => ({
        fight: {
          against: 'The Disruptors',
          foes: [
            { speciesId: 'stratoswift', levelShare: 0.6 },
            { speciesId: 'pyrowasp', levelShare: 0.65 },
            { speciesId: 'aquacrab', levelShare: 0.7 },
          ],
          won: {
            id: 'sided-with-mothballs',
            lines: [
              { who: 'chase', text: "We're pivoting! To running away!" },
              { who: 'mavis', text: 'Lovely work. Have a boiled sweet. And this, for the creatures.' },
            ],
            effects: { items: { medicine: 1, revive: 1 }, notoriety: 5 },
            exits: { chase: 'limp', tiff: 'limp', zed: 'limp' },
            notice: 'Mavis gave you a medicine and a revive. Brawling in the street has raised your notoriety.',
          },
          lost: {
            id: 'lost-to-disruptors',
            lines: [
              { who: 'chase', text: 'And THAT is what we call market fit.' },
              { who: 'mavis', text: 'Useless. In my day, helpers helped.' },
            ],
            effects: { notoriety: 5 },
          },
        },
      }),
    },
    {
      id: 'disruptors',
      label: 'Side with the Disruptors',
      needsFighter: true,
      then: () => ({
        fight: {
          against: 'The Mothballs',
          foes: [
            { speciesId: 'terratortoise', levelShare: 0.6 },
            { speciesId: 'stegobear', levelShare: 0.65 },
            { speciesId: 'mosacroc', levelShare: 0.7 },
          ],
          won: {
            id: 'sided-with-disruptors',
            lines: [
              { who: 'mavis', text: 'My HIP! Retreat! Slowly! Reg, get the car!' },
              { who: 'chase', text: 'Huge. We’re paying you in exposure. And also this.' },
            ],
            effects: { items: { medicine: 1, revive: 1 }, notoriety: 5 },
            exits: { mavis: 'limp', reg: 'limp', doris: 'limp' },
            notice: 'Chase gave you a medicine and a revive. Brawling in the street has raised your notoriety.',
          },
          lost: {
            id: 'lost-to-mothballs',
            lines: [
              { who: 'doris', text: 'And stay down, dear.' },
              { who: 'chase', text: 'We’ll be going in a different direction. That direction. Quickly.' },
            ],
            effects: { notoriety: 5 },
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
            { speciesId: 'terratortoise', levelShare: 0.45 },
            { speciesId: 'stratoswift', levelShare: 0.45 },
            { speciesId: 'stegobear', levelShare: 0.5 },
            { speciesId: 'pyrowasp', levelShare: 0.5 },
            { speciesId: 'mosacroc', levelShare: 0.55 },
            { speciesId: 'aquacrab', levelShare: 0.55 },
          ],
          won: {
            id: 'beat-everyone',
            lines: [
              { who: 'mavis', text: 'All of us?! At ONCE?!' },
              { who: 'chase', text: 'I’m updating my CV.' },
            ],
            effects: { items: { medicine: 2, revive: 2 }, notoriety: 10 },
            exits: { mavis: 'limp', reg: 'limp', doris: 'limp', chase: 'limp', tiff: 'limp', zed: 'limp' },
            notice: 'They dropped 2 medicine and 2 revives on the way out. Your notoriety went up.',
          },
          lost: {
            id: 'lost-to-everyone',
            lines: [
              { who: 'doris', text: 'Ooh, that was fun. We should do this more often.' },
              { who: 'tiff', text: 'Honestly? Great team bonding.' },
            ],
            effects: { notoriety: 5 },
          },
        },
      }),
    },
  ],
  ignored: {
    id: 'ignored',
    lines: [
      { who: 'reg', text: 'Mavis. MAVIS. The bus is here.' },
      { who: 'mavis', text: 'This isn’t over. It’s just the last bus.' },
      { who: 'chase', text: 'That’s a win. Somebody post that.' },
    ],
  },
  blasted: {
    mavis: 'My other hip!',
    reg: 'The shawl! NOT THE SHAWL!',
    doris: 'Where are my teeth?',
    chase: 'I’d like to unsubscribe!',
    tiff: 'Ow! Ow! Not the hair!',
    zed: 'That was NOT in the mission statement!',
  },
};

/** Every one-scene subplot there is. */
export const SUBPLOTS: readonly Subplot[] = [LAST_ORDERS, TURF_WAR];
