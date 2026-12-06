import { describe, expect, it } from 'vitest';
import { describeWorldEvent, endDay, type ElectionDayEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

const nameOf = (id: string) => id;

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

describe('election days in the world', () => {
  it("a town's election day news counts the people in town who can vote", () => {
    const world = tutorialWorld(1);
    expect(world.day).toBe(1);
    // Tin Street and Crestview are sorted: Crestview votes on day 50, Tin Street on day 1.
    const { events } = endDay(world);
    const vote = events.find((e): e is ElectionDayEvent => e.type === 'election-day' && e.townId === 'tin-street');
    expect(vote).toBeDefined();
    const expected = Object.values(world.people).filter((p) => p.townId === 'tin-street' && p.jailedUntil === null).length;
    expect(vote!.electors).toBe(expected);
    expect(describeWorldEvent(vote!, nameOf)).toContain('Election day in Tin Street');
  });

  it('the county has its Federal election on day 25, when no town votes', () => {
    const world = runDays(tutorialWorld(1), 24);
    expect(world.day).toBe(25);
    const { events } = endDay(world);
    const federal = events.filter((e): e is ElectionDayEvent => e.type === 'election-day' && e.townId === null);
    expect(federal).toHaveLength(1);
    expect(events.filter((e) => e.type === 'election-day' && e.townId !== null)).toHaveLength(0);
    expect(describeWorldEvent(federal[0], nameOf)).toContain('Federal election day');
  });
});
