import { inTown } from '../world/worldMap';
import type { NpcDefinition } from './npc';

/** The NPCs on the map. */
export const NPCS: readonly NpcDefinition[] = [
  {
    id: 'marta',
    name: 'Marta Quill',
    occupation: 'Corner shop owner',
    // Just outside her shop on Tin Street.
    home: inTown('tin-street', 27, 10),
    facing: 'down',
    appearance: { skin: 0x8d5524, hair: 0xb8b8b8, shirt: 0x3d7dd9, legs: 0x3a3a48, hairStyle: 'long' },
    dialogue: {
      firstMeeting: [
        "Oh! A new face. I'm Marta Quill. I run the corner shop, right behind me.",
        'Business has been slow. People keep saying things are changing on this side of town.',
        "Nobody can tell me what's changing, mind you. Just that it is.",
      ],
      returning: [
        [
          "Back already? Shop's still open. Still slow.",
          "A man in a nice suit came by asking what I'd take for the building. I told him it isn't for sale.",
        ],
        [
          'Good to see you again.',
          "If you hear anything about what's going on around here, you'll tell me, won't you?",
        ],
      ],
      homeless: [
        "Don't look at me like that. I know how it looks.",
        "I sold the shop to Councillor Voss. The flat upstairs went with it, so I sleep in the doorway these days. Same doorway, different landlord.",
        "He's got the place open again. Never once set foot behind the counter, mind. Somebody else does the work. He does the owning.",
      ],
      homelessAfterClosing: [
        "Don't look at me like that. I know how it looks.",
        'The shop went under. Shut for good. The debts ate everything, the flat upstairs included.',
        "Years behind that counter, and now I sleep in its doorway. If anyone ever opens it up again, I hope they have better luck than I did.",
      ],
    },
    starterOffer: {
      lines: [
        'Say... can I ask you a favour?',
        'Last week I found three eggs in the empty lot next to the shop. Big ones. Warm.',
        "They hatched the next morning. I've been feeding them out of the shop's stock, and I can't keep that up.",
        'Would you take one of them off my hands?',
      ],
      afterChoice: [
        "{creature}, then. Good choice. It's already taken a liking to you.",
        "Funny thing. Nobody ever used that lot for anything. Now it's hatching things.",
        'Take good care of it. And stop by again sometime.',
        "Oh, and watch yourself near that lot. I've seen more of them poking around.",
      ],
      again: {
        lines: [
          "You're supposed to be dead! I bought a hat for the funeral.",
          "They took everything, did they? They left you lying in the street like an old sofa. I had you brought home.",
          'Well, that lot next door has hatched three more. Pick one. Try to die a bit less this time.',
        ],
        afterChoice: ["{creature} it is. It doesn't know what happened to the last one. Let's not tell it.", "Off you go, then. I'm keeping the hat."],
      },
    },
    shopId: 'marta-shop',
    newsLines: {
      restock: 'Had a delivery this morning. Shelves are full again, for now.',
      'lower-price': "I've cut my prices. Anything to get people through the door.",
      'raise-price': "I had to put my prices up. I hate doing it, but the rent doesn't pay itself.",
      'carry-on': 'Same as ever. A few customers, a lot of waiting.',
      'in-debt': "Between you and me, I'm behind on the rent. Don't go telling anyone.",
      repair: "I've got builders patching the shop up. They charge by the brick, the crooks.",
      closed: "Look at the place. I can't sell a thing until it's fixed, and I can't afford to fix it.",
      'paid-gang': 'Some men from the Tin Street Crew came by again. I paid them. What else can I do?',
      'gang-backed-off': 'I told those Tin Street thugs no. They actually backed off a little. For now.',
      robbed: "I wouldn't pay the Tin Street Crew, so they helped themselves to my shelves. Nobody saw a thing, apparently.",
      wrecked: "They wrecked my shop. Smashed everything because I wouldn't pay.",
      'police-offer': 'A police officer came by. Officer Pike. Offered to keep the Tin Street Crew away, for a fee. Funny how that works.',
      'police-protected': "I paid Officer Pike this time. The Tin Street lot took one look and left. Money well spent, I suppose.",
      'police-betrayed': 'I paid Officer Pike to keep them away, and the Tin Street Crew walked right in anyway. Paid twice. I know who the officer works for now.',
      'buyout-refused':
        'Councillor Voss came round right after, all sympathy, offering to take the shop off my hands. Cheap. I told him no. Funny how he always knows when to call.',
      'shop-closed': "That's it. The shop's finished. I couldn't cover the debts any longer.",
      'gang-arrested': "Officer Pike actually arrested one of them after the last time. I'll believe the law's on my side when I see it twice.",
      'police-found-nothing':
        "They robbed me blind and Officer Pike says there's nothing to go on. Nothing to go on! Everyone on this street knows who did it.",
      'hired-worker': "I've taken someone on to help behind the counter. Can't pay much, but it's honest work, and there's not a lot of that about.",
      'let-worker-go': "I had to let my helper go. Three bad days running and the money just isn't there. I hated telling them.",
      'sold-shop': "I've done it. I sold the shop to Councillor Voss. I couldn't keep going like that. He barely haggled. He didn't need to.",
    },
    healLines: [
      'Your {creature} looks rough. Hold still, I always keep a few things on me for this.',
      'There. Good as new. Try not to make a habit of it.',
    ],
  },
];
