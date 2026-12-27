/**
 * The island's dialogue (docs/STORYLINE.md, Chapter 8, decided with the
 * user 2026-12-22): sneaking the prisoners out of the resort, and what the
 * player does about it. Claude's first draft, for Ryan to rewrite: change
 * any line here and it changes in the game.
 *
 * Placeholders in the scenes and the researcher's words: `{name}`,
 * `{researcher}`. `{creature}` is the creature that uses Baby Nuke.
 */

import type { StoryCharacter } from './chapter4Lines';
import type { RoadTrainer } from './roadTrainers';

const APRON = { shirt: 0xf4f4f4, legs: 0x4a4a4a } as const;
const BLAZER = { shirt: 0x2f6f5f, legs: 0xf4f4f4 } as const;

/** The people made to work at the resort, in four groups. The first of each group does the talking. */
export const GROUPS: readonly { id: string; where: string; people: readonly StoryCharacter[]; says: readonly string[] }[] = [
  {
    id: 'kitchen',
    where: 'the villa',
    people: [
      { id: 'story-island-dot', name: 'Dolly Spoons', occupation: 'Made to cook', appearance: { skin: 0xf6d5b8, hair: 0x9a9a9a, ...APRON, hairStyle: 'long' } },
      { id: 'story-island-kit', name: 'Kit', occupation: 'Made to wash up', appearance: { skin: 0x8d5524, hair: 0x1c1a19, ...APRON, hairStyle: 'mohawk' } },
      { id: 'story-island-moss', name: 'Moss', occupation: 'Made to wash up', appearance: { skin: 0xe0ac69, hair: 0x3a2618, ...APRON, hairStyle: 'mohawk' } },
    ],
    says: ["Tuppence sent you? Oh, bless her. I've made nine hundred tiny sandwiches this week. They only eat the MIDDLES.", 'Come on, you lot. Leave the washing up. LEAVE IT.'],
  },
  {
    id: 'pool',
    where: 'the pool',
    people: [
      { id: 'story-island-fern', name: 'Fern', occupation: 'Made to hold towels', appearance: { skin: 0xd19a66, hair: 0xa8432a, ...APRON, hairStyle: 'long' } },
      { id: 'story-island-bill', name: 'Barge Bill', occupation: 'Made to blow up lilos', appearance: { skin: 0xf1c27d, hair: 0xdddddd, ...APRON } },
      { id: 'story-island-wick', name: 'Wicket', occupation: 'Made to test the water', appearance: { skin: 0x8d5524, hair: 0x3a2618, ...APRON, hairStyle: 'mohawk' } },
    ],
    says: ["I've been holding this towel since March.", "He's a senator. He only paddles. Let's go."],
  },
  {
    id: 'golf',
    where: 'the golf course',
    people: [
      { id: 'story-island-sal', name: 'Salty', occupation: 'Made to carry golf bags', appearance: { skin: 0xe0ac69, hair: 0x6b4a2f, ...APRON } },
      { id: 'story-island-pea', name: 'Peabody', occupation: 'Made to be the flag', appearance: { skin: 0xf6d5b8, hair: 0xe0c068, ...APRON } },
      { id: 'story-island-jun', name: 'Juniper', occupation: 'Made to find the balls', appearance: { skin: 0xd19a66, hair: 0x1c1a19, ...APRON, hairStyle: 'long' } },
    ],
    says: ["Peabody has been the flag for hole seven since Tuesday. You can put your arm down now, Peabody.", "...He can't put his arm down. We'll carry him."],
  },
  {
    id: 'terrace',
    where: 'the champagne terrace',
    people: [
      { id: 'story-island-ros', name: 'Rosie Lee', occupation: 'Made to pour', appearance: { skin: 0xf1c27d, hair: 0xc0392b, ...APRON, hairStyle: 'long' } },
      { id: 'story-island-abe', name: 'Abe', occupation: 'Made to laugh at the jokes', appearance: { skin: 0x8d5524, hair: 0xdddddd, ...APRON } },
      { id: 'story-island-ivy', name: 'Ivy', occupation: 'Made to clap', appearance: { skin: 0xe0ac69, hair: 0x4a3e5c, ...APRON, hairStyle: 'long' } },
    ],
    says: ["Abe's job is laughing at a banker's jokes. Eleven hours a day. Look at his little face.", "Ha. Ha ha. Sorry. It just comes out now. Ha. Let's go."],
  },
];

/** The resort's guards, each on a patrol. Only one who spots the player has to be fought. */
export const ISLAND_GUARDS: readonly RoadTrainer[] = [
  {
    id: 'story-guard-path',
    name: 'Guard Pemberley',
    occupation: 'Guest Happiness Enforcement',
    appearance: { skin: 0xf1c27d, hair: 0x3a2618, ...BLAZER, hairStyle: 'long' },
    team: [
      { speciesId: 'cragboar', level: 86 },
      { speciesId: 'aerocondor', level: 88 },
    ],
    challenge: ["HALT! You're not on the guest list! And you're not on the OTHER list!"],
    beaten: ["I'm going to have a lie down in this bush. You didn't see me. I didn't see you."],
    notReady: 'Off the grass! And take those sleepy creatures with you!',
    prize: 0,
  },
  {
    id: 'story-guard-villa',
    name: 'Guard Ffoulkes',
    occupation: 'Two small Fs, thank you',
    appearance: { skin: 0xe0ac69, hair: 0x1c1a19, ...BLAZER },
    team: [
      { speciesId: 'magmascorpion', level: 88 },
      { speciesId: 'quetzalowl', level: 89 },
    ],
    challenge: ['Excuse me! Shoes OFF in the villa! ...Wait a moment. Whose shoes ARE those?'],
    beaten: ['Beaten in front of the good curtains. I shall never work in hospitality again.'],
    notReady: 'You cannot nap creatures in here. This is the no-napping lounge.',
    prize: 0,
  },
  {
    id: 'story-guard-pool',
    name: 'Guard Splashworth',
    occupation: 'Lifeguard. Mostly guard',
    appearance: { skin: 0x8d5524, hair: 0x1c1a19, ...BLAZER },
    team: [
      { speciesId: 'hydroaxolotl', level: 89 },
      { speciesId: 'narwhalrus', level: 91 },
    ],
    challenge: ['NO RUNNING! NO DIVING! NO RESCUING!'],
    beaten: ["I can't even swim."],
    notReady: 'No unconscious creatures in the pool area. It is on the sign.',
    prize: 0,
  },
  {
    id: 'story-guard-golf',
    name: 'Guard Bunker',
    occupation: 'Greens and secrets',
    appearance: { skin: 0xf6d5b8, hair: 0xa8432a, ...BLAZER },
    team: [
      { speciesId: 'stonecamel', level: 87 },
      { speciesId: 'terratortoise', level: 90 },
    ],
    challenge: ['FORE! That means look out. Look out for ME!'],
    beaten: ['Put me down as a six.'],
    notReady: 'You are holding up play. Move those creatures along.',
    prize: 0,
  },
  {
    id: 'story-guard-terrace',
    name: 'Guard Fizzwick',
    occupation: 'Champagne security',
    appearance: { skin: 0xd19a66, hair: 0x6b4a2f, ...BLAZER, hairStyle: 'mohawk' },
    team: [
      { speciesId: 'cyclomoth', level: 90 },
      { speciesId: 'pyroraptor', level: 92 },
    ],
    challenge: ["That is a staff-only smile you're wearing. Show me your badge!"],
    beaten: ["Take them. Take the champagne too. It's only cider."],
    notReady: 'Your creatures have had enough. We will not be serving them.',
    prize: 0,
  },
];

/** The guests. They think the player is staff. `at` is on the island. */
export const GUESTS: readonly (StoryCharacter & { at: readonly [number, number]; says: readonly string[] })[] = [
  { id: 'story-guest-gilt', name: 'Lord Fenwick Gilt', occupation: 'Banker', appearance: { skin: 0xf6d5b8, hair: 0xdddddd, shirt: 0x6b2f5a, legs: 0x1e1e1e }, at: [36, 9], says: ['I foreclosed on an orphanage. Laugh, Abe!', 'You there! More ice!'] },
  { id: 'story-guest-bunt', name: 'Senator Bunting', occupation: 'Politician', appearance: { skin: 0xf1c27d, hair: 0x9a9a9a, shirt: 0x2f4a8a, legs: 0x2f4a8a }, at: [31, 19], says: ["I'm at a very important meeting. If anyone asks.", 'Towel!'] },
  { id: 'story-guest-daz', name: 'Chip Dazzle', occupation: 'That man off the telly', appearance: { skin: 0xd19a66, hair: 0xe0c068, shirt: 0xf2c94c, legs: 0xf4f4f4 }, at: [35, 24], says: ["Do you know who I am? No, really, I've forgotten my name badge.", "I'm raising awareness. From this lilo."] },
  { id: 'story-guest-crust', name: 'Dame Hortensia Crust', occupation: 'Owns all the bread', appearance: { skin: 0xf6d5b8, hair: 0xc0a0d0, shirt: 0xe58fb0, legs: 0x6b4a7a, hairStyle: 'long' }, at: [23, 6], says: ['Let them eat cake? I put the price of cake UP.', 'These sandwiches have CRUSTS on.'] },
  { id: 'story-guest-vole', name: 'Judge Vole', occupation: 'Judge', appearance: { skin: 0xe0ac69, hair: 0xf2f2f2, shirt: 0x1c1c22, legs: 0x1c1c22 }, at: [19, 10], says: ['I find everyone here not guilty. Including me.', 'Order! Order! ...The prawns.'] },
  { id: 'story-guest-swing', name: 'Baron Swingle', occupation: 'Landlord', appearance: { skin: 0xf1c27d, hair: 0x3a2618, shirt: 0xeb5757, legs: 0xf4f4f4 }, at: [19, 23], says: ['I put the rent up every time I miss.', 'You! Flag! Stand up straighter!'] },
];

export const HELM_PROMPT = 'Set sail for the island';
export const SAILING_OUT = 'The submarine hums out to sea. Tuppence finds the horn. Everyone regrets it.';
export const SAILING_BACK = 'The submarine slips back to the Blue Lagoon.';
export const ASHORE = 'The island! Stay out of the guards\' sight: a hedge or a wall will hide you. The guests will think you work here.';
/** The researcher's words on landing, when they're there. */
export const ASHORE_WITH: readonly string[] = [
  'Look at it, {name}. Palm trees. Champagne. And everyone holding a tray wants to go home.',
  "The guards can't see through hedges. I checked. I waved at one from behind a hedge. Nothing.",
];
export const FREE_PROMPT = 'Tell them it is time to go home';
export const JETTY_PROMPT = 'Back to the submarine';
export const FLASK = { won: "A swig from Tuppence's flask, and your creatures are healed!", lost: "You're marched back to the jetty and told off. Tuppence's flask heals your creatures. Everyone you freed is still free!" } as const;
export const NO_POWER_YET = 'Not while there are still prisoners on the island!';
export const NO_POWER_HERE = "Not while YOU'RE on the island! Get back to the submarine first.";

/** All four groups out, at the jetty: what about the island? */
export const FATE_SPEAKER = 'Tuppence';
export const FATE_PROMPT = {
  /** One of the player's creatures knows Baby Nuke. */
  knows: "Everyone's aboard, love! Only the rotters left. And {creature} has a funny look. It knows Baby Nuke, doesn't it? So. What do we do about this place?",
  /** None does. */
  found: "Everyone's aboard, love! Only the rotters left. Dolly pinched a jar from the villa's cellar. It says NUCLEAR MATERIAL. {creature} has already licked it. So. What do we do about this place?",
} as const;
export const FATE_LABELS = { nuke: 'Unleash Baby Nuke', report: 'Tell the Presidential Council', later: 'Not yet' } as const;
export const FATE_SURE = {
  nuke: "Sink the lot of them? The whole island, and everyone still on it? There's no un-nuking it, love.",
  report: "The Council? The ones in charge? Well... if you can't trust the people in charge, who CAN you trust?",
} as const;
export const FATE_SURE_LABELS = { nuke: 'Do it', report: 'Take us to the Council', later: 'Let me think' } as const;

/** While it happens. */
export const NUKE_CAPTIONS = {
  nuked: ['{creature} hops up on the deck, takes a very deep breath...', '{creature} used Baby Nuke!', "The island is gone. So are the bankers, the senators, and that man off the telly. Then the smoke turns green."],
  reported: ["On the Council's telly: the island. Somebody says 'three, two, one'.", 'The Council used Baby Nuke!', "The island is gone, and every bit of proof with it. Then the smoke turns green."],
} as const;

export interface IslandLine {
  speaker: 'player' | 'researcher' | 'tuppence' | 'sneed' | 'frost';
  text: string;
}

export const COUNCILLORS: readonly StoryCharacter[] = [
  { id: 'story-council-sneed', name: 'High Councillor Sneed', occupation: 'Presidential Council', appearance: { skin: 0xf6d5b8, hair: 0x9a9a9a, shirt: 0x3a1f4a, legs: 0x1c1c22 } },
  { id: 'story-council-frost', name: 'Councillor Ottoline Frost', occupation: 'Presidential Council', appearance: { skin: 0xf1c27d, hair: 0xf2f2f2, shirt: 0x1f3a5a, legs: 0x1c1c22, hairStyle: 'long' } },
];

/** On the steps of the Presidential building: the player tells the Council. */
export const TELLING: readonly IslandLine[] = [
  { speaker: 'player', text: "There's a secret island. They kidnap homeless people and make them work there. We've got witnesses!" },
  { speaker: 'sneed', text: 'Goodness me. How dreadful. And have you told anybody else?' },
  { speaker: 'player', text: 'No. We came straight to you.' },
  { speaker: 'frost', text: 'Oh, GOOD.' },
  { speaker: 'sneed', text: "You see, we can't have our secrets getting out. Ottoline, fetch the telly. And the button." },
];
export const TOLD: readonly IslandLine[] = [
  { speaker: 'frost', text: 'What island?' },
  { speaker: 'player', text: 'YOU knew! You were in on it! Your own FRIENDS were on there!' },
  { speaker: 'sneed', text: "We have other friends. What a terrible thing YOU have done, blowing up that island. We'll be telling everyone." },
  { speaker: 'tuppence', text: "Run, love. I never trust a man who keeps his telly on a trolley." },
];
/** Back on the Colosseum's steps. */
export const HOME: readonly IslandLine[] = [
  { speaker: 'tuppence', text: 'My steps! My lovely cold hard steps! Everyone got home, love. Every single one.' },
  { speaker: 'player', text: "And nobody's ever going to be taken there again." },
  { speaker: 'tuppence', text: "Only... is the sky meant to be that colour? Over the sea? It's gone ever so green." },
];
/** The researcher has the last word, when they're there. */
export const GREEN_CLOUD: readonly IslandLine[] = [{ speaker: 'researcher', text: "{name}, that cloud is moving. It's moving THIS way." }];
