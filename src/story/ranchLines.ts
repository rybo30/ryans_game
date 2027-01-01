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
  spared: ["Oh, bless you, poppet. I'm retiring. It's my knees.", "The van's outside, the keys are in the biscuit tin. The password's Compost. And the Squeeze never forget a kindness."],
  finished: ["It's over quickly. Dumpling howls. The grandchildren pick up the blender and back away, and not one of them takes their eyes off you.", "(You have the keys to her van. A label on them says 'PASSWORD: COMPOST'. The Squeeze won't forget this.)"],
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
  raid: "There are no exhibits. There's a back door, and behind it a white fence, a big house, and people in masks, everywhere, chatting. Not one of them has a face. Not one of them is a cow.",
  open: "Nobody's left to guard it. The gates bang in the wind.",
  flat: "Rubble. You're quite proud of it.",
} as const;
export const OUTSIDE = 'You step out past the sign, into the quiet.';
export const ON_THE_WAY_IN: readonly string[] = [
  "It isn't a museum at all, {name}! I bought a TICKET.",
  "I can't see a thing in this mask. Is everyone else wearing one? Oh. Oh, I don't like that at ALL.",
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
    ["You've come through my fences, my flowers and eleven of my staff. I call that bad manners.", "The guests are at their chanting. I'd be obliged if you'd be destroyed quietly."],
    ["I've entertained four presidents in this house. Not one of them wiped their feet either."]),
  hand('treacle', 'Auntie Treacle', 'Housekeeper. Keeps other things too', { hair: 0xc0a0d0, shirt: 0x6b2f5a, legs: 0x1c1c22, hairStyle: 'long' }, [{ speciesId: 'hydroaxolotl', level: 49 }, { speciesId: 'cyclomoth', level: 50 }, { speciesId: 'magmantis', level: 50 }, { speciesId: 'mosacroc', level: 51 }],
    ["You mustn't go in there, sweetheart. The doctor's babies are asleep.", "They'd be ever so upset. They cry in two voices, you know."],
    ["I sang to them. Every night. I want that written down somewhere."]),
  hand('splice', 'Dr Philippa Splice', 'Head of Putting Things Together', { skin: 0xd19a66, hair: 0xe07a1f, shirt: 0xf4f4f4, legs: 0x4a4a4a, hairStyle: 'mohawk' }, [{ speciesId: 'quetzalowl', level: 50 }, { speciesId: 'emberkomodo', level: 51 }, { speciesId: 'pelagicorca', level: 52 }, { speciesId: 'stegobear', level: 53 }],
    ["Don't touch the tanks! They're not finished! They can't live a minute without the machines!", "Two creatures in one! The Council has ordered five. Do you know what they PAY? Sit. Stay. Get them!"],
    ["You've knocked the plug out. Oh, you've knocked the PLUG out!", "And shut that window! They glow, see, and the glow's all that holds them together. One good gust of air and it goes out like a candle."]),
];
export const DOCTOR_ID = 'story-ranch-splice';
export const HOUSEKEEPER_ID = 'story-ranch-treacle';
export const LOST_HERE = '{name} is still in the way, but {researcher} has healed your creatures. Have another go: anyone you have beaten stays beaten.';

/** What everyone at the ranch wears: a cloak to the floor, and a mask. Nobody has ever met anybody here. */
const BONE = 0xf4efe0;
const GOLD = 0xd4af37;
const SILVER = 0xb8c0c8;
const cloaked = (cloak: number, mask: number) => ({ skin: 0xf1c27d, hair: 0x1c1a19, shirt: cloak, legs: cloak, mask });
/** What the player and the researcher put on to get in, and lose in the great hall. */
export const DISGUISE = { shirt: 0x1c1c22, legs: 0x1c1c22, mask: BONE } as const;

export type RanchGuest = StoryCharacter & { at: readonly [number, number]; says: readonly string[] };
let guests = 0;
const guest = (name: string, occupation: string, at: readonly [number, number], cloak: number, mask: number, ...says: string[]): RanchGuest => ({ id: `story-ranch-guest-${++guests}`, name, occupation, appearance: cloaked(cloak, mask), at, says });
/** Two of them are on the island later. */
const again = (id: string, at: readonly [number, number], cloak: number, mask: number, ...says: string[]): RanchGuest => {
  const { name, occupation } = GUESTS.find((g) => g.id === id)!;
  return { id, name, occupation, appearance: cloaked(cloak, mask), at, says };
};

/**
 * The guests: politicians and the insanely wealthy, on their holidays (the
 * user, 2026-12-30: clearly a resort for the rich, where they do shady
 * things together). In each yard they stand in little groups, doing
 * business. They take the player for staff, or for the entertainment.
 * `at` is on the ranch.
 */
export const RANCH_GUESTS: readonly RanchGuest[] = [
  // By the cars, just arrived.
  guest('Senator Whipple', 'Politician', [6, 57], 0x2f4a8a, BONE, "Masks ON before the car door opens, darling. We've been over this.", "My driver thinks I'm at a school play. I've been at a school play for nine years."),
  guest('Lady Whipple', 'Owns three rivers', [7, 57], 0x6b2f5a, GOLD, 'Which one are you? Never mind. We never ask. That is the whole point.'),
  guest('Mayor Dunmow', 'Politician', [13, 58], 0x2f6f5f, BONE, "I left the mayor's chain in the glovebox. It jingles.", "If you recognise me, no you don't."),
  guest('Mr Pennington-Pound', 'Banker', [21, 58], 0x1c1c22, SILVER, "Valet! Park the small car inside the big car.", "I've got a bank under this cloak. Not on me. I mean I own the cloak shop, and the bank."),
  // The first lawn: buying and selling laws.
  guest('Minister Plumley', 'Minister for Fair Play', [6, 51], 0x2f6f5f, BONE, "I'm opening a school at three. Can I get the smell off by three?", "Two laws for the price of one, today only. I'll even let you hold the pen."),
  guest('Baroness Quartz', 'Mines', [7, 51], 0x8a5a2b, GOLD, "I'd like the law about mines falling down made a bit... shorter.", 'How much to have a law that says I was never here?'),
  guest('Senator Oily', 'Politician', [8, 52], 0x4a4a4a, BONE, 'I vote however the last person who bought me lunch votes. What IS for lunch?'),
  guest('The Hon. Rupert Slack', 'Inherited it', [26, 51], 0x5a1f2f, SILVER, "I've never had a job. I've had several countries."),
  guest('Madam Chairman', 'Of what, she never says', [27, 52], 0x3a1f4a, GOLD, "We've agreed the price of bread until spring. Do act surprised.", 'Shake on it. Glove to glove. No fingerprints.'),
  // The kitchen garden: elections, by the crate.
  guest('Lord Turnip', 'Farms the farmers', [13, 45], 0x3a5a2f, BONE, 'Lovely soil. It used to be a village.'),
  guest('Councillor Primm', 'Politician', [20, 45], 0x2f4a8a, SILVER, "I've already won Tuesday's election. It's so much less stressful when you do it on the Saturday.", 'You lose this one, and I lose the next. And we split the hats.'),
  guest('Councillor Pruett', 'Her sworn enemy, on the telly', [21, 45], 0xa8432a, BONE, "On the telly we're sworn enemies. We share a boat."),
  // The store yard: helping themselves.
  guest('The Duke of Somewhere', 'Duke', [15, 39], 0x3a1f4a, GOLD, "They've branded a guard with my initials. I didn't ask. I was TOUCHED."),
  guest('Mr Smiles', 'Charity', [20, 39], 0xf4efe0, SILVER, "I run a charity for people with nobody. It's how we find the people with nobody.", "Every coin you give me goes straight to a good home. I've got four good homes."),
  guest('Mrs Smiles', 'Also charity', [21, 40], 0xf4efe0, SILVER, "He's terribly generous. He gave me a hospital. I'm turning it into a bigger hospital, for me."),
  // The paddock: they've bets on.
  guest('Colonel Bracket', 'Weapons', [7, 34], 0x4a5a3a, BONE, 'I sell to both sides. It would be rude to leave one out.', 'Is this the fight? Are YOU the fight? Ten thousand on the ranch hand!'),
  guest('Miss Delphine Vane-Glory', 'Newspapers', [8, 34], 0x1c1c22, GOLD, "None of this will be in my newspaper. What WOULD you like to be in my newspaper?"),
  guest('Sir Digby Wrench', 'Factories', [26, 34], 0x6a4a2a, SILVER, "Twenty thousand on the one who isn't staff. Nobody TELL him he isn't staff.", "They asked for a chair to sit on. At WORK. We laughed until lunch."),
  guest('The Bishop of Bath Mats', 'Collects', [27, 34], 0x6b2f5a, GOLD, "I'm not here. And if I am here, I'm here to disapprove."),
  // The garden, round the ponds: lunch.
  again('story-guest-gilt', [8, 29], 0x6b2f5a, GOLD, "I've ordered a bear with a boat's bottom. For the lake house.", 'I never stay for lunch. I like to be able to say I never stayed for lunch.'),
  again('story-guest-vole', [27, 29], 0x1c1c22, BONE, "If anyone asks, I'm in court.", "It's perfectly legal here. I should know. I was asked not to check."),
  guest('Contessa Bellweather', 'Owns the moon, she says', [10, 30], 0xbb6bd9, GOLD, 'Delicious lunch. What was it? No, no. WHO was it?', 'The help here is so MOODY.'),
  guest('General Pomfret', 'Medals', [11, 28], 0x4a5a3a, SILVER, "I got this one for bravery. It was two hundred coins. That's quite brave."),
  guest('Young Master Gilt', 'Nephew', [24, 30], 0x2f6f5f, BONE, "Uncle says if I'm good, I can have a town. I've picked one with a slide."),
  guest('Dowager Lady Sprocket', 'Has always been here', [25, 28], 0x4a4a4a, GOLD, "They've gone in to do the chanting. I don't go in. I've got the knees for lunch, not chanting."),
  // The great hall: in the shadows round the walls.
  guest('A mask with a moustache', 'Nobody you know', [4, 17], 0x2b2b3a, SILVER, '(whispering) Sold. Both bridges, and the people who were on them.'),
  guest('A mask like a goose', 'Nobody you know', [5, 17], 0x2b2b3a, BONE, '(whispering) Honk. That means yes.'),
  guest('A tall mask', 'Nobody you know', [4, 23], 0x2b2b3a, GOLD, "(whispering) Don't look at the door. Somebody is WALKING in. Nobody walks in. We glide."),
  guest('A very small mask', 'Nobody you know', [5, 23], 0x2b2b3a, SILVER, "(whispering) I'm two bankers."),
  guest('A mask with a price tag', 'Nobody you know', [29, 17], 0x2b2b3a, GOLD, '(whispering) If one of us goes to prison, we buy the prison.'),
  guest('A mask made of money', 'Nobody you know', [30, 17], 0x2b2b3a, 0x7fae7a, "(whispering) It isn't a crime if there's a buffet."),
  guest('A sleepy mask', 'Nobody you know', [29, 23], 0x2b2b3a, BONE, '(whispering) Is it the bit with the candles yet? I only come for the candles.'),
];

/** What anybody at all might be heard saying behind a mask. */
const CHATTER: readonly string[] = [
  "Champagne? It's from a hospital's budget.",
  "I've bought a judge. He came with a hat.",
  "If they ever tax us, we'll simply move the money into a slightly different room.",
  'Do you own this field? I thought I owned this field.',
  'My wife is in that mask. Or that one. I wave at all of them.',
  "We raised the rent, and they just STOOD there. So we raised it again.",
  "I'm giving a speech tomorrow about honesty. Do you know any?",
  "Somebody said 'police', and I said 'which one of ours?'",
  "Lose an election? Darling, I own both of them.",
  'I adore the poor. I keep a photograph of one.',
  'Those rings are back in the bushes. We had them flattened on Tuesday.',
  'Somebody put GARLIC in the canapes. Eleven people have gone home.',
  "I can't come in unless somebody asks me to. It's my own house. It's terribly awkward.",
  "Is it light out yet? Do tell me before it's light out.",
];
/** More of them, standing about in every yard with a glass. */
const CROWD: readonly (readonly [number, number])[] = [
  [4, 57], [11, 57], [20, 57], [31, 57], [15, 58],
  [4, 53], [11, 51], [12, 53], [22, 52], [23, 51], [30, 53],
  [4, 47], [11, 46], [23, 46], [29, 45], [30, 47],
  [6, 39], [7, 42], [14, 41], [27, 42], [31, 42],
  [11, 33], [12, 34], [22, 33], [23, 35], [31, 34],
  [13, 30], [14, 28], [20, 28], [21, 30], [26, 30],
];
export const RANCH_CROWD: readonly RanchGuest[] = CROWD.map((at, i) => ({
  id: `story-ranch-crowd-${i}`,
  name: 'A guest',
  occupation: 'Nobody you know',
  appearance: cloaked([0x1c1c22, 0x5a1f2f, 0x23305c, 0x2f5d3a, 0x3a1f4a, 0x4a3a2a][(i * 5) % 6], [BONE, GOLD, SILVER][i % 3]),
  at,
  says: [CHATTER[i % CHATTER.length], CHATTER[(i * 3 + 4) % CHATTER.length]],
}));
/** The long tables, with candles and far too much food. Only to look at. */
export const TABLES: readonly (readonly [number, number])[] = [[6, 58], [26, 52], [11, 52], [20, 46], [7, 35], [26, 35], [11, 29], [22, 29]];

/** The one in red, in the middle of the great hall. */
export const MASTER: RanchGuest = { id: 'story-ranch-master', name: 'The Master of the Evening', occupation: 'Nobody has ever seen their face', appearance: cloaked(0x9e1b1b, GOLD), at: [17, 19], says: [] };
/** Everyone in the ring round the Master, all alike, each facing the middle. */
export const RING: readonly RanchGuest[] = Array.from({ length: 18 }, (_, i) => {
  // (Leaving the carpet's two ends clear, for whoever comes through the door.)
  const angle = ((i % 9) - 4) * (Math.PI / 11) + (i < 9 ? 0 : Math.PI);
  return { id: `story-ranch-ring-${i}`, name: 'A mask', occupation: 'Nobody you know', appearance: cloaked(0x15151b, i % 3 === 0 ? GOLD : i % 3 === 1 ? BONE : SILVER), at: [17 + Math.round(6 * Math.cos(angle)), 19 + Math.round(4 * Math.sin(angle))] as const, says: [] };
});
/** The Master calls, and the ring answers. */
export const CHANT: readonly (readonly [call: string, answer: string])[] = [
  ['WHAT IS OURS?', 'OURS!'],
  ['AND WHAT IS THEIRS?', 'ALSO OURS!'],
  ['WHO PAYS?', 'NOT US!'],
  ['WHO KNOWS?', 'NOBODY!'],
  ['AND WHO DID WE SEE HERE?', 'WHO?'],
  ['IS THERE PUDDING?', 'THERE IS PUDDING!'],
];
/** What the ring say, once the player has been found out. */
export const FOUND_OUT: readonly string[] = ['Is that a REAL face?', "They've got pores.", 'It was on the invitation. NO FACES.', 'Somebody ought to do something. Somebody poor.', 'Will there still be pudding?', "I heard they WALKED here."];

// --- the passwords ---

export const HATCH = 'A small hatch in the door';
export const HATCH_ASKS: readonly string[] = ['The hatch slides open. There is a mask behind it.', "'Password?'"];
export const HATCH_CHOICES = [
  { id: 'mask:compost', label: '"Compost"' },
  { id: 'mask:rich', label: '"Do you know who I am?"' },
  { id: 'mask:ask', label: '"There\'s a password?"' },
] as const;
export const HATCH_ANSWERS: Readonly<Record<string, string>> = {
  compost: "'Compost. Very good. It was Compost last year, but nobody rich can remember two words.'",
  rich: "'No. And I never want to. That's the CORRECT answer. In you come.'",
  ask: "'Ha! \"There's a password?\" The Senator says that every single time. Good evening, Senator.'",
};
export const HATCH_DRESSED = '(A cloak and a mask are pushed out through the hatch. You put them on. So does {researcher}, back to front.)';

/** In the great hall: the chanting stops. */
export const SILENCE: readonly string[] = ['(The chanting stops. Every mask in the room turns round, all at once, and looks at you.)', 'Good evening. A late guest. How nice.', 'You had the password for the door, of course. May I have the password for the HOUSE?'];
export const HOUSE_CHOICES = [
  { id: 'mask:house-compost', label: '"Compost" again' },
  { id: 'mask:house-pudding', label: '"Is there pudding?"' },
  { id: 'mask:house-forgot', label: '"I\'ve forgotten it"' },
] as const;
export const NO_PASSWORD: readonly string[] = ['Mm. No.', "There isn't a password for the house. There never has been. That is how we know.", 'Kindly remove your mask.', '(You take it off. Forty of the richest people in the world gasp at the sight of a face.)', "You have seen nobody. We have seen YOU. Auntie Treacle, dear? One for the bins."];

// --- things to look at ---

export const LOOKS: readonly { at: readonly [number, number]; prompt: string; says: string }[] = [
  { at: [7, 11], prompt: 'Look in the crates', says: "POPPY'S JUICE, five hundred bottles. The labels say 'Fun for all the family'." },
  { at: [11, 11], prompt: 'Look in the crates', says: 'Fake medals, for bravery. The receipt is made out to eleven different politicians.' },
  { at: [22, 11], prompt: 'Look in the crates', says: "Stolen collars, with the names still on. Biscuit. Mr Socks. Kevin." },
  { at: [27, 11], prompt: 'Look in the crates', says: "Votes. A whole crate of votes. They're for an election that hasn't happened yet." },
  { at: [8, 41], prompt: 'Look in the crates', says: "Straw, and more juice. It's addressed to the Colosseum." },
  { at: [6, 15], prompt: 'Read the guest book', says: "The guest book. Every page is signed 'Nobody'. One of them has added a phone number." },
  { at: [27, 15], prompt: 'Read the contract', says: "'We, the undersigned, agree to be on opposite sides.' It's signed by both sides." },
  { at: [4, 15], prompt: 'Look at the mirror', says: "Every mirror in the house has been turned to face the wall. There's a label: 'Unhelpful.'" },
  { at: [30, 15], prompt: 'Look at the painting', says: "A painting of the garden party of 1742. You've seen two of those faces this year. They were on election posters." },
  { at: [2, 20], prompt: 'Look at the tray', says: 'A silver tray of house keys. They are not for swapping houses. They are for swapping TOWNS.' },
  { at: [32, 20], prompt: 'Look at the frame', says: "Last year's menu, in a gold frame. 'To start: soup. To follow: Geoffrey.' Nobody you've met here has mentioned a Geoffrey." },
];
/** The first clues to who they really are (graysLines.ts). Nobody says the word: the player isn't to know until the very end. */
export const RINGS_PROMPT = 'Look at the rings';
export const RINGS = "The bushes have been cut into rings, one inside another, and the ground in the middle is still warm. There's a note from the gardener: 'I went to LUNCH. I did not do this.'";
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
/**
 * What they keep (ranchPrice.ts), said last of all. Nobody explains it. With
 * nothing small to take, it's the buildings; with none of those either, nothing.
 */
export const SUITS_KEEP: Readonly<Record<'creature' | 'buildings' | 'nothing', readonly RanchLine[]>> = {
  creature: [
    { speaker: 'smith', text: 'And we will be keeping a little something. So you remember the sewage.' },
    { speaker: 'other-smith', text: 'The doctor is starting again, and needs something small.' },
  ],
  buildings: [
    { speaker: 'smith', text: 'And we will be keeping a little something. So you remember the sewage.' },
    { speaker: 'other-smith', text: 'They have not got a little something. Theirs are all enormous.' },
    { speaker: 'smith', text: 'Then we will take the buildings. All of them. Sign here. And here. And here.' },
    { speaker: 'player', text: 'Those are MINE!' },
    { speaker: 'other-smith', text: 'They belong to some politicians now. The rent is going up. The rent always goes up.' },
  ],
  nothing: [
    { speaker: 'smith', text: 'And we will be keeping a little something. So you remember the sewage.' },
    { speaker: 'other-smith', text: 'They have not got anything. No spare creature. Not one building.' },
    { speaker: 'smith', text: 'Not even a shed? ...How sad. Have a free ticket to the museum.' },
  ],
};
/** Shown as it goes. */
export const WALKS_OFF = "{creature} gets up, all by itself, and goes with him. It doesn't look back.";
/** What the researcher says about it, back in town. */
export const ABOUT_THE_TAKEN = "{creature} just... WENT with them. They never even called it. We're getting it back, {name}.";
export const ABOUT_THE_BUILDINGS = 'Every building you had, {name}. Gone. And your businesses pay THEM rent now. That\'s how they do it, isn\'t it? They never build anything. They just own it.';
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
