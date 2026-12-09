import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { withPlayer } from './playerActions';
import { useTeachingGood } from './playerStore';
import { PLAYER_ID } from './people';
import { tutorialWorld } from './tutorialWorld';
import type { WorldState } from './world';

const dragon = (moves?: string[], health = 40): Creature => ({ speciesId: 'dragon', level: 50, attack: 5, health, ...(moves ? { moves } : {}) });

function withBag(creatures: Creature[], goods: Record<string, number>): WorldState {
  const base = withPlayer(tutorialWorld(1));
  return { ...base, people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], creatures, goods } } };
}

describe('Nuclear Material', () => {
  it('teaches Baby Nuke, and uses up the good', () => {
    const world = withBag([dragon(['flamethrower'])], { 'nuclear-material': 1 });
    const { world: after, outcome } = useTeachingGood(world, 'nuclear-material', 0);
    expect(outcome).toMatchObject({ done: true, learned: 'Baby Nuke', forgot: null, weakened: false });
    expect(after.people[PLAYER_ID].creatures![0].moves).toContain('baby-nuke');
    expect(after.people[PLAYER_ID].goods).toEqual({});
  });

  it('is refused for a creature that already knows Baby Nuke, and asks for a move to forget when full', () => {
    const known = withBag([dragon(['baby-nuke'])], { 'nuclear-material': 1 });
    expect(useTeachingGood(known, 'nuclear-material', 0).outcome).toEqual({ done: false, reason: 'refused', text: 'It already knows Baby Nuke.' });
    const full = withBag([dragon(['flamethrower', 'sudz', 'ember-fang', 'cinder-dash'])], { 'nuclear-material': 1 });
    expect(useTeachingGood(full, 'nuclear-material', 0).outcome).toEqual({ done: false, reason: 'needs-forget' });
    const forgetting = useTeachingGood(full, 'nuclear-material', 0, { forgetId: 'ember-fang' });
    expect(forgetting.outcome).toMatchObject({ done: true, forgot: 'Ember Fang' });
    expect(forgetting.world.people[PLAYER_ID].creatures![0].moves).toContain('baby-nuke');
  });
});

describe('Easy Street', () => {
  it('teaches the chosen in-battle move, and halves the creature\'s health', () => {
    const world = withBag([dragon(['flamethrower'], 40)], { 'easy-street': 1 });
    const { world: after, outcome } = useTeachingGood(world, 'easy-street', 0, { moveId: 'flamethrower' });
    expect(outcome).toMatchObject({ done: false, reason: 'refused' });
    const other = useTeachingGood(withBag([dragon(['sudz'], 40)], { 'easy-street': 1 }), 'easy-street', 0, { moveId: 'baby-nuke' });
    expect(other.outcome).toMatchObject({ done: false, reason: 'refused' });
    const picked = useTeachingGood(withBag([dragon(['sudz'], 40)], { 'easy-street': 1 }), 'easy-street', 0, { moveId: 'flamethrower' });
    expect(picked.outcome).toMatchObject({ done: true, learned: 'Flamethrower', weakened: true });
    expect(picked.world.people[PLAYER_ID].creatures![0].health).toBe(20);
    expect(after).toBeDefined();
  });

  it('needs a move to be picked, and a forget when the creature is full', () => {
    const world = withBag([dragon(['sudz'])], { 'easy-street': 1 });
    expect(useTeachingGood(world, 'easy-street', 0).outcome).toEqual({ done: false, reason: 'needs-move' });
    const full = withBag([dragon(['sudz', 'ember-fang', 'cinder-dash', 'magma-spit'])], { 'easy-street': 1 });
    expect(useTeachingGood(full, 'easy-street', 0, { moveId: 'flamethrower' }).outcome).toEqual({ done: false, reason: 'needs-forget' });
  });

  it('keeps a weakened creature at least 1 health', () => {
    const world = withBag([dragon(['sudz'], 1)], { 'easy-street': 1 });
    expect(useTeachingGood(world, 'easy-street', 0, { moveId: 'flamethrower' }).world.people[PLAYER_ID].creatures![0].health).toBe(1);
  });
});

describe('refusals that spend nothing', () => {
  it('no good, no creature, or a good that does not teach', () => {
    const world = withBag([dragon()], {});
    expect(useTeachingGood(world, 'nuclear-material', 0).outcome).toEqual({ done: false, reason: 'no-good' });
    const has = withBag([dragon()], { 'nuclear-material': 1 });
    expect(useTeachingGood(has, 'nuclear-material', 3).outcome).toEqual({ done: false, reason: 'no-creature' });
    const other = withBag([dragon()], { 'glow-serum': 1 });
    expect(useTeachingGood(other, 'glow-serum', 0).outcome).toEqual({ done: false, reason: 'not-teaching' });
  });
});
