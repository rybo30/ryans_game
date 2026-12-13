import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { MAX_TEAM } from '../battle/battle';
import { beatTrainer, ROAD_PRIZES_TOTAL, ROAD_TRAINERS, spotsBeside, teamOf, trainersOnRoad } from './roadTrainers';
import { newStory } from './storyState';

describe('the road trainers', () => {
  it('are five, each with a real team of 1 to 6, the early ones carrying only 1 or 2', () => {
    expect(ROAD_TRAINERS).toHaveLength(5);
    for (const trainer of ROAD_TRAINERS) {
      expect(trainer.team.length).toBeGreaterThanOrEqual(1);
      expect(trainer.team.length).toBeLessThanOrEqual(MAX_TEAM);
      for (const c of trainer.team) expect(() => getSpecies(c.speciesId)).not.toThrow();
    }
    expect(ROAD_TRAINERS.every((t) => t.team.length <= 2)).toBe(true);
  });

  it('get tougher along the road', () => {
    const strength = ROAD_TRAINERS.map((t) => t.team.reduce((sum, c) => sum + c.level, 0));
    for (let i = 1; i < strength.length; i++) expect(strength[i]).toBeGreaterThan(strength[i - 1]);
  });

  it('pay a few coins each, a small fixed total ever', () => {
    expect(ROAD_TRAINERS.every((t) => t.prize > 0 && t.prize <= 25)).toBe(true);
    expect(ROAD_PRIZES_TOTAL).toBe(65);
  });

  it('fight with fresh creatures at full health', () => {
    for (const c of teamOf(ROAD_TRAINERS[4])) expect(c.health).toBe(c.level);
  });

  it('are gone for good once beaten, and only then', () => {
    expect(trainersOnRoad(newStory())).toHaveLength(5);
    const story = beatTrainer(newStory(), ROAD_TRAINERS[0].id);
    expect(trainersOnRoad(story).map((t) => t.id)).toEqual(ROAD_TRAINERS.slice(1).map((t) => t.id));
  });
});

describe('where the trainers stand', () => {
  // A straight road north, 30 tiles long, with grass either side.
  const road = Array.from({ length: 30 }, (_, i) => ({ x: 10, y: 40 - i }));
  const grass = () => true;

  it('evenly along the road, clear of both ends, nearest the start first', () => {
    const spots = spotsBeside(road, 5, grass);
    expect(spots).toHaveLength(5);
    const ys = spots.map((s) => s.y);
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeLessThan(ys[i - 1]);
    expect(Math.max(...ys)).toBeLessThan(40 - 3);
    expect(Math.min(...ys)).toBeGreaterThan(40 - 29 + 3);
  });

  it('beside the road, not on it', () => {
    const onRoad = new Set(road.map((t) => `${t.x},${t.y}`));
    for (const s of spotsBeside(road, 5, grass)) expect(onRoad.has(`${s.x},${s.y}`)).toBe(false);
  });

  it('on the road only where there is nowhere beside it to stand', () => {
    const spots = spotsBeside(road, 5, () => false);
    expect(spots.every((s) => s.x === 10)).toBe(true);
  });
});
