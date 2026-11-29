import type { NpcDefinition } from './npc';

/** The NPCs in the test map. */
export const NPCS: readonly NpcDefinition[] = [
  {
    id: 'marta',
    name: 'Marta Quill',
    occupation: 'Corner shop owner',
    home: { x: 27, y: 10 },
    facing: 'down',
    appearance: { skin: 0x8d5524, hair: 0xb8b8b8, shirt: 0x3d7dd9, legs: 0x3a3a48 },
    dialogue: {
      firstMeeting: [
        "Oh! A new face. I'm Marta Quill. I run the corner shop, right behind me.",
        'Business has been slow. People keep saying things are changing on this side of town.',
        "Nobody can tell me what's changing, mind you. Just that it is.",
        'Anyway, welcome. Stop by again sometime.',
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
    },
  },
];
