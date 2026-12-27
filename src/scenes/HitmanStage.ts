import * as Phaser from 'phaser';
import { creatureTextureKey } from '../entities/creatureArt';
import type { NpcSprite } from '../entities/NpcSprite';
import { SpeechBubble } from '../entities/SpeechBubble';
import { findPath } from '../npc/dailyLife';
import { STREET, STROLLING, WAITING } from '../npc/hitmanLines';
import { inSight } from '../npc/officerLines';
import { strength } from '../creatures/fight';
import { contractsIn, type Contract } from '../simulation/assassins';
import { isPlayer } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { directionToward } from '../world/direction';
import { TILE_SIZE, type TileId } from '../world/tiles';

type Cell = { x: number; y: number };

/** They walk a little faster than most, and slower than the player. */
const PACE = 1.35;
/** An NPC target this near the player is gone after on the street, for the player to see. */
const SEEN_WITHIN_TILES = 13;
/** How near they get before they go for it. */
const STRIKES_WITHIN_TILES = 2;
/** How near the player can call them out from. */
const CONFRONT_WITHIN_TILES = 6;
/** The player always gets this long to notice them. */
const NOTICE_MS = 3500;
const TALKS_EVERY_MS = 6000;
const LOOKS_AGAIN_MS = 900;
/** They're chasing someone they can't catch: it's settled at the end of the day instead. */
const GIVES_UP_MS = 90_000;
const BUBBLE_MS = 2600;
/** Between the creature landing and what comes of it. */
const LANDED_MS = 900;

export interface HitmanHooks {
  world: () => WorldState;
  grid: () => readonly (readonly TileId[])[];
  playerTile: () => Cell;
  sprites: () => readonly NpcSprite[];
  /** Whether the game is free for this: nobody talking, no fight, no scene. */
  isQuiet: () => boolean;
  /** Whether someone's taken up with something else. */
  isTaken: (npc: NpcSprite) => boolean;
  /** Has someone turn up within a short walk of here, if they aren't about already. */
  bring: (id: string, near: Cell) => void;
  /** An officer who can see this spot. */
  isWatched: (at: Cell) => boolean;
  isBlocked: (tile: Cell) => boolean;
  /** The assassin's creature has got to the player's. */
  onPlayerStruck: (contract: Contract) => void;
  /** It has got to somebody else: settles it, and says how it went. */
  onStruck: (contract: Contract) => { killed: boolean; spotted: boolean; fought: boolean };
}

/**
 * An assassin on the street (simulation/assassins.ts): they stroll up to
 * their target with their best creature at their heel, stand about looking
 * innocent while an officer can see them, and strike when they're close.
 * Only what happens near the player is staged. The rest happens overnight.
 */
export class HitmanStage {
  private contract: Contract | null = null;
  private npc: NpcSprite | null = null;
  private pet: Phaser.GameObjects.Image | null = null;
  private since = 0;
  private lookAt = 0;
  private talkAt = 0;
  private striking = false;
  /** The player has said their piece, and is leaving them to it. */
  private waved = false;
  /** Whoever they've been after today without managing it. */
  private readonly gaveUp = new Set<string>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: HitmanHooks,
  ) {}

  isInvolved(npc: NpcSprite): boolean {
    return npc === this.npc || (this.striking && npc.definition.id === this.contract?.targetId);
  }

  /** The job the player could call out right now, by whoever's doing it. */
  get inReach(): { contract: Contract; npc: NpcSprite } | null {
    if (!this.contract || !this.npc || this.striking || this.waved) return null;
    const here = this.hooks.playerTile();
    return Math.hypot(this.npc.tile.x - here.x, this.npc.tile.y - here.y) <= CONFRONT_WITHIN_TILES && inSight(this.hooks.grid(), here, this.npc.tile) ? { contract: this.contract, npc: this.npc } : null;
  }

  /** What's at their heel. */
  get speciesId(): string | null {
    const best = this.contract && [...(this.hooks.world().people[this.contract.assassinId]?.creatures ?? [])].filter((c) => c.health > 0).sort((a, b) => strength(b) - strength(a))[0];
    return best ? best.speciesId : null;
  }

  /** The player walks on by. */
  wave(): void {
    this.waved = true;
  }

  newDay(): void {
    this.gaveUp.clear();
  }

  /** The player lets them get on with it, or has dealt with them: they're off, or they carry on. */
  end(says?: string): void {
    const { npc } = this;
    if (says && npc?.active) new SpeechBubble(this.scene, npc, says, BUBBLE_MS);
    npc?.halt();
    this.pet?.destroy();
    this.pet = null;
    this.npc = null;
    this.contract = null;
    this.striking = false;
    this.waved = false;
  }

  update(now: number, deltaMs: number): void {
    if (this.striking) return;
    const { contract, npc } = this;
    if (!contract || !npc) {
      if (this.hooks.isQuiet()) this.lookForWork(now);
      return;
    }
    const target = this.targetTile(contract);
    // It was called off, or whoever it was has gone indoors or out of sight.
    if (!npc.active || !contractsIn(this.hooks.world()).some((c) => c.targetId === contract.targetId && c.assassinId === contract.assassinId) || !target) return this.end();
    if (now - this.since > GIVES_UP_MS) {
      this.gaveUp.add(contract.targetId);
      return this.end('...Tomorrow, then.');
    }
    this.followOn(npc);
    if (!this.hooks.isQuiet()) return;
    const watched = this.hooks.isWatched(npc.tile);
    if (now >= this.talkAt) {
      this.talkAt = now + TALKS_EVERY_MS;
      new SpeechBubble(this.scene, npc, Phaser.Utils.Array.GetRandom([...(watched ? WAITING : STROLLING)]), BUBBLE_MS);
    }
    if (watched) return npc.halt();
    const far = Math.hypot(npc.tile.x - target.x, npc.tile.y - target.y);
    if (far <= STRIKES_WITHIN_TILES && now - this.since >= NOTICE_MS && inSight(this.hooks.grid(), npc.tile, target)) return this.strike(contract, npc);
    if (now >= this.lookAt) {
      this.lookAt = now + LOOKS_AGAIN_MS;
      const route = findPath(this.hooks.grid(), npc.tile, target);
      if (route) npc.walk(route.slice(0, -1));
    }
    npc.stepAlong(deltaMs * PACE, this.hooks.isBlocked);
  }

  private targetTile(contract: Contract): Cell | null {
    if (isPlayer(contract.targetId)) return this.hooks.playerTile();
    const npc = this.hooks.sprites().find((n) => n.definition.id === contract.targetId);
    return npc && npc.active && !npc.isIndoors && !this.hooks.isTaken(npc) ? npc.tile : null;
  }

  /** Anyone due today, whose target is out where the player can see. */
  private lookForWork(now: number): void {
    if (now < this.lookAt) return;
    this.lookAt = now + LOOKS_AGAIN_MS;
    const world = this.hooks.world();
    const here = this.hooks.playerTile();
    for (const contract of contractsIn(world)) {
      if (contract.dueDay > world.day || this.gaveUp.has(contract.targetId) || !world.people[contract.assassinId]) continue;
      const at = this.targetTile(contract);
      if (!at || Math.hypot(at.x - here.x, at.y - here.y) > SEEN_WITHIN_TILES) continue;
      this.hooks.bring(contract.assassinId, at);
      const npc = this.hooks.sprites().find((n) => n.definition.id === contract.assassinId);
      if (!npc || this.hooks.isTaken(npc) || !findPath(this.hooks.grid(), npc.tile, at)) continue;
      if (npc.isIndoors) npc.comeOutdoors();
      npc.halt();
      this.contract = contract;
      this.npc = npc;
      this.since = now;
      this.talkAt = now + 1200;
      const species = this.speciesId;
      if (species) this.pet = this.scene.add.image(npc.x, npc.y, creatureTextureKey(species));
      return;
    }
  }

  /** The creature trots along behind. */
  private followOn(npc: NpcSprite): void {
    const { pet } = this;
    if (!pet) return;
    const dx = npc.x - pet.x;
    const dy = npc.y - pet.y;
    const far = Math.hypot(dx, dy);
    if (far > TILE_SIZE) pet.setPosition(npc.x - (dx / far) * TILE_SIZE, npc.y - (dy / far) * TILE_SIZE).setFlipX(dx < 0);
    pet.setDepth(pet.y);
  }

  private strike(contract: Contract, npc: NpcSprite): void {
    this.striking = true;
    npc.halt();
    const victim = isPlayer(contract.targetId) ? null : (this.hooks.sprites().find((n) => n.definition.id === contract.targetId) ?? null);
    victim?.halt();
    const here = this.hooks.playerTile();
    const at = victim ? { x: victim.x, y: victim.y } : { x: (here.x + 0.5) * TILE_SIZE, y: (here.y + 0.5) * TILE_SIZE };
    npc.face(directionToward(npc.feetCenter, at));
    new SpeechBubble(this.scene, npc, Phaser.Utils.Array.GetRandom([...STREET.strikes]), BUBBLE_MS);
    const landed = () => {
      this.scene.cameras.main.shake(200, 0.006);
      if (!victim) {
        this.end();
        this.hooks.onPlayerStruck(contract);
        return;
      }
      this.settle(contract, victim);
    };
    if (!this.pet) return landed();
    this.pet.setDepth(at.y + TILE_SIZE);
    this.scene.tweens.add({ targets: this.pet, x: at.x, y: at.y, duration: 260, ease: 'Quad.in', onComplete: landed });
  }

  private settle(contract: Contract, victim: NpcSprite): void {
    const { killed, spotted, fought } = this.hooks.onStruck(contract);
    if (spotted) new SpeechBubble(this.scene, victim, Phaser.Utils.Array.GetRandom([...STREET.spotted]), LANDED_MS + 600);
    const over = () => {
      if (!killed) {
        if (victim.active) new SpeechBubble(this.scene, victim, Phaser.Utils.Array.GetRandom([...STREET.survived]), BUBBLE_MS);
        return this.end(Phaser.Utils.Array.GetRandom([...STREET.fled]));
      }
      this.end();
    };
    if (!killed && !fought) return over();
    // A scuffle, if there was one; and, if that was that, they float off.
    const scuffle = this.scene.tweens.add({ targets: [victim, this.pet].filter((x) => x !== null), x: '+=3', duration: 60, yoyo: true, repeat: fought ? 9 : 3 });
    this.scene.time.delayedCall(fought ? LANDED_MS + 400 : LANDED_MS / 2, () => {
      scuffle.stop();
      over();
      if (killed && victim.active) this.floatOff(victim);
    });
  }

  /** The dead go up, with a halo on. The scene stops drawing them once they've gone. */
  private floatOff(victim: NpcSprite): void {
    const ghost = this.scene.add.image(victim.x, victim.y, victim.texture.key).setAlpha(0.8).setDepth(victim.y + 4 * TILE_SIZE);
    const halo = this.scene.add.ellipse(victim.x, victim.y - TILE_SIZE, 9, 3).setStrokeStyle(1, 0xffe066).setDepth(ghost.depth);
    victim.setVisible(false);
    this.scene.tweens.add({
      targets: [ghost, halo],
      y: `-=${3 * TILE_SIZE}`,
      alpha: 0,
      duration: 2600,
      onComplete: () => {
        ghost.destroy();
        halo.destroy();
        victim.emit('gone');
      },
    });
  }
}
