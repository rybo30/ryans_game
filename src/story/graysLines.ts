/**
 * The dialogue for how it all really ends (docs/STORYLINE.md, After the
 * election; the user's design, 2026-12-30): the Greys land, the vampires
 * have to come out of hiding, and there's one last fight. Claude's first
 * draft, for Ryan to rewrite: change any line here and it changes in the
 * game. Placeholders: `{name}`, `{rival}`, `{towns}`,
 * `{families}` (three of the vampires' families in this world).
 *
 * This is the first place anybody says the word "vampire". The joke is on
 * very old, very polite aliens who eat people, and on the humans who helped
 * them for money, the rival first of all (the user, 2026-12-30). The eating
 * is only ever talked about, never shown, and it's always grown-ups.
 */

import type { StoryCharacter } from './chapter4Lines';
import { GUESTS } from './islandLines';
import type { StagedEffect } from './martaOpening';

export const COMMANDER: StoryCharacter = {
  id: 'story-grey-commander',
  name: 'Commander Oom',
  occupation: 'Of the Little Greys',
  appearance: { kind: 'gray', skin: 0xa9b3b8, hair: 0xa9b3b8, shirt: 0x8d979c, legs: 0x8d979c },
};
/** Fights beside the player. */
export const OO: StoryCharacter = {
  id: 'story-grey-oo',
  name: 'Oo',
  occupation: 'Little Grey, level 99',
  appearance: { kind: 'gray', skin: 0xbcc6c2, hair: 0xbcc6c2, shirt: 0xd9a441, legs: 0xd9a441 },
};
export const BIGFOOT: StoryCharacter = {
  id: 'story-bigfoot',
  name: 'Bigfoot',
  occupation: 'Real, thank you',
  appearance: { kind: 'bigfoot', skin: 0xb58a62, hair: 0x5a3a22, shirt: 0x5a3a22, legs: 0x4a2f1b },
};
/** He was on the island when it went up. */
export const SWINGLE: StoryCharacter = (({ id, name, occupation, appearance }) => ({ id, name, occupation, appearance }))(GUESTS.find((g) => g.id === 'story-guest-swing')!);

export interface GraysLine {
  speaker: 'player' | 'chief' | 'commander' | 'oo' | 'bigfoot' | 'sneed' | 'frost' | 'swingle' | 'rival';
  text: string;
  effect?: StagedEffect;
  /** Left out when the rival isn't there (somebody has done away with them). */
  ifRival?: true;
}

export const LANDING = 'Something is coming down out of the clouds. There are three of them, and they have a great many lights.';

/** As they step out: the cloud was stopped, or it wasn't. */
export const LANDED: Readonly<Record<'won' | 'lost', readonly GraysLine[]>> = {
  won: [
    { speaker: 'chief', text: "President {name}! There's THREE of them! And they've parked on the FLOWERS!" },
    { speaker: 'commander', text: 'People of Earth. We are the Greys. We have been trying to land here for a very long time.' },
  ],
  lost: [
    { speaker: 'commander', text: 'People of Earth. We are the Greys. We saw your cloud. We came as fast as we could, and we are too late.' },
    { speaker: 'player', text: '{towns} are GONE.' },
    { speaker: 'commander', text: 'We are so sorry. We know who made it possible. We have been fighting them for a very long time.' },
  ],
};

/** The reveal. The square fills up at `gather`, and the disguises come off at `unmask`. */
export const REVEAL: readonly GraysLine[] = [
  { speaker: 'player', text: "You're ALIENS!" },
  { speaker: 'commander', text: 'Yes. But we are not the first. There are others, hidden among you.' },
  { speaker: 'commander', text: 'They have been here for five hundred years. We have been at war with them for all of it.' },
  { speaker: 'oo', text: 'We tried to land at the ranch! And on the island! We left RINGS! But they had MONSTERS!' },
  { speaker: 'player', text: 'The HYBRIDS.' },
  { speaker: 'commander', text: 'They were made to keep our ships out of your sky. Then somebody walked into that building and beat all five.' },
  { speaker: 'player', text: '...That was me.' },
  { speaker: 'commander', text: 'Yes. Thank you. The sky is open.' },
  { speaker: 'commander', text: 'Now we turn the big light on, and they will have to come out.', effect: 'gather' },
  { speaker: 'sneed', text: "Must you? It's broad DAYLIGHT." },
  { speaker: 'chief', text: "They're coming from all over the county! The Council! The politicians! That's my LANDLORD!" },
  { speaker: 'chief', text: '{families}! Every one of the old families! All of them!' },
  { speaker: 'player', text: 'Baron SWINGLE?! You were on that island! It BLEW UP!' },
  { speaker: 'swingle', text: 'Yes. It was very loud.' },
  { speaker: 'commander', text: 'Show them what you are.', effect: 'unmask' },
  { speaker: 'player', text: "Pale. Blond. Never any older. And the TEETH... They're VAMPIRES! They're all ALIEN VAMPIRES!" },
  { speaker: 'frost', text: 'NORDIC alien vampires, if you please. We came for the fjords, and we stayed for lunch.' },
  { speaker: 'player', text: 'Lunch? What do you mean, LUNCH?' },
  { speaker: 'commander', text: 'They eat people. They always have. They take the ones with no money, because nobody comes looking.' },
  { speaker: 'player', text: "The pen. The auction. Nell. They weren't buying servants. They were buying DINNER." },
  { speaker: 'swingle', text: "One does like to know where one's food comes from." },
  { speaker: 'commander', text: 'They never die, so they never stop collecting. That is how they came to own nearly everything.' },
  { speaker: 'commander', text: 'But they never did it alone. The judge. The drivers. The ranch hands. All human, and all very well paid.' },
  { speaker: 'commander', text: 'And that one, trying to leave.', ifRival: true },
  { speaker: 'player', text: '{rival}?!', ifRival: true },
  { speaker: 'rival', text: "I'm not one of THEM! I'm completely human! ...I heard it as I said it.", ifRival: true },
  { speaker: 'player', text: 'Millwick. You and that councillor. The SHIPPING business.', ifRival: true },
  { speaker: 'rival', text: 'Creatures in the top crates. People in the bottom ones. Nobody EVER checks the bottom ones.', ifRival: true },
  { speaker: 'player', text: "And I chased off the Wolves for you. They were trying to STOP it.", ifRival: true },
  { speaker: 'rival', text: "Who did you think paid for the juice? And the badges? They were going to make me one of them! I'm on the LIST!", ifRival: true },
  { speaker: 'frost', text: "Oh, my dear. There isn't a list. There's a menu.", ifRival: true },
  { speaker: 'bigfoot', text: "I've been fighting this lot for years. Nobody listens. The photos always come out blurry." },
  { speaker: 'player', text: 'BIGFOOT?!' },
  { speaker: 'commander', text: 'It is over. You have no hybrids left.' },
  { speaker: 'sneed', text: 'None of the SMALL ones. Ottoline? The big cages, please.' },
  { speaker: 'frost', text: 'All SIX?', effect: 'roar' },
  { speaker: 'oo', text: "It's all right! I've been practising! I'm level NINETY-NINE!" },
  { speaker: 'sneed', text: "Or stand with US, {name}. The others were only ever useful. YOU we would keep." },
  { speaker: 'sneed', text: 'One little fight, and one little bite. Never old, and never, ever on the menu.' },
];
export const SIDE_SPEAKER = COMMANDER.name;
export const SIDE_ASKS = 'This is the last fight, human. Whoever wins it, wins the Earth. Whose side are you on?';
export const SIDE_LABELS = { greys: 'Fight beside the Little Greys', vampires: 'Defend the vampires' } as const;
export const SURE: Readonly<Record<'greys' | 'vampires', string>> = {
  greys: 'Six hybrids, bigger than any you have seen, and Oo to strike beside you. There is no second go: if we lose, they win. Are you ready?',
  vampires: "Six Little Greys, all on their own, against you and the Council's favourite Stingwolf. There is no second go. Are you SURE, {name}?",
};
export const SURE_LABELS = { yes: "I'm ready", later: 'Let me think' } as const;
export const NO_TEAM = "Nobody can fight for the Earth with no creatures. Come back with your best ones: the Greys will wait.";

/** Said as the two sides line up. */
export const LINED_UP: Readonly<Record<'greys' | 'vampires', readonly GraysLine[]>> = {
  greys: [
    { speaker: 'oo', text: 'Stay behind me! No, in FRONT of me! No, NEXT to me!' },
    { speaker: 'sneed', text: "Do try not to get any on the steps. Let them out." },
  ],
  vampires: [
    { speaker: 'oo', text: 'But... I made you a CARD.' },
    { speaker: 'commander', text: 'So be it. All Greys, forward.' },
    { speaker: 'sneed', text: 'Splendid. Do take my Stingwolf, {name}. Mind the front end. And the back end.' },
  ],
};
/** Said on the battle screen before the first creature comes out. */
export const OPENING: Readonly<Record<'greys' | 'vampires', string>> = {
  greys: "Oo rolls up two very small sleeves. Everything a Little Grey does is Air: it blows a hybrid's glow right out!",
  vampires: 'The three biggest Greys are glowing. That glow soaks up nearly everything, until an Air move blows it out!',
};
export const FOES_NAME = { greys: 'The Vampire Council', vampires: 'Commander Oom' } as const;
/** Whose creature strikes beside the player. */
export const ALLY_NAME = { greys: OO.name, vampires: 'High Councillor Sneed' } as const;

/** The Greys have won. How it starts depends on whose side the player was on. */
export const GREYS_WIN: Readonly<Record<'greys' | 'vampires', readonly GraysLine[]>> = {
  greys: [
    { speaker: 'oo', text: 'We DID it! We did it, we did it! Did you see my FINGER?' },
    { speaker: 'sneed', text: 'All six. All SIX. Do you know what they cost to FEED?' },
  ],
  vampires: [
    { speaker: 'commander', text: 'You fought well, human. You fought for the wrong people, but you fought well.' },
    { speaker: 'oo', text: "I'm still giving you the card." },
  ],
};
/** What the vampires agree to (the user, 2026-12-30). */
export const TREATY: readonly GraysLine[] = [
  { speaker: 'commander', text: 'Five hundred years is enough. Nobody else gets hurt. Here is the treaty.' },
  { speaker: 'commander', text: 'One: no more hybrids.' },
  { speaker: 'frost', text: 'Not even a small one?' },
  { speaker: 'commander', text: 'No. Two: nobody is ever taken or sold again. Not one person, and not one creature.' },
  { speaker: 'swingle', text: "But what shall I do with my WEEKENDS?" },
  { speaker: 'bigfoot', text: '(cracks his knuckles)' },
  { speaker: 'swingle', text: 'Golf! Real golf! With the little ball!' },
  { speaker: 'commander', text: 'Three: nobody is ever eaten again.' },
  { speaker: 'frost', text: 'But what else IS there?' },
  { speaker: 'oo', text: "SOUP! I had some on the way here! It's REALLY good!" },
  { speaker: 'commander', text: 'Four: the tax on money that just sits there. Seventy-five per cent, and you will PAY it.' },
  { speaker: 'sneed', text: "SEVENTY-FIVE? On money we aren't even USING?" },
  { speaker: 'player', text: 'Then use it! Build something! Hire somebody!' },
  { speaker: 'sneed', text: '...I suppose we shall be needing a cook.' },
  { speaker: 'rival', text: "Well! All's well that ends well! I'll just be off, then.", ifRival: true },
  { speaker: 'chief', text: "You'll be off to the soup kitchen, {rival}. There's five hundred years of washing-up.", ifRival: true },
  { speaker: 'oo', text: 'They SIGNED! The war is OVER! Can we see the sea?' },
];

/** The vampires have won. */
export const VAMPIRES_WIN: readonly GraysLine[] = [
  { speaker: 'sneed', text: 'Five hundred years. And now, if nobody minds...' },
  { speaker: 'commander', text: 'Run, Oo. RUN.' },
  { speaker: 'frost', text: 'Oh, do hold still.', effect: 'greys-gone' },
  { speaker: 'player', text: "...They're gone. All of them. They're just GONE." },
  { speaker: 'swingle', text: 'I say! They have left the KEYS in! Bagsy the big one!' },
  { speaker: 'frost', text: 'Think of it. A whole galaxy, and we have only ever tried the one dish.' },
  { speaker: 'sneed', text: 'The island reopens on Tuesday. The ranch on Thursday.' },
  { speaker: 'sneed', text: 'People, creatures, same as ever. Only now we can DELIVER.' },
  { speaker: 'rival', text: 'We WON! So am I in? Do I get the bite?', ifRival: true },
  { speaker: 'frost', text: 'Do come to dinner on Tuesday, {rival}.', ifRival: true },
  { speaker: 'rival', text: 'As a GUEST? ...Frost? As a guest?', ifRival: true },
];
export const AFTER_THAT: Readonly<Record<'greys' | 'vampires', readonly GraysLine[]>> = {
  greys: [
    { speaker: 'sneed', text: 'No hard feelings, {name}. You may keep the planet tidy while we are out.' },
    { speaker: 'bigfoot', text: "Chin up. I've been losing to them for years. You get up, and you go again." },
  ],
  vampires: [
    { speaker: 'player', text: "Wait. I didn't think you'd... Would I still get a cape?" },
    { speaker: 'sneed', text: 'EVERYBODY gets a cape. Ottoline?' },
    { speaker: 'frost', text: '*CHOMP*' },
    { speaker: 'player', text: "Ooh. That's COLD. I'm STARVING. Is there a sandwich? ...No. Not a sandwich." },
  ],
};

export const LEAVING = {
  greys: 'The Greys wave, all six fingers, and go straight up. Somewhere on a golf course, a ring in the grass fades away.',
  vampires: 'Three ships go straight up, not very straight. One of them clips the flagpole. Somebody can be heard asking which one is reverse.',
} as const;

/** The end, by who won and whose side the player was on. */
export const THE_END: Readonly<Record<'greys' | 'vampires', Readonly<Record<'greys' | 'vampires', string>>>> = {
  greys: {
    greys: 'THE END... of the story. The war is over, and you won it: no more hybrids, nobody sold, nobody eaten, and {rival} is doing the washing-up. The world goes on, for as long as you like.',
    vampires: 'THE END... of the story. You stood with the vampires, and lost, and it was the best thing that could have happened: the treaty is signed, and nobody will ever be sold, or eaten, again. The world goes on, for as long as you like.',
  },
  vampires: {
    greys: 'THE END... of the story. You stood up to them, and lost. The Greys are gone, and the vampires have their ships. But the world goes on, for as long as you like, and they still have to live in it with you. Mind the crates.',
    vampires: "THE END... of the story. The Greys are gone, the vampires have their ships, and you're one of them: very pale, very well curtained, and no assassin will ever get the better of you. The world goes on, for as long as you like. So do you.",
  },
};

/** When an assassin gets the better of a player who took the bite. */
export const CANT_KILL = "{name} strikes. You get up again, straighten your collar, and look at them. They're still running.";
