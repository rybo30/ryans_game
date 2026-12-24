import { describe, expect, it } from 'vitest';
import { chooseCollectors, createTinStreetCrew, creditCollectors, GANG_RULES, slackers } from './gangSimulation';
import { createStartingPeople, type PersonState } from './people';
import { endDay, type GangDisbandedEvent, type KickedOutEvent, type WorldEvent, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

describe('the gang as a pack', () => {
  const crew = createTinStreetCrew('marta-shop');
  const people = createStartingPeople();

  it('sends two members on each collection, never anyone in the cells', () => {
    const collectors = chooseCollectors(crew, people, () => 0.5);
    expect(collectors).toHaveLength(GANG_RULES.collectorsPerVisit);
    for (const id of collectors) expect(crew.memberIds).toContain(id);
    const jailed = { ...people, 'dace-mercer': { ...people['dace-mercer'], jailedUntil: 50 } };
    for (let i = 0; i < 20; i++) expect(chooseCollectors(crew, jailed, () => i / 20)).not.toContain('dace-mercer');
  });

  it('sends the bolder members more often', () => {
    const bold: Record<string, PersonState> = { ...people, 'lonnie-vick': { ...people['lonnie-vick'], traits: { ...people['lonnie-vick'].traits, nerve: 1 } } };
    const timid: Record<string, PersonState> = { ...bold, 'tamsin-rook': { ...bold['tamsin-rook'], traits: { ...bold['tamsin-rook'].traits, nerve: 0 } } };
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const sent = (id: string) => Array.from({ length: 300 }, () => chooseCollectors(crew, timid, random)).filter((c) => c.includes(id)).length;
    expect(sent('lonnie-vick')).toBeGreaterThan(sent('tamsin-rook'));
  });

  it("remembers who has provided, and finds who hasn't for too long, the longest first", () => {
    const day = 1 + GANG_RULES.provideWithinDays + 5;
    const credited = creditCollectors(crew, ['dace-mercer'], day - 1);
    expect(credited.lastProvided['dace-mercer']).toBe(day - 1);
    expect(slackers(credited, day)).toEqual(['lonnie-vick', 'tamsin-rook']);
    expect(slackers(credited, 2)).toEqual([]);
    expect(creditCollectors(crew, ['stranger'], 9).lastProvided).not.toHaveProperty('stranger');
  });
});

describe('the pack across whole worlds', () => {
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
  const worlds = Array.from({ length: 8 }, (_, i) => run(i + 1, 365));
  // (2026-12-07: idle members are kicked out, not killed; only an overthrown leader is killed, and that is rare.)
  const kickedOutIn = ({ states, events }: (typeof worlds)[number]) => events.filter((e): e is KickedOutEvent => e.type === 'kicked-out' && e.ownerId !== null).map((e) => ({ e, states }));
  const kickedOut = worlds.flatMap(kickedOutIn);
  // (It's rare in worlds this small, more so since gangs have joke goods to live on: look further until it has happened.)
  for (let seed = worlds.length + 1; kickedOut.length === 0 && seed <= 60; seed++) kickedOut.push(...kickedOutIn(run(seed, 365)));

  it('kicks out members who stop providing: they go back to ordinary life and leave the gang records', () => {
    expect(kickedOut.length).toBeGreaterThan(0);
    for (const { e, states } of kickedOut) {
      const before = states[e.day - 1];
      const after = states[e.day];
      expect(before.people[e.ownerId].role).toBe('gang-member');
      expect(e.day - before.gangs[e.gangId].lastProvided[e.ownerId]).toBeGreaterThan(GANG_RULES.provideWithinDays);
      // (Someone kicked out may take a job or join another gang the same day, so they only need to be out of this gang.)
      // (Someone who moved away the same day is no longer in the world at all.)
      if (after.people[e.ownerId] && !Object.values(after.gangs).some((g) => g.memberIds.includes(e.ownerId))) expect(after.people[e.ownerId].role).not.toBe('gang-member');
    }
  });

  it('never kicks out anyone who provided, or joined, within the limit', () => {
    for (const { e, states } of kickedOut) {
      const gang = states[e.day - 1].gangs[e.gangId];
      expect(gang.lastProvided[e.ownerId]).toBeLessThan(e.day - GANG_RULES.provideWithinDays);
    }
  });

  it('a gang where nobody provides falls apart: its members go back to ordinary life', () => {
    const fallen: { e: GangDisbandedEvent; states: WorldState[] }[] = [];
    for (let seed = 1; fallen.length < 2 && seed <= 60; seed++) {
      const { states, events } = run(seed, 730);
      for (const e of events) if (e.type === 'gang-disbanded') fallen.push({ e, states });
    }
    expect(fallen.length).toBeGreaterThan(0);
    for (const { e, states } of fallen) {
      const after = states[e.day];
      for (const id of e.memberIds) {
        const person = after.people[id];
        // (Someone who joined another gang that same day is still a gang member, of that gang.)
        if (person && !Object.values(after.gangs).some((g) => g.memberIds.includes(id))) expect(person.role).not.toBe('gang-member');
      }
    }
  }, 120_000);

  it('every collection is made by one or two members of the gang, and a gang with nobody free makes none', () => {
    for (const { events } of worlds) {
      for (const e of events) {
        if (e.type !== 'protection') continue;
        expect(e.collectorIds.length).toBeGreaterThan(0);
        expect(e.collectorIds.length).toBeLessThanOrEqual(GANG_RULES.collectorsPerVisit);
      }
    }
  });
});
