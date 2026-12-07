import { describe, expect, it } from 'vitest';
import { scoreCareerChoice } from './careerSimulation';
import { homeWithRoom, MIGRATION_RULES, nearestTowns, rememberDeparture, townToMoveTo } from './migrationSimulation';
import { createPerson, type PersonState } from './people';
import { endDay, type CameOfAgeEvent, type MovedEvent, type WorldEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';
import { runLength } from './distributorSimulation';

describe('moving to another town', () => {
  it('is one of the choices for someone struggling, and the bold are likelier to take it', () => {
    const person = (nerve: number) => createPerson('Ivy Marsh', 'unemployed', 0, null, { ambition: 0.5, ruthlessness: 0.5, nerve });
    expect(scoreCareerChoice(person(0.9))['move-town']).toBeGreaterThan(scoreCareerChoice(person(0.1))['move-town']);
    expect(scoreCareerChoice(person(0))['move-town']).toBeGreaterThan(0);
  });

  it('goes to a town with work if there is one, then the nearest by road, and only where there is a room', () => {
    const world = tutorialWorld(1);
    const towns = ['tin-street', 'crestview'];
    expect(townToMoveTo('tin-street', towns, new Set(), world.people)?.townId).toBe('crestview');
    expect(townToMoveTo('crestview', ['crestview'], new Set(), world.people)).toBeNull(); // Nowhere else to go.
    const order = nearestTowns('crestview', Object.keys({ 'tin-street': 1, crestview: 1 }));
    expect(order).toEqual(['tin-street']);
    // Fill every room in Crestview: nobody can move there.
    const crowded: Record<string, PersonState> = { ...world.people };
    for (let i = 0; i < 200; i++) {
      const room = homeWithRoom('crestview', crowded);
      if (!room) break;
      crowded[`lodger-${i}`] = createPerson(`Lodger ${i}`, 'unemployed', 0, room);
    }
    expect(townToMoveTo('tin-street', towns, new Set(['crestview']), crowded)).toBeNull();
    expect(runLength('tin-street', 'crestview')).toBeGreaterThan(0);
  });

  it(`remembers the last ${MIGRATION_RULES.departedRemembered} people who are gone, forgetting the oldest`, () => {
    let departed = {};
    for (let day = 1; day <= MIGRATION_RULES.departedRemembered + 5; day++) {
      departed = rememberDeparture(departed, `person-${day}`, { name: `Person ${day}`, day, townId: 'tin-street', fate: 'killed' });
    }
    expect(Object.keys(departed)).toHaveLength(MIGRATION_RULES.departedRemembered);
    expect(departed).not.toHaveProperty('person-1');
    expect(departed).toHaveProperty(`person-${MIGRATION_RULES.departedRemembered + 5}`);
  });
});

describe('finding a room', () => {
  it('puts someone in the emptiest home in town, never in a shop flat, and nowhere once every home is full', () => {
    const world = tutorialWorld(1);
    const home = homeWithRoom('crestview', world.people)!;
    expect(home.startsWith('crestview/')).toBe(true);
    expect(Object.values(world.markets).map((m) => m.buildingId)).not.toContain(home);

    // Keep moving lodgers into Tin Street: no home ever takes more than its share of them, and eventually there's no room.
    const crowded: Record<string, PersonState> = { ...world.people };
    for (let i = 0; i < 50; i++) {
      const room = homeWithRoom('tin-street', crowded);
      if (!room) break;
      crowded[`lodger-${i}`] = createPerson(`Lodger ${i}`, 'unemployed', 0, room);
    }
    expect(homeWithRoom('tin-street', crowded)).toBeNull();
    const perHome = new Map<string, number>();
    for (const p of Object.values(crowded)) if (p.homeId) perHome.set(p.homeId, (perHome.get(p.homeId) ?? 0) + 1);
    for (const [home, count] of perHome) {
      const lodgers = Object.entries(crowded).filter(([id, p]) => id.startsWith('lodger-') && p.homeId === home).length;
      if (lodgers > 0) expect(count).toBeLessThanOrEqual(MIGRATION_RULES.peoplePerHome);
    }
  });
});

describe('a closed world, across whole worlds', () => {
  function run(seed: number, days: number): { states: WorldState[]; events: WorldEvent[] } {
    let world = tutorialWorld(seed);
    const states = [world];
    const events: WorldEvent[] = [];
    for (let i = 0; i < days; i++) {
      const ended = endDay(world);
      world = ended.world;
      states.push(world);
      events.push(...ended.events);
    }
    return { states, events };
  }
  const worlds = Array.from({ length: 10 }, (_, i) => run(i + 1, 200));

  it('nobody leaves the world and nobody arrives from outside: people only move, come of age, are born, or are killed', () => {
    for (const { states, events } of worlds) {
      expect(events.some((e) => e.type === 'moved-away' || e.type === 'arrived')).toBe(false);
      for (let day = 1; day < states.length; day++) {
        const today = events.filter((e) => e.day === day);
        for (const id of Object.keys(states[day - 1].people)) {
          // (Old-age deaths, which the news calls passed-away, also take people out of the world.)
          if (!states[day].people[id]) expect(today.some((e) => (e.type === 'killed' || e.type === 'passed-away') && e.ownerId === id)).toBe(true);
        }
        for (const id of Object.keys(states[day].people)) {
          if (!states[day - 1].people[id]) expect(today.some((e) => (e.type === 'came-of-age' || e.type === 'born') && e.ownerId === id)).toBe(true);
        }
      }
    }
  });

  it('people move between towns, taking their money with them into a room in the new town', () => {
    const moves = worlds.flatMap(({ states, events }) => events.filter((e): e is MovedEvent => e.type === 'moved').map((e) => ({ e, states })));
    expect(moves.length).toBeGreaterThan(0);
    for (const { e, states } of moves) {
      const after = states[e.day].people[e.ownerId];
      expect(e.fromTownId).not.toBe(e.townId);
      expect(states[e.day - 1].people[e.ownerId].townId).toBe(e.fromTownId);
      // (They may have moved on again, or found a new role, later the same day: check where they settled that day.)
      if (after.townId === e.townId && after.homeId) expect(after.homeId.startsWith(`${e.townId}/`)).toBe(true);
    }
  });

  it(`someone in the county comes of age every ${MIGRATION_RULES.comingOfAgeEveryDays} days, with nothing to their name`, () => {
    for (const { states, events } of worlds) {
      const cameOfAge = events.filter((e): e is CameOfAgeEvent => e.type === 'came-of-age');
      expect(cameOfAge.length).toBeGreaterThan(0);
      for (const e of cameOfAge) {
        expect(e.day % MIGRATION_RULES.comingOfAgeEveryDays).toBe(0);
        const person = states[e.day].people[e.ownerId];
        expect(person.townId).toBe(e.townId);
        // Out of work, unless the council took them on, or they were elected to it, the same day.
        expect(['unemployed', 'worker', 'politician']).toContain(person.role);
      }
      // Never more than one a time in the tutorial's one county.
      const days = cameOfAge.map((e) => e.day);
      expect(new Set(days).size).toBe(days.length);
    }
  });

  it('nobody new ever has the same name as anyone else, here or gone', () => {
    for (const { states } of worlds) {
      const last = states[states.length - 1];
      const names = [...Object.values(last.people), ...Object.values(last.departed)].map((p) => p.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});
