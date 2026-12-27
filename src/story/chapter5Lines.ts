/**
 * Chapter 5's dialogue and its story-only gang (docs/STORYLINE.md, decided
 * with the user 2026-12-22). Claude's first draft, for Ryan to rewrite:
 * change any line or name here and it changes in the game.
 *
 * Placeholders, as in the other chapters: `{name}` the player's name,
 * `{owner}` the shop's owner.
 */

import type { StoryCharacter } from './chapter4Lines';
import type { RoadTrainer } from './roadTrainers';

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
  { id: 'story-claw-ottoline', name: 'Ottoline Crabb', occupation: 'Claw & Order', appearance: { skin: 0xd19a66, hair: 0xdddddd, shirt: 0x5b3a6e, legs: 0x23232b, hat: 'cap', hairStyle: 'long' } },
];

const [BISCUIT, TINY, OTTOLINE] = CLAW_AND_ORDER;

/**
 * The three who hold Town Hall, nearest the door first, each blocking the
 * only way on. A step up from the Weir Wolves (levels 11 to 15). They pay
 * nothing and heal nobody (`prize` 0).
 */
export const HALL_GUARDS: readonly RoadTrainer[] = [
  {
    ...BISCUIT,
    team: [
      { speciesId: 'cragboar', level: 14 },
      { speciesId: 'embercrow', level: 14 },
      { speciesId: 'aquacrab', level: 15 },
    ],
    challenge: ["Town Hall's closed, councillor. Under new management.", "Opening hours are never. You'll have to get past me!"],
    beaten: ['Right. That is going in the complaints book.', 'Tiny! TINY! One got through!'],
    notReady: "I'm not fighting creatures in that state. We PROTECT creatures. Read the leaflet. Go and heal them.",
    prize: 0,
  },
  {
    ...TINY,
    team: [
      { speciesId: 'terrabison', level: 15 },
      { speciesId: 'pelagiseal', level: 15 },
      { speciesId: 'ashlynx', level: 16 },
    ],
    challenge: ["Sorry about this. I'm really very sorry.", "But you're a councillor, and we've seen what councillors do. So I have to squash you. Sorry."],
    beaten: ['Oh, well done! I mean, oh no.', "Please don't tell Ottoline I said well done."],
    notReady: "Oh no, your poor creatures! Go and get them seen to. I'll wait. I'm good at waiting.",
    prize: 0,
  },
  {
    ...OTTOLINE,
    team: [
      { speciesId: 'mosacroc', level: 16 },
      { speciesId: 'vulcanstag', level: 16 },
      { speciesId: 'stonepangolin', level: 17 },
      { speciesId: 'pterohawk', level: 17 },
    ],
    challenge: ['You bought that shop for pennies, councillor. We noticed. We notice everything.', "One of them, then. Let's see if you fight as well as you shop."],
    beaten: ['Hm. You fight fair, at least. That is more than the others do.', 'Go on, then. The boss is at the back. Ask your friends about the cages.'],
    notReady: "Your creatures can't stand up, and you'd send them in anyway? Typical politician. Heal them first.",
    prize: 0,
  },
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

// --- the back of the room: Duchess Vane, her Terragator, and the hostages ---

/** The gang's boss. */
export const DUCHESS: RoadTrainer = {
  id: 'story-claw-duchess',
  name: 'Duchess Vane',
  occupation: 'Boss of Claw & Order',
  appearance: { skin: 0xf6d5b8, hair: 0xe8e8f0, shirt: 0x3a1f4e, legs: 0x1a1a22, hat: 'top-hat', hairStyle: 'long' },
  team: [
    { speciesId: 'vulcanstag', level: 17 },
    { speciesId: 'hydroctopus', level: 17 },
    { speciesId: 'pterohawk', level: 18 },
    { speciesId: 'terragator', level: 20 },
  ],
  challenge: ['You would fight for THEM? How very disappointing.', 'Precious, darling. Leave the councillors for a moment. Your starter has arrived.'],
  beaten: ['Precious, heel. HEEL. Good girl.', 'Well fought, {name}. You have saved the wrong animals.'],
  notReady: "Your creatures can barely stand. I don't harm creatures, councillor. I harm councillors. Go and heal them.",
  prize: 0,
};

/** The Terragator that holds the hostages, drawn many times its usual size. */
export const PRECIOUS = { speciesId: 'terragator', scale: 5 } as const;

/** Stands in for the town's politicians if it has none but the player. */
export const SPARE_POLITICIAN: StoryCharacter = {
  id: 'story-spare-politician',
  name: 'Councillor Pratt',
  occupation: 'Politician',
  appearance: { skin: 0xf1c27d, hair: 0x9a9a9a, shirt: 0x6b6b75, legs: 0x34343c },
};

/** Lines at Town Hall. Speakers: `duchess`, `politician`, `player`, or a gang member's id. `{politician}` is the hostage who does the talking. */
export interface TownHallLine {
  speaker: string;
  text: string;
  effect?: 'roar' | 'demolish';
}

/** The first time the player reaches the back of the room. The choice follows. */
export const STANDOFF: readonly TownHallLine[] = [
  { speaker: 'politician', text: "{name}! Help! It's been looking at me for an hour! It hasn't blinked ONCE!" },
  { speaker: 'duchess', text: 'Do stop wriggling, {politician}. Precious only chases what wriggles.' },
  { speaker: 'duchess', text: 'Show our guest your teeth, Precious.', effect: 'roar' },
  { speaker: 'politician', text: 'It ate my briefcase! With the lunch still IN it!' },
  { speaker: 'duchess', text: 'Tell {name} what you keep in the cages. What you cut up. What you stitch together.' },
  { speaker: 'politician', text: 'Lies! There are no mutant hybrids! And if there were, they would be extremely well funded!' },
  { speaker: 'duchess', text: 'Now they want the four Legendaries for their experiments. So we hide what they are, and where they sleep.' },
  { speaker: 'duchess', text: 'We were never the villains, {name}. We just have worse manners.' },
  { speaker: 'politician', text: "She's mad! Get us out and we'll tell you where a Legendary is! Er. Hypothetically." },
  { speaker: 'duchess', text: 'So choose, councillor. Them, or the creatures.' },
];

/** When the player comes back after losing, or after thinking about it. */
export const STANDOFF_AGAIN: readonly TownHallLine[] = [
  { speaker: 'politician', text: "You're back! It's started drooling, {name}! DROOLING!" },
  { speaker: 'duchess', text: 'Precious grows hungry, councillor. Have you chosen?', effect: 'roar' },
];

/** What the choice asks, and its answers. */
export const SIDE_PROMPT = 'Well, councillor? Whose side are you on?';
export const SIDE_LABELS = {
  politicians: 'Save the politicians (fight Duchess Vane)',
  gang: 'Side with Claw & Order (bring down Town Hall)',
  later: 'Let me think about it',
} as const;
/** Asked before siding with the gang, as it can't be undone. */
export const GANG_SURE_PROMPT = "Once Precious starts, nobody stops her. The town's politicians won't be coming out. Are you quite sure?";
export const GANG_SURE_LABELS = { yes: 'Bring it down', no: 'Wait. Let me think' } as const;

/** The player beat the Duchess: the politicians are free, and give up the Volcano's Legendary. */
export const FREED: readonly TownHallLine[] = [
  { speaker: 'politician', text: 'Our hero! Drinks for everyone! The taxpayer is buying!' },
  { speaker: 'duchess', text: "Remember this, {name}. We only ever hid the Legendaries from THEM." },
  { speaker: 'player', text: 'You said you knew where one was.' },
  { speaker: 'politician', text: 'A deal is a deal. The fire Legendary sleeps in the Volcano.' },
  { speaker: 'player', text: 'And the cages?' },
  { speaker: 'politician', text: 'What cages? There are no cages. Certainly not in the cellar. What cellar?' },
];

/** The player sided with the gang: outside, Town Hall comes down, and the Duchess gives up the Blue Lagoon's Legendary. */
export const DEMOLITION: readonly TownHallLine[] = [
  { speaker: 'duchess', text: 'Is everybody out, Biscuit?' },
  { speaker: 'story-claw-biscuit', text: 'Everybody who matters, Your Grace.' },
  { speaker: 'story-claw-tiny', text: "There's some shouting from inside. Something about their expenses." },
  { speaker: 'duchess', text: 'Precious, darling. Sit.', effect: 'demolish' },
  { speaker: 'story-claw-ottoline', text: 'Meeting adjourned.' },
  { speaker: 'player', text: "Weren't the politicians still in...?" },
  { speaker: 'duchess', text: 'What politicians?' },
  { speaker: 'duchess', text: 'You chose the creatures, {name}. So I shall trust you with one. The water Legendary sleeps in the Blue Lagoon.' },
  { speaker: 'duchess', text: 'Keep it safe. And never let a councillor near it. Present company excepted.' },
];
