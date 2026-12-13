import Phaser from 'phaser';
import type { ElementType } from '../creatures/elements';
import { TILE_SIZE } from '../world/tiles';

/**
 * What a creature's outside-battle power looks like, one animation per
 * element (the user's design, 2026-12-12). Only the look: the damage itself
 * (tiles turned to scorched ground or rubble, businesses wrecked) is worked
 * out beforehand by `blast` in world/destruction.ts and is permanent. Every
 * effect here clears itself away, leaving just the destruction behind.
 *
 * - **Fire:** a big blast, then specks of fire keep burning on the
 *   destroyed ground for a few seconds each before dying out.
 * - **Water:** a splash, then a pool of water covers the destroyed area
 *   and recedes from the edges inward, leaving the destroyed patch.
 * - **Earth:** a long, heavy shake that leaves cracks in the ground; the
 *   cracks heal (fade) after a few seconds.
 * - **Air:** a tornado spirals out over the area; the ground is torn up
 *   where it passes.
 */

/** A destroyed tile, in tiles. */
export interface EffectTile {
  x: number;
  y: number;
}

export interface PowerEffect {
  /** Where the power was used, in pixels. */
  center: { x: number; y: number };
  /** How far it reaches, in tiles. */
  radiusTiles: number;
  /** The tiles it destroyed. */
  destroyed: readonly EffectTile[];
  /** Draws a destroyed tile as destroyed. Each effect calls it for every tile, at the moment it should show. */
  showDestroyed: (tile: EffectTile) => void;
}

/** Above the ground and building roofs, below people. */
const GROUND_FX_DEPTH = 0.6;
/** Above everything but the labels. */
const SKY_FX_DEPTH = 9_000;

/** Plays the power's animation for a move of this element. */
export function playPowerEffect(scene: Phaser.Scene, type: ElementType, effect: PowerEffect): void {
  switch (type) {
    case 'fire':
      return playFire(scene, effect);
    case 'water':
      return playWater(scene, effect);
    case 'earth':
      return playEarth(scene, effect);
    case 'air':
      return playAir(scene, effect);
  }
}

function tileCenter(tile: EffectTile): { x: number; y: number } {
  return { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE };
}

function between(low: number, high: number): number {
  return low + Math.random() * (high - low);
}

/** A few tiles picked at random from the list. */
function someOf<T>(items: readonly T[], count: number): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}

function flash(scene: Phaser.Scene, color: number, duration: number): void {
  scene.cameras.main.flash(duration, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff);
}

/** A disc that grows from the centre to the edge of the power's reach and fades. */
function shockwave(scene: Phaser.Scene, effect: PowerEffect, color: number, alpha: number, duration: number): void {
  const ring = scene.add
    .circle(effect.center.x, effect.center.y, Math.max(1, effect.radiusTiles) * TILE_SIZE, color, alpha)
    .setDepth(SKY_FX_DEPTH)
    .setScale(0.05);
  scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration, ease: 'Cubic.out', onComplete: () => ring.destroy() });
}

// FIRE ---------------------------------------------------------------------

function playFire(scene: Phaser.Scene, effect: PowerEffect): void {
  effect.destroyed.forEach(effect.showDestroyed);
  // The blast: a red wave, an orange one, then a white-hot core.
  shockwave(scene, effect, 0xb3261e, 0.55, 650);
  shockwave(scene, effect, 0xf28c28, 0.6, 450);
  const core = scene.add
    .circle(effect.center.x, effect.center.y, Math.max(1, effect.radiusTiles) * TILE_SIZE * 0.4, 0xfff1a8, 0.9)
    .setDepth(SKY_FX_DEPTH);
  scene.tweens.add({ targets: core, scale: 1.6, alpha: 0, duration: 350, ease: 'Quad.out', onComplete: () => core.destroy() });
  flash(scene, 0xf28c28, 250);
  scene.cameras.main.shake(400, 0.014);

  // Specks of fire left burning, a few seconds each.
  const count = Phaser.Math.Clamp(Math.round(effect.destroyed.length / 10), effect.destroyed.length > 0 ? 6 : 0, 40);
  for (const tile of someOf(effect.destroyed, count)) {
    const { x, y } = tileCenter(tile);
    const flame = scene.add.graphics({ x: x + between(-4, 4), y: y + between(-4, 4) }).setDepth(GROUND_FX_DEPTH);
    flame.fillStyle(0xd9533d).fillTriangle(-4, 3, 4, 3, 0, -7);
    flame.fillStyle(0xf28c28).fillTriangle(-3, 3, 3, 3, 0, -4);
    flame.fillStyle(0xffe066).fillCircle(0, 1, 1.5);
    flame.setScale(0);
    scene.tweens.add({ targets: flame, scale: 1, duration: 200, delay: between(100, 500) });
    // Flicker while it burns...
    const flicker = scene.tweens.add({
      targets: flame,
      scaleY: { from: 0.8, to: 1.2 },
      alpha: { from: 0.75, to: 1 },
      duration: between(120, 220),
      yoyo: true,
      repeat: -1,
      delay: 300,
    });
    // ...then die out.
    scene.tweens.add({
      targets: flame,
      scale: 0,
      alpha: 0,
      duration: 900,
      delay: between(4_000, 11_000),
      onStart: () => flicker.stop(),
      onComplete: () => flame.destroy(),
    });
  }
}

// WATER --------------------------------------------------------------------

function playWater(scene: Phaser.Scene, effect: PowerEffect): void {
  effect.destroyed.forEach(effect.showDestroyed);
  shockwave(scene, effect, 0x1f5fa8, 0.6, 600);
  shockwave(scene, effect, 0xbfe3ff, 0.5, 400);
  flash(scene, 0x3f8fd9, 220);
  scene.cameras.main.shake(350, 0.012);
  if (effect.destroyed.length === 0) return;

  // The pool: every destroyed tile under water, drawn nearest the centre first so it can recede from the edges.
  const cx = effect.center.x / TILE_SIZE - 0.5;
  const cy = effect.center.y / TILE_SIZE - 0.5;
  const tiles = effect.destroyed
    .map((tile) => ({ tile, distance: Math.hypot(tile.x - cx, tile.y - cy) }))
    .sort((a, b) => a.distance - b.distance);
  const farthest = tiles[tiles.length - 1].distance + 1;
  const pool = scene.add.graphics().setDepth(GROUND_FX_DEPTH).setAlpha(0);
  let drawnTo = -1;
  const drawPool = (reach: number, wave: number): void => {
    pool.clear();
    for (const { tile, distance } of tiles) {
      if (distance > reach) break;
      // Deeper in the middle, shallower at the edge.
      pool.fillStyle(distance > reach - 1.5 ? 0x6fb3e8 : 0x3f8fd9).fillRect(tile.x * TILE_SIZE, tile.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      // Ripples that drift as the water moves.
      if ((tile.x * 7 + tile.y * 13 + wave) % 11 === 0) {
        pool.fillStyle(0xd6ecff, 0.8).fillRect(tile.x * TILE_SIZE + 3, tile.y * TILE_SIZE + 7, 8, 2);
      }
    }
  };

  // Floods in...
  scene.tweens.add({ targets: pool, alpha: 0.85, duration: 300 });
  drawPool(farthest, 0);
  // ...lies there a while, rippling...
  let wave = 0;
  const ripple = scene.time.addEvent({
    delay: 350,
    loop: true,
    callback: () => {
      wave++;
      drawPool(drawnTo < 0 ? farthest : drawnTo, wave);
    },
  });
  // ...then wades away from the edges inward.
  scene.tweens.addCounter({
    from: farthest,
    to: 0,
    duration: 5_000,
    delay: 3_000,
    ease: 'Sine.inOut',
    onUpdate: (tween) => {
      const reach = Math.floor(tween.getValue() ?? 0);
      if (reach === drawnTo) return;
      drawnTo = reach;
      drawPool(reach, wave);
    },
    onComplete: () => {
      ripple.remove();
      pool.destroy();
    },
  });
}

// EARTH --------------------------------------------------------------------

function playEarth(scene: Phaser.Scene, effect: PowerEffect): void {
  effect.destroyed.forEach(effect.showDestroyed);
  shockwave(scene, effect, 0x5c4a37, 0.55, 900);
  flash(scene, 0x8f7a63, 150);
  // A long, heavy quake.
  scene.cameras.main.shake(1_100, 0.02);

  // Cracks running out from where the creature stood, with branches.
  const radius = Math.max(1, effect.radiusTiles) * TILE_SIZE;
  const cracks = scene.add.graphics().setDepth(GROUND_FX_DEPTH);
  const crack = (fromX: number, fromY: number, angle: number, length: number, width: number, branches: number): void => {
    const steps = Math.max(3, Math.round(length / 10));
    let x = fromX;
    let y = fromY;
    const points: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(x, y)];
    for (let i = 1; i <= steps; i++) {
      const heading = angle + between(-0.5, 0.5);
      x += Math.cos(heading) * (length / steps);
      y += Math.sin(heading) * (length / steps);
      points.push(new Phaser.Math.Vector2(x, y));
      if (branches > 0 && Math.random() < 0.25) {
        crack(x, y, angle + (Math.random() < 0.5 ? -1 : 1) * between(0.5, 1.1), (length * (steps - i)) / steps / 2, Math.max(1, width - 1), branches - 1);
      }
    }
    cracks.lineStyle(width + 2, 0x6b5640, 0.6).strokePoints(points);
    cracks.lineStyle(width, 0x1e140c, 1).strokePoints(points);
  };
  const count = Phaser.Math.Clamp(Math.round(effect.radiusTiles / 2) + 4, 5, 14);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + between(-0.3, 0.3);
    crack(effect.center.x, effect.center.y, angle, radius * between(0.6, 1), 3, 2);
  }
  // They open with the quake...
  cracks.setAlpha(0);
  scene.tweens.add({ targets: cracks, alpha: 1, duration: 500 });
  // ...and heal over.
  scene.tweens.add({ targets: cracks, alpha: 0, duration: 3_000, delay: 5_000, onComplete: () => cracks.destroy() });
}

// AIR ----------------------------------------------------------------------

function playAir(scene: Phaser.Scene, effect: PowerEffect): void {
  const radiusTiles = Math.max(1, effect.radiusTiles);
  // How far either side of its path the tornado tears up the ground, in tiles.
  const reach = Math.max(2, Math.ceil(radiusTiles / 4));
  // Enough turns of the spiral that its passes overlap and nothing is missed.
  const turns = Math.max(1, Math.ceil(radiusTiles / (reach * 1.5)));
  const duration = Phaser.Math.Clamp(1_200 + radiusTiles * 120, 1_500, 4_000);
  flash(scene, 0xb9d9e8, 150);
  scene.cameras.main.shake(duration, 0.006);

  // The funnel: grey rings, widest at the top, that sway as it spins; debris whirling round it.
  const scale = Phaser.Math.Clamp(reach / 2, 1, 3);
  const funnel = scene.add.container(effect.center.x, effect.center.y).setDepth(SKY_FX_DEPTH);
  const rings: Phaser.GameObjects.Ellipse[] = [];
  const RING_COUNT = 9;
  for (let i = 0; i < RING_COUNT; i++) {
    const width = (4 + i * 3) * scale;
    const ring = scene.add.ellipse(0, -i * 5 * scale, width, width * 0.35, i % 2 === 0 ? 0xc9d6dd : 0x9fb1bb, 0.75);
    ring.setStrokeStyle(1, 0xffffff, 0.5);
    rings.push(ring);
  }
  const debris: Phaser.GameObjects.Rectangle[] = [];
  for (let i = 0; i < 10; i++) {
    debris.push(scene.add.rectangle(0, 0, 3, 3, i % 3 === 0 ? 0x2f6b2a : 0x6b5640));
  }
  funnel.add([...rings, ...debris]);
  funnel.setScale(0.2);
  scene.tweens.add({ targets: funnel, scale: 1, duration: 300, ease: 'Back.out' });

  // Tiles still to tear up, shown as the funnel passes over them.
  let pending = [...effect.destroyed];
  const tearUpNear = (px: number, py: number): void => {
    const tx = px / TILE_SIZE - 0.5;
    const ty = py / TILE_SIZE - 0.5;
    pending = pending.filter((tile) => {
      if (Math.hypot(tile.x - tx, tile.y - ty) > reach) return true;
      effect.showDestroyed(tile);
      return false;
    });
  };

  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration,
    ease: 'Linear',
    onUpdate: (tween) => {
      const t = tween.getValue() ?? 0;
      // Out along a spiral from where the creature stood to the edge of its reach.
      const angle = t * turns * Math.PI * 2;
      const distance = t * radiusTiles * TILE_SIZE;
      funnel.setPosition(effect.center.x + Math.cos(angle) * distance, effect.center.y + Math.sin(angle) * distance);
      const now = scene.time.now;
      rings.forEach((ring, i) => ring.setX(Math.sin(now / 90 + i * 0.7) * (i + 1) * 0.8 * scale));
      debris.forEach((bit, i) => {
        const a = now / 120 + (i / debris.length) * Math.PI * 2;
        const r = (6 + (i % 4) * 4) * scale;
        bit.setPosition(Math.cos(a) * r, -((i * 7) % 40) * scale * 0.9 + Math.sin(a) * r * 0.3);
      });
      tearUpNear(funnel.x, funnel.y);
    },
    onComplete: () => {
      // Anything the spiral missed goes too, then the tornado blows itself out.
      pending.forEach(effect.showDestroyed);
      pending = [];
      scene.tweens.add({ targets: funnel, scale: 0, alpha: 0, duration: 400, onComplete: () => funnel.destroy() });
    },
  });
}
