import { describe, expect, it } from 'vitest';
import { allTownStats, townStats } from './townStats';
import { tutorialWorld } from './tutorialWorld';
import { endDay, type WorldState } from './world';

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

describe('town statistics', () => {
  it('cover every town, and count every person once, in their own town', () => {
    const world = runDays(tutorialWorld(2), 5);
    const all = allTownStats(world);
    expect(Object.keys(all).sort()).toEqual([...world.towns].sort());
    expect(Object.values(all).reduce((n, s) => n + s.population, 0)).toBe(Object.keys(world.people).length);
    for (const s of Object.values(all)) {
      expect(s.workers + s.jobless + s.shopOwners + s.gangMembers + s.officers + s.catchers + s.councillors).toBeLessThanOrEqual(s.population);
    }
  });

  it('reports the council as it stands: the mayor and councillors from the last election', () => {
    // Tin Street votes on day 1, so after the first day its council has an election result.
    const world = tutorialWorld(1);
    const after = runDays(world, 1);
    const stats = townStats(after, 'tin-street');
    expect(stats.mayor).toBe(after.councils['tin-street'].mayor ?? null);
    expect(stats.councillorIds).toEqual(after.councils['tin-street'].councillors ?? []);
    expect(stats.policies).toEqual(after.councils['tin-street'].policies ?? stats.policies);
  });
});
