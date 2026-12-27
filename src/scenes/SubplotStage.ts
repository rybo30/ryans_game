import * as Phaser from 'phaser';
import { creatureTextureKey } from '../entities/creatureArt';
import { NpcSprite } from '../entities/NpcSprite';
import { SpeechBubble } from '../entities/SpeechBubble';
import { CREATURES, getSpecies } from '../creatures/creatures';
import type { Creature } from '../creatures/creature';
import { findPath } from '../npc/dailyLife';
import { canDispute, type DisputeKind } from '../simulation/disputes';
import type { WorldState } from '../simulation/world';
import { canPlay, castParts, gangWith, pickSubplot, placesIn, SUBPLOT_RULES, suiting, type Cast, type Ending, type Exit, type Fight, type Option, type Setting, type Subplot } from '../story/subplots';
import type { StoryState } from '../story/storyState';
import { factsFor } from '../story/facts';
import { beatNow, TALE_RULES, type WStory } from '../story/wStory';
import { knownAs } from '../simulation/people';
import type { BusinessKind } from '../simulation/foodMarketSimulation';
import { directionToward, type Direction } from '../world/direction';
import { RESERVES } from '../world/reserves';
import { SOLID_TILES, TILE, TILE_SIZE, type TileId } from '../world/tiles';
import { wildStats, WILD_LEVELS } from '../world/wildCreatures';
import { floatOff } from './floatOff';
import { buildingById, RESERVE_LAYOUT, TOWNS } from '../world/worldMap';

type Tile = { x: number; y: number };
type Grid = readonly (readonly TileId[])[];

/** How long each line stays up. */
const LINE_MS = 2700;
/** How often to look for somewhere to put a subplot on. */
const LOOK_EVERY_MS = 1000;
/** How near, in tiles, the player must be to someone in it to step in. */
const STEP_IN_TILES = 2;
/** A subplot nobody comes to see packs up after this long, or once the player is this far off (in tiles). */
const WAIT_MS = 75_000;
const LOST_INTEREST_TILES = 45;
/** Off screen by at least this many tiles when it's set up. */
const OUT_OF_SIGHT_TILES = 2;
/** How far they go before they're gone, in steps, and the longest they take about it. */
const LEAVE_STEPS = 12;
const LEAVE_MS = 9000;
/** (A run is slow enough to watch: at 2.5 people were off the screen before the player saw them go, 2026-12-25.) */
const PACE: Readonly<Record<Exit, number>> = { walk: 1, limp: 0.45, run: 1.4, vanish: 1, ghost: 1 };

/** What to call a place, where its kind isn't the word for it. */
const PLACE_WORDS: Partial<Record<Setting, string>> = { press: 'newspaper', newsstand: 'newsstand', pit: 'fighting pit', creatureStore: 'creature store', cafe: 'café', luxury: 'luxury store', clothing: 'clothes shop', furniture: 'furniture shop', barber: "barber's", vet: "vet's" };

interface Actor {
  key: string;
  body: NpcSprite | Phaser.GameObjects.Image;
  /** A real person in the world, who goes back to their day afterwards. */
  real: boolean;
  /** On their own doorstep: they stay there afterwards. */
  atHome: boolean;
  exit: Exit;
}

/** Somewhere for a subplot to happen, and who runs the business there. */
interface Place {
  center: Tile;
  setting: Setting;
  ownerId: string | null;
}

/** One of a W-shaped story's beats: which, and how the ones before it ended. */
export interface TaleBeat {
  tale: WStory;
  beat: number;
  path: readonly string[];
}

interface Running {
  subplot: Subplot;
  /** The story it's a beat of, if it is one. */
  part: TaleBeat | null;
  setting: Setting;
  /** How the story has gone, and what's true in the world: what its lines and options can depend on. */
  known: readonly string[];
  center: Tile;
  actors: Actor[];
  /** The real people in it, by the part they play. */
  cast: Cast;
  /** The wild creature, if there's one in it. */
  wild: Creature | null;
  stage: 'waiting' | 'talking' | 'fighting' | 'ending' | 'leaving';
  since: number;
  line: number;
  /** Everything said so far, so nobody repeats it. */
  said: Set<string>;
  ending: Ending | null;
  /** The player has chosen, or said it's none of their business. */
  settled: boolean;
}

/** What the subplots need from the world scene. */
export interface SubplotHooks {
  grid: () => Grid;
  world: () => WorldState;
  story: () => StoryState;
  playerTile: () => Tile;
  facing: () => Direction;
  townHere: () => string | null;
  /** Whether a subplot may start now: the player is out walking, and the main story has nothing going on. */
  isQuiet: () => boolean;
  /** Whether the player is in a menu or conversation (everyone waits for them). */
  isBusy: () => boolean;
  /** Where the main story wants the player to go. */
  goals: () => readonly Tile[];
  /** Draws a townsperson who isn't drawn yet; null if they're taken up with something else. */
  bring: (personId: string, near: Tile) => NpcSprite | null;
  /** Whether the main story can spare someone. */
  maySpare: (personId: string) => boolean;
  /** Someone real has walked off, away from their own doorstep: they turn up again wherever they'd usually be. */
  letGo: (npc: NpcSprite) => void;
  /** The town the player is in, or the nearest to them. */
  nearestTown: () => string;
  /** Remembers how it ended, and does what it does to the world. */
  onEnding: (subplot: Subplot, part: TaleBeat | null, ending: Ending, cast: Cast, creature: Creature | null, fill: (text: string) => string) => void;
}

/** Whether a tile can be stood on. */
function isOpen(grid: Grid, t: Tile): boolean {
  const tile = grid[t.y]?.[t.x];
  return tile !== undefined && !SOLID_TILES.includes(tile);
}

/** Every tile within `most` steps of one, nearest first. */
export function tilesWithin(grid: Grid, from: Tile, most: number): Tile[] {
  const found: Tile[] = [from];
  const seen = new Set([`${from.x},${from.y}`]);
  let ring = [from];
  for (let step = 0; step < most && ring.length > 0; step++) {
    const next: Tile[] = [];
    for (const cell of ring) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tile = { x: cell.x + dx, y: cell.y + dy };
        const key = `${tile.x},${tile.y}`;
        if (seen.has(key) || !isOpen(grid, tile)) continue;
        seen.add(key);
        next.push(tile);
      }
    }
    found.push(...next);
    ring = next;
  }
  return found;
}

/**
 * Puts subplots on the map as the player walks about (story/subplots.ts, 2026-12-24): one at a time, set up just out of
 * sight, the way the player is heading if there's room. The cast talk in speech bubbles while everything carries on.
 */
export class SubplotStage {
  private running: Running | null = null;
  private nextAt: number;
  private lookedAt = 0;

  constructor(
    private readonly phaser: Phaser.Scene,
    private readonly deck: readonly Subplot[],
    private readonly tales: readonly WStory[],
    private readonly hooks: SubplotHooks,
  ) {
    this.nextAt = phaser.time.now + SUBPLOT_RULES.firstAfterMs;
  }

  /** Whether a townsperson is taking part (so daily life leaves them alone). */
  isInvolved(npc: NpcSprite): boolean {
    return this.running?.actors.some((a) => a.body === npc) ?? false;
  }

  /** Where the arrow points, in pixels, while there's something for the player to come and see. */
  get arrowAt(): { x: number; y: number } | null {
    const r = this.running;
    if (!r || r.settled || (r.stage !== 'waiting' && r.stage !== 'talking') || this.isInView(r.center, -1)) return null;
    return { x: (r.center.x + 0.5) * TILE_SIZE, y: Math.min(...r.actors.map((a) => a.body.y)) - 14 };
  }

  /** Whether people are talking where the player can see (so the goal makes way for their speech). */
  get isSpeaking(): boolean {
    const r = this.running;
    return !!r && (r.stage === 'talking' || r.stage === 'ending') && this.isInView(r.center, 0);
  }

  /** Whether the player is close enough to step in, and there's still something to step into. */
  get canStepIn(): boolean {
    const r = this.running;
    if (!r || r.settled || r.stage !== 'talking') return false;
    const here = this.hooks.playerTile();
    return r.actors.some((a) => {
      const at = tileOf(a.body);
      return Math.max(Math.abs(at.x - here.x), Math.abs(at.y - here.y)) <= STEP_IN_TILES;
    });
  }

  /** What to ask the player as they step in. */
  question(hasFighter: boolean, savings: number): { line: string; options: { id: string; label: string }[] } | null {
    const r = this.running;
    if (!r) return null;
    const options = suiting(r.subplot.options, r.known).filter((o) => (hasFighter || !o.needsFighter) && savings >= (o.needsCoins ?? 0)).map((o) => ({ id: o.id, label: this.fill(o.label) }));
    return { line: this.fill(r.subplot.ask), options };
  }

  /** The player has chosen. Returns the fight to have, if it's come to that. */
  choose(optionId: string): { fight: Fight; wild: Creature | null; against: string | undefined } | null {
    const r = this.running;
    const option: Option | undefined = r?.subplot.options.find((o) => o.id === optionId);
    if (!r || r.stage !== 'talking') return null;
    r.settled = true;
    if (!option) return null;
    const step = option.then(Math.random());
    if ('ending' in step) {
      this.end(step.ending);
      return null;
    }
    r.stage = 'fighting';
    return { fight: step.fight, wild: r.wild, against: step.fight.against && this.fill(step.fight.against) };
  }

  /** How a fight went. Returns the next one, if winning it only brought that on. */
  afterFight(fight: Fight, outcome: 'won' | 'caught' | 'lost'): { fight: Fight; against: string | undefined } | null {
    const r = this.running;
    if (r?.stage !== 'fighting') return null;
    if (outcome === 'won' && fight.next) {
      const { taunt, fight: next } = fight.next;
      const speaker = r.actors.find((a) => a.key === taunt.who);
      if (speaker) new SpeechBubble(this.phaser, speaker.body, this.fill(this.wordsOf(taunt.text)), LINE_MS - 200);
      return { fight: next, against: next.against && this.fill(next.against) };
    }
    this.end(outcome === 'won' ? fight.won : outcome === 'caught' ? (fight.caught ?? fight.won) : fight.lost);
    return null;
  }

  /** Whether the player is still in the middle of a subplot's fight (nothing has called it off). */
  get isFighting(): boolean {
    return this.running?.stage === 'fighting';
  }

  /** The player's creature has used its power: if it caught anyone here, it's over, and they limp away. */
  blast(center: Tile, radius: number): void {
    const r = this.running;
    if (!r || (r.stage !== 'waiting' && r.stage !== 'talking')) return;
    const hurt = r.actors.filter((a) => {
      const at = tileOf(a.body);
      return Math.hypot(at.x - center.x, at.y - center.y) <= radius;
    });
    if (hurt.length === 0) return;
    r.settled = true;
    for (const actor of hurt) {
      flash(this.phaser, actor.body);
      new SpeechBubble(this.phaser, actor.body, this.fill(r.subplot.blasted[actor.key] ?? 'Ow!'), LINE_MS);
    }
    const exits = Object.fromEntries(r.actors.map((a) => [a.key, a.key === 'wild' ? 'run' : hurt.includes(a) ? 'limp' : 'run'] as const));
    const feelings = hurt.filter((a) => a.real).map((a) => [a.key, 'player', -20] as const);
    this.end({ id: 'blasted', lines: [], exits, over: true, effects: { notoriety: 5, feelings } });
  }

  /** Ends it at once, with nothing said (the main story needs the street). */
  cancel(): void {
    if (!this.running) return;
    for (const actor of this.running.actors) {
      if (!actor.real) actor.body.destroy();
      // (Someone real who was on their way out goes the rest of the way; otherwise they just get on with their day.)
      else if (actor.body instanceof NpcSprite && actor.body.active) {
        this.phaser.tweens.killTweensOf(actor.body);
        actor.body.setAlpha(1).setAngle(0);
        actor.body.halt();
      }
    }
    this.finish();
  }

  update(now: number, deltaMs: number): void {
    const r = this.running;
    if (!r) {
      if (now < this.nextAt || now - this.lookedAt < LOOK_EVERY_MS || !this.hooks.isQuiet()) return;
      this.lookedAt = now;
      this.lookForOne();
      return;
    }
    // Someone real has died or left town in the middle of it.
    if (r.actors.some((a) => !a.body.active && r.stage !== 'leaving')) {
      this.cancel();
      return;
    }
    if (r.stage === 'fighting') return;
    // Anyone who was already on screen walks over.
    if (r.stage !== 'leaving') for (const { body, real } of r.actors) if (real && body instanceof NpcSprite && body.isWalking) body.stepAlong(deltaMs, () => false);
    if (this.hooks.isBusy() && r.stage !== 'leaving') {
      r.since += deltaMs;
      return;
    }
    if (r.stage === 'waiting') {
      const here = this.hooks.playerTile();
      if (this.isInView(r.center, -1)) {
        r.stage = 'talking';
        r.since = now;
      } else if (now - r.since > WAIT_MS || Math.hypot(here.x - r.center.x, here.y - r.center.y) > LOST_INTEREST_TILES) this.cancel();
      return;
    }
    if (r.stage === 'talking' || r.stage === 'ending') {
      if (now - r.since >= r.line * LINE_MS) this.nextLine();
      return;
    }
    this.walkOff(deltaMs, now);
  }

  // --- putting one on ---

  /** Tries to put on a subplot that fits where the player is: the next beat of the story they're part-way through, if it can happen here, or else another. */
  private lookForOne(): void {
    const near = tilesWithin(this.hooks.grid(), this.hooks.playerTile(), SUBPLOT_RULES.mostSteps);
    const story = this.hooks.story();
    const next = this.nextBeat();
    const town = this.hooks.nearestTown();
    const world = this.hooks.world();
    if (next && (!next.subplot.waitsFor || factsFor(world, story.tale!.cast, town).includes(next.subplot.waitsFor))) {
      const place = this.placeFor(next.subplot.setting, near, this.mustBeOutside(next.subplot), next.subplot.disputable);
      if (place && this.start(next.subplot, place, next.part)) return;
    }
    // One W-shaped story at a time, so the player can keep track of who's who.
    const deck: readonly { id: string; subplot: Subplot; part: TaleBeat | null }[] = [
      ...this.deck.map((subplot) => ({ id: subplot.id, subplot, part: null })),
      ...(story.tale ? [] : this.tales.filter((t) => !t.needs || factsFor(world, {}, town).includes(t.needs)).map((tale) => ({ id: tale.id, subplot: tale.beats[0], part: { tale, beat: 0, path: [] } }))),
    ];
    const places = new Map<string, Place>();
    for (const { id, subplot } of deck) {
      const place = this.placeFor(subplot.setting, near, null, subplot.disputable);
      if (place) places.set(id, place);
    }
    // What's going on in the town comes first; and if one can't be cast, there may be another that can.
    const fitting = deck.filter((s) => places.has(s.id));
    const timely = fitting.filter((s) => s.part?.tale.needs);
    for (const group of [timely, fitting.filter((s) => !timely.includes(s))]) {
      let left = group;
      for (let chosen = pickSubplot(left, story, world.day, Math.random()); chosen; chosen = pickSubplot(left, story, world.day, Math.random())) {
        if (this.start(chosen.subplot, places.get(chosen.id)!, chosen.part)) return;
        const failed = chosen;
        left = left.filter((s) => s !== failed);
      }
    }
  }

  /** The next beat of the W-shaped story the player is part-way through, or null. */
  private nextBeat(): { subplot: Subplot; part: TaleBeat } | null {
    const state = this.hooks.story().tale;
    const tale = state && this.tales.find((t) => t.id === state.id);
    if (!tale) return null;
    const beat = beatNow(tale, state.beat, factsFor(this.hooks.world(), state.cast, this.hooks.nearestTown()));
    return { subplot: tale.beats[beat], part: { tale, beat, path: state.path } };
  }

  /** Starts a particular subplot near the player now, if it fits: 'next' for the next beat of the story under way. (Handy from the browser console in development.) */
  startById(id: string): boolean {
    if (this.running) return false;
    const tale = this.tales.find((t) => t.id === id);
    const single = this.deck.find((s) => s.id === id);
    const found = id === 'next' ? this.nextBeat() : tale ? { subplot: tale.beats[0], part: { tale, beat: 0, path: [] } } : single ? { subplot: single, part: null } : null;
    const place = found && this.placeFor(found.subplot.setting, tilesWithin(this.hooks.grid(), this.hooks.playerTile(), SUBPLOT_RULES.mostSteps), id === 'next' ? this.mustBeOutside(found.subplot) : null, found.subplot.disputable);
    return !!found && !!place && this.start(found.subplot, place, found.part);
  }

  /** The first of some settings with somewhere to happen near the player, or null. */
  private placeFor(settings: readonly Setting[], near: readonly Tile[], ownerId: string | null = null, disputable?: DisputeKind): Place | null {
    // Somebody whose business has closed since has only the street left to do it in.
    const markets = Object.values(this.hooks.world().markets);
    if (ownerId && !markets.some((m) => m.ownerId === ownerId && !m.wrecked && settings.includes(m.kind))) return this.openPlace('street', near);
    for (const setting of settings) {
      const place = setting === 'street' || setting === 'reserve' ? this.openPlace(setting, near) : this.doorstep(setting, near, ownerId, disputable);
      if (place) return place;
    }
    return null;
  }

  /** Whether a subplot could be set up on a tile: out of sight, and clear of where the main story wants the player. */
  private isClear(t: Tile): boolean {
    return !this.isInView(t, OUT_OF_SIGHT_TILES) && this.hooks.goals().every((g) => Math.hypot(g.x - t.x, g.y - t.y) > SUBPLOT_RULES.clearOfGoalTiles);
  }

  /** Whose business the next beat has to be outside: someone already in the story who's on their own doorstep in it. */
  private mustBeOutside(subplot: Subplot): string | null {
    const member = subplot.cast.find((m) => m.kind === 'owner');
    return (member && this.hooks.story().tale?.cast[member.key]) ?? null;
  }

  /** In front of a business of some kind in the player's town (a particular person's, if `ownerId` is given): below the door, or above it if it opens that way. */
  private doorstep(kind: BusinessKind, near: readonly Tile[], ownerId: string | null, disputable?: DisputeKind): Place | null {
    const town = this.hooks.townHere();
    if (!town) return null;
    const reachable = new Set(near.map((t) => `${t.x},${t.y}`));
    const found = placesIn(this.hooks.world(), town, kind)
      .map((p) => ({ place: p, door: buildingById(p.buildingId).door }))
      .filter(({ place }) => (!ownerId || place.ownerId === ownerId) && (!disputable || Object.values(this.hooks.world().markets).some((m) => m.buildingId === place.buildingId && canDispute(m, disputable))))
      .flatMap(({ place, door }): Place[] => {
        const step = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => ({ x: door.x + dx, y: door.y + dy })).find((t) => reachable.has(`${t.x},${t.y}`));
        return step ? [{ setting: place.kind, ownerId: place.ownerId, center: step }] : [];
      })
      .filter(({ center }) => reachable.has(`${center.x},${center.y}`) && this.isClear(center));
    const nearest = this.ahead(found.map((f) => f.center));
    return nearest ? found.find((f) => f.center === nearest)! : null;
  }

  /** A roomy stretch of a town's street, or of the reserve the player is in. */
  private openPlace(setting: 'street' | 'reserve', near: readonly Tile[]): Place | null {
    const town = this.hooks.townHere();
    if (setting === 'street' ? !town : town || !reserveAt(this.hooks.playerTile())) return null;
    const grid = this.hooks.grid();
    const roomy = (t: Tile) => [-3, -2, -1, 0, 1, 2, 3].every((dx) => isOpen(grid, { x: t.x + dx, y: t.y }));
    const right = setting === 'street' ? (t: Tile) => grid[t.y][t.x] === TILE.PATH : (t: Tile) => reserveAt(t) !== null && grid[t.y][t.x] !== TILE.SHALLOW;
    const center = this.ahead(near.filter((t) => right(t) && this.isClear(t) && roomy(t)));
    return center && { center, setting, ownerId: null };
  }

  /** The nearest of some tiles in the direction the player is facing, or else the nearest at all. */
  private ahead(tiles: readonly Tile[]): Tile | null {
    const here = this.hooks.playerTile();
    const facing = this.hooks.facing();
    const [dx, dy] = facing === 'left' ? [-1, 0] : facing === 'right' ? [1, 0] : facing === 'up' ? [0, -1] : [0, 1];
    const distance = (t: Tile) => Math.hypot(t.x - here.x, t.y - here.y);
    const nearest = (list: readonly Tile[]) => list.reduce<Tile | null>((best, t) => (!best || distance(t) < distance(best) ? t : best), null);
    return nearest(tiles.filter((t) => (t.x - here.x) * dx + (t.y - here.y) * dy > distance(t) * 0.7)) ?? nearest(tiles);
  }

  /** Whether a tile is on screen, give or take a margin (in tiles; negative means well inside it). */
  private isInView(t: Tile, margin: number): boolean {
    const { left, right, top, bottom } = this.phaser.cameras.main.worldView;
    const m = margin * TILE_SIZE;
    const x = (t.x + 0.5) * TILE_SIZE;
    const y = (t.y + 0.5) * TILE_SIZE;
    return x > left - m && x < right + m && y > top - m && y < bottom + m;
  }

  private start(subplot: Subplot, { center, setting, ownerId }: Place, part: TaleBeat | null): boolean {
    const grid = this.hooks.grid();
    const open = tilesWithin(grid, center, 6);
    const taken = new Set<string>();
    /** The free tile nearest where someone is meant to stand. */
    const spotFor = (at: Tile): Tile => {
      const want = { x: center.x + at.x, y: center.y + at.y };
      const free = open.filter((t) => !taken.has(`${t.x},${t.y}`));
      const spot = free.reduce((best, t) => (Math.hypot(t.x - want.x, t.y - want.y) < Math.hypot(best.x - want.x, best.y - want.y) ? t : best), free[0] ?? center);
      taken.add(`${spot.x},${spot.y}`);
      return spot;
    };
    // The real people first: without them there's no scene.
    const cast = this.castFor(subplot, part, ownerId);
    if (!cast) return false;
    const people = new Map<string, NpcSprite>();
    for (const member of subplot.cast) {
      if (member.kind !== 'real' && member.kind !== 'owner') continue;
      const npc = cast[member.key] ? this.hooks.bring(cast[member.key], center) : null;
      if (!npc) return false;
      people.set(member.key, npc);
    }
    const actors: Actor[] = [];
    // (The story's creature is remembered through a beat it isn't in.)
    const kept = part && part.beat > 0 ? this.hooks.story().tale?.creature : null;
    let wild: Creature | null = kept ? { ...kept, health: kept.level } : null;
    for (const member of subplot.cast) {
      const spot = spotFor(member.at);
      const pixels = { x: (spot.x + 0.5) * TILE_SIZE, y: (spot.y + 0.5) * TILE_SIZE };
      if (member.kind === 'real' || member.kind === 'owner') {
        const npc = people.get(member.key)!;
        if (npc.isIndoors) npc.comeOutdoors();
        npc.halt();
        // Everyone is out of sight, so they can simply be there. If they happen to be on screen, they walk over instead.
        const route = this.isInView(npc.tile, 0) ? findPath(grid, npc.tile, spot) : null;
        if (route) npc.walk(route);
        else {
          (npc.body as Phaser.Physics.Arcade.Body).reset(pixels.x, pixels.y);
          npc.setDepth(pixels.y);
        }
        actors.push({ key: member.key, body: npc, real: true, atHome: member.kind === 'owner' && ownerId !== null, exit: 'walk' });
      } else if (member.kind === 'creature') {
        wild ??= wildFor(center);
        const image = this.phaser.add.image(pixels.x, pixels.y, creatureTextureKey(wild.speciesId)).setDepth(pixels.y);
        this.phaser.tweens.add({ targets: image, y: pixels.y - 2, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        actors.push({ key: member.key, body: image, real: false, atHome: false, exit: 'walk' });
      }
    }
    const facts = factsFor(this.hooks.world(), cast, this.hooks.nearestTown());
    this.running = { subplot, part, known: [...(part?.path ?? []), ...facts], setting, center, actors, cast, wild, stage: 'waiting', since: this.phaser.time.now, line: 0, said: new Set(), ending: null, settled: false };
    return true;
  }

  /** Who plays each part: the owner of the place, whoever was in the story before (while they're still about), and new people for the rest. Null if somebody can't be found. */
  private castFor(subplot: Subplot, part: TaleBeat | null, ownerId: string | null): Cast | null {
    const world = this.hooks.world();
    const roles = part?.tale.roles ?? subplot.roles ?? {};
    const mayPlay = (id: string) => this.hooks.maySpare(id);
    const before = part && part.beat > 0 ? (this.hooks.story().tale?.cast ?? {}) : {};
    const lead = part?.tale.lead;
    // The story can't go on while its lead is in the cells.
    if (lead && before[lead] && !canPlay(world, before[lead])) return null;
    const still = Object.fromEntries(Object.entries(before).filter(([, id]) => canPlay(world, id)));
    const wanted = Object.fromEntries(Object.entries(roles).filter(([key]) => subplot.cast.some((m) => m.key === key) || subplot.names?.includes(key)));
    const owner = subplot.cast.find((m) => m.kind === 'owner');
    if (owner && ownerId && (!canPlay(world, ownerId) || !mayPlay(ownerId))) return null;
    return castParts(world, wanted, { ...still, ...(owner && ownerId ? { [owner.key]: ownerId } : {}) }, this.hooks.nearestTown(), mayPlay, Math.random);
  }

  // --- acting it out ---

  /** A line with the names filled in. */
  private fill(text: string): string {
    const r = this.running;
    if (!r) return text;
    const people = this.hooks.world().people;
    let filled = text;
    for (const [part, id] of Object.entries(r.cast)) {
      if (!people[id]) continue;
      const gang = gangWith(this.hooks.world(), id)?.name ?? 'the gang';
      filled = filled
        .replaceAll(`{${part}}`, knownAs(people[id]))
        .replaceAll(`{${part}.town}`, TOWNS[people[id].townId]?.name ?? 'town')
        .replaceAll(`{${part}.gang}`, gang)
        .replaceAll(`{${part}.Gang}`, gang[0].toUpperCase() + gang.slice(1));
    }
    const place = PLACE_WORDS[r.setting] ?? r.setting;
    return filled.replaceAll('{place}', place).replaceAll('{PLACE}', place.toUpperCase()).replaceAll('{creature}', r.wild ? getSpecies(r.wild.speciesId).name : 'creature');
  }

  /** What's said: if there are several things it could be, one that hasn't been said yet. */
  private wordsOf(text: string | readonly string[]): string {
    if (typeof text === 'string') return text;
    const said = this.running!.said;
    const fresh = text.filter((t) => !said.has(t));
    const words = Phaser.Utils.Array.GetRandom(fresh.length > 0 ? fresh : [...text]);
    said.add(words);
    return words;
  }

  /** Says the next line; after the last, it ends, or everyone leaves. */
  private nextLine(): void {
    const r = this.running!;
    const line = suiting(r.ending?.lines ?? r.subplot.lines, r.known)[r.line];
    r.line++;
    if (!line) {
      if (r.stage === 'talking') this.end(r.subplot.ignored);
      else this.sendOff();
      return;
    }
    const speaker = r.actors.find((a) => a.key === line.who);
    if (!speaker) return;
    new SpeechBubble(this.phaser, speaker.body, this.fill(this.wordsOf(line.text)), LINE_MS - 200);
    for (const other of r.actors) if (other !== speaker && other.body instanceof NpcSprite && !other.body.isWalking) other.body.face(directionToward(other.body.feetCenter, speaker.body));
    const hit = line.punches ? r.actors.find((a) => a.key === line.punches) : undefined;
    if (hit) {
      if (speaker.body instanceof NpcSprite) speaker.body.face(directionToward(speaker.body.feetCenter, hit.body));
      flash(this.phaser, hit.body);
      this.phaser.cameras.main.shake(120, 0.004);
    }
  }

  private end(ending: Ending): void {
    const r = this.running!;
    r.ending = ending;
    r.stage = 'ending';
    r.settled = true;
    // Let whoever is mid-sentence finish.
    r.since = this.phaser.time.now + (r.line > 0 && ending.id === 'ignored' ? 0 : 300);
    r.line = 0;
    // (Somebody has died of it: up they go, before the rest have finished talking.)
    const dead = r.actors.find((a) => ending.exits?.[a.key] === 'ghost')?.body;
    if (dead instanceof NpcSprite) this.phaser.time.delayedCall(LINE_MS, () => dead.active && floatOff(this.phaser, dead));
    this.hooks.onEnding(r.subplot, r.part, ending, r.cast, r.wild, (text) => this.fill(text));
  }

  /** Everyone goes their own way, the owner back to their day. */
  private sendOff(): void {
    const r = this.running!;
    r.stage = 'leaving';
    r.since = this.phaser.time.now;
    const grid = this.hooks.grid();
    const reach = tilesWithin(grid, r.center, LEAVE_STEPS);
    // (The owner is on their own doorstep already. Everyone else goes.)
    const actors = r.actors.filter((a) => !a.atHome);
    for (const a of r.actors) if (a.atHome && a.body instanceof NpcSprite) a.body.faceIdle();
    r.actors = actors;
    for (const actor of actors) {
      actor.exit = r.ending?.exits?.[actor.key] ?? 'walk';
      // Away from the middle, on the side they're already standing, and along the wide way of the screen, so they can be seen going.
      const from = tileOf(actor.body);
      const side = Math.sign(from.x - r.center.x) || 1;
      const seen = (t: Tile) => (t.x - r.center.x) * side - Math.abs(t.y - r.center.y);
      const goal = reach.reduce((best, t) => (seen(t) > seen(best) ? t : best), reach[0]);
      const route = findPath(grid, from, goal);
      if (!(actor.body instanceof NpcSprite)) {
        this.sendCreatureOff(actor.body, actor.exit === 'run' ? (route ?? []) : []);
        continue;
      }
      if (actor.exit === 'vanish' || actor.exit === 'ghost') continue;
      if (route) actor.body.walk(route);
    }
  }

  /** A creature runs along a route, and is gone at the end of it. */
  private sendCreatureOff(image: Phaser.GameObjects.Image, route: readonly Tile[]): void {
    this.phaser.tweens.killTweensOf(image);
    const stepMs = (TILE_SIZE / (NpcSprite.SPEED * PACE.run)) * 1000;
    const steps = route.map((t) => ({ x: (t.x + 0.5) * TILE_SIZE, y: (t.y + 0.5) * TILE_SIZE, duration: stepMs, onUpdate: () => image.setDepth(image.y) }));
    this.phaser.tweens.chain({ targets: image, tweens: [...steps, { alpha: 0, duration: 400 }], onComplete: () => image.destroy() });
  }

  private walkOff(deltaMs: number, now: number): void {
    const r = this.running!;
    for (const actor of r.actors) {
      const { body, exit } = actor;
      if (!(body instanceof NpcSprite) || !body.active) continue;
      body.stepAlong(deltaMs * PACE[exit], () => false);
      if (exit === 'limp') body.setAngle(Math.sin(now / 160) * 9);
      if ((!body.isWalking || now - r.since > LEAVE_MS) && !this.phaser.tweens.isTweening(body)) {
        this.phaser.tweens.add({ targets: body, alpha: 0, duration: 500, onComplete: () => (actor.real ? this.hooks.letGo(body) : body.destroy()) });
      }
    }
    if (r.actors.every((a) => !a.body.active)) this.finish();
  }

  private finish(): void {
    this.running = null;
    this.nextAt = this.phaser.time.now + (this.hooks.story().tale ? TALE_RULES.gapMs : SUBPLOT_RULES.gapMs);
  }
}

function tileOf(body: { x: number; y: number }): Tile {
  return { x: Math.floor(body.x / TILE_SIZE), y: Math.floor(body.y / TILE_SIZE) };
}

/** Someone goes red for a moment. */
function flash(scene: Phaser.Scene, body: NpcSprite | Phaser.GameObjects.Image): void {
  body.setTint(0xff6666);
  scene.time.delayedCall(350, () => body.active && body.clearTint());
}

/** The reserve a tile is in, or null. */
function reserveAt(t: Tile): string | null {
  // (The coasts are laid out with the reserves, but nothing wild lives there.)
  return RESERVE_LAYOUT.find((p) => RESERVES.some((r) => r.id === p.id) && t.x >= p.at.x && t.x < p.at.x + p.rows[0].length && t.y >= p.at.y && t.y < p.at.y + p.rows.length)?.id ?? null;
}

/** A wild creature of a kind that lives in the reserve around a tile. */
function wildFor(at: Tile): Creature {
  const element = RESERVES.find((r) => r.id === reserveAt(at))?.element ?? 'all';
  const kinds = CREATURES.filter((c) => element === 'all' || c.type === element);
  const species = kinds[Math.floor(Math.random() * kinds.length)];
  const { level, attack } = wildStats({ level: WILD_LEVELS, attack: 'level' });
  return { speciesId: species.id, level, attack, health: level };
}
