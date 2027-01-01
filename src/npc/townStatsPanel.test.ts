import { describe, expect, it } from 'vitest';
import { allTownStats } from '../simulation/townStats';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { endDay, type WorldState } from '../simulation/world';
import { townStatsPanel } from './townStatsPanel';

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

describe('the county statistics screen', () => {
  it('shows the county total, one stat to a line under headings', () => {
    const world = runDays(tutorialWorld(2), 3);
    const stats = Object.values(allTownStats(world));
    const { summary, sections } = townStatsPanel(world, stats);
    expect(summary[0]).toContain(`Day ${world.day}`);
    expect(sections.map((s) => s.title)).toEqual(['People', 'Money', 'Businesses', 'Food', 'Earnings and yields', 'Prices and wages', 'Council']);
    const people = sections[0].lines;
    expect(people).toContain(`Population: ${stats.reduce((n, s) => n + s.population, 0)}`);
    for (const section of sections) for (const line of section.lines) expect(line).toMatch(/: /);
  });

  it('puts the town the player is in first, and only when they’re in one', () => {
    const world = tutorialWorld(2);
    const stats = Object.values(allTownStats(world));
    const [town] = stats;
    const { sections } = townStatsPanel(world, stats, { id: town.townId, name: 'Somewhere' });
    expect(sections[0].title).toBe("Somewhere (you're here)");
    expect(sections[0].lines).toContain(`Population: ${town.population}`);
    expect(sections.slice(1)).toEqual(townStatsPanel(world, stats).sections);
  });

  it('lists every business kind on its own line', () => {
    const world = tutorialWorld(2);
    const { sections } = townStatsPanel(world, Object.values(allTownStats(world)));
    const businesses = sections.find((s) => s.title === 'Businesses')!.lines;
    expect(businesses).toContain('Farms: 2');
    expect(businesses).toContain('Banks: 1');
    expect(businesses.filter((l) => l.includes(': ')).length).toBeGreaterThanOrEqual(15);
  });

  it('gives the council figures for the county', () => {
    const world = tutorialWorld(2);
    const { sections } = townStatsPanel(world, Object.values(allTownStats(world)));
    expect(sections.find((s) => s.title === 'Council')!.lines.some((l) => l.startsWith('Council treasuries: '))).toBe(true);
  });
});
