import * as Phaser from 'phaser';
import type { Direction } from '../input/DirectionInput';
import { playerTextureKey } from '../scenes/BootScene';

const VELOCITY: Record<Direction, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/** The player character: a physics sprite that moves in four directions. */
export class Player extends Phaser.Physics.Arcade.Sprite {
  /** Walking speed in pixels per second. */
  static readonly SPEED = 90;

  private facing: Direction = 'down';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, playerTextureKey('down'));
    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    // Collide using only the feet, so the head can overlap walls above,
    // which reads naturally in a top-down view.
    body.setSize(10, 6).setOffset(1, 10);
    body.setCollideWorldBounds(true);
  }

  /** Move in a direction, or stop if null. Call once per frame. */
  move(dir: Direction | null): void {
    if (dir === null) {
      this.setVelocity(0, 0);
      return;
    }
    const [vx, vy] = VELOCITY[dir];
    this.setVelocity(vx * Player.SPEED, vy * Player.SPEED);

    if (dir !== this.facing) {
      this.facing = dir;
      this.setTexture(playerTextureKey(dir));
    }
  }
}
