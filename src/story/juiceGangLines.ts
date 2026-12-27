/**
 * The gang that sold the rival the juice: the end of Chapter 6
 * (docs/STORYLINE.md, decided with the user 2026-12-22). Claude's first
 * draft, for Ryan to rewrite: change any line here and it changes in the
 * game.
 *
 * Placeholders: `{name}`, `{rival}` (and the rival's `{they}` `{them}`
 * `{their}`), `{researcher}`, `{legend}` (the Legendary the player has).
 */

import type { RoadTrainer } from './roadTrainers';

export interface JuiceLine {
  /** `player`, `researcher`, or one of the gang, by id. */
  speaker: string;
  text: string;
}

/** The gang's name, as the lines and the goal say it. */
export const JUICE_GANG_NAME = 'the Squeeze';
export const JUICE_BAR = "Poppy's Juice Bar";

/** Granny Poppy's last creature: it comes out small, and she juices it in the ring. (Its level in her team is the juiced one.) */
export const DUMPLING = { speciesId: 'cragwombat', levelBefore: 30, level: 48 } as const;

/**
 * The Squeeze: a story-only gang, like the Weir Wolves. Fought one after
 * another, the boss last. The researcher heals the player's creatures after
 * every fight.
 */
export const JUICE_GANG: readonly RoadTrainer[] = [
  {
    id: 'story-squeeze-pip',
    name: 'Pips',
    occupation: 'Junior Squeezer',
    appearance: { skin: 0xf1c27d, hair: 0xe07a1f, shirt: 0xf2994a, legs: 0x2b2b3a, hat: 'cap', hairStyle: 'mohawk' },
    team: [
      { speciesId: 'aquacrab', level: 24 },
      { speciesId: 'pyrowasp', level: 24 },
      { speciesId: 'cragmole', level: 25 },
    ],
    challenge: ["Welcome to Poppy's! Today's special is a beating. Would you like a straw with that?"],
    beaten: ["That's coming out of my tips. Zesty! Customer complaint!"],
    notReady: "Your creatures can't stand up. We don't serve lying down.",
    prize: 0,
  },
  {
    id: 'story-squeeze-zest',
    name: 'Zesty Lemmon',
    occupation: 'Head of Flavour',
    appearance: { skin: 0x8d5524, hair: 0x1c1a19, shirt: 0xe8d547, legs: 0x3e5c8a, hat: 'beanie', hairStyle: 'long' },
    team: [
      { speciesId: 'aerobat', level: 26 },
      { speciesId: 'hydrodolphin', level: 27 },
      { speciesId: 'flarebear', level: 27 },
    ],
    challenge: ["Do you know what's in this juice? Neither do I! I'm Head of Flavour!"],
    beaten: ['Sour. Very sour. Big Pulp, get out here!'],
    notReady: 'Your creatures look like the bottom of a blender. Come back later.',
    prize: 0,
  },
  {
    id: 'story-squeeze-pulp',
    name: 'Big Pulp',
    occupation: 'Security, and also blending',
    appearance: { skin: 0xe0ac69, hair: 0x3a2618, shirt: 0xc0392b, legs: 0x1e1e1e },
    team: [
      { speciesId: 'stonecamel', level: 29 },
      { speciesId: 'mosacroc', level: 30 },
      { speciesId: 'vulcanram', level: 31 },
    ],
    challenge: ['Nobody sees the boss without an appointment.', 'I also do the appointments. You have not got one.'],
    beaten: ["I've pencilled you in. She'll see you now. Sorry, Gran."],
    notReady: 'Come back when your creatures can fight. I will pencil you in.',
    prize: 0,
  },
  {
    id: 'story-squeeze-poppy',
    name: 'Granny Poppy',
    occupation: 'Boss of the Squeeze',
    appearance: { skin: 0xf6d5b8, hair: 0xf2f2f2, shirt: 0xe58fb0, legs: 0x6b4a7a, hairStyle: 'long' },
    team: [
      { speciesId: 'zephyralbatross', level: 34 },
      { speciesId: 'pelagicorca', level: 35 },
      { speciesId: 'emberkomodo', level: 36 },
      { speciesId: DUMPLING.speciesId, level: DUMPLING.level },
    ],
    challenge: [
      "Hello, dear. You've knocked over all my grandchildren. Would you like a biscuit?",
      "No? Then I'm afraid I'll have to flatten you, poppet. It's nothing personal. It's retail.",
    ],
    beaten: ['Oh, well done, dear. Dumpling, stop crying. You had a good run.'],
    notReady: "Your poor creatures! Go and have a lie down, dear. Then I'll flatten you.",
    prize: 0,
  },
];

export const GRANNY_ID = 'story-squeeze-poppy';

/** At the juice bar's door, the first time. The fights follow. */
export const JUICE_BAR_FIRST: readonly JuiceLine[] = [
  { speaker: 'researcher', text: "This is it, {name}. {juicebar}, down in the basement. I've brought plasters. And the bottle." },
  { speaker: GRANNY_ID, text: "Ooh, customers! Have you come about the penguin, dear? No refunds." },
  { speaker: 'player', text: 'You sold {rival} the juice.' },
  { speaker: GRANNY_ID, text: 'Lovely customer. Terrible tipper. Grandchildren! Show our guests out, would you?' },
  { speaker: 'researcher', text: "I'll patch your creatures up after every fight. You do the hitting. I faint." },
];

/** Back again, after losing. */
export const JUICE_BAR_AGAIN: readonly JuiceLine[] = [
  { speaker: GRANNY_ID, text: 'Back again, poppet? I do love a regular.' },
  { speaker: 'researcher', text: "Everyone's healed, {name}. You can do this. Probably. Scientifically, probably." },
];

/** As Dumpling comes out. The last line is said as it swells up. */
export const DUMPLING_JUICING: readonly string[] = [
  "Granny Poppy takes a bottle out of her handbag. 'Drink up, Dumpling.'",
  'Glug. Glug. Hic.',
  'Dumpling is a big boy now!',
];

/** What the researcher says as they patch everyone up between fights, one for each member beaten. */
export const BETWEEN_FIGHTS: readonly string[] = [
  'There, all patched up. One down!',
  "Hold still, {legend}! There. Everyone's better. You were brilliant, by the way. The creatures were too.",
  'All healed. Only the granny left. How hard can a granny be?',
];
export const AFTER_LOSING = "I've got you, {name}. Everyone's healed. Take a walk, get some air, and come back when you're ready.";

/** Granny Poppy tells all. Then the player decides what happens to her (ranchLines.ts). */
export const REVEAL: readonly JuiceLine[] = [
  { speaker: 'researcher', text: 'No more juice, Poppy. Those poor creatures!' },
  { speaker: GRANNY_ID, text: "I only sell it, dear! I don't MAKE it. I can't even make gravy. It comes from the ranch." },
  { speaker: 'player', text: 'What ranch?' },
  { speaker: GRANNY_ID, text: "Exactly, poppet. Nobody knows. It's behind Hollowford. From outside it's a sewage museum, so nobody has ever asked to go in." },
  { speaker: GRANNY_ID, text: 'Only politicians go, and people with more money than whole towns. Some of them never leave. It gives me the shivers, and I juice wombats.' },
  { speaker: GRANNY_ID, text: "They're sticking creatures together in there. Two into one. I heard one once. It was crying in two voices." },
  { speaker: 'researcher', text: "{name}. We're going. I'm coming with you. For the research. And for the shouting." },
  { speaker: GRANNY_ID, text: "Take my van, then. Only please don't squish me, dear! I'm just an old woman trying to make a living." },
];

/** Where the last of fire and water is, as the ranch's papers put it. */
export const THIRD_LEGENDARY = {
  fire: 'The fire one is up in the Volcano, tucked in a corner behind the trees. It toasts our sandwiches.',
  water: 'The water one is at the Blue Lagoon, tucked in a corner behind the trees. It drank a boat.',
} as const;
