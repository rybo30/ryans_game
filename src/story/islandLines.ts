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

/** How a group is got away: told to go, fought for with a host, let out once the guard on their pen is beaten, or taken back from whoever has just bought them. */
export type GroupWay = 'free' | 'fight' | 'pen' | 'sneak';

/**
 * The people taken to the island, in five groups. The first of each does the
 * talking. (The user's design, 2026-12-27: worse than carrying drinks. The
 * guests sell them, hunt them and bet on them, and are perfectly polite
 * about it.)
 */
export const GROUPS: readonly { id: string; where: string; way: GroupWay; people: readonly StoryCharacter[]; says: readonly string[] }[] = [
  {
    id: 'kitchen',
    where: 'the pen beside the auction stage',
    way: 'pen',
    people: [
      { id: 'story-island-dot', name: 'Dolly Spoons', occupation: 'Lot eleven', appearance: { skin: 0xf6d5b8, hair: 0x9a9a9a, ...APRON, hairStyle: 'long' } },
      { id: 'story-island-kit', name: 'Kit', occupation: 'Lot twelve', appearance: { skin: 0x8d5524, hair: 0x1c1a19, ...APRON, hairStyle: 'mohawk' } },
      { id: 'story-island-moss', name: 'Moss', occupation: 'Lot thirteen', appearance: { skin: 0xe0ac69, hair: 0x3a2618, ...APRON, hairStyle: 'mohawk' } },
    ],
    says: ["Tuppence sent you? Oh, bless her. We're lots eleven to thirteen. We were next.", "They call your number, and you go up on the block, and seventy people look at your teeth.", "It's Nell up there now. Please, love. They've nearly finished with her."],
  },
  {
    id: 'pool',
    where: 'the swimming pool',
    way: 'fight',
    people: [
      { id: 'story-island-fern', name: 'Fern', occupation: 'Odds: four minutes', appearance: { skin: 0xd19a66, hair: 0xa8432a, ...APRON, hairStyle: 'long' } },
      { id: 'story-island-bill', name: 'Barge Bill', occupation: 'Odds: two minutes', appearance: { skin: 0xf1c27d, hair: 0xdddddd, ...APRON } },
      { id: 'story-island-wick', name: 'Wicket', occupation: 'Odds: "ooh, not long"', appearance: { skin: 0x8d5524, hair: 0x3a2618, ...APRON, hairStyle: 'mohawk' } },
    ],
    says: ["There's something in the pool. It's green, and it's had the juice. They push us in, and they bet on how long we last.", "The senator had ten thousand on me. He was ever so cross when I climbed out."],
  },
  {
    id: 'golf',
    where: 'the golf course',
    way: 'fight',
    people: [
      { id: 'story-island-sal', name: 'Salty', occupation: 'Given a five-minute start', appearance: { skin: 0xe0ac69, hair: 0x6b4a2f, ...APRON } },
      { id: 'story-island-pea', name: 'Peabody', occupation: 'Given a two-minute start', appearance: { skin: 0xf6d5b8, hair: 0xe0c068, ...APRON } },
      { id: 'story-island-jun', name: 'Juniper', occupation: 'Has stopped running', appearance: { skin: 0xd19a66, hair: 0x1c1a19, ...APRON, hairStyle: 'long' } },
    ],
    says: ["Shh! Get down! It isn't golf. There's never been any golf. They give us a five-minute start, and then they let the creatures go.", 'There were six of us on Monday.'],
  },
  {
    id: 'terrace',
    where: 'the champagne terrace',
    way: 'free',
    people: [
      { id: 'story-island-ros', name: 'Rosie Lee', occupation: 'Lamp', appearance: { skin: 0xf1c27d, hair: 0xc0392b, ...APRON, hairStyle: 'long' } },
      { id: 'story-island-abe', name: 'Abe', occupation: 'Footstool', appearance: { skin: 0x8d5524, hair: 0xdddddd, ...APRON } },
      { id: 'story-island-ivy', name: 'Ivy', occupation: 'Coat stand', appearance: { skin: 0xe0ac69, hair: 0x4a3e5c, ...APRON, hairStyle: 'long' } },
    ],
    says: ["Don't look at me. I'm a lamp. Lamps don't talk. The last lamp talked.", "Abe's been a footstool since Tuesday. You can get up now, Abe. ...We'll help him up."],
  },
  {
    id: 'block',
    where: 'the auction block',
    way: 'sneak',
    people: [{ id: 'story-island-nell', name: 'Nell Harker', occupation: 'Lot ten. Used to be a baker', appearance: { skin: 0xd19a66, hair: 0x4a2f1b, ...APRON, hairStyle: 'long' } }],
    says: [],
  },
];

/** The hosts who have to be fought for their groups, the guard on the pen, and whoever buys Lot Ten (only fought if they see the player coming). Beaten, they're gone for good. */
export const ISLAND_HOSTS: Readonly<Record<string, RoadTrainer>> = {
  kitchen: {
    id: 'story-guest-lockett',
    name: 'Mr Lockett',
    occupation: 'Minds the pen',
    appearance: { skin: 0xe0ac69, hair: 0x1c1a19, ...BLAZER },
    team: [
      { speciesId: 'cragwombat', level: 88 },
      { speciesId: 'hydroctopus', level: 89 },
      { speciesId: 'magmascorpion', level: 90 },
    ],
    challenge: ["Buyers stay in their seats, please. You can't come and squeeze them.", "...You're not a buyer. And you're not stock. Stock doesn't look at me like that."],
    beaten: ["Take them. I only count them in and count them out. I never look at the faces. That's how I sleep."],
    notReady: "Nobody comes in here with sleeping creatures. It isn't that sort of pen.",
    prize: 0,
  },
  block: {
    id: 'story-guest-crust',
    name: 'Dame Hortensia Crust',
    occupation: 'Owns all the bread',
    appearance: { skin: 0xf6d5b8, hair: 0xc0a0d0, shirt: 0xe58fb0, legs: 0x6b4a7a, hairStyle: 'long' },
    team: [
      { speciesId: 'cinderfox', level: 89 },
      { speciesId: 'pelagiseal', level: 90 },
      { speciesId: 'stratojay', level: 91 },
    ],
    challenge: ["You, there! Were you CREEPING? One doesn't creep. One has people who creep.", "This is MY baker. I have the receipt. Boys! Chew this up, would you?"],
    beaten: ["But I've already chosen her a cupboard..."],
    notReady: "Go and lie your creatures down somewhere else. I'm admiring my purchase.",
    prize: 0,
  },
  pool: {
    id: 'story-guest-daz',
    name: 'Chip Dazzle',
    occupation: 'That man off the telly',
    appearance: { skin: 0xd19a66, hair: 0xe0c068, shirt: 0xf2c94c, legs: 0xf4f4f4 },
    team: [
      { speciesId: 'sharky', level: 92 },
      { speciesId: 'mosacroc', level: 100 },
    ],
    challenge: ["Ladies and gentlemen, a LATE entry! Somebody would like to go in INSTEAD of them! How marvellous! How very good of you!", "I'll say three minutes. Any takers? In you go, please. Mind the step."],
    beaten: ["And we're... we're going to a break. Is somebody filming this? Stop filming this."],
    notReady: "Do bring something that can stand up. The guests have paid.",
    prize: 0,
  },
  golf: {
    id: 'story-guest-swing',
    name: 'Baron Swingle',
    occupation: 'Sportsman, he says',
    appearance: { skin: 0xf1c27d, hair: 0x3a2618, shirt: 0xeb5757, legs: 0xf4f4f4 },
    team: [
      { speciesId: 'pyroraptor', level: 90 },
      { speciesId: 'aerocondor', level: 91 },
      { speciesId: 'flarebear', level: 93 },
    ],
    challenge: ["I say, do step aside. You're standing between me and the third one.", "No? Splendid. I've never had one that hits back. Release the pack, please, and thank you."],
    beaten: ['But they were MINE. I had tickets.'],
    notReady: "I shan't hunt anything lying down. It isn't sporting. The other thing is sporting.",
    prize: 0,
  },
};
export const HOST_IDS: readonly string[] = Object.values(ISLAND_HOSTS).map((h) => h.id);

export const AUCTIONEER = 'Judge Vole';
/** The auction, as it goes on in front of a full house: the Judge calls, and somebody in the seats answers. Round and round, until the pen is empty. */
export const BIDDING: readonly (readonly [call: string, bid: string])[] = [
  ['Lot ten! A baker! Good strong arms, no family. Who will start me at ten thousand?', 'TEN!'],
  ['Turn round for the ladies and gentlemen, please. Thank you. Fifteen?', 'Fifteen!'],
  ["Twenty, at the back. She can also sew. Do I hear thirty?", "Thirty! It's for my mother."],
  ['Do stop crying, lot ten. It takes off a thousand each time. Thirty-one?', 'Thirty-one, and a pony!'],
  ['May I remind the house: no refunds, and no names. Forty?', 'FORTY! I shall call it Susan.'],
  ['Forty-five, from the lady who has fallen asleep on her paddle. Any more?', "Does it come in a taller one?"],
];
/** Said in the seats, once Lot Ten has gone. */
export const AFTER_SALE: readonly string[] = ['Is that the end? I had my eye on eleven.', 'She ALWAYS gets the bakers.', "Eleven to thirteen are late. I'll be writing to somebody. I'll be writing to myself.", 'Do you think they mind? I never think to ask.', 'Where do they GO, the ones nobody bids on? No, no. Do not tell me.', 'I only came to look, and now I have two.'];
/** With the pen empty: the hammer comes down. */
export const SOLD: readonly string[] = ["Any advance on fifty thousand? No? Going once. Going twice...", "(BANG.)", 'SOLD! To Dame Hortensia Crust, who already owns all the bread. And now she owns a baker.', "Mind the step, lot ten. You'll be leaving by the garden, with your new owner."];
export const BUYER_LEAVES = "Dame Hortensia is taking Nell out through the garden, east of the stage. Follow them. Strike from behind, where she can't see you. If she sees you first, you'll have to fight her.";
export const BUYER_PROMPT = 'Assassinate Dame Hortensia';
export const STRUCK: readonly string[] = ["(Dame Hortensia Crust doesn't even drop her receipt. There is a small thump in the flowerbed. The bread will have to look after itself.)", "Nell: 'Is she... Good. GOOD. She'd already told me which cupboard.'", "Nell: 'I was a baker, you know. Before. I'm going to be a baker again.'"];
export const FREED_BY_FIGHT: readonly string[] = ["Nell: 'She had a RECEIPT for me. Give it here. I'm going to eat it.'"];
export const BLOCK_PROMPT = 'Get her down from there';
export const BLOCK_NOT_YET = "Not with seventy people watching. Nell shakes her head at you, very slightly, and looks at the pen beside the stage. Get the others out first.";
export const PEN_PROMPT = 'Deal with the guard on the pen';
/** A clue to who has been watching the place (graysLines.ts). */
export const RINGS_PROMPT = 'Look at the rings';
export const RINGS = "Rings in the grass, one inside another, with bushes growing along them. They weren't planted. A groundsman has left a sign: 'PLEASE STOP.'";
export const KEPT_PROMPT = 'Look at the empty seats';
export const KEPT_SEATS = "Five seats in the front row, with gold cards on them. 'RESERVED: THE PRESIDENTIAL COUNCIL.' The cushions are worn in.";
export const PAVILION = 'The pavilion is packed: seventy people in their best, all facing the stage. Nobody looks round. They think you work here.';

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
    challenge: ["Excuse me! No standing at the back! ...Wait a moment. You haven't got a PADDLE."],
    beaten: ['Beaten, in front of the good curtains. And nobody even turned round.'],
    notReady: 'You cannot nap creatures in here. Only the buyers may nap.',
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

/** The guests, all of them invented. They think the player is staff. `at` is on the island. Some are hosts (`ISLAND_HOSTS`): beaten, they're gone. */
export const GUESTS: readonly (StoryCharacter & { at: readonly [number, number]; says: readonly string[] })[] = [
  { id: 'story-guest-gilt', name: 'Lord Fenwick Gilt', occupation: 'Banker', appearance: { skin: 0xf6d5b8, hair: 0xdddddd, shirt: 0x6b2f5a, legs: 0x1e1e1e }, at: [36, 9], says: ['Mind the lamp. The last one cried on the rug.', "I don't think of them as people. It's so much kinder that way."] },
  { id: 'story-guest-bunt', name: 'Senator Bunting', occupation: 'Politician', appearance: { skin: 0xf1c27d, hair: 0x9a9a9a, shirt: 0x2f4a8a, legs: 0x2f4a8a }, at: [31, 19], says: ["Ten thousand on the old boy lasting two minutes. Do push him in gently. We aren't savages.", "I voted to end homelessness. This is how.", 'Do hold that parasol still. I burn. No, you misunderstand me. I BURN.'] },
  { id: 'story-guest-crust', name: 'Dame Hortensia Crust', occupation: 'Owns all the bread', appearance: { skin: 0xf6d5b8, hair: 0xc0a0d0, shirt: 0xe58fb0, legs: 0x6b4a7a, hairStyle: 'long' }, at: [24, 0], says: ["I bought two last year. I can't think where I put them.", "A baker! I own all the bread. I've always wanted to own the baker."] },
  { id: 'story-guest-lockett', name: 'Mr Lockett', occupation: 'Minds the pen', appearance: { skin: 0xe0ac69, hair: 0x1c1a19, ...BLAZER }, at: [14, -2], says: ["Quiet in there. You're next.", 'Three in, three out. I only do the counting.'] },
  { id: 'story-guest-vole', name: 'Judge Vole', occupation: 'Judge, and auctioneer', appearance: { skin: 0xe0ac69, hair: 0xf2f2f2, shirt: 0x1c1c22, legs: 0x1c1c22 }, at: [21, -5], says: ['Going once. Going twice. Gone, and nobody will ever ask where.', "It's only a crime if somebody reports them missing. We check first."] },
  { id: 'story-guest-daz', name: 'Chip Dazzle', occupation: 'That man off the telly', appearance: { skin: 0xd19a66, hair: 0xe0c068, shirt: 0xf2c94c, legs: 0xf4f4f4 }, at: [35, 24], says: ['Last orders for bets, please! Thank you SO much!', "On the telly I raise money for them. Isn't that funny? I think it's funny."] },
  { id: 'story-guest-swing', name: 'Baron Swingle', occupation: 'Sportsman, he says', appearance: { skin: 0xf1c27d, hair: 0x3a2618, shirt: 0xeb5757, legs: 0xf4f4f4 }, at: [19, 23], says: ['Do be quiet. They hide in the bushes, you know. Clever little things.', "Who keeps drawing those RINGS on my golf course? I've had them mown out three times.", "I feed them up in the spring, and I hunt them in the summer. One does like a bit of flavour."] },
];

export const HELM_PROMPT = 'Set sail for the island';
export const SAILING_OUT = 'The submarine hums out to sea. Tuppence finds the horn. Everyone regrets it.';
export const SAILING_BACK = 'The submarine slips back to the Blue Lagoon.';
export const ASHORE = 'The island! Stay out of the guards\' sight: a hedge or a wall will hide you. The guests will think you work here.';
/** The researcher's words on landing, when they're there. */
export const ASHORE_WITH: readonly string[] = [
  'Look at it, {name}. Palm trees. Champagne. And listen. Somebody just screamed, and somebody else said "oh, well played".',
  "And that pavilion! It's the size of a railway station, and it's FULL. What are they all looking at?",
  "The guards can't see through hedges. I checked. I waved at one from behind a hedge. Nothing.",
];
export const FREE_PROMPT: Readonly<Record<GroupWay, string>> = { free: 'Tell them it is time to go home', pen: 'Tell them it is time to go home', sneak: 'Get her down from there', fight: 'Get them out of there' };
export const JETTY_PROMPT = 'Back to the submarine';
export const FLASK = { won: "A swig from Tuppence's flask, and your creatures are healed!", lost: "You're marched back to the jetty and told off. Tuppence's flask heals your creatures. Everyone you freed is still free!" } as const;
export const NO_POWER_YET = 'Not while there are still prisoners on the island!';
export const NO_POWER_HERE = "Not while YOU'RE on the island! Get back to the submarine first.";

/** Everyone out, at the jetty: what about the island? */
export const FATE_SPEAKER = 'Tuppence';
export const FATE_PROMPT = {
  /** One of the player's creatures knows Baby Nuke. */
  knows: "Everyone's aboard, love! Only the rotters left. And {creature} has a funny look. It knows Baby Nuke, doesn't it? So. What do we do about this place?",
  /** None does. */
  found: "Everyone's aboard, love! Only the rotters left. Dolly pinched a jar from under the stage. It says NUCLEAR MATERIAL. {creature} has already licked it. So. What do we do about this place?",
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
  { id: 'story-council-sneed', name: 'High Councillor Sneed', occupation: 'Presidential Council', appearance: { skin: 0xf7efe9, hair: 0xf7edc4, shirt: 0x3a1f4a, legs: 0x1c1c22 } },
  { id: 'story-council-frost', name: 'Councillor Ottoline Frost', occupation: 'Presidential Council', appearance: { skin: 0xf7efe9, hair: 0xf3e3a1, shirt: 0x1f3a5a, legs: 0x1c1c22, hairStyle: 'long' } },
];

/** On the steps of the Presidential building: the player tells the Council. */
export const TELLING: readonly IslandLine[] = [
  { speaker: 'player', text: "There's a secret island. They kidnap homeless people, and they sell them, and hunt them, and bet on them. We've got witnesses!" },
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
