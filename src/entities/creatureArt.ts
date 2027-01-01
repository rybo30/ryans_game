import * as Phaser from 'phaser';
import { CREATURES, FINALISTS, HYBRIDS, LEGENDARIES } from '../creatures/creatures';
import type { ElementType } from '../creatures/elements';

/** Creature textures are 16x16, drawn facing left. Scale them up for battles. */
export const CREATURE_TEXTURE_SIZE = 16;

export const creatureTextureKey = (speciesId: string) => `creature-${speciesId}`;

/** Main body colour for each type, used for creatures without their own drawing. */
export const TYPE_COLORS: Readonly<Record<ElementType, number>> = {
  fire: 0xd9533d,
  water: 0x3f8fd9,
  earth: 0x8f7a63,
  air: 0xb9d9e8,
};

type Draw = (g: Phaser.GameObjects.Graphics) => void;

const EYE = 0x1a1a1a;

/** Hand-made placeholder drawings. Creatures not listed here get a generic blob. */
const DRAWINGS: Readonly<Record<string, Draw>> = {
  dragon: (g) => {
    g.fillStyle(0xa33a2a).fillTriangle(6, 7, 11, 1, 13, 7); // wing
    g.fillStyle(0xd9533d).fillRect(5, 7, 8, 6); // body
    g.fillRect(12, 9, 3, 2).fillRect(14, 7, 1, 2); // tail
    g.fillRect(2, 4, 5, 4); // head
    g.fillStyle(0xf2c45c).fillRect(6, 10, 5, 3); // belly
    g.fillStyle(0xf2e35c).fillRect(3, 3, 1, 1).fillRect(5, 3, 1, 1); // horns
    g.fillStyle(0xa33a2a).fillRect(5, 13, 2, 2).fillRect(10, 13, 2, 2); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  sharky: (g) => {
    g.fillStyle(0x3f8fd9).fillRect(2, 6, 11, 6); // body
    g.fillRect(1, 7, 1, 4); // snout
    g.fillTriangle(6, 6, 9, 1, 10, 6); // dorsal fin
    g.fillTriangle(12, 9, 15, 4, 15, 14); // tail
    g.fillStyle(0xe8f2f8).fillRect(2, 10, 10, 2); // belly
    g.fillStyle(0x2c6aa6).fillTriangle(6, 11, 8, 15, 9, 11); // side fin
    g.fillStyle(EYE).fillRect(3, 8, 1, 1);
    g.fillStyle(0xffffff).fillRect(2, 10, 1, 1).fillRect(4, 10, 1, 1); // teeth
  },
  rhino: (g) => {
    g.fillStyle(0x8f7a63).fillRect(4, 5, 10, 7); // body
    g.fillRect(1, 6, 4, 5); // head
    g.fillStyle(0x6e5c49).fillRect(5, 12, 2, 3).fillRect(11, 12, 2, 3); // legs
    g.fillRect(4, 4, 9, 1); // back plates
    g.fillStyle(0xf2ead8).fillTriangle(1, 6, 2, 1, 3, 6); // horn
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  // Fire batch (2026-12-06): the rest of the fire creatures.
  cinderfox: (g) => {
    g.fillStyle(0xd9533d).fillRect(5, 7, 7, 4); // body
    g.fillRect(2, 6, 4, 4); // head
    g.fillTriangle(2, 6, 3, 2, 4, 6); // ear
    g.fillStyle(0xf2c45c).fillTriangle(9, 8, 15, 4, 14, 11); // flame tail
    g.fillStyle(0x6e2a1e).fillRect(5, 11, 1, 3).fillRect(10, 11, 1, 3); // legs
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  magmantis: (g) => {
    g.fillStyle(0xd9533d).fillRect(6, 6, 3, 3); // head
    g.fillTriangle(2, 3, 5, 6, 4, 8); // raised front arm
    g.fillTriangle(2, 9, 5, 9, 4, 11); // claw
    g.fillStyle(0xa33a2a).fillRect(8, 8, 6, 5); // abdomen
    g.fillStyle(0xf2e35c).fillRect(10, 9, 1, 3).fillRect(12, 9, 1, 3); // flame stripes
    g.fillStyle(0xa33a2a).fillRect(7, 13, 1, 2).fillRect(11, 13, 1, 2); // legs
    g.fillStyle(EYE).fillRect(7, 7, 1, 1);
  },
  pyroraptor: (g) => {
    g.fillStyle(0xd9533d).fillRect(5, 6, 6, 4); // body
    g.fillRect(2, 4, 4, 3); // head
    g.fillRect(1, 5, 1, 1); // beak
    g.fillStyle(0xf2e35c).fillTriangle(3, 4, 5, 1, 6, 4); // crest
    g.fillStyle(0xd9533d).fillRect(10, 8, 4, 2); // tail
    g.fillStyle(0xa33a2a).fillRect(6, 10, 2, 4).fillRect(9, 10, 2, 4); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  flarebadger: (g) => {
    g.fillStyle(0x4a3b35).fillRect(3, 7, 10, 6); // body
    g.fillRect(1, 6, 4, 5); // head
    g.fillStyle(0xf2e8d8).fillRect(3, 7, 9, 1); // white back stripe
    g.fillStyle(0xf2803c).fillTriangle(12, 7, 15, 3, 14, 9); // flame on the rump
    g.fillStyle(0x2a2220).fillRect(4, 12, 2, 3).fillRect(10, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 7, 1, 1);
  },
  vulcanstag: (g) => {
    g.fillStyle(0xd9533d).fillRect(4, 7, 8, 4); // body
    g.fillRect(2, 5, 3, 3); // neck and head
    g.fillStyle(0xf2e35c).fillRect(3, 1, 1, 4).fillRect(1, 1, 1, 2).fillRect(5, 1, 1, 3); // antlers
    g.fillStyle(0xa33a2a).fillRect(5, 11, 1, 4).fillRect(10, 11, 1, 4); // legs
    g.fillStyle(EYE).fillRect(3, 6, 1, 1);
  },
  ashlynx: (g) => {
    g.fillStyle(0x9a8f88).fillRect(4, 7, 9, 4); // body
    g.fillRect(1, 5, 4, 4); // head
    g.fillTriangle(1, 5, 2, 2, 3, 5).fillTriangle(3, 5, 4, 2, 5, 5); // ear tufts
    g.fillRect(12, 8, 3, 1); // short tail
    g.fillStyle(0x6b6059).fillRect(5, 11, 1, 3).fillRect(10, 11, 1, 3); // legs
    g.fillStyle(0xf2803c).fillRect(6, 8, 1, 1).fillRect(9, 9, 1, 1); // ember spots
    g.fillStyle(EYE).fillRect(2, 6, 1, 1);
  },
  embercrow: (g) => {
    g.fillStyle(0x2b2b2b).fillRect(4, 6, 8, 5); // body
    g.fillRect(2, 5, 3, 3); // head
    g.fillStyle(0xf2c45c).fillTriangle(0, 6, 2, 5, 2, 7); // beak
    g.fillStyle(0x3c3c3c).fillTriangle(5, 6, 10, 2, 11, 6); // wing
    g.fillStyle(0xf2803c).fillTriangle(11, 7, 15, 4, 14, 10); // ember tail
    g.fillStyle(0xf2c45c).fillRect(5, 11, 1, 2).fillRect(9, 11, 1, 2); // legs
    g.fillStyle(EYE).fillRect(3, 6, 1, 1);
  },
  pyrowasp: (g) => {
    g.fillStyle(0xf2e35c).fillRect(6, 6, 7, 4); // abdomen
    g.fillStyle(0x1a1a1a).fillRect(8, 6, 1, 4).fillRect(11, 6, 1, 4); // stripes
    g.fillRect(3, 5, 3, 4); // head
    g.fillStyle(0xe0e0e0, 0.8).fillTriangle(6, 5, 8, 0, 10, 5); // wing
    g.fillStyle(0x1a1a1a).fillTriangle(13, 7, 15, 8, 13, 9); // stinger
    g.fillStyle(EYE).fillRect(4, 6, 1, 1);
  },
  flarebear: (g) => {
    g.fillStyle(0x7a4a2e).fillRect(3, 6, 9, 7); // body
    g.fillRect(1, 4, 5, 5); // head
    g.fillRect(2, 3, 2, 1); // ear
    g.fillStyle(0xf2803c).fillTriangle(5, 6, 8, 1, 10, 6); // flame on the back
    g.fillStyle(0x4a2a18).fillRect(4, 12, 2, 2).fillRect(9, 12, 2, 2); // legs
    g.fillStyle(EYE).fillRect(2, 5, 1, 1);
    g.fillStyle(0x1a1a1a).fillRect(1, 7, 1, 1); // nose
  },
  vulcanram: (g) => {
    g.fillStyle(0x6e5c49).fillRect(4, 7, 9, 5); // body
    g.fillRect(1, 6, 4, 4); // head
    g.fillStyle(0xf2e8d8).fillRect(3, 4, 3, 1).fillRect(2, 3, 1, 1); // curled horn
    g.fillStyle(0xf2803c).fillRect(4, 5, 5, 1); // flame mane
    g.fillStyle(0x4a3f33).fillRect(5, 12, 2, 3).fillRect(10, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 7, 1, 1);
  },
  emberkomodo: (g) => {
    g.fillStyle(0x8a3b2a).fillRect(2, 8, 11, 3); // body
    g.fillRect(12, 9, 3, 2); // tail
    g.fillRect(1, 7, 3, 3); // head
    g.fillStyle(0xf2e35c).fillRect(5, 8, 1, 1).fillRect(8, 8, 1, 1); // spots
    g.fillStyle(0xa33a2a).fillRect(4, 11, 2, 2).fillRect(9, 11, 2, 2); // legs
    g.fillStyle(0xf2803c).fillRect(0, 8, 1, 1); // flicking tongue
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
  },
  magmascorpion: (g) => {
    g.fillStyle(0x5a2a20).fillRect(5, 8, 6, 4); // body
    g.fillRect(1, 6, 4, 3).fillRect(1, 10, 4, 3); // pincers
    g.fillRect(10, 5, 2, 4); // tail
    g.fillStyle(0xf2803c).fillTriangle(10, 4, 13, 4, 11, 1); // stinger
    g.fillStyle(0x3c1a14).fillRect(6, 12, 1, 3).fillRect(9, 12, 1, 3); // legs
    g.fillStyle(EYE).fillRect(4, 8, 1, 1);
  },
  // Water batch (2026-12-06): the rest of the water creatures.
  plesiosnap: (g) => {
    g.fillStyle(0x2c6aa6).fillRect(5, 7, 8, 4); // body
    g.fillRect(1, 5, 4, 3); // long neck and head
    g.fillStyle(0x3f8fd9).fillRect(2, 4, 3, 2); // head top
    g.fillTriangle(12, 8, 15, 6, 15, 11); // tail
    g.fillStyle(0x3f8fd9).fillRect(6, 4, 4, 1); // back
    g.fillStyle(0xe8f2f8).fillRect(6, 10, 6, 1); // pale belly
    g.fillStyle(0x1d4f85).fillTriangle(6, 11, 8, 14, 9, 11).fillTriangle(10, 11, 11, 13, 12, 11); // flippers
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  narwhalrus: (g) => {
    g.fillStyle(0x8a9aa8).fillRect(4, 7, 9, 5); // body
    g.fillRect(2, 8, 3, 3); // head
    g.fillStyle(0xf2f2f2).fillTriangle(0, 9, 3, 8, 3, 10); // tusk
    g.fillStyle(0x5a6772).fillRect(9, 11, 2, 2); // flipper
    g.fillStyle(0x8a9aa8).fillTriangle(12, 8, 15, 5, 14, 11); // tail
    g.fillStyle(0xe8f2f8).fillRect(5, 11, 6, 1); // pale belly
    g.fillStyle(EYE).fillRect(4, 9, 1, 1);
  },
  mantarayx: (g) => {
    g.fillStyle(0x2c6aa6).fillTriangle(1, 8, 8, 4, 15, 8); // wide wings
    g.fillTriangle(1, 8, 8, 12, 15, 8);
    g.fillStyle(0x3f8fd9).fillRect(5, 6, 6, 4); // body
    g.fillStyle(0x1d4f85).fillRect(7, 2, 1, 4); // tail spike
    g.fillStyle(0xe8f2f8).fillRect(6, 8, 4, 2); // pale underside
    g.fillStyle(EYE).fillRect(6, 6, 1, 1);
  },
  mosacroc: (g) => {
    g.fillStyle(0x2b6e5f).fillRect(2, 7, 11, 4); // body
    g.fillRect(0, 8, 3, 3); // long snout
    g.fillStyle(0x1d4f45).fillTriangle(5, 7, 7, 4, 8, 7).fillTriangle(9, 7, 11, 5, 12, 7); // back ridges
    g.fillStyle(0x2bb0a8).fillTriangle(12, 8, 15, 6, 15, 10); // tail
    g.fillStyle(0xe8f2f8).fillRect(2, 10, 8, 1); // pale belly
    g.fillStyle(0x1d4f45).fillRect(4, 11, 2, 2).fillRect(9, 11, 2, 2); // legs
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  hydroctopus: (g) => {
    g.fillStyle(0x3f8fd9).fillRect(4, 3, 8, 7); // mantle
    g.fillStyle(0x2c6aa6).fillRect(4, 3, 8, 1); // top shade
    g.fillStyle(0x3f8fd9).fillRect(3, 9, 2, 5).fillRect(6, 9, 2, 6).fillRect(9, 9, 2, 6).fillRect(12, 9, 2, 5); // tentacles
    g.fillStyle(0xe8f2f8).fillRect(5, 6, 2, 2).fillRect(9, 6, 2, 2); // big eyes
    g.fillStyle(EYE).fillRect(6, 7, 1, 1).fillRect(10, 7, 1, 1);
  },
  pelagiseal: (g) => {
    g.fillStyle(0x6f8fa8).fillRect(3, 6, 10, 5); // body
    g.fillRect(1, 7, 3, 3); // head
    g.fillStyle(0xe8f2f8).fillRect(4, 10, 7, 1); // pale belly
    g.fillStyle(0x4f6b82).fillTriangle(10, 6, 13, 3, 13, 6); // tail fin
    g.fillStyle(0x4f6b82).fillRect(6, 11, 2, 2); // flipper
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
    g.fillStyle(0xffffff).fillRect(1, 9, 1, 1); // whiskers
  },
  aquacrab: (g) => {
    g.fillStyle(0xd9533d).fillRect(4, 8, 8, 4); // shell
    g.fillStyle(0xa33a2a).fillRect(5, 7, 6, 1); // top ridge
    g.fillStyle(0xd9533d).fillRect(1, 5, 4, 3).fillRect(11, 5, 4, 3); // big claws
    g.fillStyle(0xa33a2a).fillRect(2, 4, 2, 1).fillRect(12, 4, 2, 1);
    g.fillRect(3, 12, 1, 3).fillRect(6, 12, 1, 3).fillRect(9, 12, 1, 3).fillRect(12, 12, 1, 3); // legs
    g.fillStyle(EYE).fillRect(6, 9, 1, 1).fillRect(9, 9, 1, 1);
  },
  hydrodolphin: (g) => {
    g.fillStyle(0x3f8fd9).fillRect(3, 6, 9, 4); // body
    g.fillRect(1, 7, 3, 2); // snout
    g.fillTriangle(6, 6, 8, 2, 9, 6); // dorsal fin
    g.fillTriangle(11, 7, 15, 4, 14, 10); // tail
    g.fillStyle(0xe8f2f8).fillRect(4, 9, 6, 1); // pale belly
    g.fillStyle(0x2c6aa6).fillTriangle(5, 10, 6, 13, 7, 10); // side fin
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  pelagipenguin: (g) => {
    g.fillStyle(0x1d2b3a).fillRect(5, 4, 6, 9); // back
    g.fillRect(4, 6, 1, 4); // wing
    g.fillStyle(0xf2f2f2).fillRect(6, 6, 4, 6); // belly
    g.fillStyle(0xf2c45c).fillTriangle(9, 7, 12, 8, 9, 9); // beak
    g.fillStyle(0xf2c45c).fillRect(6, 13, 2, 1).fillRect(9, 13, 2, 1); // feet
    g.fillStyle(EYE).fillRect(8, 6, 1, 1);
  },
  hydroaxolotl: (g) => {
    g.fillStyle(0xe88fb0).fillRect(4, 6, 8, 5); // body
    g.fillRect(2, 7, 3, 3); // head
    g.fillStyle(0xd9533d).fillRect(0, 3, 1, 5).fillRect(2, 2, 1, 4); // frilled gills
    g.fillStyle(0xf2b8cc).fillRect(4, 11, 2, 2).fillRect(9, 11, 2, 2); // stubby legs
    g.fillStyle(0xe88fb0).fillTriangle(11, 7, 15, 5, 14, 11); // tail
    g.fillStyle(EYE).fillRect(3, 8, 1, 1);
  },
  pelagicorca: (g) => {
    g.fillStyle(0x1d2b3a).fillRect(3, 5, 9, 6); // black back
    g.fillRect(2, 7, 2, 3); // head
    g.fillStyle(0xf2f2f2).fillRect(5, 9, 6, 2); // white belly
    g.fillRect(3, 9, 2, 1); // white chin
    g.fillStyle(0xf2f2f2).fillRect(6, 7, 2, 1); // white eye patch
    g.fillStyle(0x1d2b3a).fillTriangle(6, 5, 8, 1, 9, 5); // tall dorsal fin
    g.fillTriangle(11, 6, 15, 3, 14, 9); // tail
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  hydroleviathan: (g) => {
    g.fillStyle(0x1d4f85).fillRect(2, 6, 12, 5); // long body
    g.fillRect(0, 7, 3, 3); // head
    g.fillStyle(0x3f8fd9).fillRect(4, 5, 8, 1); // back ridge
    g.fillStyle(0x2c6aa6).fillTriangle(12, 7, 15, 4, 15, 11); // tail
    g.fillStyle(0xe8f2f8).fillRect(3, 10, 9, 1); // pale belly
    g.fillStyle(0xffffff).fillRect(0, 9, 1, 1); // teeth
    g.fillStyle(EYE).fillRect(2, 7, 1, 1);
  },
  // Earth batch (2026-12-06): the rest of the earth creatures.
  stegobear: (g) => {
    g.fillStyle(0x8f7a63).fillRect(3, 6, 9, 7); // body
    g.fillRect(1, 5, 4, 5); // head
    g.fillStyle(0x7d7d7d).fillTriangle(4, 6, 5, 3, 6, 6).fillTriangle(7, 6, 8, 3, 9, 6).fillTriangle(10, 6, 11, 4, 12, 6); // stone plates
    g.fillStyle(0x6e5c49).fillRect(4, 12, 2, 3).fillRect(10, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 7, 1, 1);
  },
  ankylodillo: (g) => {
    g.fillStyle(0x8f7a63).fillRect(3, 7, 10, 5); // body
    g.fillStyle(0x7d7d7d).fillRect(3, 6, 10, 2); // armoured top
    g.fillRect(1, 8, 3, 3); // head
    g.fillStyle(0x8f7a63).fillRect(12, 8, 2, 2); // tail
    g.fillStyle(0x555555).fillRect(14, 7, 2, 4); // tail club
    g.fillStyle(0x6e5c49).fillRect(4, 12, 2, 3).fillRect(10, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
  },
  mastowolf: (g) => {
    g.fillStyle(0x8f7a63).fillRect(4, 7, 8, 4); // body
    g.fillRect(1, 5, 4, 4); // head
    g.fillTriangle(1, 5, 2, 2, 3, 5); // ear
    g.fillStyle(0xf2f2f2).fillRect(2, 8, 1, 2); // tusk
    g.fillStyle(0x8f7a63).fillRect(12, 7, 3, 1); // tail
    g.fillStyle(0x6e5c49).fillRect(5, 11, 1, 3).fillRect(10, 11, 1, 3); // legs
    g.fillStyle(EYE).fillRect(2, 6, 1, 1);
  },
  terragator: (g) => {
    g.fillStyle(0x6b5a3e).fillRect(2, 8, 12, 3); // body
    g.fillRect(0, 7, 4, 3); // long head
    g.fillStyle(0x4f4030).fillRect(4, 7, 1, 1).fillRect(7, 7, 1, 1).fillRect(10, 7, 1, 1); // back plates
    g.fillStyle(0x6b5a3e).fillRect(13, 9, 2, 2); // tail
    g.fillStyle(0x4f4030).fillRect(4, 11, 2, 2).fillRect(9, 11, 2, 2); // legs
    g.fillStyle(0xf2f2f2).fillRect(0, 9, 1, 1); // teeth
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
  },
  cragboar: (g) => {
    g.fillStyle(0x8f7a63).fillRect(3, 7, 9, 5); // body
    g.fillStyle(0x6e5c49).fillRect(1, 8, 3, 4); // head
    g.fillStyle(0x4f4030).fillRect(5, 6, 6, 1); // bristles
    g.fillStyle(0xf2f2f2).fillRect(1, 11, 2, 1); // tusk
    g.fillStyle(0x6e5c49).fillRect(4, 12, 2, 3).fillRect(9, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 9, 1, 1);
  },
  stonepangolin: (g) => {
    g.fillStyle(0x8f7a63).fillRect(4, 6, 8, 6); // body
    g.fillRect(1, 8, 4, 3); // head
    g.fillStyle(0x555555).fillRect(5, 7, 1, 1).fillRect(7, 8, 1, 1).fillRect(9, 7, 1, 1).fillRect(6, 10, 1, 1).fillRect(8, 11, 1, 1); // scales
    g.fillStyle(0x8f7a63).fillRect(11, 10, 4, 2); // curled tail
    g.fillRect(14, 9, 1, 2);
    g.fillStyle(0x6e5c49).fillRect(5, 12, 1, 2).fillRect(9, 12, 1, 2); // legs
    g.fillStyle(EYE).fillRect(2, 9, 1, 1);
  },
  terrabison: (g) => {
    g.fillStyle(0x6b5a3e).fillRect(3, 7, 10, 5); // body
    g.fillStyle(0x4f4030).fillRect(7, 5, 4, 2); // hump
    g.fillRect(1, 7, 4, 5); // head
    g.fillStyle(0xf2e8d8).fillRect(2, 6, 1, 1).fillRect(4, 6, 1, 1); // horns
    g.fillStyle(0x4f4030).fillRect(4, 12, 2, 3).fillRect(10, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
  },
  cragmole: (g) => {
    g.fillStyle(0x6e5c49).fillRect(4, 7, 8, 5); // body
    g.fillStyle(0xd9a0a0).fillRect(0, 9, 4, 2); // pink snout
    g.fillStyle(0x6e5c49).fillRect(12, 9, 2, 1); // tail
    g.fillStyle(0xf2e8d8).fillRect(2, 11, 3, 2).fillRect(9, 11, 3, 2); // big paws
    g.fillStyle(EYE).fillRect(3, 8, 1, 1);
  },
  stonecamel: (g) => {
    g.fillStyle(0xa89a7a).fillRect(3, 9, 10, 3); // body
    g.fillRect(4, 7, 2, 2).fillRect(9, 7, 2, 2); // humps
    g.fillRect(1, 4, 2, 5); // neck
    g.fillRect(0, 2, 3, 2); // head
    g.fillStyle(0x6e5c49).fillRect(4, 12, 2, 3).fillRect(10, 12, 2, 3); // legs
    g.fillStyle(EYE).fillRect(1, 3, 1, 1);
  },
  terratortoise: (g) => {
    g.fillStyle(0x6e5c49).fillRect(4, 5, 9, 7); // shell
    g.fillStyle(0x4f4030).fillRect(6, 6, 1, 4).fillRect(9, 6, 1, 4).fillRect(5, 8, 7, 1); // shell pattern
    g.fillStyle(0x8f7a63).fillRect(1, 8, 3, 3); // head
    g.fillStyle(0x6e5c49).fillRect(4, 11, 2, 3).fillRect(10, 11, 2, 3); // legs
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
  },
  cragwombat: (g) => {
    g.fillStyle(0x8f7a63).fillRect(3, 6, 10, 7); // body
    g.fillRect(1, 7, 3, 4); // head
    g.fillStyle(0x4f4030).fillRect(0, 8, 1, 2); // nose
    g.fillStyle(0x6e5c49).fillRect(4, 12, 2, 2).fillRect(9, 12, 2, 2); // short legs
    g.fillRect(13, 10, 1, 1); // stubby tail
    g.fillStyle(EYE).fillRect(2, 8, 1, 1);
  },
  // Air batch (2026-12-06): every air creature.
  falcon: (g) => {
    g.fillStyle(0x7fa6bf).fillRect(4, 6, 7, 5); // body
    g.fillStyle(0x4a6d80).fillRect(2, 4, 4, 4); // hood
    g.fillStyle(0xf2c45c).fillTriangle(0, 5, 2, 4, 2, 6); // beak
    g.fillStyle(0x4a6d80).fillTriangle(5, 6, 10, 1, 11, 6); // wing
    g.fillTriangle(10, 8, 15, 11, 11, 10); // tail
    g.fillRect(6, 11, 1, 2).fillRect(8, 11, 1, 2); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  quetzalowl: (g) => {
    g.fillStyle(0x7fa6bf).fillRect(4, 6, 8, 7); // body
    g.fillStyle(0xf2f8fb).fillRect(5, 7, 5, 3); // face disc
    g.fillStyle(0x2bb0a8).fillTriangle(4, 6, 2, 2, 5, 5).fillTriangle(10, 6, 13, 2, 11, 5); // head plumes
    g.fillStyle(0xf2e35c).fillRect(6, 7, 1, 1).fillRect(9, 7, 1, 1); // eyes
    g.fillStyle(0x7fa6bf).fillRect(10, 12, 3, 1); // tail
    g.fillStyle(0xf2c45c).fillRect(5, 13, 1, 1).fillRect(9, 13, 1, 1); // feet
  },
  pterohawk: (g) => {
    g.fillStyle(0x4a6d80).fillTriangle(0, 5, 9, 1, 7, 8); // long wing
    g.fillStyle(0x7fa6bf).fillRect(6, 6, 6, 4); // body
    g.fillRect(3, 5, 3, 3); // head
    g.fillStyle(0x4a6d80).fillTriangle(3, 5, 1, 4, 3, 4); // crest
    g.fillStyle(0xf2c45c).fillRect(2, 6, 1, 1); // beak
    g.fillStyle(0x7fa6bf).fillTriangle(12, 7, 15, 8, 12, 9); // tail
    g.fillStyle(EYE).fillRect(4, 5, 1, 1);
  },
  zephyrbird: (g) => {
    g.fillStyle(0xb9d9e8).fillCircle(7, 8, 4); // round body
    g.fillStyle(0xf2f8fb).fillCircle(8, 9, 2); // chest
    g.fillStyle(0x7fa6bf).fillTriangle(4, 6, 8, 4, 8, 8); // wing
    g.fillStyle(0xf2c45c).fillTriangle(10, 7, 12, 8, 10, 9); // beak
    g.fillStyle(0xf2c45c).fillRect(6, 12, 1, 2).fillRect(8, 12, 1, 2); // legs
    g.fillStyle(EYE).fillRect(7, 6, 1, 1);
  },
  stratoswift: (g) => {
    g.fillStyle(0x4a6d80).fillTriangle(1, 4, 9, 7, 4, 8); // swept wing
    g.fillStyle(0x7fa6bf).fillRect(5, 7, 7, 2); // body
    g.fillStyle(0xb9d9e8).fillRect(2, 6, 3, 3); // head
    g.fillTriangle(12, 7, 15, 5, 15, 9); // tail
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  aerocondor: (g) => {
    g.fillStyle(0x4a6d80).fillTriangle(0, 4, 15, 4, 8, 10); // broad wings
    g.fillStyle(0x2e3f48).fillRect(5, 6, 6, 5); // body
    g.fillStyle(0xd9a0a0).fillRect(2, 4, 3, 3); // bald head
    g.fillStyle(0xf2f8fb).fillRect(3, 7, 2, 1); // neck ruff
    g.fillStyle(0xf2c45c).fillRect(1, 6, 1, 1); // beak
    g.fillStyle(0x2e3f48).fillRect(7, 11, 1, 2); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  cyclomoth: (g) => {
    g.fillStyle(0xf2f8fb).fillTriangle(1, 3, 7, 8, 1, 12).fillTriangle(15, 3, 9, 8, 15, 12); // wings
    g.fillStyle(0x7fa6bf).fillRect(6, 5, 4, 8); // body
    g.fillRect(6, 1, 1, 2).fillRect(9, 1, 1, 2); // antennae
    g.fillStyle(EYE).fillRect(7, 6, 1, 1);
  },
  zephyrhawk: (g) => {
    g.fillStyle(0xb9d9e8).fillRect(4, 6, 7, 5); // body
    g.fillStyle(0x7fa6bf).fillRect(2, 4, 3, 3); // head
    g.fillStyle(0x4a6d80).fillTriangle(6, 6, 11, 1, 11, 6); // wing
    g.fillStyle(0xb9d9e8).fillTriangle(10, 8, 14, 6, 14, 10); // tail
    g.fillStyle(0xf2c45c).fillRect(1, 5, 1, 1); // beak
    g.fillStyle(0xf2c45c).fillRect(6, 11, 1, 2).fillRect(9, 11, 1, 2); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  aerobat: (g) => {
    g.fillStyle(0x4a6d80).fillTriangle(0, 4, 6, 7, 3, 9).fillTriangle(15, 4, 9, 7, 12, 9); // wings
    g.fillStyle(0x2e3f48).fillRect(5, 5, 6, 6); // body
    g.fillTriangle(5, 4, 6, 1, 7, 4).fillTriangle(9, 4, 10, 1, 11, 4); // ears
    g.fillStyle(0xf2e35c).fillRect(6, 7, 1, 1).fillRect(9, 7, 1, 1); // eyes
    g.fillStyle(0xffffff).fillRect(7, 9, 1, 1); // teeth
  },
  stratojay: (g) => {
    g.fillStyle(0x5b8fd0).fillRect(4, 6, 7, 5); // body
    g.fillRect(2, 5, 3, 3); // head
    g.fillStyle(0x7fa6bf).fillTriangle(2, 5, 4, 1, 6, 6); // crest
    g.fillStyle(0x2f5f9a).fillTriangle(5, 6, 10, 4, 9, 9); // wing
    g.fillStyle(0x5b8fd0).fillTriangle(11, 8, 15, 10, 11, 10); // tail
    g.fillStyle(0xf2c45c).fillRect(1, 6, 1, 1); // beak
    g.fillStyle(EYE).fillRect(3, 6, 1, 1);
  },
  zephyralbatross: (g) => {
    g.fillStyle(0xf2f8fb).fillTriangle(0, 5, 15, 4, 8, 8); // long wings
    g.fillStyle(0x4a6d80).fillRect(0, 4, 3, 2).fillRect(13, 4, 3, 2); // dark wingtips
    g.fillStyle(0xf2f8fb).fillRect(5, 7, 6, 4); // body
    g.fillRect(2, 6, 3, 3); // head
    g.fillStyle(0xf2c45c).fillTriangle(1, 7, 2, 6, 2, 8); // beak
    g.fillStyle(0xf2c45c).fillRect(7, 11, 1, 2).fillRect(9, 11, 1, 2); // legs
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
  cyclofalcon: (g) => {
    g.fillStyle(0x7fa6bf).fillRect(4, 6, 7, 5); // body
    g.fillStyle(0x4a6d80).fillRect(2, 4, 3, 3); // head
    g.fillStyle(0x4a6d80).fillTriangle(5, 6, 11, 2, 9, 8); // swirling wing
    g.fillStyle(0xf2f8fb, 0.8).fillRect(12, 2, 2, 1).fillRect(13, 3, 1, 2); // wind swirl
    g.fillStyle(0x7fa6bf).fillTriangle(10, 8, 15, 10, 11, 11); // tail
    g.fillStyle(0xf2c45c).fillRect(1, 5, 1, 1); // beak
    g.fillRect(6, 11, 1, 2).fillRect(8, 11, 1, 2); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  // The Legendaries (2026-12-22): they fill the whole picture.
  volcanoth: (g) => {
    g.fillStyle(0x2e1a1a).fillRect(4, 5, 11, 8); // black rock body
    g.fillRect(0, 5, 6, 6); // head
    g.fillRect(4, 13, 3, 3).fillRect(11, 13, 3, 3); // legs
    g.fillStyle(0x4a2626).fillTriangle(6, 5, 10, 0, 14, 5); // volcano on its back
    g.fillStyle(0xff7a1a).fillRect(9, 0, 3, 2).fillRect(10, 2, 1, 4); // lava spilling
    g.fillRect(6, 9, 8, 1).fillRect(8, 7, 1, 5).fillRect(12, 8, 1, 4); // glowing cracks
    g.fillStyle(0xffd23f).fillRect(10, 0, 1, 1).fillRect(2, 6, 2, 1); // eye and spark
    g.fillStyle(0xe8d8c0).fillTriangle(1, 5, 0, 2, 3, 5).fillTriangle(4, 5, 5, 2, 6, 5); // horns
    g.fillStyle(0xffffff).fillRect(0, 10, 1, 2).fillRect(2, 10, 1, 2).fillRect(4, 10, 1, 1); // teeth
  },
  abyssaur: (g) => {
    g.fillStyle(0x12305c).fillRect(4, 6, 10, 7); // deep blue body
    g.fillRect(0, 4, 6, 7); // head
    g.fillTriangle(12, 9, 16, 3, 16, 14); // tail
    g.fillStyle(0x1f5a94).fillTriangle(5, 6, 8, 0, 10, 6).fillTriangle(9, 6, 11, 2, 13, 6); // back fins
    g.fillTriangle(6, 12, 5, 16, 10, 13); // flipper
    g.fillStyle(0x39e6d0).fillRect(6, 8, 1, 1).fillRect(8, 9, 1, 1).fillRect(10, 8, 1, 1).fillRect(12, 9, 1, 1); // glowing spots
    g.fillRect(2, 1, 1, 3).fillRect(1, 0, 2, 2); // lure
    g.fillStyle(0xf2fffb).fillRect(2, 6, 2, 1); // eye
    g.fillStyle(0xffffff).fillRect(0, 9, 1, 2).fillRect(2, 9, 1, 2).fillRect(4, 9, 1, 2); // teeth
  },
  titanolith: (g) => {
    g.fillStyle(0x6b6459).fillRect(3, 4, 12, 9); // stone body
    g.fillRect(0, 6, 5, 6); // head
    g.fillStyle(0x4d473f).fillRect(3, 13, 4, 3).fillRect(11, 13, 4, 3); // legs
    g.fillRect(5, 6, 1, 4).fillRect(6, 9, 3, 1).fillRect(10, 5, 1, 3).fillRect(11, 7, 3, 1); // cracks
    g.fillStyle(0x8c8577).fillTriangle(4, 4, 6, 0, 9, 4).fillTriangle(8, 4, 11, 1, 14, 4); // crags on its back
    g.fillStyle(0x5a9c4a).fillRect(4, 3, 3, 1).fillRect(9, 3, 5, 1).fillRect(6, 1, 1, 2); // moss
    g.fillStyle(0xffb347).fillRect(1, 8, 2, 1).fillRect(12, 9, 1, 2).fillRect(8, 11, 1, 1); // eye and amber
    g.fillStyle(0xe8e0d0).fillRect(0, 12, 1, 1).fillRect(2, 12, 1, 1).fillRect(4, 12, 1, 1); // teeth
  },
  tempestrix: (g) => {
    g.fillStyle(0x4b4f7a).fillTriangle(5, 8, 13, 0, 16, 8).fillTriangle(6, 9, 12, 16, 16, 9); // storm-cloud wings
    g.fillStyle(0xdfe6f5).fillRect(4, 6, 8, 5); // pale body
    g.fillRect(1, 3, 5, 5); // head
    g.fillTriangle(12, 7, 16, 6, 16, 11); // tail
    g.fillStyle(0x8fa0d8).fillTriangle(3, 3, 6, 0, 6, 3).fillRect(6, 10, 5, 1); // crest and belly
    g.fillStyle(0xffe14d).fillRect(2, 5, 2, 1); // eye
    g.fillRect(11, 3, 1, 2).fillRect(12, 4, 1, 2).fillRect(11, 11, 1, 2).fillRect(12, 12, 1, 2); // lightning in its wings
    g.fillStyle(0xf2994a).fillTriangle(1, 5, 1, 8, -1, 7).fillRect(5, 11, 1, 3).fillRect(8, 11, 1, 3); // beak and talons
  },
  // The Council's hybrids (2026-12-23): two creatures in one.
  bearnacle: (g) => {
    g.fillStyle(0x7a4a2e).fillRect(4, 6, 10, 7); // bear body
    g.fillStyle(0x4a2a18).fillRect(5, 13, 3, 3).fillRect(11, 13, 3, 3); // legs
    g.fillStyle(0xd9533d).fillCircle(10, 6, 5).fillRect(5, 6, 10, 2); // crab shell
    g.fillStyle(0xf2a03c).fillRect(7, 3, 1, 4).fillRect(10, 2, 1, 5).fillRect(13, 4, 1, 3); // ridges, glowing hot
    g.fillStyle(0x7a4a2e).fillRect(1, 4, 6, 6).fillRect(2, 2, 2, 2).fillRect(5, 2, 2, 2); // head and ears
    g.fillStyle(0xd9533d).fillRect(0, 11, 5, 3).fillRect(0, 10, 2, 1).fillRect(3, 10, 2, 1); // claw on a paw
    g.fillStyle(0xffe14d).fillRect(2, 5, 1, 1).fillRect(5, 5, 1, 1); // eyes
    g.fillStyle(EYE).fillRect(1, 7, 2, 1); // nose
    g.fillStyle(0xffffff).fillRect(2, 9, 1, 1).fillRect(4, 9, 1, 1); // teeth
  },
  crocamel: (g) => {
    g.fillStyle(0xa89a7a).fillRect(5, 8, 9, 5); // camel body
    g.fillCircle(7, 7, 2).fillCircle(12, 7, 2); // humps
    g.fillStyle(0x2b6e5f).fillTriangle(5, 6, 7, 3, 9, 6).fillTriangle(10, 6, 12, 3, 14, 6); // croc ridges on them
    g.fillStyle(0xa89a7a).fillRect(4, 4, 2, 6); // neck
    g.fillStyle(0x2b6e5f).fillRect(0, 3, 6, 2).fillRect(1, 6, 4, 1).fillRect(3, 2, 3, 1); // long jaws, open
    g.fillTriangle(13, 9, 16, 7, 16, 12); // tail
    g.fillStyle(0xffffff).fillRect(0, 5, 1, 1).fillRect(2, 5, 1, 1).fillRect(4, 5, 1, 1); // teeth
    g.fillStyle(0x6e5c49).fillRect(5, 13, 2, 3).fillRect(8, 13, 1, 3).fillRect(12, 13, 2, 3); // legs
    g.fillStyle(0xffe14d).fillRect(4, 2, 1, 1); // eye
  },
  coop: (g) => {
    g.fillStyle(0xa33a2a).fillTriangle(6, 6, 9, 0, 11, 6).fillTriangle(9, 6, 14, 0, 14, 6); // dragon wings
    g.fillStyle(0x8f7a63).fillRect(4, 5, 10, 8); // rhino body
    g.fillStyle(0xd9533d).fillRect(5, 5, 2, 6).fillRect(9, 5, 2, 6).fillRect(13, 8, 3, 2).fillRect(15, 6, 1, 2); // red scales and tail
    g.fillStyle(0x8f7a63).fillRect(0, 6, 5, 6); // head
    g.fillStyle(0x5c4a3a).fillRect(4, 13, 3, 3).fillRect(11, 13, 3, 3); // legs
    g.fillStyle(0xf2ead8).fillTriangle(0, 6, 0, 1, 3, 6).fillTriangle(3, 6, 4, 3, 5, 6); // horns
    g.fillStyle(0xffe14d).fillRect(2, 7, 1, 1); // eye
    g.fillStyle(0xff7a1a).fillRect(0, 10, 2, 1).fillRect(6, 12, 6, 1); // fire in its mouth and belly
  },
  jaggededge: (g) => {
    g.fillStyle(0x4f7fa8).fillRect(2, 6, 11, 6).fillRect(0, 7, 2, 4); // shark body
    g.fillTriangle(12, 9, 16, 3, 16, 14); // tail
    g.fillStyle(0x6e5c49).fillTriangle(4, 6, 5, 2, 7, 6).fillTriangle(6, 6, 8, 0, 10, 6).fillTriangle(9, 6, 11, 2, 13, 6); // jagged stone back
    g.fillStyle(0xf2ead8).fillTriangle(0, 7, 0, 1, 3, 7); // rhino horn
    g.fillStyle(0xe8f2f8).fillRect(1, 10, 10, 2); // belly
    g.fillStyle(0x6e5c49).fillRect(3, 12, 3, 4).fillRect(9, 12, 3, 4); // rhino legs, sadly
    g.fillStyle(0xff3b3b).fillRect(3, 7, 1, 1); // eye
    g.fillStyle(0xffffff).fillTriangle(0, 10, 1, 12, 2, 10).fillTriangle(2, 10, 3, 12, 4, 10).fillTriangle(4, 10, 5, 12, 6, 10); // teeth
  },
  tigron: (g) => {
    g.fillStyle(0xa33a2a).fillTriangle(6, 7, 11, 0, 14, 7).fillTriangle(8, 7, 14, 2, 15, 7); // dragon wings
    g.fillStyle(0x3f6fd9).fillRect(2, 6, 11, 6).fillRect(0, 6, 3, 5); // shark body
    g.fillTriangle(12, 9, 16, 4, 16, 14); // tail
    g.fillStyle(0xff7a1a).fillRect(5, 6, 1, 4).fillRect(8, 6, 1, 4).fillRect(11, 6, 1, 4); // burning stripes
    g.fillTriangle(15, 4, 16, 1, 16, 5); // flame on the tail
    g.fillStyle(0xf2c45c).fillRect(3, 11, 8, 2); // belly
    g.fillStyle(0xa33a2a).fillRect(4, 13, 2, 3).fillRect(9, 13, 2, 3); // claws
    g.fillStyle(0xf2e35c).fillTriangle(1, 6, 2, 3, 3, 6).fillTriangle(3, 6, 5, 3, 5, 6); // horns
    g.fillStyle(0xffffff).fillRect(2, 7, 1, 1).fillRect(0, 10, 1, 2).fillRect(2, 10, 1, 2); // eye and teeth
  },
  stingwolf: (g) => {
    g.fillStyle(0x6b5a4a).fillRect(4, 6, 9, 6); // wolf body, shaggy
    g.fillTriangle(5, 6, 7, 3, 9, 6).fillTriangle(8, 6, 10, 3, 12, 6);
    g.fillRect(0, 5, 5, 5).fillTriangle(1, 5, 2, 2, 3, 5).fillTriangle(3, 5, 4, 2, 5, 5); // head and ears
    g.fillStyle(0x4a1f1a).fillRect(12, 5, 2, 4).fillRect(12, 2, 2, 3).fillRect(9, 0, 4, 2); // scorpion tail, over its back
    g.fillStyle(0xff7a1a).fillTriangle(6, 0, 9, 0, 9, 3).fillRect(6, 8, 1, 3).fillRect(9, 8, 1, 3); // burning sting and cracks
    g.fillStyle(0x4a1f1a).fillRect(0, 11, 4, 2).fillRect(0, 10, 1, 1).fillRect(0, 13, 1, 1); // pincer
    g.fillStyle(0x4f4237).fillRect(5, 12, 2, 4).fillRect(10, 12, 2, 4); // legs
    g.fillStyle(0xf2ead8).fillTriangle(0, 10, 1, 13, 2, 10); // tusk
    g.fillStyle(0xffe14d).fillRect(2, 6, 1, 1); // eye
  },
  'little-grey': (g) => {
    g.fillStyle(0xbcc6c2).fillEllipse(7, 5, 12, 9).fillRect(5, 8, 4, 2); // an enormous head
    g.fillStyle(0xa3aeab).fillRect(5, 10, 4, 4).fillRect(5, 14, 1, 2).fillRect(8, 14, 1, 2).fillRect(9, 10, 1, 4); // hardly any body
    g.fillRect(2, 10, 3, 1).fillRect(1, 9, 1, 1);
    g.fillStyle(0xffd060).fillCircle(1, 8, 1.4); // the finger
    g.fillStyle(0x101418).fillEllipse(4, 6, 4, 4).fillEllipse(9, 6, 3, 4); // eyes
    g.fillStyle(0xffffff).fillRect(3, 5, 1, 1).fillRect(8, 5, 1, 1);
  },
};

/** A simple round creature in its type's colour. */
function drawGeneric(g: Phaser.GameObjects.Graphics, type: ElementType): void {
  g.fillStyle(TYPE_COLORS[type]).fillCircle(8, 9, 6);
  g.fillStyle(0xffffff, 0.35).fillCircle(6, 7, 2);
  g.fillStyle(EYE).fillRect(4, 8, 1, 1).fillRect(7, 8, 1, 1);
}

/** The species that have their own drawing (the rest get the type's blob). */
export const DRAWN_SPECIES: readonly string[] = Object.keys(DRAWINGS);

/** Creates a placeholder texture for every creature in creatures.ts. */
export function createCreatureTextures(scene: Phaser.Scene): void {
  for (const species of [...CREATURES, ...LEGENDARIES, ...HYBRIDS, ...FINALISTS]) {
    const g = scene.add.graphics();
    const draw = DRAWINGS[species.id];
    if (draw) draw(g);
    else drawGeneric(g, species.type);
    g.generateTexture(creatureTextureKey(species.id), CREATURE_TEXTURE_SIZE, CREATURE_TEXTURE_SIZE);
    g.destroy();
  }
}
