import { describe, expect, it } from 'vitest';
import { allTownStats } from '../simulation/townStats';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { endDay, type WorldState } from '../simulation/world';
import { townStatsPanel } from './townStatsPanel';

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

describe('the town statistics screen', () => {
  it('has one section per town, with the people and the policies of each', () => {
    const world = runDays(tutorialWorld(2), 3);
    const stats = Object.values(allTownStats(world)).sort((a, b) => a.townId.localeCompare(b.townId));
    const { summary, sections } = townStatsPanel(world, stats, null);
    expect(summary[0]).toContain(`Day ${world.day}`);
    expect(sections).toHaveLength(world.towns.length);
    for (const [i, s] of stats.entries()) {
      expect(sections[i].lines[0]).toContain(`People: ${s.population} `);
      expect(sections[i].lines.some((l) => l.startsWith('Policies: sales tax'))).toBe(true);
    }
  });

  it('marks the town the player is in', () => {
    const world = tutorialWorld(2);
    const stats = Object.values(allTownStats(world));
    const { sections } = townStatsPanel(world, stats, 'tin-street');
    expect(sections.filter((s) => s.title.includes("(you're here)"))).toHaveLength(1);
    expect(sections.find((s) => s.title.includes("(you're here)"))!.title).toMatch(/^Tin Street/);
  });

  it('names the mayor and councillors, and shows an id rather than failing for someone who has gone', () => {
    const world = tutorialWorld(2);
    const stats = Object.values(allTownStats(world)).map((s) => (s.townId === 'tin-street' ? { ...s, mayor: 'nobody-here', councillorIds: ['nobody-here'] } : s));
    const { sections } = townStatsPanel(world, stats, null);
    const tin = sections.find((s) => s.title.startsWith('Tin Street'))!;
    expect(tin.lines.find((l) => l.startsWith('Council:'))).toContain('mayor nobody-here');
  });
});
