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
import { createPerson, createStartingPeople, type PersonState, type Traits } from './people';
import { endDay, type InvestigationEvent, type WorldEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

const someone = (bank: number) => createPerson('Milo Kettle', 'gang-member', bank, 'crestview/building-5-6');
const officer = (ruthlessness: number): Traits => ({ ambition: 0.5, ruthlessness, nerve: 0.5 });

describe('arrests', () => {
  it('an honest officer is far likelier to arrest someone than a bent one', () => {
    expect(arrestChance(officer(0.15), false)).toBeGreaterThan(0.5);
    expect(arrestChance(officer(0.8), false)).toBeLessThan(0.2);
  });

  it('an officer the gang is paying never arrests anyone', () => {
    expect(arrestChance(officer(0), true)).toBe(0);
  });

  it('someone who can pay is fined and ruins their name', () => {
    const { person, paid } = sentence(someone(100));
    expect(paid).toBe(JUSTICE_RULES.fine);
    expect(person).toMatchObject({ bank: 100 - JUSTICE_RULES.fine, notoriety: JUSTICE_RULES.notorietyForArrest, jailedUntil: null });
  });

  it("someone who can't pay hands over what they have, and still never goes to the cells", () => {
    const { person, paid } = sentence(someone(5));
    expect(paid).toBe(5);
    expect(person).toMatchObject({ bank: 0, jailedUntil: null, notoriety: JUSTICE_RULES.notorietyForArrest });
    expect(sentence(someone(-3)).paid).toBe(0);
  });

  it('anyone still in the cells from an old save is let out when their time is up', () => {
    const inside = { ...someone(0), jailedUntil: 30 };
    expect(isJailed(inside)).toBe(true);
    expect(isReleased(inside, 29)).toBe(false);
    expect(isReleased(inside, 30)).toBe(true);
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
    expect(fadeNotoriety(known, 1).notoriety).toBe(10 - JUSTICE_RULES.notorietyFadesPerDay);
    expect(fadeNotoriety(addNotoriety(someone(0), 10), 1).notoriety).toBe(10);
    expect(fadeNotoriety(createPerson('Ivy Marsh', 'unemployed', 0, null), 1).notoriety).toBe(0);
  });

  it('hardly fades at all for someone who has killed for money: years, not weeks', () => {
    let killer: PersonState = { ...addNotoriety(createPerson('Ivy Marsh', 'unemployed', 0, null), 100), hits: 1 };
    for (let day = 1; day <= 365; day++) killer = fadeNotoriety(killer, day);
    expect(killer.notoriety).toBe(64);
    expect(isHireable(killer)).toBe(false);
    // The player's comes down by 1 every day, even in a gang; and by 5, as ever, if they've killed nobody.
    expect(fadeNotoriety({ ...someone(0), notoriety: 100, hits: 3 }, 1, true).notoriety).toBe(99);
    expect(fadeNotoriety({ ...createPerson('You', 'worker', 0, null), notoriety: 50 }, 1, true).notoriety).toBe(45);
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

  it('only a robbery or wrecking that an officer of that town saw is ever looked into, and plenty never are', () => {
    let crimes = 0;
    for (const { states, events } of worlds) {
      const done = events.filter((e) => e.type === 'protection' && e.punishment !== null);
      crimes += done.length;
      const seen = events.filter((e): e is InvestigationEvent => e.type === 'investigation');
      for (const i of seen) {
        expect(done.some((e) => e.marketId === i.marketId && e.day === i.day)).toBe(true);
        const [now, before] = [states[i.day], states[i.day - 1]];
        const market = now.markets[i.marketId] ?? before.markets[i.marketId];
        expect([now, before].some((w) => w.people[i.officerId]?.townId === market.buildingId.split('/')[0])).toBe(true);
      }
    }
    expect(investigations.length).toBeGreaterThan(crimes * 0.15);
    expect(investigations.length).toBeLessThan(crimes * 0.75);
    expect(investigations.some((i) => i.officerId === 'officer-hale')).toBe(true);
  });

  it('honest Officer Hale makes arrests far more often than bent Officer Pike', () => {
    const rate = (id: string) => {
      const cases = investigations.filter((i) => i.officerId === id);
      return cases.filter((i) => i.arrestedId).length / Math.max(1, cases.length);
    };
    expect(rate('officer-hale')).toBeGreaterThan(rate('officer-pike') * 2);
  });

  it('nobody arrested goes to the cells: they pay a small fine and stay with the gang, with a name nobody will hire', () => {
    let arrests = 0;
    for (const { states, events } of worlds) {
      for (const arrest of events.filter((e): e is InvestigationEvent => e.type === 'investigation' && e.arrestedId !== null)) {
        arrests++;
        const id = arrest.arrestedId!;
        const after = states[arrest.day];
        // (The pack can kill an arrested member the same day: nobody left to check.)
        if (!after.people[id]) continue;
        expect(arrest.jailed).toBe(false);
        expect(arrest.fine).toBeLessThanOrEqual(JUSTICE_RULES.fine);
        expect(isJailed(after.people[id])).toBe(false);
        if (after.people[id].role === 'gang-member') expect(isHireable(after.people[id])).toBe(false);
      }
      expect(states.every((w) => Object.values(w.people).every((p) => p.jailedUntil === null))).toBe(true);
    }
    expect(arrests).toBeGreaterThan(0);
  });

  it('nobody is ever hired with a bad name', () => {
    for (const { states, events } of worlds) {
      for (const hired of events.filter((e) => e.type === 'job' && e.change === 'hired')) {
        if (hired.type !== 'job') continue;
        // (Someone who paid a media company to clean up their name that day can be hired the same day.)
        const cleaned = events.some((e) => e.type === 'media-sales' && e.day === hired.day && e.buyerIds.includes(hired.workerId));
        if (!cleaned) expect(isHireable(states[hired.day - 1].people[hired.workerId])).toBe(true);
      }
    }
  });
});
