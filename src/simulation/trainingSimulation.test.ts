import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { checkWorld } from './healthChecks';
import { isPlayer, townOfBuilding } from './people';
import { createTrainer, learned, learningDay, reviewedTrainingFee, trained, TRAINING_RULES, trainingAfforded } from './trainingSimulation';
import { createWorldState, endDay, type WorldState } from './world';

const beast = (level: number, health = level): Creature => ({ speciesId: 'rhino', level, attack: level, health });
const YEAR = 365;

/** A level 5 creature after this many years of learning by itself, with training too or without. */
function after(years: number, training: boolean): number {
  let creature = beast(5);
  for (let day = 1; day <= years * YEAR; day++) {
    const today = learningDay('someone', day);
    if (today === 'free') creature = learned(creature, TRAINING_RULES.freeExperience);
    if (today === 'session' && training) creature = trained([creature], 1).carried[0];
  }
  return creature.level;
}

describe('creatures learning without fights', () => {
  it('takes a trained creature from level 5 to 99 in about 20 years, and no sooner', () => {
    expect(after(19, true)).toBeLessThan(99);
    expect(after(20, true)).toBe(99);
    expect(after(5, true)).toBe(50);
  });

  it('takes an untrained one to about 70 in the same time', () => {
    expect(after(20, false)).toBe(70);
  });

  it('teaches the strongest first, as far as the money goes, and never one that is knocked out or at the top', () => {
    const team = [beast(99), beast(20), beast(12, 0), beast(8), beast(4)];
    const { carried, went } = trained(team, 2);
    expect(went).toBe(2);
    expect(carried.map((c) => c.exp ?? 0)).toEqual([0, 1, 0, 1, 0]);
    expect(learned(beast(12, 0), 50)).toEqual(beast(12, 0));
  });

  it('sends one creature for each 100 sessions their savings would buy', () => {
    expect(trainingAfforded(299, 3)).toBe(0);
    expect(trainingAfforded(300, 3)).toBe(1);
    expect(trainingAfforded(1000, 3)).toBe(3);
  });

  it('an NPC owner raises the fee when busy and lowers it when nearly empty, within bounds', () => {
    expect(reviewedTrainingFee(3, TRAINING_RULES.creaturesPerHand + 1)).toBe(4);
    expect(reviewedTrainingFee(TRAINING_RULES.maxFee, 500)).toBe(TRAINING_RULES.maxFee);
    expect(reviewedTrainingFee(3, 0)).toBe(2);
    expect(reviewedTrainingFee(1, 0)).toBe(1);
  });
});

describe('a training company in the world', () => {
  /** A world with a training company in place of a shop, and one person in its town with money and two creatures, on the day asked for. */
  function setUp(today: 'free' | 'session'): { world: WorldState; trainerId: string; ownerId: string } {
    const start = createWorldState(3);
    const shop = Object.values(start.markets)
      .sort((a, b) => a.id.localeCompare(b.id))
      .find((m) => m.kind === 'shop' && m.workers.length === 0)!;
    const town = townOfBuilding(shop.buildingId);
    const trainerId = `${town}-trainer-1`;
    const { [shop.id]: _replaced, ...others } = start.markets;
    const ownerId = Object.keys(start.people)
      .sort()
      .find((id) => !isPlayer(id) && id !== shop.ownerId && start.people[id].townId === town && learningDay(id, start.day) === today)!;
    const people = { ...start.people, [ownerId]: { ...start.people[ownerId], bank: 5000, creatures: [beast(20), beast(10)] } };
    return { world: { ...start, people, markets: { ...others, [trainerId]: { ...createTrainer(trainerId, shop.ownerId, 8, shop.buildingId), cash: 50 } } }, trainerId, ownerId };
  }
  const levels = (world: WorldState, id: string) => (world.people[id].creatures ?? []).filter((c) => c.speciesId === 'rhino').map((c) => [c.level, c.exp ?? 0]);

  it('takes the fee and teaches the creatures of somebody who can afford it', () => {
    const { world, trainerId, ownerId } = setUp('session');
    const next = endDay(world).world;
    expect(levels(next, ownerId)).toContainEqual([20, 1]);
    expect(levels(next, ownerId)).toContainEqual([10, 1]);
    expect(next.markets[trainerId].regulars).toBeGreaterThanOrEqual(2);
    expect(checkWorld(next)).toEqual([]);
  });

  it('teaches nobody who is broke, but their creatures still learn by themselves', () => {
    const broke = (setup: ReturnType<typeof setUp>): WorldState => ({ ...setup.world, people: { ...setup.world.people, [setup.ownerId]: { ...setup.world.people[setup.ownerId], bank: 0 } } });
    const session = setUp('session');
    expect(levels(endDay(broke(session)).world, session.ownerId)).toContainEqual([20, 0]);
    const free = setUp('free');
    expect(levels(endDay(broke(free)).world, free.ownerId)).toContainEqual([20, 1]);
  });
});
