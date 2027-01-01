import { describe, expect, it } from 'vitest';
import { mustSwitch, NO_BOOST, startBattle, switchCreature, takeTurn, useItem } from '../battle/battle';
import { createCreature, movesOf, type Creature } from '../creatures/creature';
import { CREATURES, getSpecies, LEGENDARIES } from '../creatures/creatures';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { parseAsciiMap } from '../world/tiles';
import { gateOf, WORLD_MAP } from '../world/worldMap';
import { CHALLENGE_AGAIN_SCENE, COLOSSEUM, COLOSSEUM_BEATS, colosseumObjective, honestLevel, isColosseumScene, juicingLines, lostAtColosseum, nextColosseumScene, PENGUIN, playedColosseumScene, rivalTeam, startsColosseumFight } from './colosseum';
import { caughtFirst, LEGENDARY_LEVEL, metResearcher, RESEARCHER_ID, withResearcher } from './firstLegendary';
import { RIVAL_ID, withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';
import { SIDE_KEY } from './townHallChoice';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const met: StoryState = metResearcher(
  withResearcher(withRival({ ...newStory(), chapter: 6, choices: { [SIDE_KEY]: 'gang' } }, { ...DEFAULT_PLAYER, name: 'Max' }), { ...DEFAULT_PLAYER, name: 'Wren' }),
  'care',
);
const ready = caughtFirst(met);
const at = { isNear: () => true, hasCreature: true, backedDown: false };
const creature = (id: string, level: number): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health: level });

function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe('the fight at the Colosseum', () => {
  it("can't be won, by any team, however lucky and however much medicine it has", () => {
    const random = dice(5);
    const all = [...CREATURES, ...LEGENDARIES].map((c) => c.id);
    let sawPenguin = 0;
    for (let i = 0; i < 1500; i++) {
      // From one little creature to six Legendary-strength ones.
      const party = Array.from({ length: 1 + Math.floor(random() * 6) }, () => creature(all[Math.floor(random() * all.length)], 1 + Math.floor(random() * (i % 2 ? 25 : LEGENDARY_LEVEL * 1.5))));
      const team = rivalTeam(party);
      let s = startBattle(party[0], team[0], party, { ...NO_BOOST, opponentCannotMiss: true }, team);
      let medicine = 20;
      let turns = 0;
      while (s.outcome === 'ongoing') {
        expect(turns++).toBeLessThan(2000);
        const others = s.party.flatMap((c, j) => (j !== s.active && c.health > 0 ? [j] : []));
        // Half the players always hit, with their best move; the rest roll.
        const roll = i % 4 < 2 ? () => 0 : random;
        if (mustSwitch(s)) s = switchCreature(s, others[0], roll).state;
        else if (medicine > 0 && s.player.health < s.player.level && random() < 0.4) (medicine--, (s = useItem(s, 'medicine', roll).state));
        else if (others.length > 0 && random() < 0.1) s = switchCreature(s, others[0], roll).state;
        else s = takeTurn(s, movesOf(s.player)[Math.floor(random() * 4)], roll).state;
      }
      expect(s.outcome).toBe('lost');
      if (s.wild.speciesId === PENGUIN) sawPenguin++;
    }
    expect(sawPenguin).toBeGreaterThan(700);
  });

  it('a team with the Legendary always gets to see the penguin', () => {
    const random = dice(9);
    // (Fire or water: the two the player can have by then.)
    for (const legend of LEGENDARIES.filter((l) => l.type === 'fire' || l.type === 'water')) {
      for (let i = 0; i < 200; i++) {
        const party = [creature(legend.id, LEGENDARY_LEVEL)];
        const team = rivalTeam(party);
        let s = startBattle(party[0], team[0], party, { ...NO_BOOST, opponentCannotMiss: true }, team);
        while (s.outcome === 'ongoing') s = takeTurn(s, movesOf(s.player)[0], random).state;
        expect(s.wild.speciesId).toBe(PENGUIN);
      }
    }
  });

  it("the honest creatures are no stronger than the player's best", () => {
    expect(honestLevel([creature('dragon', 9)])).toBe(9);
    expect(honestLevel([creature('dragon', 80)])).toBe(14);
  });
});

describe('the Colosseum scenes', () => {
  it('begin once the first Legendary is caught, at a door the player can walk to', () => {
    expect(nextColosseumScene(met, player, at)).toBeNull();
    expect(colosseumObjective(met)).toBeNull();
    expect(colosseumObjective(ready)?.text).toContain('Max is waiting');
    expect(nextColosseumScene(ready, player, { ...at, isNear: () => false })).toBeNull();
    expect(nextColosseumScene(ready, player, { ...at, hasCreature: false })).toBeNull();
    expect(findPath(parseAsciiMap(WORLD_MAP), gateOf('millwick'), COLOSSEUM!.door)).not.toBeNull();
  });

  it('go: challenge, fight, brag, researcher, and then no more', () => {
    let story = ready;
    const first = nextColosseumScene(story, player, at)!;
    expect(first).toMatchObject({ beatId: COLOSSEUM_BEATS.challenge, actorIds: [RIVAL_ID] });
    expect(startsColosseumFight(first)).toBe(true);
    story = playedColosseumScene(story, first);

    // Backed down: nothing until the player has walked off and come back.
    expect(nextColosseumScene(story, player, { ...at, backedDown: true })).toBeNull();
    const again = nextColosseumScene(story, player, at)!;
    expect(again.beatId).toBe(CHALLENGE_AGAIN_SCENE);
    expect(startsColosseumFight(again)).toBe(true);
    expect(playedColosseumScene(story, again)).toBe(story);

    story = parseStory(JSON.parse(JSON.stringify(lostAtColosseum(story))));
    expect(colosseumObjective(story)).toBeNull();
    const away = { ...at, isNear: () => false };
    const brag = nextColosseumScene(story, player, away)!;
    expect(brag).toMatchObject({ beatId: COLOSSEUM_BEATS.brag, actorIds: [RIVAL_ID] });
    expect(startsColosseumFight(brag)).toBe(false);
    story = playedColosseumScene(story, brag);
    const comfort = nextColosseumScene(story, player, away)!;
    expect(comfort).toMatchObject({ beatId: COLOSSEUM_BEATS.comfort, actorIds: [RESEARCHER_ID] });
    story = playedColosseumScene(story, comfort);
    expect(nextColosseumScene(story, player, at)).toBeNull();

    const said = [first, again, brag, comfort].flatMap((s) => s.lines.map((l) => l.text)).concat(juicingLines(story, player));
    for (const line of said) expect(line).not.toMatch(/[{}]/);
    for (const s of [first, again, brag, comfort]) expect(isColosseumScene(s)).toBe(true);
  });
});
