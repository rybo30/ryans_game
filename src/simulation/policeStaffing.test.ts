import { describe, expect, it } from 'vitest';
import { bribesForRank, mayJoinForce, officersWanted, payOfficers, promoteOfficers, salaryAt, STAFFING_RULES, staffPolice } from './policeStaffing';
import { checkWorld } from './healthChecks';
import { createCouncil } from './councilSimulation';
import { tutorialWorld } from './tutorialWorld';
import { endDay, type WorldEvent, type WorldState } from './world';
import type { PersonState } from './people';

function person(role: PersonState['role'], jailedUntil: number | null = null): PersonState {
  return { name: 'x', role, bank: 0, homeless: false, homeId: null, townId: 'town', traits: { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 }, notoriety: 0, jailedUntil, creatures: [] } as unknown as PersonState;
}

describe('how many officers a town wants', () => {
  it('one for every 20 residents, at least one in a town with anyone, none in an empty one', () => {
    expect(officersWanted(0)).toBe(0);
    expect(officersWanted(1)).toBe(1);
    expect(officersWanted(19)).toBe(1);
    expect(officersWanted(20)).toBe(1);
    expect(officersWanted(59)).toBe(2);
    expect(officersWanted(200)).toBe(10);
  });
});

describe('who can join the force', () => {
  it('the jobless and working, when free; never the player, a councillor, a gang member or someone in the cells', () => {
    expect(mayJoinForce('a', person('unemployed'))).toBe(true);
    expect(mayJoinForce('a', person('worker'))).toBe(true);
    expect(mayJoinForce('a', person('gang-member'))).toBe(false);
    expect(mayJoinForce('a', person('politician'))).toBe(false);
    expect(mayJoinForce('a', person('worker', 5))).toBe(false);
    expect(mayJoinForce('player', person('unemployed'))).toBe(false);
  });
});

describe('pay and rank', () => {
  it('a higher rank earns more, and the council pays as far as its treasury goes', () => {
    expect(salaryAt(1)).toBeGreaterThan(salaryAt(0));
    const council = { ...createCouncil(), treasury: salaryAt(0) * 2 + 1 };
    const paid = payOfficers(council, [{ id: 'a', rank: 0 }, { id: 'b', rank: 0 }, { id: 'c', rank: 0 }]);
    expect(paid.payments.map((p) => p.personId)).toEqual(['a', 'b']);
    expect(paid.council.treasury).toBe(1);
  });

  it('promotion needs the bribes for each rank in turn, and stops at the top rank', () => {
    expect(bribesForRank(1)).toBe(STAFFING_RULES.bribesPerRank);
    expect(bribesForRank(2)).toBe(STAFFING_RULES.bribesPerRank * 3);
    const visit = (officerId: string, bribe: number) => ({ type: 'police-visit', day: 1, officerId, bribe, lookedAway: true, gangReaction: null } as unknown as WorldEvent);
    const people = { a: person('officer') };
    const bribes = Array.from({ length: bribesForRank(1) }, () => visit('a', 10));
    const once = promoteOfficers({ a: { id: 'a', beats: {}, rank: 0, bribesTaken: 0 } }, people, bribes, 2);
    expect(once.officers.a.rank).toBe(1);
    expect(once.events).toEqual([expect.objectContaining({ type: 'police-change', change: 'promoted', rank: 1, ownerId: 'a' })]);
    const top = promoteOfficers({ a: { id: 'a', beats: {}, rank: 0, bribesTaken: 1000 } }, people, [], 2);
    expect(top.officers.a.rank).toBe(STAFFING_RULES.maxRank);
  });

  it('a turned-away visit with no bribe counts for nothing', () => {
    const people = { a: person('officer') };
    const honest = { type: 'police-visit', day: 1, officerId: 'a', bribe: 0, lookedAway: false, gangReaction: 'backed-off' } as unknown as WorldEvent;
    expect(promoteOfficers({ a: { id: 'a', beats: {}, rank: 0, bribesTaken: 0 } }, people, [honest], 1).officers.a.bribesTaken).toBe(0);
  });
});

describe('staffing in the world', () => {
  it('staffs police to population each day, and never leaves a town short of its wanted count or the books wrong', () => {
    let world: WorldState = tutorialWorld(2);
    const events: WorldEvent[] = [];
    for (let day = 0; day < 60; day++) {
      const ended = endDay(world);
      events.push(...ended.events);
      world = ended.world;
      expect(checkWorld(world)).toEqual([]);
    }
    expect(events.some((e) => e.type === 'police-pay')).toBe(true);
  }, 120_000);

  it("an officer is let go when the town has more officers than its population asks for", () => {
    const base = tutorialWorld(2);
    const town = [...base.towns][0];
    // A second officer in the town, so it has more than it wants.
    const extra = Object.keys(base.people).sort().find((id) => base.people[id].townId === town && mayJoinForce(id, base.people[id]));
    expect(extra).toBeDefined();
    const world = { ...base, people: { ...base.people, [extra!]: { ...base.people[extra!], role: "officer" as const } }, officers: { ...base.officers, [extra!]: { id: extra!, beats: {}, rank: 0, bribesTaken: 0 } } };
    const officerIds = Object.keys(world.officers).filter((id) => world.people[id].townId === town);
    // Move every non-officer out of the town, so its population is only its officers.
    const people = Object.fromEntries(Object.entries(world.people).map(([id, p]) => [id, p.townId === town && !world.officers[id] ? { ...p, townId: "elsewhere" } : p]));
    expect(officerIds.length).toBeGreaterThan(officersWanted(officerIds.length));
    const result = staffPolice({ ...world, people });
    const left = result.events.filter((e) => e.type === "police-change" && e.change === "left");
    expect(left.length).toBe(officerIds.length - officersWanted(officerIds.length));
    expect(result.world.officers[(left[0] as { ownerId: string }).ownerId]).toBeUndefined();
  });
});
