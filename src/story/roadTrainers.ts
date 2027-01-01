/**
 * The road trainers (docs/STORYLINE.md): story trainers standing beside a
 * road between two towns, each tougher than the last. Chapter 1's five
 * (decided 2026-12-13) stand on the road from Tin Street to Crestview;
 * Chapter 3's five (decided 2026-12-20) on the road east from Crestview to
 * Millwick, there once Chapter 2 is over. They are story characters, not people in the simulation: they
 * have no homes, jobs or savings, and nobody in the world knows them. Each
 * challenges the player once. Beat them and they heal the player's
 * creatures, pay a few coins, and are gone for good; lose (or give up) and
 * they're still there to try again.
 *
 * Their prize money is the one known exception to "money is moved, not
 * made": a fixed, small amount (`ROAD_PRIZES_TOTAL`), once each.
 */

import { tenTimes } from '../config/realAmerica';
import type { Creature } from '../creatures/creature';
import type { CharacterAppearance } from '../world/appearance';
import type { Side } from '../world/gates';
import { isDone, markDone, type StoryState } from './storyState';

export interface RoadTrainer {
  id: string;
  name: string;
  /** What the line under their name says. */
  occupation: string;
  appearance: CharacterAppearance;
  /** Their creatures, in the order they send them out (1 to 6). */
  team: readonly { speciesId: string; level: number }[];
  /** What they say as they challenge the player. */
  challenge: string[];
  /** What they say once beaten, as they heal the player's creatures and pay up. */
  beaten: string[];
  /** What they say if the player's creatures can't fight. */
  notReady: string;
  /** The coins they pay when beaten. */
  prize: number;
}

/** Chapter 1's trainers, on the road from Tin Street to Crestview, nearest Tin Street first. */
export const ROAD_TRAINERS: readonly RoadTrainer[] = [
  {
    id: 'trainer-pip',
    name: 'Pip Ferris',
    occupation: 'Paper round',
    appearance: { skin: 0xf1c27d, hair: 0xa8432a, shirt: 0xe8c547, legs: 0x3e5c8a, hat: 'cap' },
    team: [{ speciesId: 'cragmole', level: 3 }],
    challenge: ["Hey! You've got a creature!", "My mum says never fight strangers. So you're not a stranger now. Fight me!"],
    beaten: ['Aww. Fine. Here, my paper round money.', "And let me patch your creatures up. I've got plasters. Loads of plasters."],
    notReady: "Your creatures look rubbish. Come back when they're feeling better.",
    prize: 8,
  },
  {
    id: 'trainer-gus',
    name: 'Gus Holloway',
    occupation: 'Retired accountant',
    appearance: { skin: 0xd19a66, hair: 0x9a9a9a, shirt: 0x6e6e6e, legs: 0x2b2b3a },
    team: [{ speciesId: 'aerobat', level: 4 }],
    challenge: ['Every battle is a transaction, young one.', 'Shall we settle the account?'],
    beaten: ["A loss. I'll write it off against tax.", "Here's your fee. And a tonic for the creatures, itemised, of course."],
    notReady: "Your creatures are in no state for business. Rest them, then we'll talk numbers.",
    prize: 10,
  },
  {
    id: 'trainer-dot',
    name: 'Dot Pemberton',
    occupation: 'Influencer',
    appearance: { skin: 0xf6d5b8, hair: 0xe36fae, shirt: 0x8a4fc4, legs: 0x1e1e1e, hairStyle: 'long' },
    team: [
      { speciesId: 'pelagipenguin', level: 4 },
      { speciesId: 'quetzalowl', level: 4 },
    ],
    challenge: ["Smile, you're live on my channel!", 'Battle me. For the content!'],
    beaten: ["Ugh, that's NOT going up.", 'Fine. Sponsorship money. Hashtag ad. Let me fix your creatures before anyone sees them.'],
    notReady: "Your creatures look awful on camera. Heal them, then we'll go live.",
    prize: 12,
  },
  {
    id: 'trainer-brick',
    name: 'Brick Malone',
    occupation: "Councillor Voss's unpaid intern",
    appearance: { skin: 0x9c6640, hair: 0x1c1a19, shirt: 0xe8e8e8, legs: 0x2b2b3a },
    team: [
      { speciesId: 'flarebadger', level: 5 },
      { speciesId: 'ankylodillo', level: 4 },
    ],
    challenge: ['The Councillor says this road needs a toll.', "I'm the toll. Pay up or fight!"],
    beaten: ["Please don't tell the Councillor.", "Here's the toll money, I suppose. And I'll heal your creatures. That's not in my job description. I don't have a job description."],
    notReady: "Your creatures can't fight like that. Come back healthy, and THEN pay the toll.",
    prize: 15,
  },
  {
    id: 'trainer-hettie',
    name: 'Hettie Crane',
    occupation: 'Road warden',
    appearance: { skin: 0x5e3b25, hair: 0xeeeeee, shirt: 0x3f9a4a, legs: 0x5c3d24, hat: 'straw-hat', hairStyle: 'long' },
    team: [
      { speciesId: 'plesiosnap', level: 6 },
      { speciesId: 'cinderfox', level: 5 },
    ],
    challenge: ['Nobody walks into Crestview looking like that without a fight.', "Show me you're worth the walk."],
    beaten: ["Well. You've earned the walk.", "Here, for your trouble, and your creatures are mended. Crestview's that way. It's not as nice as it thinks it is."],
    notReady: "Not with creatures in that state. Rest them first. I'll be here. I'm always here.",
    prize: 20,
  },
];

/**
 * Chapter 3's trainers, on the road east from Crestview to Millwick, nearest
 * Crestview first. Tougher than Chapter 1's (the player has been through
 * Crestview's pit by now), and paying more: together they pay what the
 * player's life savings were in Chapter 1 (`LIFE_SAVINGS`, 150), so the
 * player reaches Millwick with enough to start again.
 */
export const MILLWICK_ROAD_TRAINERS: readonly RoadTrainer[] = [
  {
    id: 'trainer-mo',
    name: 'Mo Varga',
    occupation: 'Bailiff',
    appearance: { skin: 0xc68642, hair: 0x2a1d14, shirt: 0x2b2b3a, legs: 0x1e1e1e },
    team: [
      { speciesId: 'cragboar', level: 7 },
      { speciesId: 'aquacrab', level: 7 },
    ],
    challenge: ["Word is you've got nothing left.", "I'm a bailiff. Taking things off people with nothing is my whole job. Fight me for it!"],
    beaten: ['You really have got nothing. Not even a sofa. I checked.', "Here. Don't tell the agency. And sit still while I patch those creatures up."],
    notReady: "Your creatures are worth nothing like that. And believe me, I'd know. Rest them first.",
    prize: 20,
  },
  {
    id: 'trainer-prudence',
    name: 'Prudence Lake',
    occupation: 'Motivational speaker',
    appearance: { skin: 0xf6d5b8, hair: 0xf2d16b, shirt: 0xe8823a, legs: 0xe8e8e8, hairStyle: 'long' },
    team: [
      { speciesId: 'stonepangolin', level: 8 },
      { speciesId: 'embercrow', level: 8 },
    ],
    challenge: ['Broke? Being poor is just a mindset!', "Let me show you mine. It's called winning. Battle me!"],
    beaten: ["I'll call this a growth opportunity. For you. Not me. I'm fine.", 'Here, a scholarship from my seminar fees. Your creatures are healed. Manifest it, champ.'],
    notReady: "Your creatures have a negative mindset. Also no health. Fix the second one first.",
    prize: 25,
  },
  {
    id: 'trainer-rex',
    name: 'Rex Dunmore',
    occupation: "A landlord's nephew",
    appearance: { skin: 0xf1c27d, hair: 0x6b4423, shirt: 0x3e7cc4, legs: 0xd8c9a3, hat: 'cap' },
    team: [
      { speciesId: 'pyrowasp', level: 9 },
      { speciesId: 'hydroaxolotl', level: 9 },
    ],
    challenge: ["My uncle owns half of Millwick. I'm going to own the other half.", "Once I've found a job. Or a battle. Battle me!"],
    beaten: ["I'm telling my uncle. He'll put your rent up. Wait, you don't rent anything.", "Fine. Here's my allowance. I'll heal your creatures, that's what the help usually does."],
    notReady: "Your creatures can't fight like that. Go rest them. Somewhere my uncle doesn't own, if you can find it.",
    prize: 30,
  },
  {
    id: 'trainer-clive',
    name: 'Clive Spender',
    occupation: 'Investment guru',
    appearance: { skin: 0xd19a66, hair: 0x1c1a19, shirt: 0x9a2f2f, legs: 0x2b2b3a, hat: 'top-hat' },
    team: [
      { speciesId: 'zephyrhawk', level: 9 },
      { speciesId: 'magmantis', level: 10 },
      { speciesId: 'cragwombat', level: 9 },
    ],
    challenge: ['Psst. Want to double your coins overnight?', 'Step one: beat me. Step two: there is no step two. Battle!'],
    beaten: ["That wasn't in the forecast.", "Here's your return on investment. I've healed your creatures, free of charge. Well. Free of fees. Mostly."],
    notReady: "Your creatures are a bad investment right now. Rest them, then we'll talk returns.",
    prize: 35,
  },
  {
    id: 'trainer-nell',
    name: 'Big Nell Okafor',
    occupation: 'Mill foreman',
    appearance: { skin: 0x5e3b25, hair: 0x1c1a19, shirt: 0x5a7a3a, legs: 0x3e5c8a, hat: 'beanie', hairStyle: 'long' },
    team: [
      { speciesId: 'mosacroc', level: 11 },
      { speciesId: 'ashlynx', level: 10 },
      { speciesId: 'terrabison', level: 10 },
    ],
    challenge: ['Millwick takes anybody. That doesn\'t mean Millwick likes them.', "Show me you'll pull your weight."],
    beaten: ["You'll do. Millwick's just past me. Mind the mill owners, they bite harder than I do.", "Here's a shift's pay you didn't work, and your creatures are mended. Don't spend it all on one business."],
    notReady: "Not with creatures in that state. Rest them. The mill's not going anywhere, and neither am I.",
    prize: 40,
  },
];

/** A road the story puts trainers on: from one town's gate to another's. */
export interface TrainerRoad {
  id: string;
  from: { town: string; side: Side };
  to: { town: string; side: Side };
  /** Its trainers, nearest `from` first. */
  trainers: readonly RoadTrainer[];
  /** Whether the story has reached this road yet: its trainers stand there only from then on. */
  isOpen: (story: StoryState) => boolean;
}

/** The roads with trainers on them, in the order the story reaches them. */
export const TRAINER_ROADS: readonly TrainerRoad[] = [
  { id: 'tin-street-to-crestview', from: { town: 'tin-street', side: 'north' }, to: { town: 'crestview', side: 'south' }, trainers: ROAD_TRAINERS, isOpen: () => true },
  { id: 'crestview-to-millwick', from: { town: 'crestview', side: 'east' }, to: { town: 'millwick', side: 'west' }, trainers: MILLWICK_ROAD_TRAINERS, isOpen: (story) => story.chapter >= 3 },
];

// (Ten times as much in Real America.)
for (const road of TRAINER_ROADS) for (const trainer of road.trainers) tenTimes(trainer, 'prize');

/** All the coins the road trainers will ever pay: the money that comes into the world from outside it. */
export const ROAD_PRIZES_TOTAL = TRAINER_ROADS.reduce((sum, road) => sum + road.trainers.reduce((s, t) => s + t.prize, 0), 0);

/** The story beat for beating a trainer. */
export function trainerBeat(trainerId: string): string {
  return `beat:${trainerId}`;
}

/** The trainers still on a road (Chapter 1's, unless another is given): those the player hasn't beaten. */
export function trainersOnRoad(story: StoryState, road: TrainerRoad = TRAINER_ROADS[0]): RoadTrainer[] {
  return road.trainers.filter((t) => !isDone(story, trainerBeat(t.id)));
}

/** The story after beating a trainer: they're gone for good. */
export function beatTrainer(story: StoryState, trainerId: string): StoryState {
  return markDone(story, trainerBeat(trainerId));
}

/** A trainer's creatures, fresh and at full health, ready to fight (attack grows with level, as a starter's does). */
export function teamOf(trainer: RoadTrainer): Creature[] {
  return trainer.team.map(({ speciesId, level }) => ({ speciesId, level, attack: level, health: level }));
}

/**
 * Where the trainers stand: evenly along the road (`path`, the tiles from
 * one town's gate to the other's), keeping clear of both ends, each on a
 * tile beside the road rather than on it, so nobody's way is blocked.
 * `canStand` says whether a tile can be stood on. One spot for each of
 * `count`, nearest the path's start first.
 */
export function spotsBeside(path: readonly { x: number; y: number }[], count: number, canStand: (tile: { x: number; y: number }) => boolean): { x: number; y: number }[] {
  const onPath = new Set(path.map((t) => `${t.x},${t.y}`));
  const margin = Math.min(4, Math.floor(path.length / 6));
  const usable = path.slice(margin, path.length - margin);
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < count && usable.length > 0; i++) {
    const at = usable[Math.min(usable.length - 1, Math.floor(((i + 0.5) * usable.length) / count))];
    const beside = [
      { x: at.x - 1, y: at.y },
      { x: at.x + 1, y: at.y },
      { x: at.x, y: at.y - 1 },
      { x: at.x, y: at.y + 1 },
    ].find((t) => !onPath.has(`${t.x},${t.y}`) && canStand(t));
    spots.push(beside ?? at);
  }
  return spots;
}
