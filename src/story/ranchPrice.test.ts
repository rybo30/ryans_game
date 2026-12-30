import { describe, expect, it } from 'vitest';
import { createCreature, movesOf, type Creature } from '../creatures/creature';
import { CREATURES, getSpecies, HYBRIDS, LEGENDARIES } from '../creatures/creatures';
import { DEFAULT_PLAYER } from '../player/character';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { withCreatures } from '../simulation/creatureOwnership';
import { totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { boardedCreatures } from '../simulation/playerKennel';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { foughtHybrids, HYBRID_BEATS, hybridsLeft, nextHybridScene } from './hybrids';
import { CHAPTER_9_BEATS } from './manhunt';
import { changed, CHANGED_LEVELS, giveBack, hybridFor, payRanchPrice, ranchPrice } from './ranchPrice';
import { withRival } from './rockBottom';
import { newStory, type StoryState } from './storyState';

const at = (id: string, level: number, attack = level): Creature => ({ ...createCreature(getSpecies(id)), level, attack, health: level });
const [legend, other] = LEGENDARIES;
const fresh = withPlayer(createWorldState(7));
const carrying = (creatures: Creature[], world: WorldState = fresh) => withCreatures(world, PLAYER_ID, creatures);
const boarding = (world: WorldState, creatures: Creature[]): WorldState => ({ ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], kennel: { at: null, creatures } } } });
const party = (world: WorldState) => world.people[PLAYER_ID].creatures ?? [];
/** The player owning a shop and the building it's in, and three more people's shops' buildings. */
function landed(world: WorldState) {
  const shops = Object.values(world.markets).filter((m) => m.kind === 'shop').slice(0, 4);
  const property = { ...world.property, ...Object.fromEntries(shops.map((m) => [m.buildingId, { ownerId: PLAYER_ID, owed: 0, payment: 0, missed: 0 }])) };
  return { shops, world: { ...world, property, markets: { ...world.markets, [shops[0].id]: { ...shops[0], ownerId: PLAYER_ID } } } };
}
const inSave = (world: WorldState, story: StoryState) => ({ version: SAVE_VERSION, savedAt: '2026-12-30T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world, story });

describe('the weakest creature', () => {
  it('goes: the lowest level carried, never a Legendary, however weak', () => {
    const world = carrying([at(legend.id, 5), at('dragon', 30), at('rhino', 20, 25), at('sharky', 20, 19), at(other.id, 60)]);
    const paid = payRanchPrice(world, newStory());
    expect(paid.price).toMatchObject({ kind: 'creature', creature: { speciesId: 'sharky', level: 20 } });
    expect(party(paid.world).map((c) => c.speciesId)).toEqual([legend.id, 'dragon', 'rhino', other.id]);
    expect(paid.story.taken).toEqual({ creature: at('sharky', 20, 19), hybridId: 'jaggededge' });
    expect(paid.buildings).toBe(0);
  });

  it('goes even if it is the only one carried, and the strongest in the kennel takes its place', () => {
    const paid = payRanchPrice(boarding(carrying([at('dragon', 12)]), [at('rhino', 8), at(legend.id, 50)]), newStory());
    expect(party(paid.world).map((c) => c.speciesId)).toEqual([legend.id]);
    expect(boardedCreatures(paid.world).map((c) => c.speciesId)).toEqual(['rhino']);
  });

  it("is left alone if it's the only creature the player has anywhere", () => {
    expect(ranchPrice(carrying([at('dragon', 12)])).kind).toBe('nothing');
    expect(ranchPrice(landed(carrying([at('dragon', 12)])).world).kind).toBe('buildings');
  });

  it('always ends up in one of the five, one made from its own kind where there is one', () => {
    for (const { id } of CREATURES) expect(HYBRIDS.map((h) => h.id)).toContain(hybridFor(at(id, 10)));
    expect(['aquacrab', 'mosacroc', 'dragon'].map((id) => hybridFor(at(id, 10)))).toEqual(['bearnacle', 'crocamel', 'coop']);
  });
});

describe('nothing but Legendaries', () => {
  it('costs every building, to politicians who put the rents up, but no business and no money', () => {
    const { world, shops } = landed(boarding(carrying([at(legend.id, 50)]), [at('rhino', 8)]));
    const paid = payRanchPrice(world, newStory());
    expect(paid).toMatchObject({ price: { kind: 'buildings' }, buildings: 4 });
    expect(paid.story.taken).toBeUndefined();
    expect(party(paid.world)).toEqual(party(world));
    expect(Object.values(paid.world.property).some((p) => p.ownerId === PLAYER_ID)).toBe(false);
    expect(paid.world.markets[shops[0].id].ownerId).toBe(PLAYER_ID);
    expect(totalMoney(paid.world)).toBe(totalMoney(world));
    for (const shop of shops) {
      const owner = paid.world.property[shop.buildingId].ownerId;
      expect(world.people[owner].role).toBe('politician');
      if (paid.world.markets[shop.id].ownerId !== owner) expect(paid.world.markets[shop.id].rent).toBeGreaterThan(shop.rent);
    }
    expect(() => endDay(paid.world)).not.toThrow();
  });

  it('costs nothing if there are no buildings either', () => {
    const world = carrying([at(legend.id, 50)]);
    const paid = payRanchPrice(world, newStory());
    expect(paid.price.kind).toBe('nothing');
    expect(paid.world).toBe(world);
  });
});

describe('getting it back', () => {
  const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
  const chamber = { inChamber: true, hasCreature: true };
  const paid = payRanchPrice(carrying([at(legend.id, 50), at('dragon', 20)]), withRival({ ...newStory(), chapter: 9, done: [CHAPTER_9_BEATS.wanted, CHAPTER_9_BEATS.council] }, { ...DEFAULT_PLAYER, name: 'Max' }));

  it('is saved with the game, and a save with a bad one is refused', () => {
    const loaded = parseSave(JSON.parse(JSON.stringify(inSave(paid.world, paid.story))));
    if (!loaded.ok) throw new Error(loaded.error);
    expect(loaded.save.story).toEqual(paid.story);
    const bad = { ...paid.story, taken: { ...paid.story.taken!, hybridId: 'dragon' } };
    expect(parseSave(JSON.parse(JSON.stringify(inSave(paid.world, bad)))).ok).toBe(false);
  });

  it("is spoken of in the chamber, and climbs out once the five are beaten, with nothing said if none was taken", () => {
    const text = (story: StoryState) => nextHybridScene(story, player, chamber)!.lines.map((l) => l.text).join(' ');
    const over = foughtHybrids({ ...paid.story, done: [...paid.story.done, HYBRID_BEATS.met] }, hybridsLeft(paid.story).map((c) => ({ ...c, health: 0 })));
    expect(text(paid.story)).toContain('a bit of it in Coop');
    expect(text(over)).toContain('Dragon! You came BACK!');
    expect(text(paid.story) + text(over)).not.toMatch(/[{}]|undefined/);
    const { taken: _taken, ...without } = paid.story;
    expect(text(without)).not.toContain('a friend of yours');
  });

  it('comes back stronger, with a move of the hybrid it was in, even to a full party', () => {
    const { creature, learned } = changed(paid.story.taken!);
    expect(creature).toMatchObject({ speciesId: 'dragon', level: 20 + CHANGED_LEVELS, attack: 20 + CHANGED_LEVELS, health: 20 + CHANGED_LEVELS });
    expect(getSpecies('coop').moveIds).toContain(learned);
    expect(movesOf(creature)).toContain(learned);
    const back = giveBack(paid.world, paid.story);
    expect(back.carried).toBe(true);
    expect(party(back.world)).toEqual([at(legend.id, 50), creature]);
    expect(back.story.taken).toBeUndefined();
    const full = giveBack(carrying(Array.from({ length: 6 }, () => at('rhino', 9))), paid.story);
    expect(full.carried).toBe(false);
    expect(boardedCreatures(full.world)).toEqual([creature]);
  });
});
