import { describe, expect, it } from 'vitest';
import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { DEFAULT_PLAYER } from '../player/character';
import { TUPPENCE } from './chapter8Lines';
import { RESEARCHER_ID, withResearcher } from './firstLegendary';
import { allFreed, beatGuard, BUYER, BUYERS_WALK, COUNCIL_BUILDING, decideFate, endsChapter8, fateOf, fateQuestion, freeGroup, GROUP_SPOTS, groupOfHost, groupsLeft, guardsLeft, hostOf, hostsBeaten, isIslandGone, isIslandOpen, isLaunchDue, isSold, islandObjective, ISLAND_BEATS, launched, nextIslandScene, nuker, PATROLS, playedIslandScene, withNuker, type Fate } from './island';
import { ASHORE_WITH, COUNCILLORS, AFTER_SALE, BIDDING, BUYER_LEAVES, FATE_SURE, FREED_BY_FIGHT, GROUPS, GUESTS, HOST_IDS, ISLAND_GUARDS, ISLAND_HOSTS, NUKE_CAPTIONS, SOLD, STRUCK } from './islandLines';
import { SHOWDOWN_KEY } from './partnership';
import { withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';
import { CHAPTER_8_BEATS } from './submarine';
import { SIDE_KEY } from './townHallChoice';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const near = () => true;
const start = (outcome: 'won' | 'lost' = 'won'): StoryState =>
  withResearcher(
    withRival({ ...newStory(), chapter: 8, done: Object.values(CHAPTER_8_BEATS), choices: { [SIDE_KEY]: 'gang', [SHOWDOWN_KEY]: outcome } }, { ...DEFAULT_PLAYER, name: 'Max' }),
    { ...DEFAULT_PLAYER, name: 'Wren' },
  );
const freed = (story: StoryState) => GROUPS.reduce((s, g) => freeGroup(s, g.id), story);
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));
const creature = (id: string, level: number): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health: level });

describe('the rescue', () => {
  it('frees the groups one at a time, and the guards are beaten for good', () => {
    let story = start();
    expect(isIslandOpen(story)).toBe(true);
    expect(isIslandOpen({ ...story, done: [] })).toBe(false);
    GROUPS.forEach((g, i) => {
      expect(allFreed(story)).toBe(false);
      expect(islandObjective(story, { aboard: false, ashore: true })?.targets).toHaveLength(GROUPS.length - i);
      // Nothing can happen to the island while anyone is still on it.
      expect(decideFate(story, 'nuked')).toBe(story);
      story = reload(freeGroup(story, g.id));
    });
    expect(allFreed(story)).toBe(true);
    expect(groupsLeft(story)).toEqual([]);
    for (const g of ISLAND_GUARDS) story = beatGuard(story, g.id);
    expect(guardsLeft(story)).toEqual([]);
  });

  it('has a place for every group and a patrol for every guard', () => {
    for (const g of GROUPS) expect(GROUP_SPOTS[g.id], g.id).toHaveLength(g.people.length);
    for (const g of ISLAND_GUARDS) expect(PATROLS[g.id].length, g.id).toBeGreaterThan(1);
    const ids = [...GROUPS.flatMap((g) => g.people), ...ISLAND_GUARDS, ...GUESTS, ...COUNCILLORS].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('getting the groups away', () => {
  it('takes a host for all but those who are simply told to go, and each is a guest on the island until beaten', () => {
    for (const g of GROUPS) expect(hostOf(g.id) !== null, g.id).toBe(g.way !== 'free');
    for (const id of HOST_IDS) {
      const { name, occupation } = GUESTS.find((g) => g.id === id)!;
      expect(ISLAND_HOSTS[groupOfHost(id).id]).toMatchObject({ id, name, occupation });
      expect(hostsBeaten(start())).not.toContain(id);
      expect(hostsBeaten(freeGroup(start(), groupOfHost(id).id))).toEqual([id]);
    }
  });

  it('sells the woman on the block once the pen is empty, and the player takes her back from her buyer', () => {
    expect(isSold(start())).toBe(false);
    const story = reload(freeGroup(start(), 'kitchen'));
    expect(isSold(story)).toBe(true);
    const at = { x: 5, y: 6 };
    const goal = islandObjective(story, { aboard: false, ashore: true, buyerAt: at })!;
    expect(goal.text).toContain(BUYER.name);
    expect(goal.targets[0]).toEqual({ tile: at });
    expect(islandObjective(story, { aboard: false, ashore: true })!.targets[0]).toEqual({ tile: BUYERS_WALK[0] });
    expect(groupOfHost(BUYER.id).people).toHaveLength(1);
    expect(isSold(reload(freeGroup(story, 'block')))).toBe(false);
    expect(isSold(decideFate(freed(start()), 'nuked'))).toBe(false);
  });
});

describe('Baby Nuke', () => {
  it('is used by the strongest creature that knows it, or the strongest there is', () => {
    const dragon = creature('dragon', 20);
    const legend = creature('titanolith', 85);
    expect(nuker([legend, dragon])).toEqual({ creature: dragon, knows: true });
    expect(nuker([creature('rhino', 9), legend])).toEqual({ creature: legend, knows: false });
    expect(nuker([])).toBeNull();
    expect(fateQuestion([legend, dragon])).toContain('Dragon');
    expect(fateQuestion([legend])).toContain('NUCLEAR MATERIAL');
  });

  it.each([['nuked', 'won'], ['nuked', 'lost'], ['reported', 'won'], ['reported', 'lost']] as const)('%s (the rival fight %s): the island goes, everyone is safe, and the chapter ends', (fate: Fate, outcome) => {
    let story = reload(decideFate(freed(start(outcome)), fate));
    expect(fateOf(story)).toBe(fate);
    // The choice stands, and there's no going back.
    expect(decideFate(story, fate === 'nuked' ? 'reported' : 'nuked')).toBe(story);
    expect(isIslandOpen(story)).toBe(false);
    expect(isIslandGone(story)).toBe(false);
    if (fate === 'reported') {
      expect(isLaunchDue(story)).toBe(false);
      expect(nextIslandScene(story, player, () => false)).toBeNull();
      const telling = nextIslandScene(story, player, near)!;
      expect(telling).toMatchObject({ beatId: ISLAND_BEATS.telling, buildingId: COUNCIL_BUILDING!.id });
      expect(endsChapter8(telling)).toBe(false);
      story = reload(playedIslandScene(story, telling));
    }
    expect(isLaunchDue(story)).toBe(true);
    expect(nextIslandScene(story, player, near)).toBeNull();
    story = reload(launched(story));
    expect(isLaunchDue(story)).toBe(false);
    expect(isIslandGone(story)).toBe(true);
    const ending = nextIslandScene(story, player, near)!;
    expect(endsChapter8(ending)).toBe(true);
    expect(ending.actorIds).toContain(TUPPENCE.id);
    expect(ending.actorIds.includes(RESEARCHER_ID)).toBe(outcome === 'won');
    for (const { speakerId, text } of ending.lines) {
      expect(['player', ...ending.actorIds]).toContain(speakerId);
      expect(text).not.toMatch(/[{}]|undefined/);
    }
    story = reload(playedIslandScene(story, ending));
    expect(story.chapter).toBe(9);
    expect(isIslandGone(story)).toBe(true);
    expect(nextIslandScene(story, player, near)).toBeNull();
    expect(islandObjective(story, { aboard: false, ashore: false })).toBeNull();
  });

  it('leaves no gap in any line', () => {
    const party = [creature('dragon', 20)];
    const plain = [...GROUPS.flatMap((g) => g.says), ...GUESTS.flatMap((g) => g.says), ...BIDDING.flat(), ...AFTER_SALE, ...SOLD, ...STRUCK, ...FREED_BY_FIGHT, BUYER_LEAVES, ...[...ISLAND_GUARDS, ...Object.values(ISLAND_HOSTS)].flatMap((g) => [...g.challenge, ...g.beaten, g.notReady]), ...Object.values(FATE_SURE), fateQuestion(party), ...Object.values(NUKE_CAPTIONS).flat().map((l) => withNuker(l, party))];
    for (const line of plain) expect(line).not.toMatch(/[{}]|undefined/);
    for (const line of ASHORE_WITH) expect(line.replace('{name}', '')).not.toMatch(/[{}]/);
  });
});
