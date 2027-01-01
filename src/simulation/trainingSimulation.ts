/**
 * How NPCs' creatures grow without fighting (the user, 2026-12-31; see
 * docs/CREATURES.md): an NPC's creature should be able to reach level 99 in
 * about 20 years.
 *
 * - **Every NPC's creature learns a little by itself**, carried, boarded or
 *   standing guard: `freeExperience` every `daysApart` days.
 * - **Training companies** (kind 'trainer', in a storefront anyone can open)
 *   teach as much again, for a fee a session. An owner who can comfortably
 *   afford it sends the strongest creatures they carry, one session every
 *   `daysApart` days, to the cheapest company in their town or the nearest few.
 * - Level 5 to 99 takes 4,841 experience: about 20 years with training,
 *   about 40 without. Fights come on top.
 * - A knocked-out creature learns nothing until it's back on its feet.
 * - **The owner sets the fee** (its `price`). NPC owners review it as a
 *   kennel's do: up a coin when busier than one pair of hands can teach, down
 *   a coin when nearly empty.
 *
 * People's sessions fall on different days, so a company is about as busy
 * every day. The player's creatures aren't in this: they learn from fights
 * and on guard. The player can own a training company.
 */

import type { Creature } from '../creatures/creature';
import { gainExperience } from '../creatures/experience';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

// (The TRAINING_RULES settings are in config/economy.ts.)
import { EXPERIENCE_RULES, TRAINING_RULES } from '../config/economy';
export { TRAINING_RULES };

/** How a training company staffs up and down: by how many creatures it taught, against what its hands can teach. */
export const TRAINER_STAFF: MovingStaff = {
  maxStaff: TRAINING_RULES.maxStaff,
  daysBetweenChanges: TRAINING_RULES.daysBetweenChanges,
  idleToLetGo: TRAINING_RULES.idleToLetGo,
};

/** A new training company. Its price is the fee for one creature's session. */
export function createTrainer(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'trainer'), price: TRAINING_RULES.usualFee, stock: 0 };
}

/** Creatures a company's people teach in a day before it wants help (it teaches everyone who comes regardless). */
export function trainerHands(trainer: FoodMarketState): number {
  return (trainer.workers.length + 1) * TRAINING_RULES.creaturesPerHand;
}

/** An NPC owner's fee after a review: up a coin when busier than one pair of hands, down a coin when nearly empty. */
export function reviewedTrainingFee(fee: number, creatures: number): number {
  if (creatures > TRAINING_RULES.creaturesPerHand) return Math.min(TRAINING_RULES.maxFee, fee + 1);
  if (creatures < TRAINING_RULES.creaturesPerHand / 4) return Math.max(1, fee - 1);
  return fee;
}

/** The open training companies among these businesses, by id. */
export function openTrainers(markets: Readonly<Record<string, FoodMarketState>>): string[] {
  return Object.keys(markets)
    .sort()
    .filter((id) => markets[id].kind === 'trainer' && !markets[id].wrecked);
}

/** What someone's creatures do today: learn by themselves, go to training, or neither. Each comes round every `daysApart` days. */
export function learningDay(personId: string, day: number): 'free' | 'session' | null {
  let sum = day;
  for (let i = 0; i < personId.length; i++) sum += personId.charCodeAt(i);
  const turn = sum % TRAINING_RULES.daysApart;
  return turn === 0 ? 'free' : turn === 1 ? 'session' : null;
}

/** A creature after learning this much. One that's knocked out learns nothing. */
export function learned(creature: Creature, experience: number): Creature {
  return creature.health <= 0 ? creature : gainExperience(creature, experience).creature;
}

/** How many creatures someone with these savings sends to training at this fee: each needs `sessionsInHand` sessions' money behind it. */
export function trainingAfforded(savings: number, fee: number): number {
  return Math.max(0, Math.floor(savings / (fee * TRAINING_RULES.sessionsInHand)));
}

/** Someone's carried creatures after a session for up to `places` of them, the strongest first (`carried` is in that order), and how many went. */
export function trained(carried: readonly Creature[], places: number): { carried: Creature[]; went: number } {
  let went = 0;
  const after = carried.map((c) => {
    if (went >= places || c.health <= 0 || c.level >= EXPERIENCE_RULES.maxLevel) return c;
    went++;
    return learned(c, TRAINING_RULES.sessionExperience);
  });
  return { carried: after, went };
}
