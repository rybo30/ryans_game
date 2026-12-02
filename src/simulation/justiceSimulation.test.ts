import { describe, expect, it } from 'vitest';
import { newRacket } from './gangSimulation';
import {
  addNotoriety,
  arrestChance,
  fadeNotoriety,
  isHireable,
  isJailed,
  isReleased,
  JUSTICE_RULES,
  sentence,
} from './justiceSimulation';
import { createPerson, createStartingPeople, type Traits } from './people';
import { endDay, type InvestigationEvent, type WorldEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

const someone = (bank: number) => createPerson('Milo Kettle', 'gang-member', bank, 'crestview/building-5-6');
const officer = (ruthlessness: number): Traits => ({ ambition: 0.5, ruthlessness, nerve: 0.5 });

describe('arrests', () => {
  it('an honest officer is far likelier to arrest someone than a bent one', () => {
    expect(arrestChance(officer(0.15), false)).toBeGreaterThan(0.5);
    expect(arrestChance(officer(0.8), false)).toBeLessThan(0.15);
  });

  it('an officer the gang is paying never arrests anyone', () => {
    expect(arrestChance(officer(0), true)).toBe(0);
  });

  it('someone who can pay is fined and ruins their name', () => {
    const { person, paid, jailed } = sentence(someone(100), 20);
    expect(jailed).toBe(false);
    expect(paid).toBe(JUSTICE_RULES.fine);
    expect(person).toMatchObject({ bank: 100 - JUSTICE_RULES.fine, notoriety: JUSTICE_RULES.notorietyForArrest, jailedUntil: null });
  });

  it("someone who can't pay hands over what they have and goes to the cells", () => {
    const { person, paid, jailed } = sentence(someone(25), 20);
    expect(jailed).toBe(true);
    expect(paid).toBe(25);
    expect(person).toMatchObject({ bank: 0, jailedUntil: 20 + JUSTICE_RULES.jailDays });
    expect(isJailed(person)).toBe(true);
    expect(isReleased(person, 20 + JUSTICE_RULES.jailDays - 1)).toBe(false);
    expect(isReleased(person, 20 + JUSTICE_RULES.jailDays)).toBe(true);
  });
});

describe('reputation', () => {
  it("shop owners won't hire the notorious, or anyone in the cells", () => {
    const clean = createPerson('Ivy Marsh', 'unemployed', 0, null);
    expect(isHireable(clean)).toBe(true);
    expect(isHireable(addNotoriety(clean, JUSTICE_RULES.unhireableFrom))).toBe(false);
    expect(isHireable({ ...clean, jailedUntil: 30 })).toBe(false);
  });

  it('notoriety never goes above the maximum', () => {
    expect(addNotoriety(someone(0), 500).notoriety).toBe(JUSTICE_RULES.maxNotoriety);
  });

  it("fades a little each day for anyone out of the gangs, but not for gang members", () => {
    const known = addNotoriety(createPerson('Ivy Marsh', 'unemployed', 0, null), 10);
    expect(fadeNotoriety(known).notoriety).toBe(10 - JUSTICE_RULES.notorietyFadesPerDay);
    expect(fadeNotoriety(addNotoriety(someone(0), 10)).notoriety).toBe(10);
    expect(fadeNotoriety(createPerson('Ivy Marsh', 'unemployed', 0, null)).notoriety).toBe(0);
  });

  it('the starting Tin Street Crew are already known for it', () => {
    expect(createStartingPeople()['dace-mercer'].notoriety).toBeGreaterThan(0);
    expect(createStartingPeople().marta.notoriety).toBe(0);
  });
});

describe('justice across whole worlds', () => {
  function run(seed: number, days: number): { states: WorldState[]; events: WorldEvent[] } {
    // The Tin Street Crew also squeeze a Crestview shop, so both officers have crimes to look into.
    const start = tutorialWorld(seed);
    const crew = start.gangs['tin-street-crew'];
    const crestShop = Object.keys(start.markets).find((id) => id.startsWith('crestview-shop-'))!;
    let world: WorldState = { ...start, gangs: { ...start.gangs, [crew.id]: { ...crew, rackets: { ...crew.rackets, [crestShop]: newRacket(0) } } } };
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
  const worlds = Array.from({ length: 16 }, (_, i) => run(i + 1, 365));
  const investigations = worlds.flatMap(({ events }) => events.filter((e): e is InvestigationEvent => e.type === 'investigation'));

  it('every robbery and wrecking is looked into, by the officer who polices that town', () => {
    for (const { events } of worlds) {
      const crimes = events.filter((e) => e.type === 'protection' && e.punishment !== null);
      expect(events.filter((e) => e.type === 'investigation')).toHaveLength(crimes.length);
    }
    for (const i of investigations) {
      expect(i.officerId).toBe(i.marketId.startsWith('crestview-') ? 'officer-hale' : 'officer-pike');
    }
    expect(investigations.some((i) => i.officerId === 'officer-hale')).toBe(true);
  });

  it('honest Officer Hale makes arrests far more often than bent Officer Pike', () => {
    const rate = (id: string) => {
      const cases = investigations.filter((i) => i.officerId === id);
      return cases.filter((i) => i.arrestedId).length / Math.max(1, cases.length);
    };
    expect(rate('officer-hale')).toBeGreaterThan(rate('officer-pike') * 2);
  });

  it("someone jailed leaves their gang, is out of sight until released, and nobody will hire them", () => {
    let jailings = 0;
    for (const { states, events } of worlds) {
      for (const jailed of events.filter((e): e is InvestigationEvent => e.type === 'investigation' && e.jailed)) {
        jailings++;
        const id = jailed.arrestedId!;
        const after = states[jailed.day];
        expect(after.gangs[jailed.gangId]?.memberIds ?? []).not.toContain(id);
        expect(isJailed(after.people[id])).toBe(true);
        expect(isHireable(after.people[id])).toBe(false);
        const release = events.find((e) => e.type === 'released' && e.ownerId === id && e.day > jailed.day);
        if (release) expect(release.day).toBe(jailed.day + JUSTICE_RULES.jailDays);
      }
    }
    expect(jailings).toBeGreaterThan(0);
  });

  it('nobody is ever hired with a bad name', () => {
    for (const { states, events } of worlds) {
      for (const hired of events.filter((e) => e.type === 'job' && e.change === 'hired')) {
        if (hired.type !== 'job') continue;
        expect(isHireable(states[hired.day - 1].people[hired.workerId])).toBe(true);
      }
    }
  });
});
