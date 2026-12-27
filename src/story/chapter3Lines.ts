/**
 * Chapter 3's dialogue and its story-only gang (docs/STORYLINE.md, decided
 * with the user 2026-12-22). Claude's first draft, for Ryan to rewrite:
 * change any line here and it changes in the game; nothing else needs to.
 *
 * Placeholders, swapped as a line is said (as in Chapter 2):
 * - `{name}`: the player's name
 * - `{rival}`: the rival's name; `{they}` `{them}` `{their}`: the rival's pronouns
 * - `{player-they}` `{player-them}` `{player-their}`: the player's pronouns
 * - `{politician}`: Millwick's councillor (a real person in the world), as "Councillor Surname"
 */

import type { RoadTrainer } from './roadTrainers';

/**
 * Who says a line: `politician`, `rival`, `player`, or one of the gang, by
 * their id below.
 */
export interface Ch3Line {
  speaker: string;
  text: string;
}

/** The gang's name, as the lines and the goal say it. */
export const GANG_NAME = 'the Weir Wolves';

/**
 * The Weir Wolves: a story-only gang, like the road trainers and the rival
 * (they don't exist in the world, own nothing and do nothing in it). Fought
 * one after another at their hideout, members first, the leader last: the
 * chapter's boss fight. They pay nothing and heal nobody (`prize` 0).
 */
export const WEIR_WOLVES: readonly RoadTrainer[] = [
  {
    id: 'story-gang-sprocket',
    name: 'Sprocket',
    occupation: 'Weir Wolf',
    appearance: { skin: 0xf1c27d, hair: 0x2a1d14, shirt: 0x4a5a6a, legs: 0x2b2b3a, hat: 'beanie', hairStyle: 'mohawk' },
    team: [
      { speciesId: 'flarebadger', level: 11 },
      { speciesId: 'aquacrab', level: 11 },
      { speciesId: 'cragboar', level: 12 },
    ],
    challenge: ["The councillor's pet, eh? I'll go first. I always go first. Nobody else wants to."],
    beaten: ["Ow. Okay. That's fair. Dimmy, you're up!"],
    notReady: "Your creatures are wrecked, mate. Come back when they can stand up.",
    prize: 0,
  },
  {
    id: 'story-gang-dimmy',
    name: 'Dimmy Lark',
    occupation: 'Weir Wolf',
    appearance: { skin: 0xc68642, hair: 0xe8c547, shirt: 0x4a5a6a, legs: 0x1e1e1e },
    team: [
      { speciesId: 'ashlynx', level: 12 },
      { speciesId: 'pelagiseal', level: 12 },
      { speciesId: 'stonepangolin', level: 12 },
    ],
    challenge: ["I've been practising my scary face. Is it working? Doesn't matter. Fight!"],
    beaten: ["My scary face didn't work. Pell! PELL! Help!"],
    notReady: "Your creatures can't fight. I'm not that kind of gangster. Go and heal them.",
    prize: 0,
  },
  {
    id: 'story-gang-pell',
    name: 'Pell Thatcher',
    occupation: 'Weir Wolf',
    appearance: { skin: 0x9c6640, hair: 0x1c1a19, shirt: 0x4a5a6a, legs: 0x3e5c8a, hat: 'cap', hairStyle: 'long' },
    team: [
      { speciesId: 'mosacroc', level: 12 },
      { speciesId: 'embercrow', level: 13 },
      { speciesId: 'terrabison', level: 13 },
    ],
    challenge: ['You fight for a councillor? Do you even know what goes on in this town?', "Never mind. You'll find out the hard way."],
    beaten: ["Boss... it's on you."],
    notReady: "Not with your creatures like that. Rest them. We're not going anywhere. It's our basement.",
    prize: 0,
  },
  {
    id: 'story-gang-fenna',
    name: 'Fenna Grist',
    occupation: 'Leader of the Weir Wolves',
    appearance: { skin: 0x5e3b25, hair: 0xeeeeee, shirt: 0x2f3f4f, legs: 0x1e1e1e, hat: 'top-hat', hairStyle: 'long' },
    team: [
      { speciesId: 'vulcanstag', level: 13 },
      { speciesId: 'hydroctopus', level: 14 },
      { speciesId: 'terragator', level: 14 },
      { speciesId: 'pterohawk', level: 15 },
    ],
    challenge: ["You've knocked over my whole crew. Impressive.", "Shame you're doing it for the wrong side. Let's see what you're made of."],
    beaten: ['Enough.'],
    notReady: "Your creatures are spent. I don't fight the helpless. That's the councillor's job. Heal them, then come back.",
    prize: 0,
  },
];

/** The gang's leader: always the last of them to fight. */
export const GANG_LEADER_ID = WEIR_WOLVES[WEIR_WOLVES.length - 1].id;

/** Scene 1: the councillor meets the player as they walk into Millwick. */
export const MILLWICK_WELCOME: readonly Ch3Line[] = [
  { speaker: 'politician', text: "You there! New in Millwick? Of course you are. You've got that 'lost everything' look." },
  { speaker: 'politician', text: "I'm {politician}. Millwick has a gang problem, and the police are... busy." },
  { speaker: 'politician', text: "They call themselves the Weir Wolves. They squeeze our shops and meet in a basement, like rats." },
  { speaker: 'player', text: "What's in it for me?" },
  { speaker: 'politician', text: "The gratitude of the people! And mine, which is worth a lot more." },
  { speaker: 'politician', text: "Follow me. I'll show you where they hide." },
];

/** Scene 2: at the hideout, the first time. The fights follow. */
export const HIDEOUT_FIRST: readonly Ch3Line[] = [
  { speaker: 'politician', text: "This is it. They're down in the basement, under this shop." },
  { speaker: 'story-gang-fenna', text: "Well, well. The councillor's brought a new errand runner." },
  { speaker: 'politician', text: '{name}, kick them out of my town!' },
  { speaker: 'story-gang-sprocket', text: 'Me first! Me first!' },
];

/** Scene 2 again, after the player has lost a fight and come back. */
export const HIDEOUT_AGAIN: readonly Ch3Line[] = [
  { speaker: 'story-gang-fenna', text: 'Back for more, errand runner?' },
  { speaker: 'politician', text: 'Go on, {name}. Finish the job.' },
];

/**
 * On the way there, one of the Weir Wolves has a better offer (the user,
 * 2026-12-27): kill a real person in Millwick for money. The client they
 * won't name is the councillor. `{target}`: whoever it is; `{coins}`: the
 * money now.
 */
export const WOLF_JOB: readonly Ch3Line[] = [
  { speaker: 'story-gang-dimmy', text: 'Psst! Over here! Act natural. Act like a bush.' },
  { speaker: 'story-gang-dimmy', text: "Has {politician} paid you yet? No? Just 'gratitude'? Thought so. You can't eat gratitude. I've tried." },
  { speaker: 'story-gang-dimmy', text: "We've got a REAL job. Somebody wants {target} gone. Not 'moved to the seaside' gone. Gone gone." },
  { speaker: 'player', text: 'Who wants that?' },
  { speaker: 'story-gang-dimmy', text: "Can't say. Somebody respectable. Lovely shoes." },
];

/** What the job comes to, with the choice. */
export const WOLF_JOB_ASK = "{coins} now, and a tenth of whatever {target} leaves behind. But people never forget a killer. My nan's eighty and they still cross the road. Are you in?";
export const WOLF_JOB_TAKEN: readonly string[] = ["Brilliant! {target} is {where}. You've got five days.", "Walk up when there's no officer about, and say it's nothing personal. Or warn them, if you're soft. Then you give the money back, and Fenna gives me the LOOK."];
export const WOLF_JOB_REFUSED: readonly string[] = ["No? Good for you. I mean, bad. Bad for you. I'll do it myself. I won't, though. I faint."];

/** What the leader says of it when they're beaten, by how it went. */
export const WOLF_JOB_AFTER: Readonly<Record<string, readonly Ch3Line[]>> = {
  done: [{ speaker: 'story-gang-fenna', text: "You killed {target} for money. Did you never wonder whose? Go and see who owns {target}'s things now." }],
  warned: [{ speaker: 'story-gang-fenna', text: 'You warned {target}. Nobody EVER warns them. Whoever paid for it was so angry they threw a shoe. A lovely shoe.' }],
  refused: [{ speaker: 'story-gang-fenna', text: 'You turned down good money to kill {target}. So you do have a line. Remember where you left it.' }],
};
/** And what the councillor lets slip in the double-cross. */
export const WOLF_JOB_CLIENT: Readonly<Record<string, readonly Ch3Line[]>> = {
  done: [{ speaker: 'politician', text: "Oh, and thank you for {target}. That was me! I've already changed the curtains." }],
  warned: [{ speaker: 'politician', text: 'And you TOLD {target}! That was a PRIVATE murder! I paid for discretion!' }],
};

/** Scene 3: the leader is beaten, says their piece, and the gang runs off. */
export const GANG_FLEES: readonly Ch3Line[] = [
  { speaker: 'story-gang-fenna', text: "We're the good guys, {name}." },
  { speaker: 'story-gang-fenna', text: 'You think this sleazy politician is worth fighting for?' },
  { speaker: 'story-gang-fenna', text: "Ask what really leaves Millwick at night. Then ask who's paid for it." },
  { speaker: 'story-gang-dimmy', text: 'Leg it!' },
];

/** Scene 4: the double-cross. The councillor turns on the player, and the rival walks up. Ends Chapter 3. */
export const DOUBLE_CROSS: readonly Ch3Line[] = [
  { speaker: 'politician', text: 'Splendid work. The basement is empty.' },
  { speaker: 'politician', text: "Which means you're no longer needed. Or welcome. Millwick is a respectable town." },
  { speaker: 'player', text: 'What?! I just did all your fighting for you!' },
  { speaker: 'rival', text: 'You did, {name}. Thanks for doing our dirty work.' },
  { speaker: 'rival', text: 'This is easy.' },
  { speaker: 'politician', text: '{rival}, partner. Shall we talk about the... shipping business?' },
  { speaker: 'rival', text: 'Not in front of the help.' },
];
