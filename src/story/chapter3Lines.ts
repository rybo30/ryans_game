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
 * - `{place}`: what the gang is making trouble outside: "tavern", or "shop" if Millwick has no tavern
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
 * (they don't exist in the world, own nothing and do nothing in it). Two of
 * them are making trouble outside a tavern (the user, 2026-12-29: there were
 * four, in a basement), fought one after the other, the leader last. Still
 * the hardest fights so far (the user's choice): levels 13 and 14. They pay nothing and heal nobody (`prize` 0).
 */
export const WEIR_WOLVES: readonly RoadTrainer[] = [
  {
    id: 'story-gang-sprocket',
    name: 'Sprocket',
    occupation: 'Weir Wolf',
    appearance: { skin: 0xf1c27d, hair: 0x2a1d14, shirt: 0x4a5a6a, legs: 0x2b2b3a, hat: 'beanie', hairStyle: 'mohawk' },
    team: [
      { speciesId: 'flarebadger', level: 13 },
      { speciesId: 'aquacrab', level: 13 },
      { speciesId: 'cragboar', level: 13 },
    ],
    challenge: ["The councillor's pet, eh? I'll go first. I always go first. Nobody else wants to."],
    beaten: ["Ow. Okay. That's fair. Fenna, you're up!"],
    notReady: "Your creatures are wrecked, mate. Come back when they can stand up.",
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
      { speciesId: 'pterohawk', level: 14 },
    ],
    challenge: ["You've flattened Sprocket. To be fair, most people do.", "Shame you're doing it for the wrong side. Let's see what you're made of."],
    beaten: ['Enough.'],
    notReady: "Your creatures are spent. I don't fight the helpless. That's the councillor's job. Heal them, then come back.",
    prize: 0,
  },
];

/** The gang's lookout, who doesn't fight, and has a job for the player afterwards. */
export const DIMMY: Pick<RoadTrainer, 'id' | 'name' | 'occupation' | 'appearance'> = {
  id: 'story-gang-dimmy',
  name: 'Dimmy Lark',
  occupation: 'Weir Wolf (lookout)',
  appearance: { skin: 0xc68642, hair: 0xe8c547, shirt: 0x4a5a6a, legs: 0x1e1e1e },
};

/** The gang's leader: always the last of them to fight. */
export const GANG_LEADER_ID = WEIR_WOLVES[WEIR_WOLVES.length - 1].id;

/** Scene 1: the councillor meets the player as they walk into Millwick. */
export const MILLWICK_WELCOME: readonly Ch3Line[] = [
  { speaker: 'politician', text: "You there! New in Millwick? Of course you are. You've got that 'lost everything' look." },
  { speaker: 'politician', text: "I'm {politician}. Millwick has a gang problem, and the police are... busy." },
  { speaker: 'politician', text: "They call themselves the Weir Wolves. Two of them are outside a {place} right now, frightening the customers." },
  { speaker: 'player', text: "What's in it for me?" },
  { speaker: 'politician', text: "The gratitude of the people! And mine, which is worth a lot more." },
  { speaker: 'politician', text: "Follow me. I'll show you. From a safe distance." },
];

/** Scene 2: outside the tavern, the first time. The fights follow. */
export const HIDEOUT_FIRST: readonly Ch3Line[] = [
  { speaker: 'politician', text: "That's them. Loitering outside a {place}. In MY town!" },
  { speaker: 'story-gang-fenna', text: "Well, well. The councillor's brought a new errand runner." },
  { speaker: 'politician', text: '{name}, get rid of them!' },
  { speaker: 'story-gang-sprocket', text: 'Me first! Me first!' },
];

/** Scene 2 again, after the player has lost a fight and come back. */
export const HIDEOUT_AGAIN: readonly Ch3Line[] = [
  { speaker: 'story-gang-fenna', text: 'Back for more, errand runner?' },
  { speaker: 'politician', text: 'Go on, {name}. Finish the job.' },
];

/** Scene 3: the leader is beaten, says their piece, and the gang runs off. */
export const GANG_FLEES: readonly Ch3Line[] = [
  { speaker: 'story-gang-fenna', text: "We're the good guys, {name}." },
  { speaker: 'story-gang-fenna', text: 'You think this sleazy politician is worth fighting for?' },
  { speaker: 'story-gang-fenna', text: "Somebody's trafficking creatures out of Millwick. Crates of them, every night. We've been trying to stop it." },
  { speaker: 'story-gang-fenna', text: "Ask who signs for the crates. Then ask who's paid for it. Then ask why one of them said 'excuse me'." },
  { speaker: 'story-gang-sprocket', text: 'Leg it!' },
];

/** Scene 4: the double-cross. The councillor turns on the player, and the rival walks up. */
export const DOUBLE_CROSS: readonly Ch3Line[] = [
  { speaker: 'politician', text: 'Splendid work. You can hear the birds again.' },
  { speaker: 'politician', text: "Which means you're no longer needed. Or welcome. Millwick is a respectable town." },
  { speaker: 'player', text: 'What?! I just did all your fighting for you!' },
  { speaker: 'rival', text: 'You did, {name}. Thanks for doing our dirty work.' },
  { speaker: 'rival', text: 'This is easy.' },
  { speaker: 'politician', text: '{rival}, partner. Shall we talk about the... shipping business?' },
  { speaker: 'rival', text: 'Not in front of the help.' },
];

/**
 * Scene 5: once the player has walked off, the gang's lookout has a job (the
 * user, 2026-12-27; moved after the double-cross 2026-12-29, so the chapter
 * waits for it): kill a real person in Millwick for money. The client Dimmy
 * won't name is the councillor. `{target}`: whoever it is; `{coins}`: the
 * money now.
 */
export const WOLF_JOB: readonly Ch3Line[] = [
  { speaker: 'story-gang-dimmy', text: 'Psst! Over here! Act natural. Act like a bush.' },
  { speaker: 'story-gang-dimmy', text: "I'm the Wolves' lookout. I saw all of it. You flattened my friends, and got NOTHING for it. No hard feelings!" },
  { speaker: 'story-gang-dimmy', text: "Want a job that pays? Somebody wants {target} gone. Not 'moved to the seaside' gone. Gone gone." },
  { speaker: 'player', text: 'Who wants that?' },
  { speaker: 'story-gang-dimmy', text: "Can't say. They wouldn't leave a name. Somebody respectable. Lovely shoes." },
];
/** The same, when the last try came to nothing. */
export const WOLF_JOB_AGAIN: readonly Ch3Line[] = [
  { speaker: 'story-gang-dimmy', text: "Psst! It's me again! The bush!" },
  { speaker: 'story-gang-dimmy', text: "So that last job didn't come off. It happens. Mostly to me. Lovely Shoes is still paying, and now it's {target}." },
];

/** What the job comes to, with the choice; and when the client has no money to put down. */
export const WOLF_JOB_ASK = "{coins} now, and a tenth of whatever {target} leaves behind. But people never forget a killer. My nan's eighty and they still cross the road. Are you in?";
export const WOLF_JOB_ASK_BROKE = "Nothing up front, the client's a bit short, but a tenth of whatever {target} leaves behind. And people never forget a killer. My nan's eighty and they still cross the road. Are you in?";
export const WOLF_JOB_TAKEN: readonly string[] = ["Brilliant! {target} is {where}. You've got five days.", "Walk up when there's no officer about, and say it's nothing personal. Or warn them, if you're soft. Then you give the money back, and Fenna gives me the LOOK."];
export const WOLF_JOB_REFUSED: readonly string[] = ["No? Good for you. I mean, bad. Bad for you. I'll do it myself. I won't, though. I faint."];

/** Scene 6: the job is over, and the player finds out who the client was. Ends Chapter 3. (Say no, and it ends without this.) */
export const WOLF_JOB_CLIENT: Readonly<Record<'done' | 'warned', readonly Ch3Line[]>> = {
  done: [
    { speaker: 'politician', text: "{name}! Still here? I only came to say thank you for {target}." },
    { speaker: 'player', text: 'That was YOU?!' },
    { speaker: 'politician', text: "Who else has shoes like these? It's all mine now. I've already changed the curtains." },
    { speaker: 'politician', text: "Do have a think about who they'll believe did it. Goodbye!" },
  ],
  warned: [
    { speaker: 'politician', text: 'You TOLD {target}! That was a PRIVATE murder! I paid for discretion!' },
    { speaker: 'player', text: 'That was YOU?!' },
    { speaker: 'politician', text: 'No! Yes. I threw a shoe over this, {name}. A lovely shoe.' },
  ],
};
