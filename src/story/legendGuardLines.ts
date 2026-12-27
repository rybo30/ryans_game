/**
 * The four gangs who guard the Legendaries, and the researcher's check-up
 * once each gang is beaten (docs/STORYLINE.md, the user's idea, 2026-12-27).
 * Each gang fights the player for wanting to catch the creature instead of
 * letting it roam free. Claude's first draft, for Ryan to rewrite: change
 * any line here and it changes in the game.
 *
 * Placeholders in the researcher's lines: `{name}`, `{researcher}`,
 * `{rival}`, `{legend}` (the Legendary being guarded), `{gang}`.
 */

import type { ElementType } from '../creatures/elements';
import type { CharacterAppearance } from '../world/appearance';

export interface LegendGuard {
  id: string;
  name: string;
  occupation: string;
  appearance: CharacterAppearance;
  /** Their creatures, in the order they send them out. Levels are worked out when they're met (legendGuards.ts). */
  team: readonly string[];
  challenge: string[];
  beaten: string[];
  notReady: string;
}

export interface LegendGang {
  /** As the goal says it. */
  name: string;
  /** Two members, then the boss. */
  guards: readonly LegendGuard[];
}

const HOT = { shirt: 0xd9512c, legs: 0x3a2020 } as const;
const WET = { shirt: 0x4f8fb8, legs: 0x26405c } as const;
const MUD = { shirt: 0x7a5a34, legs: 0x4a3620 } as const;
const AIR = { shirt: 0xdfeaf2, legs: 0x8fa3b5 } as const;

export const LEGEND_GANGS: Readonly<Record<ElementType, LegendGang>> = {
  fire: {
    name: 'the Hotheads',
    guards: [
      {
        id: 'story-guardian-fire-1',
        name: 'Singe',
        occupation: 'Hothead, no eyebrows',
        appearance: { skin: 0xf1c27d, hair: 0xe07a1f, ...HOT },
        team: ['cinderfox', 'pyrowasp', 'cragboar'],
        challenge: ['BACK OFF! Volcanoth belongs to nobody! It should roam FREE!', "Yes, I know it's asleep. It's roaming in its DREAMS!"],
        beaten: ['I am NOT crying! It is the SMOKE!'],
        notReady: "Your creatures can't even stand! That makes me FURIOUS! Go and rest them!",
      },
      {
        id: 'story-guardian-fire-2',
        name: 'Ember Pike',
        occupation: 'Hothead, on a breathing course',
        appearance: { skin: 0x8d5524, hair: 0x1c1a19, ...HOT, hairStyle: 'long' },
        team: ['emberkomodo', 'aerobat', 'flarebear'],
        challenge: ['I am calm. I am breathing. I am a gentle stream.', "...You want to put it in a KENNEL?! RIGHT! THAT'S IT!"],
        beaten: ['In through the nose. Out through the mouth. Go and lose to my boss.'],
        notReady: 'Breathe with me. In. Out. Now go and heal your creatures.',
      },
      {
        id: 'story-guardian-fire-boss',
        name: 'Barnabus Blaze',
        occupation: 'Boss of the Hotheads',
        appearance: { skin: 0xf6d5b8, hair: 0xa8432a, ...HOT },
        team: ['vulcanram', 'mosacroc', 'magmascorpion', 'pyroraptor'],
        challenge: ['Nine years I have guarded this creature! It has rolled over TWICE! It was MAGNIFICENT!', 'And you want to take it for WALKS?!'],
        beaten: ["FINE! But it likes its belly warm, and it HATES jazz! If I hear ONE saxophone, I'm coming back!"],
        notReady: 'I will not shout at sleeping creatures! (I am whispering this!) Come back when they are up!',
      },
    ],
  },
  water: {
    name: 'the Wet Blankets',
    guards: [
      {
        id: 'story-guardian-water-1',
        name: 'Damp Colin',
        occupation: 'Wet Blanket, junior',
        appearance: { skin: 0xf6d5b8, hair: 0x6b4a2f, ...WET },
        team: ['aquacrab', 'cragmole', 'pelagiseal'],
        challenge: ["Oh. You've come to catch Abyssaur. That's a shame. It was having such a nice time being free.", "It hasn't moved since spring. But it COULD have."],
        beaten: ["I knew I'd lose. I wrote it in my diary. Tomorrow says 'sad'."],
        notReady: "Your creatures look how I feel. Go and rest them.",
      },
      {
        id: 'story-guardian-water-2',
        name: 'Drizzle',
        occupation: 'Wet Blanket, in charge of sighing',
        appearance: { skin: 0xd19a66, hair: 0x5fa8d0, ...WET, hairStyle: 'mohawk' },
        team: ['hydrodolphin', 'embercrow', 'aquacrab'],
        challenge: ["You'll only forget to feed it. Everybody forgets. Nobody fed MY fish.", "...I was supposed to feed my fish."],
        beaten: ['Siiiigh. That was my best one. I was saving it.'],
        notReady: "There's no point fighting like that. There's no point generally. But especially like that.",
      },
      {
        id: 'story-guardian-water-boss',
        name: 'Maud Puddle',
        occupation: 'Boss of the Wet Blankets',
        appearance: { skin: 0xe0ac69, hair: 0x9a9a9a, ...WET, hairStyle: 'long' },
        team: ['mosacroc', 'stonecamel', 'hydroaxolotl', 'narwhalrus'],
        challenge: ["I don't want to fight. I don't want to do anything. But somebody has to keep it free from people like you.", "It'll rain in a minute, too. You watch."],
        beaten: ["There. I said it'd go badly, and it did. That's the happiest I've been in years."],
        notReady: "I'd only feel worse if I beat you like that. Off you go.",
      },
    ],
  },
  earth: {
    name: 'the Sticks-in-the-Mud',
    guards: [
      {
        id: 'story-guardian-earth-1',
        name: 'Clod',
        occupation: 'Stick-in-the-Mud, stands on the left',
        appearance: { skin: 0xe0ac69, hair: 0x3a2618, ...MUD },
        team: ['cragwombat', 'terrabison', 'ashlynx'],
        challenge: ["No. Whatever it is, no. Titanolith has always been in this cave, and it's staying.", 'I stand on the left. I have always stood on the left.'],
        beaten: ["I've moved. I've actually moved. I don't care for it."],
        notReady: "We don't fight creatures that are lying down. We never have, so we can't start now.",
      },
      {
        id: 'story-guardian-earth-2',
        name: 'Peat',
        occupation: 'Stick-in-the-Mud, stands on the right',
        appearance: { skin: 0x5e3b25, hair: 0x8a5a2b, ...MUD, hairStyle: 'mohawk' },
        team: ['stonepangolin', 'pelagicorca', 'terragator'],
        challenge: ["Creatures should be free to roam wherever they like. It likes it HERE.", "How do I know? It's a cave. Everybody likes a cave."],
        beaten: ['Change. I knew it. First they got rid of the big coins, and now this.'],
        notReady: 'Come back tomorrow. Or yesterday. I preferred yesterday.',
      },
      {
        id: 'story-guardian-earth-boss',
        name: 'Agatha Loam',
        occupation: 'Boss of the Sticks-in-the-Mud',
        appearance: { skin: 0xf1c27d, hair: 0xdddddd, ...MUD, hairStyle: 'long' },
        team: ['terratortoise', 'vulcanram', 'stegobear', 'zephyralbatross'],
        challenge: ['My mother guarded this creature. Her mother guarded this creature. None of us has ever asked if it minds.', "I'm not about to start asking NOW."],
        beaten: ["Well. That's four hundred years of tradition gone before lunch. ...I might go to the seaside."],
        notReady: 'In my day, creatures stood up for a fight. Go and see to them.',
      },
    ],
  },
  air: {
    name: 'the Airheads',
    guards: [
      {
        id: 'story-guardian-air-1',
        name: 'Breezy',
        occupation: 'Airhead',
        appearance: { skin: 0xf6d5b8, hair: 0xe0c068, ...AIR, hairStyle: 'long' },
        team: ['stratojay', 'pterohawk', 'hydrodolphin'],
        challenge: ['Hiiii! We keep Tempestrix free as a bird! Because it IS a bird! We think!', "You can't catch it! It's against the, um. The thing. The rules!"],
        beaten: ['Aww! Wait, were we fighting? I thought we were trading!'],
        notReady: 'Your creatures are having a nap! Cute! Come back after!',
      },
      {
        id: 'story-guardian-air-2',
        name: 'Zeph',
        occupation: 'Airhead, map reader',
        appearance: { skin: 0x9c6640, hair: 0x8a4fc4, ...AIR, hairStyle: 'mohawk' },
        team: ['zephyrhawk', 'cyclofalcon', 'magmantis'],
        challenge: ['Halt! None shall pass! Unless you know the way out. We have been lost here since Tuesday.', "But we're lost with a CAUSE!"],
        beaten: ['So is that a no on the way out?'],
        notReady: 'Your creatures look lost as well. Lie down. Look at the clouds.',
      },
      {
        id: 'story-guardian-air-boss',
        name: 'Skye Lofty',
        occupation: 'Boss of the Airheads, she thinks',
        appearance: { skin: 0xf1c27d, hair: 0xeeeeee, ...AIR, hairStyle: 'long' },
        team: ['aerocondor', 'quetzalowl', 'pelagicorca', 'cyclomoth'],
        challenge: ["A wild thing must fly free! It stole a van, you know. That's how free it is.", 'It was our van. We came in it. We are SO proud.'],
        beaten: ['Everything floats away in the end. Hopes. Dreams. Vans. Which way is town?'],
        notReady: 'You cannot soar with creatures like that. Fluff them up and come back.',
      },
    ],
  },
};

/** Chapter 6, once the player has said why they're there: why the researcher can't get near. */
export const GANG_IN_THE_WAY: readonly string[] = [
  "I need to check {legend}'s health, but I can't get near it. {gang} are guarding it. They say it has to roam free. It hasn't moved in years!",
  'I asked them nicely. I asked them with a chart. They threw the chart in a bush.',
  "But you've got creatures. Get me past them, {name}, and I'll help you win {legend} over. I'll patch you up after every fight.",
];
/** Chapter 6, when the player comes back with the gang still there. */
export const GANG_STILL_THERE = '{gang} are still there. I can hear them being wrong from here. Get me past them, {name}, and I can give {legend} its check-up.';

/** Chapter 7: added to what the researcher says as the two of them first see each Legendary. */
export const GANG_SIGHTED = "And that must be {gang}. If they won't let us near it, I can't check it's healthy. After you, {name}!";

/** The researcher's check-up, with the gang gone. */
export const CHECK_UP: Readonly<Record<ElementType, readonly string[]>> = {
  fire: ['Right! Say aah, {legend}. ...My thermometer has melted.', 'Heart: strong. Teeth: all of them. Breath: on fire, which for once is GOOD.'],
  water: ['Open wide, {legend}. ...There is an anchor in here. And a deckchair.', 'Heart: strong. Gills: clean. It just needs less boat in its diet.'],
  earth: ["Let's have a listen, {legend}. ...One heartbeat a minute. That's perfect. For a mountain.", "There's moss behind its ears. I've left the moss. The moss has a family."],
  air: ['Hold still, {legend}. ...Feathers: glossy. Wings: enormous. Hat: mine. It has eaten my hat.', "It's in perfect health! It's the van that needs a doctor."],
};

/** After the first check-up: the special food, and how to use it. */
export const FOOD_AND_ADVICE: readonly string[] = [
  "So it's healthy, and you beat all of them for it. Take my special food, {name}. It took me four years to get the recipe right.",
  "One thing, though. It won't eat while it's full of fight. Wear it down first: at least a quarter of its health. THEN offer the food.",
  "But don't knock it out! It just goes back to sleep, and you'll have to start again. Go on. I'll be watching through my fingers.",
];
/** After each of the others: the same advice, shorter. */
export const ADVICE_AGAIN: readonly string[] = ["You know what to do, {name}. Wear it down by at least a quarter, then offer the special food. And don't knock it out!"];
