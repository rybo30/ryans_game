import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { checkWorld } from './healthChecks';
import { createPerson, PLAYER_ID, type PersonState } from './people';
import { creaturesOf, passOnCreatures, withCreatures } from './creatureOwnership';
import { tutorialWorld } from './tutorialWorld';
import { endDay, type KilledEvent, type WorldState } from './world';
import { withPlayer } from './playerActions';

const beast = (speciesId: string, level = 5): Creature => ({ speciesId, level, attack: 5, health: level });
const member = (name: string, creatures?: Creature[]): PersonState => ({ ...createPerson(name, 'gang-member', 0, null, undefined, 'tin-street'), ...(creatures ? { creatures } : {}) });

describe('owning creatures', () => {
  it("puts creatures on a person, and takes them off again", () => {
    const world = withPlayer(tutorialWorld(1));
    const owned = withCreatures(world, 'marta', [beast('rhino')]);
    expect(creaturesOf(owned, 'marta')).toEqual([beast('rhino')]);
    expect(checkWorld(owned)).toEqual([]);
    const none = withCreatures(owned, 'marta', []);
    expect(none.people.marta).not.toHaveProperty('creatures');
    expect(creaturesOf(none, 'nobody')).toEqual([]);
  });

  it('flags a creature that breaks the rules, and a player with more than a party', () => {
    const world = withPlayer(tutorialWorld(1));
    expect(checkWorld(withCreatures(world, 'marta', [{ ...beast('dragon'), health: 9 }])).join()).toContain('health');
    expect(checkWorld(withCreatures(world, 'marta', [{ ...beast('dragon'), exp: 5 }])).join()).toContain('experience');
    expect(checkWorld(withCreatures(world, 'marta', [beast('dragon', 100)])).join()).toContain('level 100');
    const seven = Array.from({ length: MAX_PARTY_SIZE + 1 }, () => beast('sharky'));
    expect(checkWorld(withCreatures(world, PLAYER_ID, seven)).join()).toContain('more than 6');
  });
});

describe("a dead gang member's creatures", () => {
  it('go to the first other member who is not the player', () => {
    const people = { dead: member('Dead Dan', [beast('dragon')]), [PLAYER_ID]: member('You'), fen: member('Fen Ash', [beast('rhino')]) };
    const { people: after, heirId } = passOnCreatures(people, people.dead, [PLAYER_ID, 'fen']);
    expect(heirId).toBe('fen');
    expect(after.fen.creatures).toEqual([beast('rhino'), beast('dragon')]);
  });

  it('go to the player if nobody else is left, as far as the party has room', () => {
    const dead = member('Dead Dan', [beast('dragon'), beast('sharky')]);
    const full = Array.from({ length: MAX_PARTY_SIZE - 1 }, () => beast('rhino'));
    const { people: after, heirId } = passOnCreatures({ dead, [PLAYER_ID]: member('You', full) }, dead, [PLAYER_ID]);
    expect(heirId).toBe(PLAYER_ID);
    expect(after[PLAYER_ID].creatures).toHaveLength(MAX_PARTY_SIZE);
    expect(after[PLAYER_ID].creatures!.at(-1)).toEqual(beast('dragon'));
    const packed = Array.from({ length: MAX_PARTY_SIZE }, () => beast('rhino'));
    expect(passOnCreatures({ dead, [PLAYER_ID]: member('You', packed) }, dead, [PLAYER_ID]).heirId).toBeNull();
  });

  it('go nowhere if nobody is left, or there are none', () => {
    const dead = member('Dead Dan', [beast('dragon')]);
    expect(passOnCreatures({ dead }, dead, []).heirId).toBeNull();
    const poor = member('Poor Pat');
    expect(passOnCreatures({ poor, fen: member('Fen Ash') }, poor, ['fen']).heirId).toBeNull();
  });

  // SKIPPED (2026-12-07): the pack no longer kills members who stop providing (they are kicked out), and only an overthrown
  // leader is killed. That hasn't happened in 16 worlds of a year. This needs a scripted scenario rather than a whole-world search.
  it.skip('pass on in a running world, when the pack kills a member', () => {
    for (let seed = 1; seed <= 8; seed++) {
      let world: WorldState = tutorialWorld(seed);
      // Every gang member starts with a creature of their own.
      const people = { ...world.people };
      for (const id of Object.keys(people)) if (people[id].role === 'gang-member') people[id] = { ...people[id], creatures: [beast('rhino', 7)] };
      world = { ...world, people };
      for (let day = 0; day < 365; day++) {
        const ended = endDay(world);
        const killed = ended.events.find((e): e is KilledEvent => e.type === 'killed' && (world.people[e.ownerId].creatures?.length ?? 0) > 0);
        if (killed?.heirId) {
          const had = world.people[killed.ownerId].creatures!;
          const heirBefore = creaturesOf(world, killed.heirId);
          // (Compared by species and level: their health can change in a day's fights or at the vet.)
          const shape = (cs: readonly { speciesId: string; level: number }[]) => cs.map((c) => `${c.speciesId}:${c.level}`);
          expect(shape(creaturesOf(ended.world, killed.heirId))).toEqual(shape([...heirBefore, ...had]));
          expect(ended.world.departed[killed.ownerId]).not.toHaveProperty('creatures');
          expect(checkWorld(ended.world)).toEqual([]);
          return;
        }
        world = ended.world;
      }
    }
    throw new Error('no gang member with a creature was killed in 8 worlds');
  });
});
