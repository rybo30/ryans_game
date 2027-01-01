import * as Phaser from 'phaser';
import { characterTextureKey, ensureCharacterTextures } from '../entities/character';
import { drawRings } from '../entities/rings';
import { SpeechBubble } from '../entities/SpeechBubble';
import { allFreed, isIslandOpen, isSold } from '../story/island';
import { AFTER_SALE, BIDDING } from '../story/islandLines';
import { isDone, type StoryState } from '../story/storyState';
import type { CharacterAppearance } from '../world/appearance';
import { AUCTION_BLOCK, COUNCIL_SEATS_KEPT, isInPavilion, ISLAND_RINGS, onIsland, SEATS } from '../world/islandMap';
import { TILE_SIZE } from '../world/tiles';

type Cell = { x: number; y: number };

const CALL_MS = 4600;
const BID_AFTER_MS = 1700;
/** The audience in their best, seen from behind: a few looks, shared out. */
const FINERY: readonly CharacterAppearance[] = [
  { skin: 0xf6d5b8, hair: 0xdddddd, shirt: 0x1c1c22, legs: 0x1c1c22, hat: 'top-hat' },
  { skin: 0xf1c27d, hair: 0xe0c068, shirt: 0xb03a5b, legs: 0x1c1c22, hairStyle: 'long' },
  { skin: 0xe0ac69, hair: 0x9a9a9a, shirt: 0x23233a, legs: 0x1c1c22 },
  { skin: 0xf6d5b8, hair: 0xc0a0d0, shirt: 0x3f8f86, legs: 0x1c1c22, hairStyle: 'long' },
  { skin: 0x8d5524, hair: 0x1c1a19, shirt: 0x6b2f5a, legs: 0x1c1c22 },
  { skin: 0xd19a66, hair: 0xf2f2f2, shirt: 0x8a1f2f, legs: 0x1c1c22, hat: 'top-hat' },
  { skin: 0xf1c27d, hair: 0x1c1a19, shirt: 0xd4af37, legs: 0x1c1c22, hairStyle: 'long' },
  { skin: 0xf6d5b8, hair: 0x3a2618, shirt: 0x2f4a8a, legs: 0x1c1c22 },
  { skin: 0xe0ac69, hair: 0xa8432a, shirt: 0xf4efe0, legs: 0x1c1c22, hairStyle: 'long' },
  { skin: 0xf6d5b8, hair: 0xeeeeee, shirt: 0x2f5d3a, legs: 0x1c1c22 },
];

export interface AuctionHooks {
  story: () => StoryState;
  playerTile: () => Cell;
  /** Whoever is selling, if they're there. */
  auctioneer: () => Phaser.GameObjects.Components.Transform | null;
  /** Whether nobody is in the middle of saying something, or fighting. */
  isQuiet: () => boolean;
}

/**
 * What the auction on the island looks like (story/island.ts): the stage and
 * its lights, the block, and five rows of buyers who never look round. Only
 * the look and the bidding: the rescue is the world scene's.
 */
export class AuctionStage {
  private drawn: Phaser.GameObjects.GameObject[] = [];
  private audience: Phaser.GameObjects.Image[] = [];
  private calledAt = 0;
  private calls = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: AuctionHooks,
  ) {}

  /** Puts the audience in their seats while the player can sail to the island, and clears them away after. Safe to call at any time. */
  refresh(): void {
    const open = isIslandOpen(this.hooks.story());
    if (open && this.drawn.length === 0) this.draw();
    if (open || this.drawn.length === 0) return;
    for (const thing of [...this.drawn, ...this.audience]) {
      this.scene.tweens.killTweensOf(thing);
      thing.destroy();
    }
    this.drawn = [];
    this.audience = [];
  }

  /** The bidding, for as long as there's somebody on the block and the player is there to hear it. Afterwards, they grumble. */
  update(): void {
    const story = this.hooks.story();
    if (this.audience.length === 0 || !isInPavilion(this.hooks.playerTile()) || !this.hooks.isQuiet()) return;
    if (this.scene.time.now - this.calledAt < CALL_MS) return;
    this.calledAt = this.scene.time.now;
    const here = this.hooks.playerTile();
    const near = [...this.audience].sort((a, b) => Math.hypot(a.x / TILE_SIZE - here.x, a.y / TILE_SIZE - here.y) - Math.hypot(b.x / TILE_SIZE - here.x, b.y / TILE_SIZE - here.y)).slice(0, 14);
    const bidder = Phaser.Utils.Array.GetRandom(near);
    const over = isSold(story) || allFreed(story) || isDone(story, 'ch8-freed-block');
    const auctioneer = this.hooks.auctioneer();
    if (over || !auctioneer) {
      new SpeechBubble(this.scene, bidder, Phaser.Utils.Array.GetRandom([...AFTER_SALE]), CALL_MS - 900);
      return;
    }
    SpeechBubble.clearAll(this.scene);
    const [call, bid] = BIDDING[this.calls++ % BIDDING.length];
    new SpeechBubble(this.scene, auctioneer, call, CALL_MS - 700);
    this.scene.time.delayedCall(BID_AFTER_MS, () => {
      if (!bidder.active || !this.hooks.isQuiet()) return;
      this.raisePaddle(bidder);
      new SpeechBubble(this.scene, bidder, bid, CALL_MS - BID_AFTER_MS - 500);
    });
  }

  private raisePaddle(bidder: Phaser.GameObjects.Image): void {
    const paddle = this.scene.add.graphics({ x: bidder.x + 5, y: bidder.y - 2 }).setDepth(bidder.depth + 1);
    paddle.fillStyle(0x8a5a2b).fillRect(-0.5, -4, 1, 6).fillStyle(0xf4efe0).fillCircle(0, -7, 3.5).fillStyle(0x9e1b1b).fillRect(-1, -8.5, 2, 3);
    this.scene.tweens.add({ targets: paddle, y: bidder.y - 7, duration: 160, yoyo: true, hold: 1300, onComplete: () => paddle.destroy() });
  }

  private draw(): void {
    const px = (tile: Cell) => ({ x: tile.x * TILE_SIZE, y: tile.y * TILE_SIZE });
    // The house lights are down, and the stage's are up.
    const dark = this.scene.add.graphics().setDepth(0.6);
    const hall = px(onIsland(13, -2));
    dark.fillStyle(0x0a0614, 0.42).fillRect(hall.x, hall.y, 20 * TILE_SIZE, 14 * TILE_SIZE);
    const pen = px(onIsland(13, -7));
    dark.fillRect(pen.x, pen.y, 5 * TILE_SIZE, 5 * TILE_SIZE);
    // Curtains down both sides of the stage, and the stage's edge.
    const stage = px(onIsland(19, -7));
    dark.fillStyle(0x7a1420).fillRect(stage.x, stage.y - 6, 14 * TILE_SIZE, 9);
    for (let i = 0; i < 28; i++) dark.fillStyle(i % 2 ? 0x8f1a28 : 0x661019).fillRect(stage.x + i * 8, stage.y - 6, 8, 8 + (i % 2));
    dark.fillStyle(0xd4af37).fillRect(stage.x, stage.y + 3, 14 * TILE_SIZE, 1).fillRect(stage.x, stage.y + 5 * TILE_SIZE - 1, 14 * TILE_SIZE, 2);
    const block = { x: (AUCTION_BLOCK.x + 0.5) * TILE_SIZE, y: (AUCTION_BLOCK.y + 1) * TILE_SIZE };
    const light = this.scene.add.graphics().setDepth(0.7);
    light.fillStyle(0xfff2c0, 0.22).fillEllipse(block.x, block.y, 62, 34).fillStyle(0xfff2c0, 0.25).fillEllipse(block.x, block.y, 40, 22);
    this.scene.tweens.add({ targets: light, alpha: 0.8, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // The block: two steps up, with a number on the front.
    const g = this.scene.add.graphics({ x: block.x, y: block.y }).setDepth(0.8);
    g.fillStyle(0x4a3018).fillRect(-13, -4, 26, 9).fillStyle(0x6b4726).fillRect(-13, -7, 26, 5).fillStyle(0x8a6236).fillRect(-10, -9, 20, 4);
    g.fillStyle(0xf4efe0).fillRect(-4, -1, 8, 5).fillStyle(0x1c1c22).fillRect(-2, 0, 1, 3).fillRect(0, 0, 3, 3).fillStyle(0xf4efe0).fillRect(1, 1, 1, 1);
    this.drawn.push(dark, light, g, drawRings(this.scene, ISLAND_RINGS, [1.3, 2.4, 3.5]));
    const kept = new Set(COUNCIL_SEATS_KEPT.map((c) => `${c.x},${c.y}`));
    SEATS.forEach((seat, i) => {
      const at = px(seat);
      const chair = this.scene.add.graphics({ x: at.x, y: at.y }).setDepth(at.y + TILE_SIZE + 0.5);
      const isKept = kept.has(`${seat.x},${seat.y}`);
      // (Over the desk underneath, which is only there so nobody can walk through a seat.)
      const floor = this.scene.add.graphics({ x: at.x, y: at.y }).setDepth(0.65);
      floor.fillStyle(0x2a2030).fillRect(0, 0, TILE_SIZE, TILE_SIZE).fillStyle(0x5a1420).fillRect(1, 5, 14, 8);
      chair.fillStyle(0xd4af37).fillRect(1, 9, 14, 1).fillStyle(isKept ? 0x8f1a28 : 0x7a1420).fillRect(1, 10, 14, 6).fillStyle(0x4a0c14).fillRect(1, 15, 14, 1);
      if (isKept) chair.fillStyle(0xd4af37).fillRect(4, 11, 8, 4).fillStyle(0x1c1c22).fillRect(5, 12, 6, 1);
      this.drawn.push(floor, chair);
      if (isKept) return;
      const look = (i * 7 + Math.floor(i / 14) * 3) % FINERY.length;
      ensureCharacterTextures(this.scene, `auction-guest-${look}`, FINERY[look]);
      this.audience.push(this.scene.add.image(at.x + TILE_SIZE / 2, at.y + 6, characterTextureKey(`auction-guest-${look}`, 'up')).setDepth(at.y + TILE_SIZE));
    });
  }
}
