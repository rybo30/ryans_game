/**
 * The secret ranch's dialogue (docs/STORYLINE.md, Chapter 6; the user's
 * design, 2026-12-27). Claude's first draft, for Ryan to rewrite: change
 * any line here and it changes in the game.
 *
 * Placeholders: `{name}`, `{rival}`, `{researcher}`, `{legend}` (the
 * Legendary the player has), `{third}` (see juiceGangLines.ts), `{creature}`.
 */

import type { StoryCharacter } from './chapter4Lines';
import { GUESTS } from './islandLines';
import type { RoadTrainer } from './roadTrainers';

/** What it says it is. */
export const MUSEUM = 'the Hollowford Sewage Museum';

// --- Granny Poppy, beaten ---

export const GRANNY_ASKS = "Granny Poppy holds her handbag very tightly. 'I only SELL it, dear. I'm not wicked. I've got eleven grandchildren and one blender. Let an old woman go?'";
export const GRANNY_LABELS = { spared: 'Let her go', finished: 'Finish her' } as const;
export const GRANNY_AFTER = {
  spared: ["Oh, bless you, poppet. I'm retiring. It's my knees.", "The van's outside, the keys are in the biscuit tin. And the Squeeze never forget a kindness."],
  finished: ["It's over quickly. Dumpling howls. The grandchildren pick up the blender and back away, and not one of them takes their eyes off you.", "(You have the keys to her van. The Squeeze won't forget this.)"],
} as const;
export const VAN_THERE = "Take Granny Poppy's juice van to Hollowford";
export const VAN_BACK = 'Take the juice van back to Thornbury';
export const VAN_LINES = {
  there: 'The van smells of oranges and crime. You drive west, past Hollowford, to where the road signs stop.',
  back: 'The van rattles back to Thornbury. A lemon rolls out from under the seat. Nobody mentions it.',
} as const;

// --- the museum's door ---

export const SIGN_PROMPT = 'Read the sign';
/** Before the player knows what it is. */
export const SIGN = 'HOLLOWFORD SEWAGE MUSEUM. Closed. It has always been closed. Please do not ask when it opens.';
/** Once the suits have shut it. */
export const SIGN_SEALED = 'GOVERNMENT PROPERTY. There is nothing behind this door. Do not look at this sign.';
export const ENTER_PROMPT = 'Go into the sewage museum';
export const INSIDE = {
  raid: "There are no exhibits. There's a back door, and behind it a white fence, a big house, and an awful lot of people who aren't cows.",
  open: "Nobody's left to guard it. The gates bang in the wind.",
  flat: "Rubble. You're quite proud of it.",
} as const;
export const OUTSIDE = 'You step out past the sign, into the quiet.';
export const ON_THE_WAY_IN: readonly string[] = [
  "It isn't a museum at all, {name}! I bought a TICKET.",
  "Look at the cars. That one's a senator's. That one's got its own little car inside it. You can't buy your way in here with less than a bank.",
  "I'll patch everyone up after every fight. There's rather a lot of them, isn't there?",
];

// --- who's in the way ---

const HAND = { shirt: 0x8a5a2b, legs: 0x2f4a6b } as const;
const hand = (id: string, name: string, occupation: string, appearance: Partial<RoadTrainer['appearance']>, team: RoadTrainer['team'], challenge: string[], beaten: string[], notReady = "Pick your creatures up off the floor. You're making the ranch look untidy."): RoadTrainer => ({
  id: `story-ranch-${id}`,
  name,
  occupation,
  appearance: { skin: 0xf1c27d, hair: 0x3a2618, ...HAND, ...appearance },
  team,
  challenge,
  beaten,
  notReady,
  prize: 0,
});

/** The ranch's guards, two to a gate, and then the three who live there. Fought in this order, one after another. */
export const RANCH_HANDS: readonly RoadTrainer[] = [
  hand('nib', 'Nib', 'Museum ticket office', { hairStyle: 'mohawk' }, [{ speciesId: 'aerobat', level: 35 }, { speciesId: 'cragmole', level: 36 }],
    ["Welcome to the sewage museum! It's closed! It's closed for ever! HOW DID YOU GET IN?"], ['Did you at least want a leaflet?']),
  hand('dusty', 'Dusty', 'Ranch hand', { skin: 0x8d5524, hair: 0x1c1a19, hat: 'cap' }, [{ speciesId: 'cragboar', level: 37 }, { speciesId: 'pyrowasp', level: 37 }],
    ["Howdy. We say howdy here. It's in the contract."], ['Howdy. That one meant ow.']),
  hand('rusty', 'Rusty', 'Ranch hand', { hair: 0xa8432a, hat: 'cap' }, [{ speciesId: 'flarebear', level: 38 }, { speciesId: 'aquacrab', level: 39 }],
    ["I'm Rusty. That was Dusty. We get each other's post."], ["Go on, then. I'll tell them I was Dusty."]),
  hand('musty', 'Musty', 'Nobody asks', { skin: 0xe0ac69, hair: 0x6b7a4a, hairStyle: 'long' }, [{ speciesId: 'terratortoise', level: 39 }, { speciesId: 'aerocondor', level: 40 }],
    ['They keep me out here because of the smell. YOU wash two hundred creatures.'], ['Fine. But you smell of it now too.']),
  hand('crate', 'Big Crate', 'Packing and shipping', { skin: 0xd19a66, hair: 0x1c1a19 }, [{ speciesId: 'stonecamel', level: 41 }, { speciesId: 'mosacroc', level: 41 }],
    ["Juice goes in that crate. Fake medals go in that one. YOU go in this one."], ["You'd never have fitted anyway."]),
  hand('lid', 'Little Lid', "Big Crate's other half", { hair: 0xe0c068, hairStyle: 'long' }, [{ speciesId: 'hydrodolphin', level: 42 }, { speciesId: 'magmascorpion', level: 42 }, { speciesId: 'aerobat', level: 43 }],
    ['You broke my Crate! I put the LID on people like you!'], ["I'm going to go and sit with Crate."]),
  hand('whip', 'Whippet', 'Creature "care"', { skin: 0xf6d5b8, hair: 0x9a9a9a, hairStyle: 'mohawk' }, [{ speciesId: 'pyroraptor', level: 43 }, { speciesId: 'zephyralbatross', level: 44 }],
    ["They're livestock. You can't hurt livestock's feelings. We've measured."], ["They're all looking at me. Make them stop looking at me."]),
  hand('stamp', 'Mister Stamp', 'Branding', { skin: 0x8d5524, hair: 0xdddddd }, [{ speciesId: 'vulcanram', level: 45 }, { speciesId: 'cragwombat', level: 45 }],
    ['Everything on this ranch belongs to somebody important. Hold still, and I shall write down who owns you.'], ["I've stamped my own hand. That's awkward. I belong to a duke now."]),
  hand('velvet', 'Velvet', 'Guest list', { hair: 0x1c1a19, shirt: 0x1c1c22, legs: 0x1c1c22, hairStyle: 'long' }, [{ speciesId: 'quetzalowl', level: 46 }, { speciesId: 'sharky', level: 47 }],
    ["Name? ...No. Bank balance? ...Oh, dear me, no. Politicians and the unspeakably rich only."], ["I'll put you down as 'plus one'."]),
  hand('gravel', 'Gravel', 'The last gate', { skin: 0xe0ac69, hair: 0x3a2618 }, [{ speciesId: 'stegobear', level: 47 }, { speciesId: 'narwhalrus', level: 48 }, { speciesId: 'cyclomoth', level: 48 }],
    ['No one has ever got past me.', "To be fair, no one has ever come."], ["First visitor in nine years, and I've let them in. Typical."]),
  hand('colonel', 'Colonel Tallow', 'Lives here. Would live nowhere else', { skin: 0xf6d5b8, hair: 0xf2f2f2, shirt: 0xf4efe0, legs: 0xf4efe0 }, [{ speciesId: 'vulcanram', level: 48 }, { speciesId: 'stonecamel', level: 49 }, { speciesId: 'pyroraptor', level: 50 }],
    ["You've come through my fences, my flowers and eleven of my staff. I call that bad manners.", "The guests are at lunch. I'd be obliged if you'd be destroyed quietly."],
    ["I've entertained four presidents in this house. Not one of them wiped their feet either."]),
  hand('treacle', 'Auntie Treacle', 'Housekeeper. Keeps other things too', { hair: 0xc0a0d0, shirt: 0x6b2f5a, legs: 0x1c1c22, hairStyle: 'long' }, [{ speciesId: 'hydroaxolotl', level: 49 }, { speciesId: 'cyclomoth', level: 50 }, { speciesId: 'magmantis', level: 50 }, { speciesId: 'mosacroc', level: 51 }],
    ["You mustn't go in there, sweetheart. The doctor's babies are asleep.", "They'd be ever so upset. They cry in two voices, you know."],
    ["I sang to them. Every night. I want that written down somewhere."]),
  hand('splice', 'Dr Philippa Splice', 'Head of Putting Things Together', { skin: 0xd19a66, hair: 0xe07a1f, shirt: 0xf4f4f4, legs: 0x4a4a4a, hairStyle: 'mohawk' }, [{ speciesId: 'quetzalowl', level: 50 }, { speciesId: 'emberkomodo', level: 51 }, { speciesId: 'pelagicorca', level: 52 }, { speciesId: 'stegobear', level: 53 }],
    ["Don't touch the tanks! They're not finished! They can't live a minute without the machines!", "Two creatures in one! The Council has ordered five. Do you know what they PAY? Sit. Stay. Get them!"],
    ["You've knocked the plug out. Oh, you've knocked the PLUG out!", "And shut that window! They glow, see, and the glow's all that holds them together. One good gust of air and it goes out like a candle."]),
];
export const DOCTOR_ID = 'story-ranch-splice';
export const LOST_HERE = '{name} is still in the way, but {researcher} has healed your creatures. Have another go: anyone you have beaten stays beaten.';

/** The guests: politicians and the insanely wealthy. They take the player for staff. Two of them are on the island later. `at` is on the ranch. */
const again = (id: string) => (({ id, name, occupation, appearance }) => ({ id, name, occupation, appearance }))(GUESTS.find((g) => g.id === id)!);
export const RANCH_GUESTS: readonly (StoryCharacter & { at: readonly [number, number]; says: readonly string[] })[] = [
  { ...again('story-guest-gilt'), at: [8, 16], says: ["I've ordered a bear with a boat's bottom. For the lake house.", 'Delicious lunch. What was it? No, no. WHO was it?'] },
  { ...again('story-guest-vole'), at: [27, 16], says: ["If anyone asks, I'm in court.", "It's perfectly legal here. I should know. I was asked not to check."] },
  { id: 'story-ranch-guest-plum', name: 'Minister Plumley', occupation: 'Minister for Fair Play', appearance: { skin: 0xf1c27d, hair: 0x9a9a9a, shirt: 0x2f6f5f, legs: 0x2b2b3a }, at: [11, 21], says: ["I'm opening a school at three. Can I get the smell off by three?", "A crate of the juice, please. It's for a friend. The friend is me."] },
  { id: 'story-ranch-guest-ludd', name: 'Contessa Bellweather', occupation: 'Owns the moon, she says', appearance: { skin: 0xf6d5b8, hair: 0xe0c068, shirt: 0xbb6bd9, legs: 0x6b2f5a, hairStyle: 'long' }, at: [23, 21], says: ["Is it cruel? Oh, I expect so. Is there more cake?", 'The help here is so MOODY.'] },
];

// --- things to look at ---

export const LOOKS: readonly { at: readonly [number, number]; prompt: string; says: string }[] = [
  { at: [7, 11], prompt: 'Look in the crates', says: "POPPY'S JUICE, five hundred bottles. The labels say 'Fun for all the family'." },
  { at: [11, 11], prompt: 'Look in the crates', says: 'Fake medals, for bravery. The receipt is made out to eleven different politicians.' },
  { at: [22, 11], prompt: 'Look in the crates', says: "Stolen collars, with the names still on. Biscuit. Mr Socks. Kevin." },
  { at: [27, 11], prompt: 'Look in the crates', says: "Votes. A whole crate of votes. They're for an election that hasn't happened yet." },
  { at: [8, 33], prompt: 'Look in the crates', says: "Straw, and more juice. It's addressed to the Colosseum." },
];
export const TANK_PROMPT = 'Look in the tank';
export const TANK = "Something that's half one creature and half another. It's asleep. A draught comes in at the window, and its glow gutters like a candle.";
export const TANK_EMPTY = 'Only water now. Somebody has written a name on the glass, and crossed it out.';

/** As the machines stop. */
export const FADING = "The machines run down, one by one. The glow in the tanks flickers... and goes out. They were never finished. They couldn't live without it.";
export const PAPERS_PROMPT = "Read the doctor's papers";
export const PAPERS_SPEAKER = "The doctor's papers";
export const PAPERS: readonly string[] = [
  "'To the Council. All five will be ready by spring. We're keeping the good ones at YOUR building, as agreed, in case anybody finds this place.'",
  "'Copies to the other ranches: the lake, the hills, and the one under the bank.' There are more of them. There are LOTS more.",
  "'Guests who tire of the ranch may enjoy the private island. The submarine leaves from the lagoon. Do not write this down.' Somebody has written it down.",
  "And a map, with three crosses on it. 'Legendaries. Imagine what we could make with THOSE.'",
  "'The earth one sleeps in a cave in the Great Forest. We thought it was the cave. It sneezed.'",
  "'The air one is in the Great Forest too, inside a ring of trees where nobody can see in. It stole a van.'",
  "'{third}'",
];
export const NOT_YET = "Not yet! There's half a ranch to get through first, and you're standing in it.";

// --- the people in suits ---

export interface RanchLine {
  speaker: 'player' | 'researcher' | 'smith' | 'other-smith';
  text: string;
}

export const SUITS_ARRIVE: readonly RanchLine[] = [
  { speaker: 'smith', text: 'Good afternoon. This is now government property.' },
  { speaker: 'other-smith', text: 'It was also government property before.' },
  { speaker: 'researcher', text: 'They were making MONSTERS in here! Arrest somebody!' },
  { speaker: 'smith', text: 'We are arresting the paperwork. Please put it down.' },
  { speaker: 'player', text: 'No.' },
  { speaker: 'other-smith', text: 'One each, then. Your best against our Gerald. It is only polite.' },
];
/** Gerald: one creature, fed something much stronger than Granny Poppy ever sold. */
export const GERALD = { speciesId: 'pyrowasp', levelBefore: 12, level: 999 } as const;
export const GERALD_JUICED: readonly string[] = ['Gerald is a small wasp in a small tie.', 'Mr Smith gives Gerald a pill. It has a government stamp on it.', 'Gerald is no longer small.'];
export const SUITS_WARN: readonly RanchLine[] = [
  { speaker: 'smith', text: 'Thank you. That was very quick for everyone.' },
  { speaker: 'other-smith', text: 'You did not see a ranch. You saw a museum. You learned a lot about sewage.' },
  { speaker: 'smith', text: 'If you go snooping in a place like this again, you will be killed. Have a pleasant evening.' },
  { speaker: 'other-smith', text: 'We will drive you home. Seat belts, please.' },
];
export const DRIVEN_HOME = 'You are driven back to Thornbury in perfect silence. Gerald sits in the front.';
export const BACK_IN_TOWN: readonly string[] = [
  "I've never been threatened by anybody so well ironed.",
  "They kept the papers, {name}. But I read that map upside down. There are three more like {legend}, and those people want them.",
  "So we get there first. And when we meet those two again, we bring something bigger than Gerald.",
  "I'm staying with you, by the way. All the way. For the research.",
];

// --- flattening it, once the suits are beaten ---

/** Said once both Smiths are beaten aboard the submarine. */
export const NOBODY_GUARDS_IT = "With both Mr Smiths beaten, nobody is guarding the ranch behind Hollowford any more. Granny Poppy's van is still outside the juice bar.";
export const FLATTEN_PROMPT = 'Destroy this place';
export const FLATTEN_ASKS = 'The machines are cold and the crates are still full. Nobody is here to stop you. What should bring it down?';
export const FLATTEN_LATER = 'Not today';
/** For someone whose creatures know nothing that works outside a battle. */
export const FLATTEN_STAMP = '{creature}: just stamp on it';
export const FLATTENING = '{creature} takes one look at the tanks, and lets go.';
export const FLATTENED = 'The ranch is gone: the fences, the big house, the lab, and every last bottle. Hollowford will say it was the drains.';
export const FLATTENED_WITH = 'Good. I hope somebody reviews THAT museum.';
export const ALREADY_FLAT = "There's nothing left to destroy. You could do the rubble again, but it would only be showing off.";
