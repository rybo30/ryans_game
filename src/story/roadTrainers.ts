/**
 * The road trainers (docs/STORYLINE.md, decided 2026-12-13): five trainers
 * standing beside the road from Tin Street to Crestview, each tougher than
 * the last. They are story characters, not people in the simulation: they
 * have no homes, jobs or savings, and nobody in the world knows them. Each
 * challenges the player once. Beat them and they heal the player's
 * creatures, pay a few coins, and are gone for good; lose (or give up) and
 * they're still there to try again.
 *
 * Their prize money is the one known exception to "money is moved, not
 * made": a fixed, small amount (`ROAD_PRIZES_TOTAL`), once each.
 */

import type { Creature } from '../creatures/creature';
import type { CharacterAppearance } from '../world/appearance';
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

/** The trainers, nearest Tin Street first. */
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
    appearance: { skin: 0xf6d5b8, hair: 0xe36fae, shirt: 0x8a4fc4, legs: 0x1e1e1e },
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
    appearance: { skin: 0x5e3b25, hair: 0xeeeeee, shirt: 0x3f9a4a, legs: 0x5c3d24, hat: 'straw-hat' },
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

/** All the coins the road trainers will ever pay: the money that comes into the world from outside it. */
export const ROAD_PRIZES_TOTAL = ROAD_TRAINERS.reduce((sum, t) => sum + t.prize, 0);

/** The story beat for beating a trainer. */
export function trainerBeat(trainerId: string): string {
  return `beat:${trainerId}`;
}

/** The trainers still on the road: those the player hasn't beaten. */
export function trainersOnRoad(story: StoryState): RoadTrainer[] {
  return ROAD_TRAINERS.filter((t) => !isDone(story, trainerBeat(t.id)));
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
