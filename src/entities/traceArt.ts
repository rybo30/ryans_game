import * as Phaser from 'phaser';
import { GAME_FONT } from '../config/font';
import type { Trace, TraceKind } from '../npc/traces';

type Pen = Phaser.GameObjects.Graphics;

/** Small, simple shapes round (0, 0), the middle of a tile, 16 pixels wide or so. */
const DRAW: Record<Exclude<TraceKind, 'scrawl'>, (g: Pen) => void> = {
  flowers: (g) => {
    for (const [x, y, colour] of [[-4, -1, 0xff7aa8], [0, -3, 0xffe066], [4, -1, 0xffffff], [-2, 1, 0xc58bff], [2, 1, 0xff5c5c]] as const) {
      g.fillStyle(0x2f7d32).fillRect(x, y, 1, 6);
      g.fillStyle(colour).fillCircle(x + 0.5, y, 2);
    }
    g.fillStyle(0xffffff).fillRect(-3, 5, 6, 3);
  },
  placard: (g) => {
    for (const x of [-5, 3]) {
      g.fillStyle(0x8a5a2b).fillRect(x + 2, -2, 1, 10);
      g.fillStyle(0xffffff).fillRect(x - 2, -8, 9, 7);
      g.fillStyle(0xc62828).fillRect(x - 1, -6, 7, 1).fillRect(x - 1, -4, 5, 1);
    }
  },
  boycott: (g) => {
    g.fillStyle(0x8a5a2b).fillRect(0, 0, 1, 8);
    g.fillStyle(0xffffff).fillRect(-6, -8, 13, 9);
    g.lineStyle(2, 0xc62828).lineBetween(-4, -6, 5, -1).lineBetween(5, -6, -4, -1);
  },
  planks: (g) => {
    g.fillStyle(0xb07a3f).fillRect(-8, 3, 16, 3).fillRect(-7, -1, 15, 3);
    g.fillStyle(0x8a5a2b).fillRect(-6, -4, 12, 2);
    g.fillStyle(0xd0d0d0).fillRect(-6, 0, 1, 1).fillRect(5, 0, 1, 1).fillRect(-5, 4, 1, 1);
  },
  trousers: (g) => {
    g.fillStyle(0x1b1b1f).fillRect(-3, -5, 6, 9);
    g.fillTriangle(-3, 4, -1, 7, 0, 4).fillTriangle(0, 4, 2, 7, 3, 4);
    g.fillStyle(0x3a2417).fillRect(4, 4, 5, 3);
  },
  bowl: (g) => {
    g.fillStyle(0x9a8a6a).fillRect(-8, 6, 4, 1).fillRect(-10, 3, 4, 1);
    g.fillStyle(0xd64545).fillRect(-4, 1, 10, 4);
    g.fillStyle(0x7a4a22).fillRect(-3, 0, 8, 2);
  },
  glass: (g) => {
    g.fillStyle(0xbfe6ff);
    g.fillTriangle(-6, 4, -3, -2, -1, 4).fillTriangle(1, 5, 3, 1, 6, 5).fillTriangle(-2, 7, 0, 4, 2, 7).fillTriangle(5, -1, 7, -4, 8, 0);
  },
  boxes: (g) => {
    for (const [x, y, w] of [[-8, 0, 8], [1, 1, 7], [-5, -6, 7]] as const) {
      g.fillStyle(0xc49a5c).fillRect(x, y, w, 6);
      g.fillStyle(0xe8d9b0).fillRect(x + Math.floor(w / 2) - 1, y, 2, 6);
    }
  },
  bunting: (g) => {
    g.lineStyle(1, 0xffffff).lineBetween(-9, -7, 9, -7);
    [0xff5c5c, 0xffe066, 0x5fc8ff, 0x7be07b, 0xff7aa8].forEach((colour, i) => g.fillStyle(colour).fillTriangle(-9 + i * 4, -7, -6 + i * 4, -7, -7.5 + i * 4, -3));
    g.fillStyle(0xff5c5c).fillCircle(-6, 2, 3).fillStyle(0x5fc8ff).fillCircle(6, 1, 3);
    g.fillStyle(0xffffff).fillRect(-6, 5, 1, 4).fillRect(6, 4, 1, 5);
  },
  'bird-book': (g) => {
    g.fillStyle(0x2e5fa3).fillRect(-6, -3, 12, 8);
    g.fillStyle(0xffffff).fillRect(-5, -2, 5, 6).fillRect(1, -2, 4, 6);
    g.fillStyle(0xe0c060).fillRect(2, 1, 6, 4);
  },
};

/** Something left in the street, lying flat (people walk over it). */
export function drawTrace(scene: Phaser.Scene, trace: Trace, x: number, y: number): Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible {
  if (trace.kind === 'scrawl') {
    return scene.add
      .text(x, y, trace.paint ?? '', { fontFamily: GAME_FONT, fontSize: '7px', fontStyle: 'bold', color: '#e23b3b', align: 'center', wordWrap: { width: 52 } })
      .setResolution(4)
      .setOrigin(0.5)
      .setAngle(-6)
      .setDepth(1);
  }
  const g = scene.add.graphics({ x, y }).setDepth(1);
  DRAW[trace.kind](g);
  return g;
}
