/**
 * Chapter 9's dialogue (docs/STORYLINE.md, The Toxic Aftermath): the police
 * hunt, the Presidential building, and what the Council already knew.
 * Claude's first draft, for Ryan to rewrite: change any line here and it
 * changes in the game. Placeholders in the scenes: `{name}`, `{rival}`.
 */

import type { StoryCharacter } from './chapter4Lines';
import { COUNCILLORS } from './islandLines';
import type { StagedEffect } from './martaOpening';
import type { RoadTrainer } from './roadTrainers';

const POLICE = { shirt: 0x23305c, legs: 0x1b2140, hat: 'cap' } as const;
const PRESIDENTIAL = { shirt: 0x1c1c22, legs: 0x1c1c22 } as const;

export const POLICE_CHIEF: StoryCharacter = {
  id: 'story-police-chief',
  name: 'Police Chief Constance Bobbins',
  occupation: 'Police Chief',
  appearance: { skin: 0xf1c27d, hair: 0x9a9a9a, ...POLICE, hairStyle: 'long' },
};

/** All five of the Presidential Council. The first does most of the talking. */
export const COUNCIL: readonly StoryCharacter[] = [
  ...COUNCILLORS,
  { id: 'story-council-grasp', name: 'Sir Montague Grasp', occupation: 'Presidential Council', appearance: { skin: 0xe0ac69, hair: 0x3a2618, shirt: 0x5a3a1f, legs: 0x1c1c22 } },
  { id: 'story-council-thorne', name: 'Lady Philippa Thorne', occupation: 'Presidential Council', appearance: { skin: 0xd19a66, hair: 0xa8432a, shirt: 0x5a1f2f, legs: 0x1c1c22, hairStyle: 'long' } },
  { id: 'story-council-quill', name: 'Dr Erasmus Quill', occupation: 'Presidential Council', appearance: { skin: 0x8d5524, hair: 0xdddddd, shirt: 0x1f4a3a, legs: 0x1c1c22 } },
];

export interface Chapter9Line {
  speaker: 'player' | 'rival' | 'chief' | 'tuppence' | 'sneed' | 'frost' | 'grasp' | 'thorne' | 'quill';
  text: string;
  effect?: StagedEffect;
}

/** The police catch up with the player. What's said depends on who set off Baby Nuke. */
export const WANTED: Readonly<Record<'nuked' | 'reported', readonly Chapter9Line[]>> = {
  nuked: [
    { speaker: 'chief', text: 'HALT! {name}! You are under arrest for blowing up an island!' },
    { speaker: 'player', text: 'It was a very BAD island!' },
    { speaker: 'chief', text: 'It was a very EXPENSIVE island! And now it has made a cloud!' },
  ],
  reported: [
    { speaker: 'chief', text: 'HALT! {name}! You are under arrest for blowing up an island!' },
    { speaker: 'player', text: 'That was the COUNCIL!' },
    { speaker: 'chief', text: "The Council says it was you. And they've got a telly, so they'd know." },
  ],
};
export const WANTED_ENDS: readonly Chapter9Line[] = [
  { speaker: 'player', text: "That cloud is heading for the towns! Somebody has to warn them!" },
  { speaker: 'tuppence', text: 'Not from a cell, they won\'t! In the van, love! QUICK!' },
];

export const GETAWAY = "Tuppence throws a dressing gown over you and puts her foot down. She hasn't driven since 1974. The police lose you at the third hedge.";
export const HIDEOUT_NOTICE = 'The edge of the city. The police are out looking for you: stay out of their sight, or fight your way through. Get to the Presidential building and warn the Council!';
export const POLICE_FLASK = {
  won: "A swig from Tuppence's flask, and your creatures are healed!",
  lost: "Tuppence backs the van over a police hat and gets you away. Her flask heals your creatures. Anyone you've beaten stays beaten!",
} as const;
export const COUNCIL_DOOR_PROMPT = 'Slip into the Presidential building';
export const COUNCIL_INSIDE = 'You slip in through the front doors. It smells of money.';
export const BISCUITS = {
  won: "There's a trolley of the Council's best biscuits. Your creatures are healed!",
  lost: "You hide behind a statue with a trolley of the Council's best biscuits. Your creatures are healed! Have another go when you're ready.",
} as const;
export const NO_POWER_IN_COUNCIL = "Not in here! You came to warn them, not flatten them. (Yet.)";

/** The officers hunting the player, each on a patrol. Only one who spots the player has to be fought. */
export const OFFICERS: readonly RoadTrainer[] = [
  {
    id: 'story-officer-south',
    name: 'Constable Wimble',
    occupation: 'First day',
    appearance: { skin: 0xf6d5b8, hair: 0xa8432a, ...POLICE },
    team: [{ speciesId: 'mastowolf', level: 86 }, { speciesId: 'stratojay', level: 87 }],
    challenge: ["It's YOU! Off the poster! Oh, I've never caught anybody before!"],
    beaten: ["I'll say you were taller. And that there were nine of you."],
    notReady: "I can't arrest you like that. Wake your creatures up first, please.",
    prize: 0,
  },
  {
    id: 'story-officer-west',
    name: 'Sergeant Trundle',
    occupation: 'Traffic',
    appearance: { skin: 0x8d5524, hair: 0x1c1a19, ...POLICE },
    team: [{ speciesId: 'vulcanram', level: 88 }, { speciesId: 'terrabison', level: 89 }],
    challenge: ['Do you know how fast you were WALKING?'],
    beaten: ["I'll let you off with a warning. Ow."],
    notReady: "Those creatures are parked illegally. Move them along.",
    prize: 0,
  },
  {
    id: 'story-officer-east',
    name: 'Constable Dabney',
    occupation: 'Police artist',
    appearance: { skin: 0xd19a66, hair: 0x3a2618, ...POLICE, hairStyle: 'mohawk' },
    team: [{ speciesId: 'pelagiseal', level: 88 }, { speciesId: 'zephyrhawk', level: 89 }],
    challenge: ["Hold still! I drew your poster! I couldn't do hands, but it IS you!"],
    beaten: ["Could you do that face again? I'll fix the poster."],
    notReady: "Your creatures won't pose properly like that. Go and rest them.",
    prize: 0,
  },
  {
    id: 'story-officer-square',
    name: 'Inspector Marrow',
    occupation: 'Has a hunch',
    appearance: { skin: 0xe0ac69, hair: 0x9a9a9a, ...POLICE, hairStyle: 'long' },
    team: [{ speciesId: 'ashlynx', level: 90 }, { speciesId: 'pelagicorca', level: 91 }],
    challenge: ['I KNEW you would come here. I have been saying that about everywhere all day.'],
    beaten: ['I had a hunch that would happen.'],
    notReady: 'I have a hunch your creatures need a lie down.',
    prize: 0,
  },
  {
    id: 'story-officer-door',
    name: 'Sergeant Flintlock',
    occupation: 'Doors',
    appearance: { skin: 0xf1c27d, hair: 0x1c1a19, ...POLICE },
    team: [{ speciesId: 'stonepangolin', level: 91 }, { speciesId: 'cyclofalcon', level: 92 }],
    challenge: ['Nobody goes through my door! Except everybody who works here!'],
    beaten: ["Wipe your feet, at least."],
    notReady: "I'd be embarrassed to stop you in that state. Sort your creatures out.",
    prize: 0,
  },
];

/** The President's own guards, each standing in the only way on. */
export const PRESIDENTIAL_GUARDS: readonly RoadTrainer[] = [
  {
    id: 'story-presidential-reception',
    name: 'Mrs Cardigan',
    occupation: 'Reception',
    appearance: { skin: 0xf6d5b8, hair: 0xdddddd, shirt: 0xc07a9a, legs: 0x4a4a4a, hairStyle: 'long' },
    team: [{ speciesId: 'cinderfox', level: 91 }, { speciesId: 'aquacrab', level: 92 }, { speciesId: 'cragwombat', level: 93 }],
    challenge: ['Do you have an appointment?', 'Then I have three creatures and a stapler.'],
    beaten: ["I'll put you down as 'walk-in'. Take a biscuit, dear."],
    notReady: "Take a seat until your creatures feel better, dear. Everyone takes a seat.",
    prize: 0,
  },
  {
    id: 'story-presidential-shredder',
    name: 'Agent Lint',
    occupation: 'Shreds things',
    appearance: { skin: 0xe0ac69, hair: 0x1c1a19, ...PRESIDENTIAL, hairStyle: 'mohawk' },
    team: [{ speciesId: 'pyrowasp', level: 93 }, { speciesId: 'terragator', level: 94 }, { speciesId: 'zephyralbatross', level: 95 }],
    challenge: ["You can't come in, I'm shredding! It's only maps of the cloud. I mean, birthday cards."],
    beaten: ["You never saw any maps. Neither did I. They're confetti now."],
    notReady: "Come back when your creatures can stand. I've got a lot to shred.",
    prize: 0,
  },
  {
    id: 'story-presidential-captain',
    name: 'Captain Ironside',
    occupation: "Captain of the President's guard",
    appearance: { skin: 0x8d5524, hair: 0x9a9a9a, ...PRESIDENTIAL },
    team: [{ speciesId: 'emberkomodo', level: 95 }, { speciesId: 'hydroleviathan', level: 96 }, { speciesId: 'aerocondor', level: 97 }],
    challenge: ['I have guarded this door for thirty years, and nobody has ever told me what is behind it.', 'You will not find out before I do!'],
    beaten: ['Go on, then. But come back and TELL me.'],
    notReady: 'I only fight creatures who are awake. I have standards.',
    prize: 0,
  },
];

/** In the chamber: they already knew. */
export const THEY_KNEW: readonly Chapter9Line[] = [
  { speaker: 'player', text: "There's a toxic cloud heading for the towns! You have to warn everybody!" },
  { speaker: 'sneed', text: 'Yes. We know.' },
  { speaker: 'frost', text: "We've had it on the calendar since Tuesday. I drew a little cloud." },
  { speaker: 'player', text: "But everyone will be POISONED!" },
  { speaker: 'grasp', text: 'Precisely! And do you know how CHEAP a town is with nobody in it? Shops! Farms! Houses! All going for pennies!' },
  { speaker: 'thorne', text: "I'm having Crestview. I've picked curtains." },
  { speaker: 'quill', text: "Of course, there IS a machine that would blow it back out to sea. But only the President can switch it on. And the President does as we say." },
  { speaker: 'rival', text: 'Hello, {name}. I told them you would turn up. You always do.' },
  { speaker: 'player', text: '{rival}?! You KNEW about this?' },
  { speaker: 'rival', text: "They're going to need a new President soon. Somebody who does as they say. I've already had the badges made." },
  { speaker: 'player', text: "Then I'll tell every town in the county myself!" },
  { speaker: 'sneed', text: "Oh dear. No, you won't. Ottoline, would you let our pets out?" },
  { speaker: 'frost', text: 'All five?' },
  { speaker: 'sneed', text: 'All five.', effect: 'roar' },
];
