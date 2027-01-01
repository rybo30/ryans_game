import * as Phaser from 'phaser';
import { characterTextureKey, ensureCharacterTextures, redrawCharacterTextures } from '../entities/character';
import { drawRings } from '../entities/rings';
import { areShipsThere, unmasked, whoComesOut } from '../story/grays';
import type { StoryState } from '../story/storyState';
import type { WorldState } from '../simulation/world';
import type { CharacterAppearance } from '../world/appearance';
import { TILE_SIZE } from '../world/tiles';

const COMES_FROM = 260;
const LANDS_MS = 3200;
const LEAVES_MS = 1800;
const HOVERS = 26;
/** Over everybody's heads, and under the speech bubbles. */
const SAUCER_DEPTH = 90_000;
/** Where the ships stand, in tiles from the building's door. */
const SHIPS = [{ x: 7, y: 5 }, { x: -7, y: 5 }, { x: 0, y: 8 }] as const;
/** Where the crowd stands, in tiles from the door: the middle of the square, front row first. */
const PLACES = [2, 3, 4, 5].flatMap((y) => [-1, 1, -2, 2, -3, 3, -4, 4].map((x) => ({ x: x + (y % 2 ? 0.5 : 0), y })));
const WALKS_FROM = 15;
const crowdId = (i: number) => `greys-crowd-${i}`;

type Cell = { x: number; y: number };

/**
 * The square outside the Presidential building at the very end
 * (story/grays.ts): the Greys' three ships, and the vampires who have to
 * come out from all over the map. Only the look: the talking and the fight
 * are the world scene's.
 */
export class GraysStage {
  private ships: Phaser.GameObjects.Graphics[] = [];
  private ground: Phaser.GameObjects.Graphics[] = [];
  private crowd: Phaser.GameObjects.Image[] = [];
  private looks: CharacterAppearance[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly door: Cell,
    private readonly story: () => StoryState,
    private readonly world: () => WorldState,
  ) {
    // (The game was closed with them all standing there.)
    if (!areShipsThere(this.story())) return;
    SHIPS.forEach((at) => this.settle(this.draw(at, 0), at));
    this.gather([], true);
    this.unmask();
  }

  get isHere(): boolean {
    return this.ships.length > 0;
  }

  land(done: () => void): void {
    if (this.isHere) return done();
    SHIPS.forEach((at, i) => {
      const ship = this.draw(at, COMES_FROM);
      this.scene.tweens.add({ targets: ship, y: ship.y + COMES_FROM, duration: LANDS_MS, delay: i * 350, ease: 'Cubic.out', onComplete: () => {
        this.settle(ship, at);
        if (i === SHIPS.length - 1) done();
      } });
    });
  }

  /** The vampires come in from every side, in their hats. */
  gather(taken: readonly Cell[], already = false): void {
    if (this.crowd.length > 0) return;
    // Nobody stands on Bigfoot (or anybody else who's come to talk).
    const free = PLACES.filter((p) => !taken.some((t) => t.y === this.door.y + p.y && Math.abs(t.x - this.door.x - p.x) < 1));
    this.looks = whoComesOut(this.world()).slice(0, free.length);
    this.crowd = this.looks.map((look, i) => {
      const [x, y] = [(this.door.x + free[i].x + 0.5) * TILE_SIZE, (this.door.y + free[i].y + 0.5) * TILE_SIZE];
      ensureCharacterTextures(this.scene, crowdId(i), look);
      const left = free[i].x < 0;
      const image = this.scene.add.image(already ? x : x + (left ? -1 : 1) * WALKS_FROM * TILE_SIZE, y, characterTextureKey(crowdId(i), already ? 'down' : left ? 'right' : 'left')).setDepth(y + TILE_SIZE / 2);
      if (!already) this.scene.tweens.add({ targets: image, x, duration: 2600 + (i % 7) * 260, ease: 'Sine.out', onComplete: () => image.setTexture(characterTextureKey(crowdId(i), 'down')) });
      return image;
    });
  }

  /** The big light: off come the hats, and everybody is pale and blond. */
  unmask(): void {
    this.crowd.forEach((image, i) => {
      const dir = image.texture.key.endsWith('-right') ? 'right' : image.texture.key.endsWith('-left') ? 'left' : 'down';
      redrawCharacterTextures(this.scene, crowdId(i), unmasked(this.looks[i], i));
      image.setTexture(characterTextureKey(crowdId(i), dir));
    });
  }

  /** The ships go, with the Greys in them, or (`stolen`) with as many of the crowd as will fit. Everyone else walks off. */
  leave(stolen: boolean, done: () => void): void {
    const { ships, crowd, ground } = this;
    if (ships.length === 0) return done();
    [this.ships, this.crowd, this.ground] = [[], [], []];
    crowd.forEach((image, i) => {
      this.scene.tweens.killTweensOf(image);
      const left = image.x < (this.door.x + 0.5) * TILE_SIZE;
      const aboard = stolen && i % 2 === 0;
      const ship = SHIPS[i % 4 === 0 ? 2 : left ? 1 : 0];
      const to = aboard ? { x: (this.door.x + ship.x + 0.5) * TILE_SIZE, y: (this.door.y + ship.y + 0.5) * TILE_SIZE } : { x: image.x + (left ? -1 : 1) * WALKS_FROM * TILE_SIZE, y: image.y };
      image.setTexture(characterTextureKey(crowdId(i), left ? 'left' : 'right'));
      this.scene.tweens.add({ targets: image, ...to, duration: aboard ? 1500 : 4200, onComplete: () => image.destroy() });
      if (aboard) this.scene.tweens.add({ targets: image, alpha: 0, duration: 500, delay: 1000 });
    });
    this.scene.time.delayedCall(stolen ? 1700 : 600, () => {
      for (const drawn of ground) {
        this.scene.tweens.killTweensOf(drawn);
        this.scene.tweens.add({ targets: drawn, alpha: 0, duration: 900, onComplete: () => drawn.destroy() });
      }
      ships.forEach((ship, i) => {
        this.scene.tweens.killTweensOf(ship);
        // (They've never driven one before.)
        if (stolen) this.scene.tweens.add({ targets: ship, angle: i % 2 ? 24 : -24, x: ship.x + (i % 2 ? 50 : -40), duration: 380, yoyo: true, repeat: 2 });
        this.scene.tweens.add({ targets: ship, y: ship.y - COMES_FROM * 1.8, duration: LEAVES_MS, delay: i * 250, ease: 'Cubic.in', onComplete: () => {
          ship.destroy();
          if (i === ships.length - 1) done();
        } });
      });
    });
  }

  /** A ship's beam and the ring it leaves, and it bobs. */
  private settle(ship: Phaser.GameObjects.Graphics, at: Cell): void {
    const middle = { x: this.door.x + at.x, y: this.door.y + at.y };
    const beam = this.scene.add.graphics({ x: (middle.x + 0.5) * TILE_SIZE, y: (middle.y + 0.5) * TILE_SIZE }).setDepth(SAUCER_DEPTH - 1);
    beam.fillStyle(0xbff7e0, 0.22).fillPoints([[-10, -HOVERS], [10, -HOVERS], [24, 4], [-24, 4]].map(([px, py]) => new Phaser.Math.Vector2(px, py)), true).fillEllipse(0, 4, 48, 14);
    this.ground.push(beam, drawRings(this.scene, middle, [1.6, 2.4]));
    this.scene.tweens.add({ targets: beam, alpha: 0.5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.scene.tweens.add({ targets: ship, y: ship.y - 3, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  private draw(at: Cell, above: number): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics({ x: (this.door.x + at.x + 0.5) * TILE_SIZE, y: (this.door.y + at.y + 0.5) * TILE_SIZE - HOVERS - above }).setDepth(SAUCER_DEPTH);
    g.fillStyle(0x9fe8ff, 0.85).fillEllipse(0, -9, 30, 24).fillStyle(0xffffff, 0.6).fillEllipse(-6, -14, 7, 6);
    g.fillStyle(0x6d7880).fillEllipse(0, 1, 72, 18).fillStyle(0xaab6bd).fillEllipse(0, -2, 72, 15).fillStyle(0xc9d3d8).fillEllipse(0, -4, 50, 8);
    for (let i = 0; i < 7; i++) g.fillStyle([0xffd060, 0x7fffb0, 0xff8a70][i % 3]).fillCircle(-30 + i * 10, 2 + 3 * Math.cos(((i - 3) / 3) * 1.4), 2);
    this.ships.push(g);
    return g;
  }
}
