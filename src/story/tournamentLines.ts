/**
 * The end of Chapter 7 (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the Colosseum tournament, the rival's attack straight
 * afterwards, and whether the researcher stays. Claude's first draft, for
 * Ryan to rewrite: change any line here and it changes in the game.
 *
 * Placeholders in the scenes: `{name}`, `{rival}` (and the rival's `{they}`
 * `{them}` `{their}`), `{researcher}`, `{legend}` (the first Legendary the
 * player caught). The fighters' own lines have none.
 */

import type { RoadTrainer } from './roadTrainers';
import type { StoryCharacter } from './chapter4Lines';

export interface TournamentLine {
  /** `player`, `rival`, `researcher` or `announcer`. */
  speaker: 'player' | 'rival' | 'researcher' | 'announcer';
  text: string;
}

export const ANNOUNCER: StoryCharacter = {
  id: 'story-announcer',
  name: 'Barnaby Bellows',
  occupation: 'Colosseum announcer',
  appearance: { skin: 0xe0ac69, hair: 0x3a2618, shirt: 0xd4af37, legs: 0x1e1e1e, hat: 'cap' },
};

/** The three rounds, in order. The Colosseum's vet heals the player's creatures after each. */
export const TOURNAMENT_FIGHTERS: readonly RoadTrainer[] = [
  {
    id: 'story-tournament-nanette',
    name: 'Nanette Thimble',
    occupation: 'Knitting champion',
    appearance: { skin: 0xf6d5b8, hair: 0xdddddd, shirt: 0x7a5fb0, legs: 0x3e3e5e, hairStyle: 'long' },
    team: [
      { speciesId: 'stonecamel', level: 58 },
      { speciesId: 'flarebear', level: 60 },
      { speciesId: 'aerocondor', level: 62 },
    ],
    challenge: ["I signed up for the knitting tournament, love. This is the wrong queue. But I've paid now."],
    beaten: ["Well, that was bracing! I'll knit your creatures a scarf each. The big one can have a tent."],
    notReady: 'Your creatures need a sit down, love.',
    prize: 0,
  },
  {
    id: 'story-tournament-crumb',
    name: 'Sir Reginald Crumb',
    occupation: 'Knight, by post',
    appearance: { skin: 0xf1c27d, hair: 0xa8432a, shirt: 0x9aa5b1, legs: 0x5a6470 },
    team: [
      { speciesId: 'hydroaxolotl', level: 76 },
      { speciesId: 'terratortoise', level: 78 },
      { speciesId: 'cyclomoth', level: 80 },
      { speciesId: 'magmantis', level: 82 },
    ],
    challenge: ['Have at thee! I am a real knight. I have a certificate. It came with a mug.'],
    beaten: ['Thou hast bested me. I shall return to my castle, which is above a launderette.'],
    notReady: 'I shall not smite the sleepy. It is on the mug.',
    prize: 0,
  },
  {
    id: 'story-tournament-doris',
    name: 'Doris the Undefeated',
    occupation: 'Champion, 31 years running',
    appearance: { skin: 0x8d5524, hair: 0x1c1a19, shirt: 0xc0392b, legs: 0x1e1e1e, hairStyle: 'long' },
    team: [
      { speciesId: 'stratojay', level: 96 },
      { speciesId: 'narwhalrus', level: 98 },
      { speciesId: 'pyroraptor', level: 100 },
      { speciesId: 'stegobear', level: 104 },
    ],
    challenge: ["Thirty-one years I've been champion. Do you know how many trophies that is? I've had to buy a second house."],
    beaten: ["Oh, thank goodness. I haven't had a weekend off since I was forty. You dust them."],
    notReady: "Come back when they can stand. I'd like it to take at least a minute.",
    prize: 0,
  },
];

/** At the Colosseum's door, the first time. The first round follows. */
export const TOURNAMENT_FIRST: readonly TournamentLine[] = [
  { speaker: 'announcer', text: "LADIES! GENTLEMEN! CREATURES! It's the Grand Colosseum Tournament! Please stop eating the seats!" },
  { speaker: 'announcer', text: 'And here is {name}, last seen being flattened by a penguin!' },
  { speaker: 'researcher', text: "Ignore him. I can't come into the ring with you, it's the rules. I asked. Then I asked louder." },
  { speaker: 'researcher', text: "But I'll be right there in the stands. I've bought the foam finger back." },
  { speaker: 'player', text: 'Just the one finger?' },
  { speaker: 'researcher', text: "They'd run out of hands. Go on, {name}. Show them what we've been doing." },
];

/** Back again, after losing a round. */
export const TOURNAMENT_AGAIN: readonly TournamentLine[] = [
  { speaker: 'announcer', text: "{name} is BACK! We kept your place. Nobody else wanted it." },
  { speaker: 'researcher', text: "I'm in the front row this time. I elbowed a duke." },
];

/** What the announcer says between rounds, one for each fighter beaten. */
export const BETWEEN_ROUNDS: readonly string[] = [
  'Round one goes to {name}! The vet is healing the creatures. {researcher} is waving a very large finger!',
  '{name} is in the FINAL! The vet has run out of plasters. Someone in the front row has forty!',
];
export const AFTER_LOSING_ROUND = 'Unlucky, {name}! The vet has healed your creatures. Take a walk, and come back when you want another go.';

/** The tournament won. The rival's attack follows straight away. */
export const TOURNAMENT_WON: readonly TournamentLine[] = [
  { speaker: 'announcer', text: "{name} WINS! Your new champion! We're naming a sandwich after you! It has two kinds of cheese!" },
  { speaker: 'rival', text: 'Take MY sandwich off the menu, would you?' },
  { speaker: 'player', text: '{rival}. The tournament is over.' },
  { speaker: 'rival', text: "I know. I waited till you'd finished. I bought the last of Poppy's juice. ALL of it." },
  { speaker: 'rival', text: 'Your Legendaries, your sandwich, your clever friend with the plasters. Let us see how many you keep.' },
  { speaker: 'announcer', text: 'This is not in the programme! The vet has healed your creatures, {name}! RUN! Or fight! But mostly RUN!' },
];

/** The rival still waiting (the game was closed before the fight was over). */
export const RIVAL_WAITING: readonly TournamentLine[] = [
  { speaker: 'rival', text: 'There you are. Where were we? Oh yes. I was about to flatten you.' },
];

/** In the fight, as the penguin comes out. The last line is said as it swells up. */
export const LAST_CRATE: readonly string[] = [
  "{rival} tips the last crate of Poppy's Secret Juice into a paddling pool.",
  'Gluglugluglug. The penguin drinks the pool. Then it eats the pool.',
  'Pelagipenguin is feeling MUCH, MUCH better!',
];

/** The rival beaten: the researcher stays. */
export const RESEARCHER_STAYS: readonly TournamentLine[] = [
  { speaker: 'rival', text: "No. NO! I had a paddling pool of the stuff! How did you beat a paddling pool?" },
  { speaker: 'player', text: 'I made friends with mine.' },
  { speaker: 'researcher', text: '{name}! You did it! I hit a duke with the finger! I hit him TWICE!' },
  { speaker: 'rival', text: 'The job is still open, you know, {researcher}. The laboratory. The hat.' },
  { speaker: 'researcher', text: "Keep the hat. I've got a hood with a crab in it, and I've got {name}." },
  { speaker: 'researcher', text: "I said that out loud. In front of the whole Colosseum. ...Good. I meant it." },
  { speaker: 'rival', text: "This isn't over. I've got friends you wouldn't believe. Important ones. With boats." },
];

/** The rival won: the researcher leaves with them, for the creatures' sake. */
export const RESEARCHER_LEAVES: readonly TournamentLine[] = [
  { speaker: 'rival', text: 'Flattened AGAIN! That sandwich is mine! Extra cheese!' },
  { speaker: 'researcher', text: "{name}! Are you hurt? Hold still. The vet has seen to everyone. They're all right." },
  { speaker: 'rival', text: 'The job is still open, {researcher}. Big laboratory. Lots of poorly creatures. Nobody to look after them.' },
  { speaker: 'researcher', text: "...That penguin can hardly stand, {name}. It's drunk a whole pool of that stuff. {they} won't help it. I can." },
  { speaker: 'player', text: "You're going with {them}?" },
  { speaker: 'researcher', text: "I'm going with the penguin. Somebody has to." },
  { speaker: 'researcher', text: "Here. Keep the foam finger. It's still pointing at you." },
  { speaker: 'rival', text: "Come along! We've got a boat to catch. Bring your own plasters." },
];
