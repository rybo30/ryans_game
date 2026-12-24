/**
 * The gang view of the world map (M, then G; the user, 2026-12-24): who controls which town, how tightly, and where wars
 * are. Every town, and each borough of a city, is tinted in the colour of the gang with the most turf there, more strongly
 * the more of its businesses pay a gang. The businesses that pay are dots in their gang's colour. Places, colours and
 * words only; the scene draws them. No Phaser code.
 */

import { warsOf, type GangWar } from '../simulation/gangWars';
import type { GangState } from '../simulation/gangSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingById, TOWNS, WORLD_LAYOUT } from '../world/worldMap';

/** The player's own gang is always gold. */
export const OWN_GANG_COLOUR = 0xffd54f;
/** The rest take these. (No green, the colour of the land, and no red, the colour of war.) */
const COLOURS = [0x2979ff, 0xaa00ff, 0xff6d00, 0x00e5ff, 0xff4fa3, 0xffffff, 0xa0522d, 0xc9b6ff, 0x1a3fa0, 0xffb59a, 0x8e9aa5, 0x7b1e7a, 0x90caf9, 0xb0a12a, 0x00a0a8, 0xe0a3e8] as const;
/** How strongly a place is tinted: at least this where a gang is based, up to this where every business pays. */
const TINT = { least: 0.25, most: 0.85 } as const;
const GANGS_LISTED = 15;

export interface GangMapArea {
  townId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The gang in charge, or null for nobody. */
  gangId: string | null;
  colour: number;
  tint: number;
}

export interface GangMapFight {
  x: number;
  y: number;
  /** Where the attackers come from, if that's somewhere else. */
  from: { x: number; y: number } | null;
  /** Being fought, or only declared. */
  fighting: boolean;
  label: string;
}

export interface GangMap {
  areas: GangMapArea[];
  turf: { x: number; y: number; colour: number }[];
  /** Businesses in ruins in the towns being fought over. */
  ruins: { x: number; y: number }[];
  fights: GangMapFight[];
  gangs: { colour: number; name: string }[];
  /** What to say about the wars, a line each. */
  wars: string[];
  /** The towns worth naming on the map: with a gang, or a war. */
  named: string[];
  /** What hovering over a town says, by town. */
  panels: Record<string, { heading: string; lines: string[] }>;
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const townName = (id: string) => TOWNS[id]?.name ?? id;

/** Each gang's colour. It goes by the gang's id, so a gang mostly keeps its colour as others come and go. */
export function gangColours(gangs: Readonly<Record<string, GangState>>): Record<string, number> {
  const colours: Record<string, number> = {};
  const taken = new Set<number>();
  for (const id of Object.keys(gangs).sort()) {
    if (gangs[id].memberIds.includes(PLAYER_ID)) {
      colours[id] = OWN_GANG_COLOUR;
      continue;
    }
    const start = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % COLOURS.length;
    // The next free one, or, with more gangs than colours, the same as another's.
    let slot = start;
    for (let i = 0; i < COLOURS.length && taken.has(slot); i++) slot = (start + i + 1) % COLOURS.length;
    taken.add(slot);
    colours[id] = COLOURS[slot];
  }
  return colours;
}

/** The places on the map a gang can control: every town, a city borough by borough. */
function places(world: WorldState): Pick<GangMapArea, 'townId' | 'name' | 'x' | 'y' | 'width' | 'height'>[] {
  return WORLD_LAYOUT.filter((piece) => world.towns.includes(piece.id) && TOWNS[piece.id]).flatMap((piece) => {
    const town = TOWNS[piece.id];
    if (!town.boroughs?.length) return [{ townId: piece.id, name: town.name, x: piece.at.x, y: piece.at.y, width: piece.rows[0].length, height: piece.rows.length }];
    return town.boroughs.map((b) => ({ townId: piece.id, name: b.name, x: piece.at.x + b.x, y: piece.at.y + b.y, width: b.width, height: b.height }));
  });
}

export function gangMap(world: WorldState): GangMap {
  const gangs = Object.values(world.gangs).filter((g) => g.memberIds.length > 0).sort((a, b) => a.id.localeCompare(b.id));
  const colours = gangColours(world.gangs);
  const doorOf = (buildingId: string) => buildingById(buildingId).door;
  const holder = new Map(gangs.flatMap((g) => Object.keys(g.rackets).filter((id) => world.markets[id]).map((id) => [id, g.id] as const)));
  const markets = Object.values(world.markets).map((m) => ({ id: m.id, townId: townOfBuilding(m.buildingId), door: doorOf(m.buildingId), wrecked: m.wrecked }));
  const baseTown = (g: GangState) => (g.homeId ? townOfBuilding(g.homeId) : (world.people[g.memberIds[0]]?.townId ?? null));
  const centre = (townId: string) => {
    const piece = WORLD_LAYOUT.find((p) => p.id === townId);
    return piece ? { x: piece.at.x + piece.rows[0].length / 2, y: piece.at.y + piece.rows.length / 2 } : null;
  };
  /** Where a gang is found: its house, or the middle of its town. */
  const spotOf = (g: GangState | undefined) => (!g ? null : g.homeId ? doorOf(g.homeId) : centre(baseTown(g) ?? ''));

  const turfIn = (here: readonly { id: string }[]) => {
    const held = new Map<string, number>();
    for (const m of here) {
      const id = holder.get(m.id);
      if (id) held.set(id, (held.get(id) ?? 0) + 1);
    }
    return held;
  };

  const areas = places(world).map((place): GangMapArea => {
    const inside = (p: { x: number; y: number }) => p.x >= place.x && p.x < place.x + place.width && p.y >= place.y && p.y < place.y + place.height;
    const here = markets.filter((m) => m.townId === place.townId && inside(m.door));
    const held = turfIn(here);
    const based = gangs.filter((g) => {
      const spot = baseTown(g) === place.townId ? spotOf(g) : null;
      return spot !== null && inside(spot);
    });
    const strongest = [...new Set([...held.keys(), ...based.map((g) => g.id)])].sort(
      (a, b) => (held.get(b) ?? 0) - (held.get(a) ?? 0) || world.gangs[b].memberIds.length - world.gangs[a].memberIds.length || a.localeCompare(b),
    )[0];
    if (strongest === undefined) return { ...place, gangId: null, colour: 0, tint: 0 };
    const share = here.length === 0 ? 0 : (held.get(strongest) ?? 0) / here.length;
    return { ...place, gangId: strongest, colour: colours[strongest], tint: TINT.least + (TINT.most - TINT.least) * share };
  });

  const wars = warsOf(world).filter((w) => world.gangs[w.attackerId] && world.gangs[w.defenderId]);
  const fighting = (w: GangWar) => world.day >= w.startsDay;
  const score = (w: GangWar) => `${w.score.attack}-${w.score.defend}`;
  const fights = wars.flatMap((w): GangMapFight[] => {
    const at = spotOf(world.gangs[w.defenderId]) ?? centre(w.townId);
    if (!at) return [];
    const from = spotOf(world.gangs[w.attackerId]);
    return [{ x: at.x, y: at.y, from: baseTown(world.gangs[w.attackerId]) === w.townId ? null : from, fighting: fighting(w), label: fighting(w) ? `WAR ${score(w)}` : `WAR day ${w.startsDay}` }];
  });
  const warTowns = new Set(wars.map((w) => w.townId));

  const panels = Object.fromEntries(
    world.towns.map((townId) => {
      const here = markets.filter((m) => m.townId === townId);
      const held = turfIn(here);
      const present = gangs.filter((g) => held.has(g.id) || baseTown(g) === townId).sort((a, b) => (held.get(b.id) ?? 0) - (held.get(a.id) ?? 0) || a.id.localeCompare(b.id));
      const lines = present.map((g) => {
        const boss = g.leaderId === PLAYER_ID ? ', run by you' : g.leaderId && world.people[g.leaderId] ? `, run by ${world.people[g.leaderId].name}` : '';
        return `${capital(g.name)}${boss}: ${held.get(g.id) ?? 0} of ${count(here.length, 'business', 'businesses')} ${here.length === 1 ? 'pays' : 'pay'} them.`;
      });
      const boroughs = areas.filter((a) => a.townId === townId && a.gangId !== null && a.name !== townName(townId)).map((a) => `${a.name}: ${world.gangs[a.gangId!].name}.`);
      const war = wars.filter((w) => w.townId === townId).map((w) => warLine(world, w));
      return [townId, { heading: townName(townId), lines: [...war, ...(lines.length > 0 ? lines : ['No gang here. For now.']), ...boroughs] }];
    }),
  );

  const turfOf = (g: GangState) => Object.keys(g.rackets).filter((id) => world.markets[id]).length;
  const own = (g: GangState) => (g.memberIds.includes(PLAYER_ID) ? 1 : 0);
  const listed = [...gangs].sort((a, b) => own(b) - own(a) || turfOf(b) - turfOf(a) || a.id.localeCompare(b.id));
  return {
    areas: areas.filter((a) => a.gangId !== null),
    turf: markets.filter((m) => holder.has(m.id)).map((m) => ({ ...m.door, colour: colours[holder.get(m.id)!] })),
    ruins: markets.filter((m) => m.wrecked && warTowns.has(m.townId)).map((m) => ({ ...m.door })),
    fights,
    gangs: [
      ...listed.slice(0, GANGS_LISTED).map((g) => ({ colour: colours[g.id], name: `${capital(g.name)}${own(g) ? ' (yours)' : ''}: ${turfOf(g)}` })),
      ...(listed.length > GANGS_LISTED ? [{ colour: 0, name: `...and ${listed.length - GANGS_LISTED} more` }] : []),
    ],
    wars: wars.map((w) => warLine(world, w)),
    named: [...new Set([...areas.filter((a) => a.gangId !== null).map((a) => a.townId), ...warTowns])],
    panels,
  };
}

function warLine(world: WorldState, war: GangWar): string {
  const who = `${capital(world.gangs[war.attackerId].name)} against ${world.gangs[war.defenderId].name}`;
  return world.day < war.startsDay ? `${who} in ${townName(war.townId)}, from day ${war.startsDay}.` : `${who} in ${townName(war.townId)}: ${war.score.attack}-${war.score.defend} in nights.`;
}
