import { describe, expect, it } from 'vitest';
import { describeWorldEvent, endDay, type ElectionDayEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

const nameOf = (id: string) => id;

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

describe('election days in the world', () => {
  it('nothing votes before day 50', () => {
    let world = tutorialWorld(1);
    for (let i = 0; i < 49; i++) {
      const { events, world: next } = endDay(world);
      expect(events.filter((e) => e.type === 'election-day')).toEqual([]);
      world = next;
    }
    expect(world.day).toBe(50);
  });

  it("a town's election day news counts the people in town who can vote", () => {
    // Tutorial towns are sorted: Crestview votes on day 50, Tin Street on day 51.
    const world = runDays(tutorialWorld(1), 50);
    expect(world.day).toBe(51);
    const { events, world: after } = endDay(world);
    const vote = events.find((e): e is ElectionDayEvent => e.type === 'election-day' && e.townId === 'tin-street');
    expect(vote).toBeDefined();
    // (Counted after the day's moves and births, since the vote is at the day's end.)
    const expected = Object.values(after.people).filter((p) => p.townId === 'tin-street' && p.jailedUntil === null).length;
    expect(vote!.electors).toBe(expected);
    expect(describeWorldEvent(vote!, nameOf)).toContain('Election day in Tin Street');
  });

  it('the county has its Federal election on day 75, when no town votes', () => {
    const world = runDays(tutorialWorld(1), 74);
    expect(world.day).toBe(75);
    const { events } = endDay(world);
    const federal = events.filter((e): e is ElectionDayEvent => e.type === 'election-day' && e.townId === null);
    expect(federal).toHaveLength(1);
    expect(events.filter((e) => e.type === 'election-day' && e.townId !== null)).toHaveLength(0);
    expect(describeWorldEvent(federal[0], nameOf)).toContain('Federal election day');
  });

  it('a councillor who is no longer in the world leaves the council when the day ends', () => {
    const world = tutorialWorld(1);
    const council = world.councils['crestview'];
    const haunted = { ...world, councils: { ...world.councils, crestview: { ...council, councillors: ['nobody-here'], mayor: 'nobody-here' } } };
    const after = endDay(haunted).world.councils['crestview'];
    expect(after.councillors).toEqual([]);
    expect(after.mayor).toBeNull();
  });

  it('a council keeps its policies, councillors and mayor from one day to the next', () => {
    const world = tutorialWorld(1);
    const policies = { salesTaxPercent: 3, allowancePerDay: 12, freeHealthcare: true };
    const set = { ...world, councils: { ...world.councils, crestview: { ...world.councils.crestview, policies, councillors: ['marta'], mayor: 'marta' } } };
    const after = runDays(set, 3).councils.crestview;
    expect(after.policies).toEqual(policies);
    expect(after.councillors).toEqual(['marta']);
    expect(after.mayor).toBe('marta');
  });
});
