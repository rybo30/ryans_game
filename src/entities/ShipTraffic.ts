import * as Phaser from 'phaser';
import { SHIP_RULES, nextGapMs, shipAt, visitMs } from '../world/ships';
import type { Dock } from '../world/ports';
import { TILE_SIZE } from '../world/tiles';

/** One ship's visit to a port: how far into it the ship is, and the graphics it's drawn with. */
interface Visit {
  dock: Dock;
  elapsedMs: number;
  graphics: Phaser.GameObjects.Graphics;
}

/**
 * Draws the ships that come into the ports (placeholder art: a hull, a red stripe, a cabin and a funnel). One ship arrives
 * every two to three minutes of real time, at the next port in turn. A ship is drawn only while the player is near its
 * dock; its visit runs on either way, so it's gone when the player comes back.
 */
export class ShipTraffic {
  private visits: Visit[] = [];
  private untilNextMs: number;
  private turn = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly docks: readonly Dock[],
    private readonly random: () => number = Math.random,
  ) {
    this.untilNextMs = nextGapMs(this.random());
  }

  /** Advances every visit by `deltaMs` of real time, starts a new one when it's due, and draws the ships the player can see. */
  update(deltaMs: number, playerTile: { x: number; y: number }): void {
    if (this.docks.length > 0) {
      this.untilNextMs -= deltaMs;
      if (this.untilNextMs <= 0) {
        this.start();
        this.untilNextMs = nextGapMs(this.random());
      }
    }
    this.visits = this.visits.filter((visit) => {
      visit.elapsedMs += deltaMs;
      if (visit.elapsedMs <= visitMs(visit.dock)) return true;
      visit.graphics.destroy();
      return false;
    });
    for (const visit of this.visits) this.draw(visit, playerTile);
  }

  private start(): void {
    const dock = this.docks[this.turn % this.docks.length];
    this.turn++;
    const graphics = this.scene.add.graphics().setDepth(0.6).setVisible(false);
    this.visits.push({ dock, elapsedMs: 0, graphics });
  }

  private draw(visit: Visit, playerTile: { x: number; y: number }): void {
    const { dock, graphics } = visit;
    const position = shipAt(dock, visit.elapsedMs);
    const near = Math.hypot(playerTile.x - dock.at.x, playerTile.y - dock.at.y) <= SHIP_RULES.nearTiles;
    graphics.setVisible(near && position !== null);
    if (!position) return;
    // The ship is drawn pointing right, centred on the origin, then turned to face the way it's sailing.
    const travelX = dock.at.x - dock.from.x;
    const travelY = dock.at.y - dock.from.y;
    graphics.setPosition((position.x + 0.5) * TILE_SIZE, (position.y + 0.5) * TILE_SIZE);
    graphics.setRotation(dock.heading === 'vertical' ? (travelY < 0 ? -Math.PI / 2 : Math.PI / 2) : 0);
    graphics.setScale(dock.heading === 'horizontal' && travelX < 0 ? -1 : 1, 1);
    graphics.clear();
    drawShip(graphics);
  }
}

/** The ship, drawn in pixels, centred on the origin and pointing right. */
function drawShip(g: Phaser.GameObjects.Graphics): void {
  const length = SHIP_RULES.lengthTiles * TILE_SIZE;
  const width = SHIP_RULES.widthTiles * TILE_SIZE;
  const half = length / 2;
  const halfW = width / 2;
  const bow = 10;
  // Hull, with a pointed bow.
  g.fillStyle(0x5a3a22).fillPoints(
    [
      new Phaser.Math.Vector2(-half, -halfW),
      new Phaser.Math.Vector2(half - bow, -halfW),
      new Phaser.Math.Vector2(half, 0),
      new Phaser.Math.Vector2(half - bow, halfW),
      new Phaser.Math.Vector2(-half, halfW),
    ],
    true,
  );
  // A red stripe along the hull.
  g.fillStyle(0xd94f3d).fillRect(-half + 2, -halfW + 2, length - bow - 6, 3);
  // The cabin, with windows.
  g.fillStyle(0xf5f5f5).fillRect(-half / 3, -halfW + 6, half / 2, width - 12);
  g.fillStyle(0x2b2b3a).fillRect(-half / 3 + 3, -halfW + 9, 4, 3).fillRect(-half / 3 + 3, halfW - 12, 4, 3);
  // The funnel.
  g.fillStyle(0x2b2b3a).fillRect(half / 4, -5, 8, 10);
}
