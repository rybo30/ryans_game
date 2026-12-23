import { describe, expect, it } from 'vitest';
import { describeEvent, startBattle, takeTurn } from '../battle/battle';
import { withMoves, type Creature } from '../creatures/creature';
import { CREATURES, HYBRIDS, isLegendary } from '../creatures/creatures';
import { STRONG_AGAINST } from '../creatures/elements';
import { DEFAULT_PLAYER } from '../player/character';
import { seededRandom } from '../world/wildRoaming';
import { COUNCIL_PETS, COUNCIL_RIVAL, COUNCIL_SEATS, isInChamber } from '../world/councilRoom';
import { COUNCIL, POLICE_CHIEF } from './chapter9Lines';
import { creatureAt, playHybrids } from './hybridBattle.testkit';
import { foughtHybrids, HYBRID_BEATS, HYBRID_LEVEL, hybridAlly, hybridObjective, HYBRIDS_AGAIN_SCENE, hybridsLeft, nextHybridScene, playedHybridScene, startsHybridBattle } from './hybrids';
import { CHAPTER_9_BEATS, isCouncilOpen } from './manhunt';
import { LEGENDARY_LEVEL, withResearcher } from './firstLegendary';
import { SHOWDOWN_KEY } from './partnership';
import { RIVAL_ID, withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const start: StoryState = withRival({ ...newStory(), chapter: 9, done: [CHAPTER_9_BEATS.wanted, CHAPTER_9_BEATS.council] }, { ...DEFAULT_PLAYER, name: 'Max' });
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));
const inChamber = { inChamber: true, hasCreature: true };
const hit = () => 0;

describe('the glow', () => {
  const [hybrid] = hybridsLeft(start);

  it('soaks up all but a quarter of any attack until an Air move hits, then nothing is strong or weak against it', () => {
    for (const [id, move] of [['sharky', 'bubble-bazooka'], ['dragon', 'flamethrower'], ['rhino', 'horn-charge']] as const) {
      const c = creatureAt(id, 40);
      const lit = takeTurn(startBattle(c, hybrid), move, hit);
      expect(lit.state.wild.glow).toBe(true);
      expect(lit.events[0]).toMatchObject({ glow: 'lit', effectivenessPercent: 25 });
      const { glow: _lit, ...dark } = hybrid;
      const out = takeTurn(startBattle(c, dark), move, hit);
      expect(out.events[0]).toMatchObject({ effectivenessPercent: 100 });
      expect(out.events[0]).not.toHaveProperty('glow');
      expect(HYBRID_LEVEL - out.state.wild.health).toBeGreaterThan(3 * (HYBRID_LEVEL - lit.state.wild.health));
    }
  });

  it('is blown out for good by the first Air move that hits, and not by one that misses', () => {
    const falcon = creatureAt('falcon', 40);
    const missed = takeTurn(startBattle(falcon, hybrid), 'claws', () => 0.999);
    expect(missed.state.wild.glow).toBe(true);
    const gust = takeTurn(startBattle(falcon, hybrid), 'claws', hit);
    expect(gust.state.wild.glow).toBeUndefined();
    expect(describeEvent(gust.events[0], startBattle(falcon, hybrid), true)[1]).toBe("WHOOSH! Their Bearnacle's glow blows out like a candle!");
    expect(takeTurn(gust.state, 'claws', hit).events[0]).not.toHaveProperty('glow');
  });

  it('goes out for a taught Air move too', () => {
    const taught = withMoves(creatureAt('rhino', 40), ['horn-charge', 'claws']);
    expect(takeTurn(startBattle(taught, hybrid), 'claws', hit).state.wild.glow).toBeUndefined();
  });
});

describe('the five hybrids', () => {
  it('are five, one per councillor, a lower level than any Legendary, and never found anywhere else', () => {
    const five = hybridsLeft(start);
    expect(five.map((c) => c.speciesId)).toEqual(['bearnacle', 'crocamel', 'coop', 'jaggededge', 'tigron']);
    expect(five).toHaveLength(COUNCIL.length);
    expect(HYBRID_LEVEL).toBeLessThan(LEGENDARY_LEVEL);
    for (const h of HYBRIDS) {
      expect(CREATURES.some((c) => c.id === h.id) || isLegendary(h.id)).toBe(false);
      // Super effective against two types, and never Air.
      const beats = new Set([h.type, h.secondType!].flatMap((t) => STRONG_AGAINST[t]));
      expect(beats.size).toBe(2);
      expect(beats.has('air')).toBe(false);
    }
    const spots = [...COUNCIL_PETS, ...COUNCIL_SEATS, COUNCIL_RIVAL];
    expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(spots.length);
    for (const s of COUNCIL_PETS) expect(isInChamber(s)).toBe(true);
  });

  it('come out, stay beaten across tries, and once all five are down the Chief calls an election', () => {
    expect(nextHybridScene({ ...start, done: [CHAPTER_9_BEATS.wanted] }, player, inChamber)).toBeNull();
    expect(nextHybridScene(start, player, { ...inChamber, inChamber: false })).toBeNull();
    const met = nextHybridScene(start, player, inChamber)!;
    expect(met.beatId).toBe(HYBRID_BEATS.met);
    expect(startsHybridBattle(met)).toBe(true);
    let story = reload(playedHybridScene(start, met));
    expect(hybridObjective(story, { inside: false })?.text).toContain('(0/5)');
    story = reload(foughtHybrids(story, hybridsLeft(story).map((c, i) => ({ ...c, health: i < 2 ? 0 : 5 }))));
    expect(hybridObjective(story, { inside: true })?.text).toContain('(2/5)');
    // The ones left are fresh, and glowing again.
    expect(hybridsLeft(story)).toHaveLength(3);
    for (const c of hybridsLeft(story)) expect(c).toMatchObject({ health: HYBRID_LEVEL, glow: true });
    const again = nextHybridScene(story, player, inChamber)!;
    expect(again.beatId).toBe(HYBRIDS_AGAIN_SCENE);
    expect(startsHybridBattle(again)).toBe(true);
    expect(playedHybridScene(story, again)).toBe(story);
    story = reload(foughtHybrids(story, hybridsLeft(story).map((c) => ({ ...c, health: 0 }))));
    const ending = nextHybridScene(story, player, inChamber)!;
    expect(ending.beatId).toBe(HYBRID_BEATS.ending);
    expect(startsHybridBattle(ending)).toBe(false);
    for (const scene of [met, again, ending]) {
      for (const { speakerId, text } of scene.lines) {
        expect(['player', ...COUNCIL.map((c) => c.id), RIVAL_ID, POLICE_CHIEF.id]).toContain(speakerId);
        expect(['player', ...scene.actorIds]).toContain(speakerId);
        expect(text).not.toMatch(/[{}]|undefined/);
      }
    }
    story = reload(playedHybridScene(story, ending));
    expect(story.chapter).toBe(10);
    expect(isCouncilOpen(story)).toBe(false);
    expect(nextHybridScene(story, player, inChamber)).toBeNull();
    expect(hybridObjective(story, { inside: true })).toBeNull();
  });
});

describe('the battle', () => {
  const TRIES = 200;
  const legends = [creatureAt('volcanoth', 85), creatureAt('abyssaur', 80), creatureAt('titanolith', 90)];
  const tempestrix = creatureAt('tempestrix', 95);
  const wins = (party: readonly Creature[]) => {
    const random = seededRandom('hybrids');
    return Array.from({ length: TRIES }, () => playHybrids(party, hybridsLeft(start), random).won).filter(Boolean).length / TRIES;
  };

  it('is won with Air, not with strength alone, and never by one creature (without the researcher)', () => {
    // All four Legendaries and a couple of weak Air creatures: nearly always.
    expect(wins([tempestrix, creatureAt('falcon', 45), creatureAt('aerocondor', 45), ...legends])).toBeGreaterThan(0.9);
    // Just the Legendaries, with Tempestrix leading: usually.
    expect(wins([tempestrix, ...legends])).toBeGreaterThan(0.6);
    // No Air at all, or Tempestrix by itself: hardly ever.
    expect(wins([...legends, creatureAt('dragon', 60), creatureAt('rhino', 60)])).toBeLessThan(0.1);
    expect(wins([tempestrix])).toBeLessThan(0.2);
  });

  it('has no help from the researcher if they left, and no reviving if they stayed', () => {
    const stayed = { ...withResearcher(start, { ...DEFAULT_PLAYER, name: 'Wren' }), choices: { ...withResearcher(start, { ...DEFAULT_PLAYER, name: 'Wren' }).choices, [SHOWDOWN_KEY]: 'won' } };
    expect(hybridAlly(stayed)).toMatchObject({ name: 'Wren', revives: 0 });
    expect(hybridAlly({ ...stayed, choices: { ...stayed.choices, [SHOWDOWN_KEY]: 'lost' } })).toBeUndefined();
  });
});
