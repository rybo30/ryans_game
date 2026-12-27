import * as Phaser from 'phaser';
import type { NpcSprite } from '../entities/NpcSprite';
import { SpeechBubble } from '../entities/SpeechBubble';
import { COMING } from '../npc/avengerLines';
import { findPath } from '../npc/dailyLife';
import { afterPlayer, type Avenger } from '../simulation/avengers';
import type { WorldState } from '../simulation/world';
import type { TileId } from '../world/tiles';

type Cell = { x: number; y: number };

/** They've been looking for days: they don't dawdle. */
const PACE = 1.5;
const REACHES_WITHIN_TILES = 1.6;
const LOOKS_AGAIN_MS = 900;
/** They lose the player if they can't catch up in this long, and try again after a while. */
const GIVES_UP_MS = 30_000;
const TRIES_AGAIN_MS = 60_000;

export interface AvengerHooks {
  world: () => WorldState;
  grid: () => readonly (readonly TileId[])[];
  playerTile: () => Cell;
  /** Whether the game is free for this, with the player in a town. */
  isQuiet: () => boolean;
  /** Draws them a short walk away. Null if they're taken up with something else, or there's no way through. */
  bring: (id: string, near: Cell) => NpcSprite | null;
  isBlocked: (tile: Cell) => boolean;
  onFound: (avenger: Avenger, npc: NpcSprite) => void;
}

/** A dead person's friend walks up to the player, who killed them (simulation/avengers.ts). */
export class AvengerStage {
  private avenger: Avenger | null = null;
  private npc: NpcSprite | null = null;
  private since = 0;
  private lookAt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: AvengerHooks,
  ) {}

  isInvolved(npc: NpcSprite): boolean {
    return npc === this.npc;
  }

  end(): void {
    this.npc?.halt();
    this.npc = null;
    this.avenger = null;
  }

  update(now: number, deltaMs: number): void {
    if (!this.hooks.isQuiet()) return;
    const here = this.hooks.playerTile();
    const { avenger, npc } = this;
    if (!avenger || !npc) {
      if (now < this.lookAt) return;
      this.lookAt = now + LOOKS_AGAIN_MS;
      const found = afterPlayer(this.hooks.world());
      const sprite = found && this.hooks.bring(found.id, here);
      if (!found || !sprite) return;
      this.avenger = found;
      this.npc = sprite;
      this.since = now;
      if (sprite.isIndoors) sprite.comeOutdoors();
      sprite.halt();
      new SpeechBubble(this.scene, sprite, Phaser.Utils.Array.GetRandom([...COMING]), 2600);
      return;
    }
    if (!npc.active || now - this.since > GIVES_UP_MS) {
      this.lookAt = now + TRIES_AGAIN_MS;
      return this.end();
    }
    if (Math.hypot(npc.tile.x - here.x, npc.tile.y - here.y) <= REACHES_WITHIN_TILES) {
      this.end();
      return this.hooks.onFound(avenger, npc);
    }
    if (now >= this.lookAt) {
      this.lookAt = now + LOOKS_AGAIN_MS;
      const route = findPath(this.hooks.grid(), npc.tile, here);
      if (route) npc.walk(route.slice(0, -1));
    }
    npc.stepAlong(deltaMs * PACE, this.hooks.isBlocked);
  }
}
