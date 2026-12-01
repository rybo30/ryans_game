import type { NpcSprite } from '../entities/NpcSprite';
import { dayPartAt, findPath, nextStop, type DayPart, type Stop } from '../npc/dailyLife';
import { DAY_LENGTH_MS, type WorldState } from '../simulation/world';
import type { TileId } from '../world/tiles';

/** What one person is doing right now. */
interface Plan {
  /** Scene time (ms) when they decide what to do next. */
  decideAt: number;
  /** Where they're heading or staying, once decided. */
  stop: Stop | null;
  /** The part of the day they last decided in, so a new part starts a new decision. */
  part: DayPart;
}

/**
 * Moves townsfolk through their day: each one decides where to go (see
 * npc/dailyLife.ts), walks there, stays a while, and decides again. A new
 * part of the day (say, nightfall) makes everyone decide straight away.
 */
export class DailyLife {
  private readonly plans = new Map<NpcSprite, Plan>();
  /** People walking out of town for good, and what to do once they're gone. */
  private readonly leaving = new Map<NpcSprite, () => void>();

  constructor(
    private readonly world: () => WorldState,
    private readonly grid: () => readonly (readonly TileId[])[],
  ) {}

  /** Starts running someone's day. They stay put for a moment first, so the town doesn't all move at once. */
  add(npc: NpcSprite, now: number): void {
    this.plans.set(npc, { decideAt: now + Math.random() * 4000, stop: null, part: this.part() });
  }

  /** Stops running someone's day (they're gone from the map). */
  forget(npc: NpcSprite): void {
    this.plans.delete(npc);
    this.leaving.delete(npc);
  }

  /** Someone leaves town for good: they walk to `gate`, then `onGone` is called. */
  sendAway(npc: NpcSprite, gate: { x: number; y: number }, onGone: () => void): void {
    this.plans.delete(npc);
    if (npc.isIndoors) npc.comeOutdoors();
    const route = findPath(this.grid(), npc.tile, gate);
    if (!route || route.length === 0) {
      onGone();
      return;
    }
    npc.walk(route);
    this.leaving.set(npc, onGone);
  }

  private part(): DayPart {
    return dayPartAt(this.world().msIntoDay / DAY_LENGTH_MS);
  }

  /**
   * One frame of everyone's day. `isBusy` people (talking to the player)
   * stand still; `isBlocked` tiles (where the player stands) make walkers wait.
   */
  update(
    now: number,
    deltaMs: number,
    isBusy: (npc: NpcSprite) => boolean,
    isBlocked: (tile: { x: number; y: number }) => boolean,
  ): void {
    for (const [npc, onGone] of this.leaving) {
      if (isBusy(npc)) continue;
      if (npc.stepAlong(deltaMs, isBlocked) || !npc.isWalking) {
        this.leaving.delete(npc);
        onGone();
      }
    }
    const part = this.part();
    for (const [npc, plan] of this.plans) {
      if (isBusy(npc)) continue;
      // Someone in the cells is off the streets until they're released.
      if (this.world().people[npc.definition.id]?.jailedUntil != null) {
        if (!npc.isIndoors) npc.goIndoors();
        plan.decideAt = now;
        continue;
      }
      if (npc.isWalking) {
        if (npc.stepAlong(deltaMs, isBlocked)) this.arrive(npc, plan, now);
        continue;
      }
      if (plan.part === part && now < plan.decideAt) continue;
      plan.part = part;
      if (npc.isIndoors) {
        if (part === 'night') {
          plan.decideAt = now + 5000;
          continue;
        }
        npc.comeOutdoors();
      }
      this.decide(npc, plan, part, now);
    }
  }

  private decide(npc: NpcSprite, plan: Plan, part: DayPart, now: number): void {
    const grid = this.grid();
    const stop = nextStop(npc.definition.id, this.world(), part, npc.tile, grid, Math.random);
    const route = stop && findPath(grid, npc.tile, stop.tile);
    if (!stop || !route) {
      plan.decideAt = now + 3000; // Nowhere to go: try again shortly.
      return;
    }
    plan.stop = stop;
    if (route.length === 0) this.arrive(npc, plan, now);
    else npc.walk(route);
  }

  private arrive(npc: NpcSprite, plan: Plan, now: number): void {
    if (plan.stop?.goInside) npc.goIndoors();
    plan.decideAt = now + (plan.stop?.linger ?? 5) * 1000;
  }
}
