/**
 * Townsfolk: everyone the world simulation tracks who doesn't have a
 * hand-written NPC (see npcs.ts) appears on the map as a generic NPC. Where
 * they stand, how they dress and what they say come from who they are in
 * the simulation: their role, home and workplace. No Phaser code here.
 *
 * Outfits show roles at a glance: gang members wear black, police officers
 * navy and a cap, politicians a grey suit. Everyone else gets everyday colours picked
 * from their id, so the same person always looks the same.
 */

import { isTreeCompany } from '../simulation/treeCompanies';
import { isPlayer, type PersonState, type Role } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { presidentOf } from '../simulation/presidentialElection';
import { hairOf } from '../player/character';
import type { CharacterAppearance } from '../world/appearance';
import { SOLID_TILES, TILE, type TileId } from '../world/tiles';
import { buildingById, buildingsIn } from '../world/worldMap';
import { genderOf } from './gender';
import type { NewsKind, NpcDefinition } from './npc';

const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xa0662f];
const HAIR = [0x2b1d0e, 0x4a2f1b, 0x8a5a2b, 0xd6b370, 0xb8b8b8, 0x1a1a1a, 0x7a3b1e];
/** The vampires, all of them, whoever they say they are. */
export const VAMPIRE_SKIN = 0xf7efe9;
export const VAMPIRE_HAIR = [0xf3e3a1, 0xf7edc4, 0xe9d488];
const EVERYDAY_SHIRTS = [0x3d7dd9, 0x4f9a5a, 0xc9a227, 0x9a4fb0, 0xd9713d, 0x4fa6a6, 0xa83f4a, 0x7d8a3d];
const EVERYDAY_LEGS = [0x3a3a48, 0x4a3b2a, 0x2f3f5a, 0x55504a];

/** Clothes that show a role. Roles not listed wear everyday colours. */
const UNIFORMS: Partial<Record<Role, Pick<CharacterAppearance, 'shirt' | 'legs' | 'hat'>>> = {
  'gang-member': { shirt: 0x161616, legs: 0x0c0c0c },
  // (The cap shows from every side: the player needs to know when one is watching.)
  officer: { shirt: 0x23305c, legs: 0x1b2140, hat: 'cap' },
  politician: { shirt: 0x6b6b75, legs: 0x34343c },
};

/** A small stable number from a string, so choices stay the same for the same person. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const pick = <T>(items: readonly T[], id: string, salt: string): T => items[hash(`${salt}:${id}`) % items.length];

/** How someone looks: skin and hair colour from their id, hair style from their gender, clothes from their role. */
export function appearanceFor(id: string, person: PersonState): CharacterAppearance {
  if (person.look) return person.look;
  const uniform = UNIFORMS[person.role];
  return {
    skin: person.vampire ? VAMPIRE_SKIN : pick(SKINS, id, 'skin'),
    hair: pick(person.vampire ? VAMPIRE_HAIR : HAIR, id, 'hair'),
    shirt: uniform?.shirt ?? pick(EVERYDAY_SHIRTS, id, 'shirt'),
    legs: uniform?.legs ?? pick(EVERYDAY_LEGS, id, 'legs'),
    ...(uniform?.hat ? { hat: uniform.hat } : {}),
    ...hairOf(genderOf(person.name, hash(`gender:${id}`))),
  };
}

/** Whether the business someone is known for is a tree company. */
function isWoodOwner(id: string, world: WorldState): boolean {
  const first = Object.values(world.markets).find((m) => m.ownerId === id);
  return first !== undefined && isTreeCompany(first);
}

/** The line under someone's name when you talk to them, e.g. "Shop owner". */
export function occupationFor(id: string, world: WorldState): string {
  if (presidentOf(world) === id) return 'County President';
  const person = world.people[id];
  switch (person.role) {
    case 'shop-owner':
      if (isWoodOwner(id, world)) return 'Tree company owner';
      return { farm: 'Farmer', distributor: 'Distributor', depot: 'Depot keeper', bank: 'Banker', luxury: 'Luxury store owner', mine: 'Mine owner', factory: 'Factory owner', builder: 'Builder', media: 'Media mogul', vet: 'Vet', creatureStore: 'Creature store owner', breeder: 'Breeder', kennel: 'Kennel keeper', trainer: 'Creature trainer', pit: 'Pit boss', shop: 'Shop owner', mill: 'Mill owner', workshop: 'Workshop owner', clothing: 'Clothier', brewery: 'Brewer', tavern: 'Innkeeper', barber: 'Barber', sawmill: 'Sawmill owner', joinery: 'Master joiner', furniture: 'Furniture seller', papermill: 'Paper baron', press: 'Newspaper baron', newsstand: 'Newsagent', roaster: 'Coffee roaster', cafe: 'Café owner' }[Object.values(world.markets).find((m) => m.ownerId === id)?.kind ?? 'shop'];
    case 'worker':
    {
      const workplace = Object.values(world.markets).find((m) => m.workers.some((w) => w.personId === id));
      if (workplace?.workers.find((w) => w.personId === id)?.duty === 'driver') return 'Truck driver';
      if (!workplace && Object.values(world.councils).some((c) => c.staff.some((w) => w.personId === id))) return 'Council worker';
      if (workplace && isTreeCompany(workplace)) return 'Lumberjack';
      return { farm: 'Farm hand', distributor: 'Truck driver', depot: 'Depot hand', bank: 'Bank teller', luxury: 'Shop assistant', mine: 'Miner', factory: 'Factory hand', builder: 'Builder', media: 'Spin doctor', vet: 'Vet nurse', creatureStore: 'Store clerk', breeder: "Breeder's hand", kennel: 'Kennel hand', trainer: 'Training hand', pit: 'Bookie', shop: 'Shop worker', mill: 'Mill hand', workshop: 'Seamstress', clothing: 'Shop assistant', brewery: 'Brewery hand', tavern: 'Barkeep', barber: 'Barber', sawmill: 'Sawyer', joinery: 'Joiner', furniture: 'Shop assistant', papermill: 'Paper maker', press: 'Printer', newsstand: 'Paper seller', roaster: 'Roasting hand', cafe: 'Barista' }[workplace?.kind ?? 'shop'];
    }
    case 'gang-member': {
      const gang = Object.values(world.gangs).find((g) => g.memberIds.includes(id));
      return gang ? gang.name[0].toUpperCase() + gang.name.slice(1) : 'Gang member';
    }
    case 'officer':
      return 'Police officer';
    case 'politician':
      return 'Councillor';
    case 'catcher':
      return 'Creature catcher';
    case 'unemployed':
      return person.homeless ? 'Sleeping rough' : 'Out of work';
  }
}

/** What people in each role say. Each person gets one of these, picked by their id. */
const LINES: Record<Role, readonly (readonly string[])[]> = {
  catcher: [
    ['Caught a Rhino this morning. Well, it caught me first, then I caught it.'],
    ["Ten coins a creature at the breeder. Doesn't sound like much till you've done it twice."],
    ['Earth food for the Rhinos, fire food for the Dragons. Sharkies eat anything, including fingers.'],
  ],
  'shop-owner': [
    ["Come by the shop sometime. Prices are fair, mostly."],
    ['Rent goes up, customers go down. Funny how that works.'],
    ["Can't complain. Well, I can. Nobody listens."],
  ],
  worker: [
    ["Can't stop long. The boss counts the minutes."],
    ['Minimum wage. It keeps a roof over my head, just about.'],
    ["It's honest work. Not much of it about."],
  ],
  unemployed: [
    ['Know anyone hiring? Anything at all.'],
    ["Savings won't last forever. I'm keeping my eyes open."],
    ['There used to be work round here. Now there are queues.'],
  ],
  'gang-member': [
    ['What are you looking at?'],
    ['This is our street now. Remember that.'],
    ['Shopkeepers pay, everyone stays happy. Simple.'],
  ],
  officer: [["Keep your nose clean and we'll get along fine.", 'Trouble has a price round here. So does keeping it away.']],
  politician: [
    [
      'Always a pleasure to meet a constituent.',
      'Business is a matter of timing. One buys when others must sell.',
    ],
  ],
};

/** What shop owners say about their latest news, after the first meeting. */
const SHOP_OWNER_NEWS: Partial<Record<NewsKind, string>> = {
  'in-debt': "I'm behind on the rent this week. Keep that to yourself.",
  'gang-arrested': 'The police took one of them away after what they did to my shop. About time.',
  'police-found-nothing': "The police looked into it and found nothing. Funny, that. Everybody knows who did it.",
  'shop-opened': "It's mine now. Every coin I had went into this place. It has to work.",
  'shop-closed': "The shop's gone under. Everything I had, gone with it.",
  'new-gang': "There's a new crowd hanging round outside my shop. They've got that look. I know what comes next.",
  'hired-worker': "I've taken someone on. Business is good enough for that, for now.",
  'let-worker-go': 'I had to let my worker go. The money just stopped coming in.',
  'buyout-refused': 'Councillor Voss offered to buy me out. I told him where to put his offer.',
  'raise-price': "I've had to put my prices up. Don't look at me like that.",
  'lower-price': "I've cut my prices to bring people in.",
  restock: 'Delivery came this morning. Shelves are full.',
};

/**
 * Tiles near a building where someone can stand: walkable, off the paths
 * so nobody blocks the way, and not right in front of the door. Nearest
 * first.
 */
export function spotsNear(door: { x: number; y: number }, grid: readonly (readonly TileId[])[]): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = [];
  const seen = new Set([`${door.x},${door.y}`]);
  const queue = [door];
  while (queue.length > 0 && spots.length < 12) {
    const cell = queue.shift()!;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const key = `${next.x},${next.y}`;
      const tile = grid[next.y]?.[next.x];
      if (seen.has(key) || tile === undefined || SOLID_TILES.includes(tile)) continue;
      seen.add(key);
      queue.push(next);
      const inFrontOfDoor = next.x === door.x && Math.abs(next.y - door.y) <= 2;
      if (tile !== TILE.PATH && !inFrontOfDoor) spots.push(next);
    }
  }
  return spots;
}

/** The building someone spends their day at: their shop or workplace, else their home. */
export function dayBuildingOf(id: string, world: WorldState): string | null {
  const markets = Object.values(world.markets).sort((a, b) => a.id.localeCompare(b.id));
  const person = world.people[id];
  if (person.role === 'shop-owner') {
    const shop = markets.find((m) => m.ownerId === id);
    if (shop) return shop.buildingId;
  }
  const job = markets.find((m) => m.workers.some((w) => w.personId === id));
  if (job) return job.buildingId;
  return person.homeId;
}

/**
 * Where someone with no home and no job hangs about: one of their town's
 * buildings, always the same one for the same person.
 */
export function haunt(id: string, townId: string): string | null {
  const buildings = buildingsIn(townId);
  return buildings.length > 0 ? pick(buildings, id, 'haunt').id : null;
}

/**
 * An NPC for everyone in the world without a hand-written one, standing
 * near the building they spend their day at (or, for someone with nowhere
 * to be, somewhere in their town). `taken` holds tiles already in
 * use (the player's start, hand-written NPCs, wild creatures); it isn't
 * changed.
 */
export function townsfolkFor(
  world: WorldState,
  grid: readonly (readonly TileId[])[],
  authoredIds: ReadonlySet<string>,
  taken: readonly { x: number; y: number }[],
): NpcDefinition[] {
  const used = new Set(taken.map((t) => `${t.x},${t.y}`));
  const result: NpcDefinition[] = [];
  for (const id of Object.keys(world.people).sort()) {
    if (authoredIds.has(id) || isPlayer(id)) continue;
    const buildingId = dayBuildingOf(id, world) ?? haunt(id, world.people[id].townId);
    if (!buildingId) continue;
    const spot = spotsNear(buildingById(buildingId).door, grid).find((s) => !used.has(`${s.x},${s.y}`));
    if (!spot) continue;
    used.add(`${spot.x},${spot.y}`);
    const person = world.people[id];
    result.push({
      id,
      name: person.name,
      occupation: occupationFor(id, world),
      home: spot,
      facing: 'down',
      appearance: appearanceFor(id, person),
      dialogue: { firstMeeting: pick(LINES[person.role], id, 'lines'), returning: [] },
      newsLines: person.role === 'shop-owner' ? SHOP_OWNER_NEWS : undefined,
    });
  }
  return result;
}
