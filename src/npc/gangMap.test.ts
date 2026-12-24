/** The gang view of the world map (gangMap.ts). */
import { describe, expect, it } from 'vitest';
import { gangColours, gangMap, OWN_GANG_COLOUR } from './gangMap';
import { declareWar, warsOf, withWar } from '../simulation/gangWars';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';

const racket = { demand: 5, nextCollectionDay: 9, strikes: 0, timesPunished: 0, incomeSeen: 0 };
const start = withPlayer(createWorldState(2));
const [first, second] = Object.keys(start.gangs).sort();
const city = start.towns.find((t) => TOWNS[t].boroughs?.length)!;
/** A gang squeezing the first `n` businesses of a town, and nobody else's. */
const holding = (world: WorldState, gangId: string, townId: string, n: number): WorldState => {
  const ids = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === townId).map((m) => m.id).sort().slice(0, n);
  return { ...world, gangs: { ...world.gangs, [gangId]: { ...world.gangs[gangId], rackets: Object.fromEntries(ids.map((id) => [id, racket])) } } };
};
const bare = holding(holding(start, first, city, 0), second, city, 0);
const small = start.towns.find((t) => t !== city && !Object.values(start.gangs).some((g) => g.homeId && townOfBuilding(g.homeId) === t) && Object.values(start.markets).filter((m) => townOfBuilding(m.buildingId) === t).length >= 3)!;

describe('the gang map', () => {
  it('tints a place for the gang with the most turf there, more strongly the more pay it', () => {
    const area = (w: WorldState) => gangMap(w).areas.find((a) => a.townId === small);
    expect(area(bare)).toBeUndefined();
    const one = area(holding(bare, first, small, 1))!;
    const all = area(holding(bare, first, small, 999))!;
    expect(one.gangId).toBe(first);
    expect(all.tint).toBeGreaterThan(one.tint);
    expect(all.tint).toBeLessThanOrEqual(1);
    expect(gangMap(holding(bare, first, small, 2)).turf.filter((t) => t.colour === one.colour)).toHaveLength(2);
    expect(gangMap(holding(bare, first, small, 2)).panels[small].lines[0]).toContain('2 of');
  });

  it('splits the city into its boroughs', () => {
    const areas = gangMap(holding(bare, first, city, 999)).areas.filter((a) => a.townId === city);
    expect(areas.length).toBeGreaterThan(1);
    expect(areas.map((a) => a.name)).toEqual(expect.arrayContaining([TOWNS[city].boroughs![0].name]));
  });

  it("gives each gang its own colour, and the player's gold", () => {
    const many = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`g${i}`, { ...start.gangs[first], id: `g${i}` }]));
    expect(new Set(Object.values(gangColours(many))).size).toBe(16);
    const mine = { ...many, g3: { ...many.g3, memberIds: [PLAYER_ID] } };
    expect(gangColours(mine).g3).toBe(OWN_GANG_COLOUR);
  });

  it('shows where a war is, who is coming, and the ruins once it starts', () => {
    const world = declareWar(bare, first, second).world;
    const war = warsOf(world)[0];
    const declared = gangMap(world);
    expect(declared.fights).toMatchObject([{ fighting: false, label: `WAR day ${war.startsDay}` }]);
    expect(declared.named).toContain(war.townId);
    expect(declared.panels[war.townId].lines[0]).toContain('against');
    const hit = Object.values(world.markets).find((m) => townOfBuilding(m.buildingId) === war.townId)!;
    const fought = gangMap({ ...withWar(world, { ...war, startsDay: world.day, score: { attack: 2, defend: 1 } }), markets: { ...world.markets, [hit.id]: { ...hit, wrecked: true } } });
    expect(fought.fights).toMatchObject([{ fighting: true, label: 'WAR 2-1' }]);
    expect(fought.ruins).toHaveLength(1);
    // A gang gone mid-war leaves nothing to draw.
    const { [first]: _gone, ...gangs } = world.gangs;
    expect(gangMap({ ...world, gangs }).fights).toEqual([]);
  });
});
