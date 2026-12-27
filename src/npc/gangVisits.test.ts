import { describe, expect, it } from 'vitest';
import { endDay, type WorldState } from '../simulation/world';
import { planVisits, VISIT_TIMING, type VisitScript } from './gangVisits';
import { tutorialWorld } from '../simulation/tutorialWorld';

/** Every day of several worlds: the world at the start of the day, and that day's planned visits. */
function days(seeds: number[], length: number): { world: WorldState; visits: VisitScript[]; events: ReturnType<typeof endDay>['events'] }[] {
  const out = [];
  for (const seed of seeds) {
    let world = tutorialWorld(seed);
    for (let i = 0; i < length; i++) {
      const ended = endDay(world);
      out.push({ world, visits: planVisits(world, ended.events), events: ended.events });
      world = ended.world;
    }
  }
  return out;
}

// Seeds 10 and 11 have arrests: since Tin Street's two empty shops (2026-12-13), a creature store there often arms the
// owners, and the Crew rarely gets as far as being investigated.
const all = days([1, 2, 3, 4, 5, 6, 10, 11], 300);
const visits = all.flatMap((d) => d.visits);

describe('planning the day ahead', () => {
  it('works, because running a day twice gives exactly the same events', () => {
    const world = tutorialWorld(5);
    expect(endDay(world).events).toEqual(endDay(world).events);
  });
});

describe('gang visits', () => {
  it('every shop a gang comes to collect from gets a visit', () => {
    for (const { visits: today, events } of all) {
      const visited = new Set(events.filter((e) => e.type === 'protection' || e.type === 'police-visit' || (e.type === 'guard-fight' && !e.atWar && !e.inPerson)).map((e) => e.marketId));
      expect(new Set(today.map((v) => v.marketId))).toEqual(visited);
    }
  });

  it('starts with the gang naming its price, and only lets people who are there speak', () => {
    for (const visit of visits) {
      expect(visit.lines[0].text).toMatch(/^Collection day\.( \d+ coins\.)?$/);
      expect(visit.gangIds).toContain(visit.lines[0].speakerId);
      const cast = new Set([visit.ownerId, ...visit.gangIds, visit.officerId]);
      for (const line of visit.lines) expect(cast.has(line.speakerId)).toBe(true);
    }
  });

  it('happens during the day, spread out, with at most two gang members coming (plus anyone arrested)', () => {
    for (const visit of visits) {
      expect(visit.startsAt).toBeGreaterThanOrEqual(VISIT_TIMING.firstAt);
      expect(visit.startsAt).toBeLessThanOrEqual(VISIT_TIMING.lastAt);
      expect(visit.gangIds.length).toBeLessThanOrEqual(VISIT_TIMING.membersWhoCome + (visit.arrestedId ? 1 : 0));
    }
  });

  it('shows what the simulation decided: payments, refusals, robberies and wreckings', () => {
    for (const { visits: today, events } of all) {
      for (const e of events) {
        if (e.type !== 'protection') continue;
        const visit = today.find((v) => v.marketId === e.marketId)!;
        const said = visit.lines.map((l) => l.text);
        if (e.paid) expect(said).toContain('Here. Now leave me be.');
        else expect(said.some((t) => t.startsWith('Not a penny'))).toBe(true);
        const effect = visit.lines.find((l) => l.effect)?.effect;
        expect(effect).toBe(e.punishment === 'wrecked' ? 'wrecked' : e.punishment ? 'robbed' : undefined);
      }
    }
  });

  it('brings the officer when the owner paid for protection, and has them turn the gang away or look the other way', () => {
    let seen = 0;
    for (const { visits: today, events } of all) {
      for (const e of events) {
        if (e.type !== 'police-visit') continue;
        seen++;
        const visit = today.find((v) => v.marketId === e.marketId)!;
        expect(visit.officerId).toBe(e.officerId);
        const officerSaid = visit.lines.filter((l) => l.speakerId === e.officerId).map((l) => l.text);
        expect(officerSaid[0]).toBe(e.lookedAway ? "Didn't see a thing." : "This shop's under my protection. Move along.");
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('ends with the officer taking someone away when there is an arrest', () => {
    let arrests = 0;
    for (const { visits: today, events } of all) {
      for (const e of events) {
        if (e.type !== 'investigation' || !e.arrestedId) continue;
        arrests++;
        const visit = today.find((v) => v.marketId === e.marketId)!;
        expect(visit.arrestedId).toBe(e.arrestedId);
        expect(visit.gangIds).toContain(e.arrestedId);
        const last = visit.lines[visit.lines.length - 1];
        expect(last.speakerId).toBe(e.officerId);
        expect(last.text).toMatch(/you're coming with me\.$/);
      }
    }
    expect(arrests).toBeGreaterThan(0);
  });
});
