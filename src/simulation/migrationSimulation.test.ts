import { describe, expect, it } from 'vitest';
import { scoreCareerChoice } from './careerSimulation';
import { homeWithRoom, MIGRATION_RULES, rememberDeparture } from './migrationSimulation';
import { createPerson, type PersonState } from './people';
import { endDay, type ArrivedEvent, type MovedAwayEvent, type WorldEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

describe('leaving town', () => {
  it('is one of the choices for someone struggling, and the bold are likelier to take it', () => {
    const person = (nerve: number) => createPerson('Ivy Marsh', 'unemployed', 0, null, { ambition: 0.5, ruthlessness: 0.5, nerve });
    expect(scoreCareerChoice(person(0.9))['leave-town']).toBeGreaterThan(scoreCareerChoice(person(0.1))['leave-town']);
    expect(scoreCareerChoice(person(0))['leave-town']).toBeGreaterThan(0);
  });

  it(`remembers the last ${MIGRATION_RULES.departedRemembered} people who left, forgetting the oldest`, () => {
    let departed = {};
    for (let day = 1; day <= MIGRATION_RULES.departedRemembered + 5; day++) {
      departed = rememberDeparture(departed, `person-${day}`, { name: `Person ${day}`, day, townId: 'tin-street', fate: 'left' });
    }
    expect(Object.keys(departed)).toHaveLength(MIGRATION_RULES.departedRemembered);
    expect(departed).not.toHaveProperty('person-1');
    expect(departed).toHaveProperty(`person-${MIGRATION_RULES.departedRemembered + 5}`);
  });
});

describe('finding a room', () => {
  it('puts a newcomer in the emptiest home in town, never in a shop flat, and nowhere once every home is full', () => {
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

describe('people coming and going across whole worlds', () => {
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

  it('people leave and newcomers arrive, and the population changes over time', () => {
    const left = worlds.flatMap(({ events }) => events.filter((e) => e.type === 'moved-away'));
    const arrived = worlds.flatMap(({ events }) => events.filter((e) => e.type === 'arrived'));
    expect(left.length).toBeGreaterThan(0);
    expect(arrived.length).toBeGreaterThan(0);
    expect(worlds.some(({ states }) => Object.keys(states[200].people).length !== Object.keys(states[0].people).length)).toBe(true);
  });

  it('only the broke and jobless leave, and once gone they are remembered but play no part', () => {
    for (const { states, events } of worlds) {
      for (const e of events.filter((e): e is MovedAwayEvent => e.type === 'moved-away')) {
        const before = states[e.day - 1].people[e.ownerId];
        const after = states[e.day];
        expect(before.role).toBe('unemployed');
        expect(after.people[e.ownerId]).toBeUndefined();
        if (after.departed[e.ownerId]) expect(after.departed[e.ownerId]).toMatchObject({ name: before.name, day: e.day, townId: e.townId, fate: 'left' });
        for (const gang of Object.values(after.gangs)) expect(gang.memberIds).not.toContain(e.ownerId);
        for (const market of Object.values(after.markets)) {
          expect(market.ownerId).not.toBe(e.ownerId);
          expect(market.workers.map((w) => w.personId)).not.toContain(e.ownerId);
        }
      }
    }
  });

  it('newcomers belong to the town they came to, with a little money and a room if there is one', () => {
    for (const { states, events } of worlds) {
      for (const e of events.filter((e): e is ArrivedEvent => e.type === 'arrived')) {
        const person = states[e.day].people[e.ownerId];
        expect(person).toBeDefined();
        expect(states[e.day - 1].people[e.ownerId]).toBeUndefined();
        expect(person.townId).toBe(e.townId);
        if (person.homeId) expect(person.homeId.startsWith(`${e.townId}/`)).toBe(true);
      }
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
