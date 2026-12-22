import { describe, expect, it } from 'vitest';
import { mustSwitch, startBattle, switchCreature, takeTurn } from '../battle/battle';
import { createCreature, movesOf, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { parseAsciiMap } from '../world/tiles';
import { buildingById, WORLD_MAP } from '../world/worldMap';
import { COLOSSEUM, COLOSSEUM_BEATS } from './colosseum';
import { caughtFirst, LEGENDARY_LEVEL, metResearcher, RESEARCHER_ID, withResearcher } from './firstLegendary';
import { beatSqueezer, dumplingLines, healingLine, isJuiceScene, isSqueezeId, JUICE_BAR_AGAIN_SCENE, JUICE_BEATS, juiceBar, juiceObjective, nextJuiceScene, nextSqueezer, noteJuiceBar, playedJuiceScene, squeezersBeaten, startsSqueezeFight } from './juiceGang';
import { DUMPLING, GRANNY_ID, JUICE_GANG } from './juiceGangLines';
import { teamOf } from './roadTrainers';
import { withRival } from './rockBottom';
import { markDone, newStory, parseStory, type StoryState } from './storyState';
import { SIDE_KEY, type Side } from './townHallChoice';

const world = withPlayer(createWorldState(7), 'millwick');
const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const at = { isNear: () => true, hasCreature: true, justLost: false };
const before = (side: Side) =>
  caughtFirst(metResearcher(withResearcher(withRival({ ...newStory(), chapter: 6, choices: { [SIDE_KEY]: side } }, { ...DEFAULT_PLAYER, name: 'Max' }), { ...DEFAULT_PLAYER, name: 'Wren' }), 'care'));
const hunting = (side: Side = 'gang') => markDone(before(side), COLOSSEUM_BEATS.comfort);
const beatAll = (story: StoryState) => JUICE_GANG.reduce((s, f) => beatSqueezer(s, f.id), story);
const creature = (id: string, level: number): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health: level });

describe('the juice bar', () => {
  it("is under a shop in the Colosseum's town that isn't the player's, a walk away, and stays put", () => {
    const story = noteJuiceBar(world, hunting());
    const bar = juiceBar(world, story)!;
    expect(buildingById(bar)).toMatchObject({ townId: COLOSSEUM!.townId, kind: 'storefront' });
    expect(findPath(parseAsciiMap(WORLD_MAP), COLOSSEUM!.door, buildingById(bar).door)).not.toBeNull();
    const [id, market] = Object.entries(world.markets).find(([, m]) => m.buildingId === bar)!;
    const bought = { ...world, markets: { ...world.markets, [id]: { ...market, ownerId: PLAYER_ID } } };
    expect(juiceBar(bought, hunting())).not.toBe(bar);
    expect(juiceBar(bought, story)).toBe(bar);
    expect(noteJuiceBar(world, before('gang'))).toEqual(before('gang'));
  });
});

describe('the end of Chapter 6', () => {
  it('waits for the Colosseum to be over', () => {
    expect(nextJuiceScene(world, before('gang'), player, at)).toBeNull();
    expect(juiceObjective(world, before('gang'))).toBeNull();
    expect(nextJuiceScene(world, hunting(), player, { ...at, isNear: () => false })).toBeNull();
    expect(nextJuiceScene(world, hunting(), player, { ...at, hasCreature: false })).toBeNull();
  });

  it.each([
    ['gang', 'Abyssaur', 'the Volcano', 'the Blue Lagoon'],
    ['politicians', 'Volcanoth', 'the Blue Lagoon', 'the Volcano'],
  ] as const)('siding with the %s: the fights, then the boss gives up the other three, and Chapter 7 begins', (side, mine, third, caught) => {
    let story = noteJuiceBar(world, hunting(side));
    const first = nextJuiceScene(world, story, player, at)!;
    expect(first.beatId).toBe(JUICE_BEATS.bar);
    expect(first.actorIds).toEqual(expect.arrayContaining([RESEARCHER_ID, ...JUICE_GANG.map((f) => f.id)]));
    expect(startsSqueezeFight(first)).toBe(true);
    story = playedJuiceScene(story, first);
    const said = first.lines.map((l) => l.text);

    // One beaten, then a loss: they stay beaten, and nothing plays until the player has walked away.
    story = beatSqueezer(story, nextSqueezer(story)!.id);
    said.push(healingLine(story, player, true), healingLine(story, player, false), ...dumplingLines(story, player));
    expect(nextJuiceScene(world, story, player, { ...at, justLost: true })).toBeNull();
    const again = nextJuiceScene(world, story, player, at)!;
    expect(again.beatId).toBe(JUICE_BAR_AGAIN_SCENE);
    expect(again.actorIds).not.toContain(JUICE_GANG[0].id);
    expect(playedJuiceScene(story, again)).toBe(story);
    expect(squeezersBeaten(story)).toBe(1);
    expect(juiceObjective(world, story)?.text).toContain('(1/4)');

    story = parseStory(JSON.parse(JSON.stringify(beatAll(story))));
    const reveal = nextJuiceScene(world, story, player, at)!;
    expect(reveal.beatId).toBe(JUICE_BEATS.reveal);
    const secret = reveal.lines.map((l) => l.text).join(' ');
    for (const word of [mine, 'earth one', 'cave in the Great Forest', 'air one', 'ring of trees', third]) expect(secret).toContain(word);
    expect(secret).not.toContain(caught);
    said.push(...again.lines.map((l) => l.text), secret);
    for (const line of said) expect(line).not.toMatch(/[{}]|undefined/);
    for (const s of [first, again, reveal]) expect(isJuiceScene(s)).toBe(true);

    story = playedJuiceScene(story, reveal);
    expect(story.chapter).toBe(7);
    expect(nextJuiceScene(world, story, player, at)).toBeNull();
    expect(juiceObjective(world, story)).toBeNull();
  });
});

describe('the Squeeze', () => {
  it('are real creatures, getting stronger, with the boss last and Dumpling her last', () => {
    expect(JUICE_GANG[JUICE_GANG.length - 1].id).toBe(GRANNY_ID);
    const granny = teamOf(JUICE_GANG[JUICE_GANG.length - 1]);
    expect(granny[granny.length - 1]).toMatchObject({ speciesId: DUMPLING.speciesId, level: DUMPLING.level });
    expect(DUMPLING.level).toBeLessThan(LEGENDARY_LEVEL);
    for (const f of JUICE_GANG) {
      expect(isSqueezeId(f.id)).toBe(true);
      for (const c of f.team) expect(getSpecies(c.speciesId)).toBeDefined();
    }
  });

  it('can be beaten by a team with the Legendary in it, healed between fights', () => {
    let seed = 3;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rate = (party: Creature[], foes: Creature[]) => {
      let won = 0;
      for (let i = 0; i < 400; i++) {
        let s = startBattle(party[0], foes[0], party, undefined, foes);
        while (s.outcome === 'ongoing') {
          s = mustSwitch(s) ? switchCreature(s, s.party.findIndex((c) => c.health > 0), random).state : takeTurn(s, movesOf(s.player)[Math.floor(random() * 4)], random).state;
        }
        if (s.outcome === 'won') won++;
      }
      return won / 400;
    };
    const rest = ['terragator', 'hydroctopus', 'pterohawk', 'vulcanstag', 'mastowolf'].map((id) => creature(id, 18));
    for (const legend of ['volcanoth', 'abyssaur']) {
      const rates = JUICE_GANG.map((f) => [rate([creature(legend, LEGENDARY_LEVEL), ...rest], teamOf(f)), rate([creature(legend, LEGENDARY_LEVEL)], teamOf(f)), rate([...rest, creature('falcon', 18)], teamOf(f))]);
      console.info(`RATES ${legend} (full team, Legendary alone, no Legendary): ${JSON.stringify(rates)}`);
      for (const [full] of rates) expect(full).toBeGreaterThan(0.7);
    }
  });
});
