import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { createWorldState } from '../simulation/world';
import { freezeBusinesses, lotsLeft, settleLot } from '../simulation/frozenAssets';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { seededRandom } from '../world/wildRoaming';
import { creatureAt, playHybrids } from './hybridBattle.testkit';
import { CHAPTER_9_BEATS } from './manhunt';
import { championTeam, foughtFor, froze, isFreezeDue, isSaleOn, lotsObjective, lotsOpen, nextChampion } from './pitLots';
import { CHAMPIONS } from './pitLotsLines';
import { markDone, newStory, parseStory, type StoryState } from './storyState';

const hunted = markDone({ ...newStory(), chapter: 9 }, CHAPTER_9_BEATS.wanted);

describe('fighting for the frozen businesses', () => {
  it('freezes once, sends the player to every pit, and is over when each has been fought at', () => {
    const plain = withPlayer(createWorldState(7));
    const ids = Object.keys(plain.markets).sort().filter((id, i) => i % 8 === 0 && plain.markets[id].kind !== 'bank');
    let world = freezeBusinesses({ ...plain, markets: { ...plain.markets, ...Object.fromEntries(ids.map((id) => [id, { ...plain.markets[id], ownerId: PLAYER_ID }])) } });
    expect(isFreezeDue(hunted)).toBe(true);
    expect(isFreezeDue({ ...newStory(), chapter: 9 })).toBe(false);
    expect(lotsOpen(world, hunted)).toEqual([]);
    let story: StoryState = parseStory(JSON.parse(JSON.stringify(froze(hunted))));
    expect(isFreezeDue(story)).toBe(false);
    const met = new Set<string>();
    for (let won = true; lotsOpen(world, story).length > 0; won = !won) {
      const [lot] = lotsLeft(world);
      expect(lotsObjective(world, story)?.targets).toHaveLength(lotsLeft(world).length);
      met.add(nextChampion(story).champion.id);
      world = settleLot(world, lot.townId, won);
      story = parseStory(JSON.parse(JSON.stringify(foughtFor(story, lot.townId))));
    }
    expect(met.size).toBeGreaterThan(1);
    expect(lotsObjective(world, story)).toBeNull();
    expect(isSaleOn(markDone(story, CHAPTER_9_BEATS.council))).toBe(false);
  });

  it('has five champions with real creatures and something to say', () => {
    expect(new Set(CHAMPIONS.map((c) => c.id)).size).toBe(5);
    for (const { team, challenge, beaten, gloats } of CHAMPIONS) {
      expect(team.length).toBeGreaterThanOrEqual(5);
      expect(team.length).toBeLessThanOrEqual(6);
      for (const id of team) expect(getSpecies(id).id).toBe(id);
      for (const line of [challenge, beaten, gloats]) expect(line).toMatch(/\S/);
    }
  });

  it('gets harder every time: a good team usually wins, but could lose the last, and one Legendary is never enough', () => {
    const legends = [creatureAt('abyssaur', 54), creatureAt('titanolith', 57), creatureAt('tempestrix', 62), creatureAt('volcanoth', 67)];
    const party = [...legends, creatureAt('terragator', 35), creatureAt('hydroctopus', 35)];
    const random = seededRandom('champions');
    let story: StoryState = froze(hunted);
    const rates = CHAMPIONS.map((_, i) => {
      const rate = (mine: typeof party) => Array.from({ length: 150 }, () => playHybrids(mine, championTeam(story, party), random).won).filter(Boolean).length / 150;
      const both = [rate(party), rate([legends[3]])];
      story = foughtFor(story, `town-${i}`);
      return both;
    });
    expect(rates[0][0]).toBeGreaterThan(0.9);
    expect(rates[4][0]).toBeGreaterThan(0.6);
    expect(rates[4][0]).toBeLessThan(0.92);
    for (const [, alone] of rates) expect(alone).toBeLessThan(0.2);
  });

  it("isn't fooled by a giant with three babies", () => {
    const giant = [creatureAt('volcanoth', 67), ...['terragator', 'hydroctopus', 'pterohawk'].map((id) => creatureAt(id, 4))];
    const random = seededRandom('babies');
    const story = froze(hunted);
    const won = Array.from({ length: 150 }, () => playHybrids(giant, championTeam(story, giant), random).won).filter(Boolean).length / 150;
    expect(won).toBeLessThan(0.4);
  });
});
