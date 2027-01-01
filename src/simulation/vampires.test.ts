import { describe, expect, it } from 'vitest';
import { VAMPIRE_RULES } from '../config/economy';
import { appearanceFor } from '../npc/townsfolk';
import type { Creature } from '../creatures/creature';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { canBeKilled, carryOut, contractsIn, takeJob } from './assassins';
import { checkWorld } from './healthChecks';
import { isHireable } from './justiceSimulation';
import { buildingInfo } from './landlord';
import { mayJoinForce } from './policeStaffing';
import { oldestNpc, STORY_CHARACTERS } from './people';
import { withPlayer } from './playerActions';
import { deedsIn, VAMPIRE_FAMILIES, vampiresIn } from './vampires';
import { createWorldState, endDay } from './world';

const plain = createWorldState(7);
const world = createWorldState(7, { vampires: true });
const vampires = vampiresIn(world.people);

describe('the vampires', () => {
  it('are 40 to 50 people who own 80 to 90% of every building, and nobody else owns any', () => {
    for (const seed of [1, 2, 3]) {
      const w = createWorldState(seed, { vampires: true });
      const them = vampiresIn(w.people);
      expect(them.length).toBeGreaterThanOrEqual(40);
      expect(them.length).toBeLessThanOrEqual(50);
      const share = (100 * Object.keys(w.property).length) / deedsIn(w).length;
      expect(share).toBeGreaterThanOrEqual(80);
      expect(share).toBeLessThanOrEqual(90);
      expect(Object.values(w.property).every((p) => them.includes(p.ownerId) && p.owed === 0)).toBe(true);
      expect(them.some((id) => STORY_CHARACTERS.has(id))).toBe(false);
      expect(them.some((id) => w.people[id].role === 'politician')).toBe(true);
    }
  });

  it('change nothing else about the world, and are only there when asked for', () => {
    expect(vampiresIn(plain.people)).toEqual([]);
    expect(plain.property).toEqual({});
    // (Vampires are also as ambitious as anybody can be.)
    const people = Object.fromEntries(Object.entries(world.people).map(([id, { vampire, ...p }]) => [id, vampire ? { ...p, name: plain.people[id].name, traits: plain.people[id].traits } : p]));
    expect(vampires.every((id) => world.people[id].traits.ambition === 1)).toBe(true);
    expect({ ...world, people, property: {} }).toEqual(plain);
    expect(createWorldState(7, { vampires: true })).toEqual(world);
  });

  it('come from ten old families, which nobody else belongs to', () => {
    const family = (id: string) => VAMPIRE_FAMILIES.find((f) => world.people[id].name.endsWith(` ${f}`));
    expect(new Set(vampires.map(family))).toEqual(new Set(VAMPIRE_FAMILIES));
    expect(Object.keys(world.people).filter(family).sort()).toEqual(vampires);
    expect(new Set(vampires.map((id) => world.people[id].name)).size).toBe(vampires.length);
  });

  it('are pale and blond, never work, and never die of old age', () => {
    const [id] = vampires;
    expect(new Set(vampires.map((v) => appearanceFor(v, world.people[v]).skin)).size).toBe(1);
    expect(isHireable(world.people[id])).toBe(false);
    expect(isHireable({ ...world.people[id], vampire: undefined })).toBe(true);
    expect(vampires.some((v) => mayJoinForce(v, world.people[v]))).toBe(false);
    const only = Object.fromEntries(vampires.map((v) => [v, world.people[v]]));
    expect(oldestNpc(only)).toBeNull();
  });

  it('always beat an assassin, even with nothing to fight back with', () => {
    const [target] = vampires;
    const gang = Object.values(world.gangs)[0];
    const assassin = gang.memberIds.find((id) => id !== gang.leaderId && id !== target)!;
    const hirer = Object.keys(world.people).find((id) => ![target, assassin].includes(id) && !gang.memberIds.includes(id))!;
    const fighter: Creature = { speciesId: 'flarebear', level: 100, attack: 100, health: 100 };
    const people = { ...world.people, [target]: { ...world.people[target], creatures: [] }, [assassin]: { ...world.people[assassin], creatures: [fighter] }, [hirer]: { ...world.people[hirer], bank: 100_000 } };
    const hired = takeJob({ ...world, people }, gang.id, hirer, target, assassin, world.day);
    for (const luck of [0, 0.5, 0.99]) {
      const out = carryOut(hired, contractsIn(hired)[0], () => luck);
      expect(out.events.map((e) => e.type === 'assassination' && e.outcome)).toEqual(['beaten']);
      expect(out.world.people[target]).toBeDefined();
      expect(out.world.people[assassin].creatures!.every((c) => c.health === 0)).toBe(true);
    }
    expect(canBeKilled(world, target)).toBe(false);
  });

  it('will sell to the player, for a bit more than anybody else would ask', () => {
    const [buildingId] = Object.keys(world.property);
    const { price, value } = buildingInfo(world, buildingId);
    expect(price).toBe(Math.ceil((value * (100 + VAMPIRE_RULES.sellAbovePercent)) / 100));
    expect(price!).toBeGreaterThan(buildingInfo(plain, buildingId).price!);
  });

  it('still own most of the county a month in, with the world in good health, and survive a save', () => {
    let w = withPlayer(world);
    const cash: string[] = [];
    for (let i = 0; i < 30; i++) {
      const day = endDay(w);
      w = day.world;
      for (const e of day.events) if ((e.type === 'home-bought' || e.type === 'property-bought') && !e.lenderId) cash.push(e.ownerId);
    }
    // Spare cash went into buildings: theirs, and everybody else's.
    expect(cash.some((id) => vampires.includes(id))).toBe(true);
    expect(cash.some((id) => !vampires.includes(id))).toBe(true);
    expect(checkWorld(w)).toEqual([]);
    // Nobody counts them as out of work: when they were, prices sank to the floor and stayed there (2.2 by now, and falling).
    expect(w.prices!.food).toBeGreaterThan(2.5);
    const deeds = deedsIn(w);
    const theirs = deeds.filter((d) => w.people[w.property[d]?.ownerId]?.vampire).length;
    expect(theirs / deeds.length).toBeGreaterThan(0.8);
    const save = { version: SAVE_VERSION, savedAt: '2026-12-30', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: w };
    const read = parseSave(JSON.parse(JSON.stringify(save)));
    if (!read.ok) throw new Error(read.error);
    expect(vampiresIn(read.save.world.people)).toEqual(vampiresIn(w.people));
  });
});
