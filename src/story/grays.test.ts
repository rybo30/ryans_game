import { describe, expect, it } from 'vitest';
import { describeEvent, startBattle, takeTurn } from '../battle/battle';
import { getSpecies, HYBRIDS } from '../creatures/creatures';
import { characterArt } from '../entities/characterArt';
import { DEFAULT_PLAYER, type MadeCharacter } from '../player/character';
import { totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldState } from '../simulation/world';
import { seededRandom } from '../world/wildRoaming';
import { lastAlly, lastFoes, winnerOf, type EndSide } from './finalFight';
import { areShipsThere, bitten, endSide, endWinner, foughtLast, graysCome, graysNotice, graysObjective, isBiteDue, isBitten, nextGraysScene, paled, pickSide, playedGraysScene, sideWaits, startsLastFight, unmasked, whoComesOut } from './grays';
import { BIGFOOT, COMMANDER, OO } from './graysLines';
import * as chapter9 from './chapter9Lines';
import * as hybrid from './hybridLines';
import { creatureAt, playHybrids } from './hybridBattle.testkit';
import * as island from './islandLines';
import * as ranch from './ranchLines';
import { RIVAL_ID, withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';

const me: MadeCharacter = { ...DEFAULT_PLAYER, name: 'Robin' };
const voted = (result: 'won' | 'lost', done = ['ch10-ending']): StoryState => withRival({ ...newStory(), chapter: 10, done, choices: { 'ch10-result': result } }, { ...DEFAULT_PLAYER, name: 'Sid' });
const plain = withPlayer(createWorldState(3, { vampires: true }));
const here = { ...plain, people: { ...plain.people, [RIVAL_ID]: { ...plain.people[PLAYER_ID], name: 'Sid' } } };
const scene = (story: StoryState, world: WorldState = here) => nextGraysScene(story, me, world)!;
const text = (story: StoryState) => scene(story).lines.map((l) => l.text).join('\n');
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));
const told = (result: 'won' | 'lost' = 'won') => playedGraysScene(voted(result), scene(voted(result)));

describe('the Greys', () => {
  it('wait until the election is over', () => {
    expect(graysCome(voted('won', []))).toBe(false);
    expect(nextGraysScene(voted('won', []), me, here)).toBeNull();
    expect(graysObjective(voted('won', []))).toBeNull();
  });

  it.each(['won', 'lost'] as const)('having %s the election: they land, the vampires come out, and the player is asked', (result) => {
    const story = voted(result);
    expect(graysObjective(story)).not.toBeNull();
    expect(text(story)).toContain('VAMPIRES');
    expect(text(story)).toContain('five hundred years');
    expect(text(story).includes('too late')).toBe(result === 'lost');
    // They come out, and only then are unmasked.
    expect(scene(story).lines.flatMap((l) => l.effect ?? [])).toEqual(['gather', 'unmask', 'roar']);
    const after = reload(told(result));
    expect(sideWaits(after) && areShipsThere(after)).toBe(true);
    expect(nextGraysScene(after, me, here)).toBeNull();
  });

  const all = (['greys', 'vampires'] as EndSide[]).flatMap((side) => [true, false].map((won) => [side, won] as const));
  it.each(all)('on the side of the %s, the fight won: %s. It is fought once, and how it ends stands', (side, won) => {
    const picked = reload(pickSide(told(), side));
    expect(endSide(picked)).toBe(side);
    expect(endSide(pickSide(picked, side === 'greys' ? 'vampires' : 'greys'))).toBe(side);
    const lined = scene(picked);
    expect(startsLastFight(lined)).toBe(true);
    // (Closed before the fight was over: they line up again.)
    expect(scene(playedGraysScene(picked, lined))).toEqual(lined);
    const fought = reload(foughtLast(picked, won));
    const winner = endWinner(fought)!;
    expect(winner).toBe(winnerOf(side, won));
    expect(endWinner(foughtLast(fought, !won))).toBe(winner);
    const ending = scene(fought);
    if (winner === 'greys') expect(text(fought)).toMatch(/hybrids[\s\S]*sold[\s\S]*eaten[\s\S]*tax[\s\S]*SIGNED/);
    else expect(text(fought)).toMatch(/KEYS[\s\S]*reopens/);
    expect(ending.lines.some((l) => l.effect === 'greys-gone')).toBe(winner === 'vampires');
    expect(isBiteDue(fought)).toBe(side === 'vampires' && won);
    expect(text(fought).includes('CHOMP')).toBe(isBiteDue(fought));
    for (const s of [scene(voted('won')), scene(voted('lost')), lined, ending]) {
      for (const l of s.lines) {
        expect(l.text).not.toMatch(/[{}]|undefined/);
        expect(l.text.length, l.text).toBeLessThan(150);
        expect([PLAYER_ID, ...s.actorIds]).toContain(l.speakerId);
      }
    }
    const over = playedGraysScene(fought, ending);
    expect(graysCome(over)).toBe(false);
    expect(nextGraysScene(over, me, here)).toBeNull();
    expect(graysObjective(over)).toBeNull();
    expect(graysNotice(over, me, here)).toContain('THE END');
  });

  it('say plainly that people were eaten, and expose the rival, back to the shipping business', () => {
    const said = text(voted('won'));
    expect(said).toMatch(/They eat people[\s\S]*Sid\?![\s\S]*SHIPPING business[\s\S]*bottom ones[\s\S]*menu/);
    expect(said).toMatch(/The Evigvalds! The Stjernfalls! The Draugsholms!/);
    expect(scene(voted('won')).actorIds).toContain(RIVAL_ID);
  });

  it('do without the rival if somebody has done away with them, and without the families in an older world', () => {
    const old = withPlayer(createWorldState(3));
    for (const side of [null, 'greys', 'vampires'] as const) {
      for (const won of [true, false]) {
        const story = side ? foughtLast(pickSide(told(), side), won) : voted(won ? 'won' : 'lost');
        const s = scene(story, old);
        expect(s.actorIds).not.toContain(RIVAL_ID);
        for (const l of s.lines) {
          expect(l.speakerId).not.toBe(RIVAL_ID);
          expect(l.text).not.toMatch(/Sid|[{}]|There's a menu/);
        }
        if (side) expect(graysNotice(story, me, old)).not.toMatch(/Sid|[{}]/);
      }
    }
  });

  it("bring out the world's own vampires, or its politicians if it has none, and off come the hats", () => {
    for (const vampires of [true, false]) {
      const crowd = whoComesOut(withPlayer(createWorldState(3, { vampires })));
      expect(crowd.length).toBeGreaterThan(8);
      crowd.forEach((look, i) => expect(unmasked(look, i)).toMatchObject({ skin: 0xf7efe9 }));
      crowd.forEach((look, i) => expect(unmasked(look, i)).not.toHaveProperty('hat'));
    }
  });

  it('the bite makes the player a vampire, and moves no money', () => {
    const world = withPlayer(createWorldState(3));
    const after = bitten(world);
    expect(isBitten(world)).toBe(false);
    expect(isBitten(after)).toBe(true);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(after.people[PLAYER_ID]).toEqual({ ...world.people[PLAYER_ID], vampire: true });
    expect(paled(me).look).toEqual({ ...me.look, skin: 0xf7efe9 });
  });

  it('are a surprise: nothing said before the end names them, or the vampires', () => {
    for (const lines of [chapter9, hybrid, island, ranch]) expect(JSON.stringify(lines)).not.toMatch(/vampire|alien|\bGr[ae]ys?\b/i);
  });

  it('and Bigfoot, are drawn from every side, inside the picture', () => {
    for (const { appearance } of [COMMANDER, OO, BIGFOOT]) {
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const art = characterArt(appearance, dir);
        expect(art.length).toBeGreaterThan(3);
        for (const r of art) expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= 12 && r.y + r.height <= 16).toBe(true);
      }
    }
  });
});

describe('the last fight', () => {
  it('is six against the player, level 95 to 99, with somebody at level 99 beside them', () => {
    for (const side of ['greys', 'vampires'] as const) {
      const foes = lastFoes(side);
      expect(foes).toHaveLength(6);
      for (const c of foes) expect(c.level >= 95 && c.level <= 99).toBe(true);
      expect(lastAlly(side, 'x').creature.level).toBe(99);
    }
    const hybrids = lastFoes('greys');
    expect(new Set(hybrids.map((c) => c.speciesId)).size).toBe(6);
    expect(hybrids.every((c) => c.glow && getSpecies(c.speciesId).secondType)).toBe(true);
    expect(hybrids.slice(0, 5).map((c) => c.speciesId)).toEqual(HYBRIDS.map((h) => h.id));
    expect(lastFoes('vampires').every((c) => c.speciesId === 'little-grey')).toBe(true);
  });

  it('has Oo strike in person, and blow the glow out', () => {
    const state = startBattle(creatureAt('dragon', 60), lastFoes('greys')[0], undefined, undefined, undefined, lastAlly('greys', 'Oo'));
    const turn = takeTurn(state, 'flamethrower', () => 0);
    expect(turn.state.wild.glow).toBeUndefined();
    const lines = turn.events.filter((e) => e.kind === 'ally-attack').flatMap((e) => describeEvent(e, turn.state, true));
    expect(lines[0]).toMatch(/^Oo joins in with /);
    expect(lines[1]).toContain('blows out');
  });

  it.each(['greys', 'vampires'] as const)('beside the %s, is won by a good team, and not by one strong creature', (side) => {
    const wins = (party: ReturnType<typeof creatureAt>[]) => {
      const random = seededRandom('last');
      return Array.from({ length: 200 }, () => playHybrids(party, lastFoes(side), random, lastAlly(side, 'x')).won).filter(Boolean).length / 200;
    };
    const legends = ['tempestrix', 'volcanoth', 'abyssaur', 'titanolith'];
    expect(wins([...legends, 'falcon', 'dragon'].map((id) => creatureAt(id, 70)))).toBeGreaterThan(0.85);
    expect(wins([creatureAt('volcanoth', 70), ...['falcon', 'dragon', 'rhino', 'sharky', 'aquacrab'].map((id) => creatureAt(id, 35))])).toBeLessThan(0.5);
  });
});
