/**
 * Chapter 8's dialogue so far (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the victory party, the homeless person led away from it, and
 * the submarine in the Blue Lagoon. Claude's first draft, for Ryan to
 * rewrite: change any line here and it changes in the game.
 *
 * Placeholders in the scenes: `{name}`, `{rival}`, `{researcher}`. The
 * crew's own lines have none.
 */

import type { StoryCharacter } from './chapter4Lines';
import type { RoadTrainer } from './roadTrainers';

export interface Ch8Line {
  speaker: 'player' | 'announcer' | 'researcher' | 'tuppence' | 'smith' | 'other-smith';
  text: string;
}

/** She sleeps on the Colosseum's steps. */
export const TUPPENCE: StoryCharacter = {
  id: 'story-tuppence',
  name: 'Tuppence',
  occupation: 'Lives on the Colosseum steps',
  appearance: { skin: 0xd19a66, hair: 0x9a9a9a, shirt: 0x7d8f5a, legs: 0x5a4a3a, hat: 'beanie', hairStyle: 'long' },
};

/** The others below deck. */
export const PASSENGERS: readonly StoryCharacter[] = [
  { id: 'story-passenger-1', name: 'Old Marmaduke', occupation: 'Passenger', appearance: { skin: 0xf1c27d, hair: 0xdddddd, shirt: 0x6b5a3a, legs: 0x3e3e2e } },
  { id: 'story-passenger-2', name: 'Birdie', occupation: 'Passenger', appearance: { skin: 0x8d5524, hair: 0x1c1a19, shirt: 0xa35a7a, legs: 0x4a3e5c, hairStyle: 'long' } },
  { id: 'story-passenger-3', name: 'Half-Pint', occupation: 'Passenger', appearance: { skin: 0xe0ac69, hair: 0xa8432a, shirt: 0x4a6b8a, legs: 0x2b2b3a, hat: 'cap', hairStyle: 'mohawk' } },
  { id: 'story-passenger-4', name: 'Gravy', occupation: 'Passenger', appearance: { skin: 0xf6d5b8, hair: 0x3a2618, shirt: 0x8a6f3a, legs: 0x3e3e2e } },
];

const SUIT = { shirt: 0x1c1c22, legs: 0x1c1c22 } as const;

/** The crew, in the submarine's three hatchways, the captain last. The first two are the men in suits from the party. */
export const CREW: readonly RoadTrainer[] = [
  {
    id: 'story-crew-smith',
    name: 'Mr Smith',
    occupation: 'Hotel staff, allegedly',
    appearance: { skin: 0xf1c27d, hair: 0x1c1a19, ...SUIT },
    team: [
      { speciesId: 'sharky', level: 70 },
      { speciesId: 'cragwombat', level: 72 },
      { speciesId: 'pyrowasp', level: 74 },
    ],
    challenge: ['Good evening. This is a hotel. It is a long, thin, underwater hotel. Do you have a reservation?'],
    beaten: ['I shall be leaving you a very poor review.'],
    notReady: 'Guests must be conscious at check-in. That includes creatures.',
    prize: 0,
  },
  {
    id: 'story-crew-other-smith',
    name: 'The other Mr Smith',
    occupation: 'Also hotel staff, allegedly',
    appearance: { skin: 0x8d5524, hair: 0x1c1a19, ...SUIT },
    team: [
      { speciesId: 'mosacroc', level: 78 },
      { speciesId: 'vulcanram', level: 80 },
      { speciesId: 'zephyralbatross', level: 82 },
      { speciesId: 'hydrodolphin', level: 84 },
    ],
    challenge: ["My name is Smith too. No relation. We met at the shop where we buy the suits.", 'Nobody goes past the ice machine.'],
    beaten: ["There is no ice machine. There was never an ice machine. I've said too much."],
    notReady: 'Come back when your creatures can stand up, please. We have standards.',
    prize: 0,
  },
  {
    id: 'story-crew-captain',
    name: 'Captain Prudence Bilge',
    occupation: 'Captain. Of what, she would rather not say',
    appearance: { skin: 0xe0ac69, hair: 0xf2f2f2, shirt: 0xf4f4f4, legs: 0x1e2a4a, hat: 'cap', hairStyle: 'long' },
    team: [
      { speciesId: 'narwhalrus', level: 90 },
      { speciesId: 'stegobear', level: 91 },
      { speciesId: 'pyroraptor', level: 92 },
      { speciesId: 'cyclomoth', level: 93 },
      { speciesId: 'pelagicorca', level: 96 },
    ],
    challenge: [
      "Stowaways! On MY submarine! I've just had it mopped!",
      "My guests are very important people. They pay very well for nobody to ask what's down here. And here you are, ASKING.",
    ],
    beaten: ['Fine! FINE! I only drive the thing! Forty trips a year, and not one of those posh so-and-sos ever says thank you.'],
    notReady: 'You bring me creatures that are lying down? On my clean floor?',
    prize: 0,
  },
];

/** What the two Mr Smiths say instead to someone they've already warned, at the ranch (ranch.ts). */
export const CREW_AGAIN: Readonly<Record<string, readonly string[]>> = {
  'story-crew-smith': ['You. We did say you would be killed. We were quite clear about it.', 'Gerald is on leave. There are no more pills, since somebody knocked over our ranch. So this will have to be done by hand.'],
  'story-crew-other-smith': ['I drove you home. I let you choose the radio. And THIS is how you thank me.', 'Nobody goes past the ice machine.'],
};
/** The player knows them, at the party. */
export const SEEN_BEFORE: readonly Ch8Line[] = [{ speaker: 'player', text: "It's THEM. The suits from the ranch!" }];

/** The victory party, on the Colosseum's steps, up to the men in suits. `stays` or `gone`: whether the researcher is there. */
export const PARTY_OPENS: Readonly<Record<'stays' | 'gone', readonly Ch8Line[]>> = {
  stays: [
    { speaker: 'announcer', text: "THREE CHEERS FOR {name}! There's cake! There's dancing! There's a sandwich with two kinds of cheese!" },
    { speaker: 'researcher', text: 'I had a dance with the duke. He says sorry for being hit. I said sorry for hitting him. Mostly.' },
  ],
  gone: [
    { speaker: 'announcer', text: "THREE CHEERS FOR {name}! You still won the tournament! There's cake! There's a sandwich! It's named after {rival} now, but you may LOOK at it!" },
    { speaker: 'announcer', text: 'Chin up, champion. Nice foam finger.' },
  ],
};
export const PARTY_GOES_ON: readonly Ch8Line[] = [
  { speaker: 'tuppence', text: "Congratulations, love! I live on these steps. Best seat in the house, and there isn't a house." },
  { speaker: 'smith', text: 'Excuse me, madam. You have won a free holiday. By the sea. Do you have any family who would notice?' },
  { speaker: 'tuppence', text: 'Not a soul! Ooh, is there a hot tub?' },
  { speaker: 'other-smith', text: 'Yes. There is a tub. Our van is just down the road.' },
];
export const PARTY_ENDS: Readonly<Record<'stays' | 'gone', readonly Ch8Line[]>> = {
  stays: [{ speaker: 'researcher', text: "{name}, who asks THAT about a holiday? Come on. Quietly. I'm very good at quietly. I once snuck up on a pond." }],
  gone: [{ speaker: 'player', text: "Who asks THAT about a holiday? I'd better follow them." }],
};

/** What's overheard on the way to the van, a pair at a time. */
export const ON_THE_WAY: readonly { speaker: 'tuppence' | 'smith' | 'other-smith'; text: string }[] = [
  { speaker: 'tuppence', text: 'Will I need a towel?' },
  { speaker: 'smith', text: 'You will not need anything, madam.' },
  { speaker: 'tuppence', text: 'My friend Gravy won one of these. Never wrote back!' },
  { speaker: 'other-smith', text: 'He is having too much fun.' },
  { speaker: 'tuppence', text: "You're ever so well dressed for a van." },
];

/** The van's side, and what the player is told as they climb in. */
export const VAN_PROMPT = 'Climb in the back of the van';
export const VAN_RIDE = "You hide under a pile of dressing gowns. The van rattles south for hours. Somebody sings about hot tubs. Then you smell the sea.";
/** At the Lagoon, with the researcher there or not. */
export const AT_THE_LAGOON = {
  stays: ["That's the Blue Lagoon! And that's a submarine! In a LAGOON! Do you know how upset the fish will be?", "They're taking Tuppence down the hatch. After you, {name}. I'll hold your cape. Do you have a cape? You should have a cape."],
  gone: 'The Blue Lagoon! A submarine has come up at the end of the road, and the men in suits are helping Tuppence down the hatch.',
} as const;
export const HATCH_PROMPT = 'Climb down into the submarine';

/** Tuppence heals the player's creatures after every fight aboard, won or lost. */
export const SOUP = { won: "Tuppence passes a flask of soup down the corridor. Your creatures are healed!", lost: "Tuppence passes a flask of soup down the corridor. Your creatures are healed. Step back, and have another go!" } as const;

/** Tuppence, once the captain is beaten. The last of what's built so far. */
export const RESCUED: readonly string[] = [
  "It's you! From the party! There's no hot tub, love. There's not even a window.",
  "It isn't only us. This thing goes back and forth to an island. It isn't on any map. Gravy saw a list. There are dozens of people out there already.",
  "Politicians. Bankers. That man off the telly. They all go there on their holidays. And folk like us get taken there to be sold, and hunted, and bet on. They say please and thank you the whole time. That's the worst bit.",
  "Nobody ever comes looking, you see. We're not the sort that gets looked for.",
  "But you came. So what do you say, champion? You've got a submarine now. Let's go and get the others.",
];
