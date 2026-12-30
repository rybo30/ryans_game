import * as Phaser from 'phaser';
import { creatureTextureKey } from '../entities/creatureArt';
import { createHybridGlow } from '../entities/hybridGlow';
import type { NpcSprite } from '../entities/NpcSprite';
import { SpeechBubble } from '../entities/SpeechBubble';
import { HYBRIDS } from '../creatures/creatures';
import type { StoryCharacter } from '../story/chapter4Lines';
import { isRanchOpen, isUnmasked, machinesRun, ranchState } from '../story/ranch';
import { CHANT, FOUND_OUT, MASTER, RANCH_CROWD, RANCH_GUESTS, RING, TABLES, type RanchGuest } from '../story/ranchLines';
import type { StoryState } from '../story/storyState';
import { directionToward } from '../world/direction';
import { HALL_MIDDLE, isInHall, isInRanch, MUSEUM_AT, MUSEUM_PARKING, onRanch, RANCH_GAPS, RANCH_TANKS } from '../world/ranchMap';
import { TILE_SIZE } from '../world/tiles';

type Cell = { x: number; y: number };

const RANCH_LAB_DOOR = RANCH_GAPS[RANCH_GAPS.length - 1];
const GUEST_TALKS_MS = 5200;
/** How near a guest has to be to be overheard, and how near the hall for the chanting to be. */
const OVERHEARD_TILES = 6;
const CHANT_HEARD_TILES = 11;
const CHANT_MS = 4200;
const ANSWER_AFTER_MS = 1300;
const FADE_MS = 2600;

export interface RanchHooks {
  story: () => StoryState;
  playerTile: () => Cell;
  /** Where the juice van stands by the juice bar. */
  vanTile: () => Cell | null;
  person: (character: StoryCharacter, home: Cell) => NpcSprite;
  /** Whether nobody is in the middle of saying something, or fighting. */
  isQuiet: () => boolean;
  /** The unfinished hybrids are fading, before the player's eyes. */
  onFading: () => void;
}

/**
 * What the secret ranch looks like (story/ranch.ts): the museum it hides
 * behind, the juice van that goes there, the guests in their cloaks and
 * masks, the chanting in the great hall by candlelight, and the lab's
 * tanks with the unfinished hybrids in them. Only the look: the fights and
 * the talking are the world scene's.
 */
export class RanchStage {
  private readonly vans: Phaser.GameObjects.Graphics[] = [];
  private scenery: Phaser.GameObjects.GameObject[] = [];
  private living: Phaser.GameObjects.GameObject[] = [];
  private guests: NpcSprite[] = [];
  /** The Master and the ring round them. */
  private ring: NpcSprite[] = [];
  private chantedAt = 0;
  private chants = 0;
  private lastSpoke: NpcSprite | null = null;
  private spokeAt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: RanchHooks,
  ) {
    this.drawMuseum();
  }

  /** Puts out whatever should be there now, and clears away what shouldn't. Safe to call at any time. */
  refresh(): void {
    const story = this.hooks.story();
    const state = ranchState(story);
    if (isRanchOpen(story) && this.vans.length === 0) {
      for (const tile of [this.hooks.vanTile(), MUSEUM_PARKING]) if (tile) this.vans.push(this.drawVan(tile));
    } else if (!isRanchOpen(story)) {
      for (const van of this.vans) van.destroy();
      this.vans.length = 0;
    }
    if (state === 'raid' && this.guests.length === 0) {
      const put = (g: RanchGuest) => this.hooks.person(g, onRanch(...g.at));
      this.guests = [...RANCH_GUESTS, ...RANCH_CROWD].map(put);
      this.ring = [MASTER, ...RING].map(put);
      // (Each little group faces inwards: it's nobody else's business.)
      for (const guest of this.guests) {
        const friend = this.guests.find((g) => g !== guest && Math.abs(g.tile.x - guest.tile.x) + Math.abs(g.tile.y - guest.tile.y) <= 2);
        if (friend) guest.face(directionToward(guest, friend));
      }
      for (const mask of this.ring.slice(1)) mask.face(directionToward(mask, this.ring[0]));
    }
    if (state !== 'raid') {
      for (const guest of [...this.guests, ...this.ring]) guest.destroy();
      this.guests = [];
      this.ring = [];
    }
    if (state === 'raid' || state === 'open') {
      if (this.scenery.length === 0) this.drawScenery();
    } else this.clearScenery();
    if (state === 'raid' && machinesRun(story) && this.living.length === 0) this.drawUnfinished();
    // (Once the machines stop, they last until the player comes into the lab to see it: see update.)
    if (state !== 'raid') this.clearLiving();
  }

  /** The chanting stops, and every mask in the hall turns to look at whoever has just walked in. */
  stare(at: { x: number; y: number }): void {
    for (const mask of [...this.ring, ...this.guests.filter((g) => isInHall(g.tile))]) mask.face(directionToward(mask, at));
  }

  /** The Master calls and the ring answers, or, once they've found the player out, they mutter. True if anybody spoke. */
  private chant(here: Cell): boolean {
    const [master, ...ring] = this.ring;
    if (!master || Math.hypot(here.x - HALL_MIDDLE.x, here.y - HALL_MIDDLE.y) > CHANT_HEARD_TILES) return false;
    if (this.scene.time.now - this.chantedAt < CHANT_MS) return true;
    this.chantedAt = this.scene.time.now;
    const some = Phaser.Utils.Array.Shuffle([...ring]);
    if (isUnmasked(this.hooks.story())) {
      new SpeechBubble(this.scene, some[0], Phaser.Utils.Array.GetRandom([...FOUND_OUT]), CHANT_MS - 600);
      return true;
    }
    const [call, answer] = CHANT[this.chants++ % CHANT.length];
    new SpeechBubble(this.scene, master, call, CHANT_MS - 1000);
    this.scene.time.delayedCall(ANSWER_AFTER_MS, () => {
      if (!this.hooks.isQuiet()) return;
      for (const mask of some.slice(0, 3)) if (mask.active) new SpeechBubble(this.scene, mask, answer, CHANT_MS - ANSWER_AFTER_MS - 900);
    });
    return true;
  }

  /** The machines stop: the hybrids' glow flickers, and they fade. */
  private fade(): void {
    const going = this.living;
    this.living = [];
    for (const [i, drawn] of going.entries()) {
      this.scene.tweens.killTweensOf(drawn);
      this.scene.tweens.chain({
        targets: drawn,
        tweens: [
          { alpha: 0.25, duration: 170, yoyo: true, repeat: 5 },
          { alpha: 0, duration: FADE_MS / 2, ease: 'Sine.in' },
        ],
        delay: i * 60,
        onComplete: () => drawn.destroy(),
      });
    }
  }

  /** The hybrids fade as the player walks into the lab, the great hall chants, and the guests chat as they go by. They think anyone in here must be staff. */
  update(): void {
    if (this.guests.length === 0) return;
    const here = this.hooks.playerTile();
    if (this.living.length > 0 && isInRanch(here) && here.y < RANCH_LAB_DOOR.y && this.hooks.isQuiet() && !machinesRun(this.hooks.story())) {
      this.fade();
      this.hooks.onFading();
    }
    if (!isInRanch(here) || !this.hooks.isQuiet() || this.chant(here) || this.scene.time.now - this.spokeAt < GUEST_TALKS_MS) return;
    // (Somebody different each time, if there's anybody else to hear.)
    const near = this.guests.filter(({ tile }) => Math.max(Math.abs(tile.x - here.x), Math.abs(tile.y - here.y)) <= OVERHEARD_TILES);
    const guest = Phaser.Utils.Array.GetRandom(near.length > 1 ? near.filter((g) => g !== this.lastSpoke) : near);
    if (!guest) return;
    this.lastSpoke = guest;
    this.spokeAt = this.scene.time.now;
    new SpeechBubble(this.scene, guest, Phaser.Utils.Array.GetRandom([...[...RANCH_GUESTS, ...RANCH_CROWD].find((g) => g.id === guest.definition.id)!.says]), GUEST_TALKS_MS - 1200);
  }

  private clearScenery(): void {
    for (const drawn of this.scenery) {
      this.scene.tweens.killTweensOf(drawn);
      drawn.destroy();
    }
    this.scenery = [];
    this.clearLiving();
  }

  private clearLiving(): void {
    for (const drawn of this.living) {
      this.scene.tweens.killTweensOf(drawn);
      drawn.destroy();
    }
    this.living = [];
  }

  /** A shed nobody would look at twice, in a clearing nobody would look for. */
  private drawMuseum(): void {
    const [x, y] = [MUSEUM_AT.x * TILE_SIZE, MUSEUM_AT.y * TILE_SIZE];
    const g = this.scene.add.graphics({ x, y }).setDepth(y + 2 * TILE_SIZE - 1);
    g.fillStyle(0x3a4a2f).fillRect(-2, -4, 68, 40); // overgrown behind
    g.fillStyle(0x6d6a55).fillRect(0, 0, 64, 14).fillStyle(0x5a5746).fillRect(0, 12, 64, 2); // sagging roof
    g.fillStyle(0x7d8f5a).fillRect(6, 2, 9, 4).fillRect(42, 6, 12, 4); // moss
    g.fillStyle(0x8d8468).fillRect(2, 14, 60, 18).fillStyle(0x776f57).fillRect(2, 22, 60, 1); // walls
    g.fillStyle(0x4a3a28).fillRect(24, 18, 9, 14).fillStyle(0xb0a070).fillRect(31, 25, 1, 2); // door
    g.fillStyle(0x2b3640).fillRect(8, 19, 9, 7).fillStyle(0x8a6a42).fillRect(6, 20, 13, 2).fillRect(6, 24, 13, 2); // boarded window
    g.fillStyle(0xe8e0c8).fillRect(39, 17, 19, 9).fillStyle(0x4a3a28).fillRect(41, 19, 15, 1).fillRect(41, 21, 11, 1).fillRect(41, 23, 13, 1); // the sign
    g.fillStyle(0x5f7a3a).fillRect(0, 29, 7, 4).fillRect(52, 28, 11, 5); // weeds
  }

  /** Granny Poppy's: white, with a pink stripe and an orange on the side. */
  private drawVan(tile: Cell): Phaser.GameObjects.Graphics {
    const [x, y] = [tile.x * TILE_SIZE - 6, tile.y * TILE_SIZE];
    const g = this.scene.add.graphics({ x, y }).setDepth(y + 14);
    g.fillStyle(0xf4f4f4).fillRect(1, 1, 19, 11).fillRect(20, 5, 8, 7);
    g.fillStyle(0xe58fb0).fillRect(1, 8, 27, 2);
    g.fillStyle(0x9fd3ea).fillRect(20, 3, 5, 4);
    g.fillStyle(0xf2994a).fillCircle(10, 5, 2.8).fillStyle(0x4f8a2a).fillRect(10, 1, 2, 2);
    g.fillStyle(0x222222).fillCircle(7, 12, 2.5).fillCircle(22, 12, 2.5);
    return g;
  }

  /** The guests' long cars in the first yard, and the glass of the tanks. */
  private drawScenery(): void {
    for (const [tx, ty, colour] of [[3, 58, 0x1c1c22], [9, 58, 0x6b2f5a], [23, 58, 0xf4f4f4], [28, 59, 0x1c1c22], [23, 60, 0x9e1b1b], [3, 60, 0xd4af37]] as const) {
      const at = onRanch(tx, ty);
      const g = this.scene.add.graphics({ x: at.x * TILE_SIZE, y: at.y * TILE_SIZE }).setDepth(0.6);
      g.fillStyle(colour).fillRoundedRect(0, 3, 52, 9, 3).fillRoundedRect(9, -1, 32, 7, 2);
      g.fillStyle(0x9fd3ea).fillRect(12, 0, 7, 4).fillRect(21, 0, 7, 4).fillRect(30, 0, 8, 4);
      g.fillStyle(0x222222).fillCircle(10, 12, 3).fillCircle(42, 12, 3).fillStyle(0xd4af37).fillRect(50, 6, 2, 2);
      this.scenery.push(g);
    }
    this.drawHall();
    for (const [tx, ty] of TABLES) {
      const at = onRanch(tx, ty);
      const g = this.scene.add.graphics({ x: at.x * TILE_SIZE - 8, y: at.y * TILE_SIZE }).setDepth(at.y * TILE_SIZE + 10);
      g.fillStyle(0x000000, 0.2).fillRect(1, 11, 32, 3).fillStyle(0xf4f4f4).fillRect(0, 2, 32, 9).fillStyle(0xd8d8e0).fillRect(0, 8, 32, 3);
      g.fillStyle(0xd9953d).fillRect(4, 1, 6, 4).fillStyle(0xb03a5b).fillCircle(15, 4, 2.5).fillStyle(0x7fae7a).fillRect(20, 3, 5, 2);
      g.fillStyle(0xd4af37).fillRect(12, -2, 1, 5).fillRect(27, -2, 1, 5).fillStyle(0xffd060).fillRect(12, -4, 1, 2).fillRect(27, -4, 1, 2);
      this.scenery.push(g);
    }
    for (const tank of RANCH_TANKS) {
      const [x, y] = [tank.x * TILE_SIZE, tank.y * TILE_SIZE];
      // The base and the water behind the creature, and the glass in front of it.
      const back = this.scene.add.graphics({ x, y }).setDepth(y + 2 * TILE_SIZE - 3);
      back.fillStyle(0x1f2a30).fillRect(-6, -8, 28, 42).fillStyle(0x2f8f8a, 0.75).fillRect(-4, -4, 24, 32);
      const glass = this.scene.add.graphics({ x, y }).setDepth(y + 2 * TILE_SIZE - 1);
      glass.fillStyle(0xffffff, 0.22).fillRect(-2, -3, 3, 29).fillRect(3, -3, 1, 29);
      glass.fillStyle(0x7a8a92).fillRect(-6, -8, 28, 4).fillRect(-6, 28, 28, 6).fillStyle(0xc77a3a).fillRect(-6, 30, 28, 1);
      this.scenery.push(back, glass);
    }
  }

  /** The great hall by candlelight: dark, but for the ring of candles on the carpet and the light they throw. */
  private drawHall(): void {
    const corner = onRanch(1, 14);
    const dark = this.scene.add.graphics().setDepth(0.6);
    dark.fillStyle(0x0a0614, 0.5).fillRect(corner.x * TILE_SIZE, corner.y * TILE_SIZE, 33 * TILE_SIZE, 12 * TILE_SIZE);
    const [mx, my] = [(HALL_MIDDLE.x + 0.5) * TILE_SIZE, (HALL_MIDDLE.y + 0.5) * TILE_SIZE];
    dark.lineStyle(1, 0xd4af37, 0.9).strokeEllipse(mx, my, 9 * TILE_SIZE, 6 * TILE_SIZE).strokeEllipse(mx, my, 8 * TILE_SIZE, 5.2 * TILE_SIZE);
    this.scenery.push(dark);
    const glow = this.scene.add.graphics().setDepth(0.7);
    for (let i = 0; i < 14; i++) {
      const angle = ((i + 0.5) * Math.PI) / 7;
      const [x, y] = [mx + Math.cos(angle) * 4.5 * TILE_SIZE, my + Math.sin(angle) * 3 * TILE_SIZE];
      glow.fillStyle(0xffc860, 0.16).fillCircle(x, y - 5, 17).fillStyle(0xffd890, 0.2).fillCircle(x, y - 5, 9);
      const candle = this.scene.add.graphics({ x, y }).setDepth(y);
      candle.fillStyle(0xf4efe0).fillRect(-1, -4, 2, 5).fillStyle(0xffb030).fillRect(-1, -7, 2, 3).fillStyle(0xfff2c0).fillRect(-0.5, -6, 1, 1);
      this.scenery.push(candle);
    }
    this.scenery.push(glow);
    this.scene.tweens.add({ targets: glow, alpha: 0.7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** The hybrids: faint, trembling, and not finished. Their glow gutters in the draught from the window. */
  private drawUnfinished(): void {
    HYBRIDS.forEach(({ id }, i) => {
      const tank = RANCH_TANKS[i];
      if (!tank) return;
      const [x, y, depth] = [(tank.x + 0.5) * TILE_SIZE, tank.y * TILE_SIZE + 12, tank.y * TILE_SIZE + 2 * TILE_SIZE - 2];
      const glow = createHybridGlow(this.scene, x, y, 18, id).setDepth(depth);
      const image = this.scene.add.image(x, y, creatureTextureKey(id)).setDepth(depth).setAlpha(0.6);
      this.scene.tweens.add({ targets: image, y: y - 2, duration: 1500 + i * 130, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.scene.tweens.add({ targets: glow, alpha: 0.1, duration: 90, yoyo: true, repeat: -1, repeatDelay: 1700 + i * 310, hold: 160 });
      this.living.push(glow, image);
    });
  }
}
