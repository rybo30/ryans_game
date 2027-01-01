import type { CharacterAppearance } from '../world/appearance';
import type { Creature } from '../creatures/creature';
import type { Inventory } from '../creatures/items';
import type { Kennelled } from './kennelSimulation';
/**
 * People: everyone the world simulation tracks. Every NPC is the same kind
 * of thing, a person with a name, a role and their own money, so anyone
 * can change careers when their circumstances change (see "People and
 * careers" in docs/WORLD_SIMULATION.md).
 *
 * A role is what a person does for a living. Owning a business is separate:
 * a politician can own a shop. Organisations (gangs, the police) keep their
 * own records of members and arrangements, keyed by the person's id.
 */

import { POLITICS_RULES } from './politicsSimulation';

/** A catcher makes a living catching wild creatures and selling them to creature stores (see catcherSimulation.ts). */
export type Role = 'unemployed' | 'worker' | 'shop-owner' | 'gang-member' | 'officer' | 'politician' | 'catcher';

export const ROLES: readonly Role[] = ['unemployed', 'worker', 'shop-owner', 'gang-member', 'officer', 'politician', 'catcher'];

/**
 * Someone's personality: fixed for life, each from 0 to 1. Two people in
 * the same situation can choose differently because of these.
 */
export interface Traits {
  /** Wanting more than just getting by. */
  ambition: number;
  /** Willingness to hurt, cheat or betray. */
  ruthlessness: number;
  /** Willingness to take risks. */
  nerve: number;
}

/**
 * The player's id among the world's people. The player is one more person,
 * living by the same rules (wages, food, rent, banks, the allowance, being
 * let go), except that the simulation never makes their choices for them:
 * nobody hires them, moves them, recruits them or buys for them unasked.
 * They act through playerActions.ts instead.
 */
export const PLAYER_ID = 'player';

/** Whether someone is the player, who makes their own choices. */
export function isPlayer(id: string): boolean {
  return id === PLAYER_ID;
}

/** A middling personality, for people nobody has described yet. */
export const AVERAGE_TRAITS: Traits = { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 };

/** What the simulation tracks about one person. Will grow as systems need it. */
export interface PersonState {
  /** The day they came into the world (born, or came of age). Missing: they were there from the start, aged by `ageKey`. */
  arrivedDay?: number;
  /** Full name, e.g. "Marta Quill". */
  name: string;
  role: Role;
  /** Personal money, kept apart from any business or organisation they belong to. */
  bank: number;
  /** True once they have lost their home (for example, by selling the shop they lived above). */
  homeless: boolean;
  /** The building they live in (a world building id, see worldMap.ts), or null if they have nowhere. */
  homeId: string | null;
  /** The town they belong to: where they live, shop and look for work. Stays the same if they lose their home. */
  townId: string;
  traits: Traits;
  /** How known they are for crime, from 0 to 100. Shop owners won't hire the notorious (see justiceSimulation.ts). */
  notoriety: number;
  /** How many people they've killed for money. Their notoriety barely fades (see fadeNotoriety). Missing means none. */
  hits?: number;
  /** A vampire: owns a great many buildings to start with, never dies of old age, and has never had a job (see vampires.ts). Missing means they aren't. */
  vampire?: true;
  /** Black-market goods this person is holding (smugglers only; see blackMarket.ts). Missing means none. */
  goods?: Partial<Record<string, number>>;
  /** The day they get out of the cells, or null if they're free. */
  jailedUntil: number | null;
  /** The day the player last threatened them (robbed them, or leaned on their business), if ever. */
  threatenedDay?: number;
  /** The last day of the ban after a bankruptcy (they can't open or take on a business until then). Missing: never bankrupt. See bankruptcy.ts. */
  bankruptUntil?: number;
  /** How many times the player has threatened them: each time makes them more likely to give in next time. */
  timesThreatened?: number;
  /** The creatures they own, in order (for the player, their party). Missing means none. See docs/CREATURES.md. */
  creatures?: readonly Creature[];
  /**
   * Their record at the fighting pits: wins in a row (positive) or losses in a row (negative), up to 5 either way.
   * It sets how much they stake (see pitSimulation.ts). Missing means an even record.
   */
  pitStreak?: number;
  /** Their place on the fighters' ladder (see LADDER_RULES in pitSimulation.ts): rung, and the run of wins or losses. Missing means the bottom rung, no run. */
  pitRung?: number;
  pitWins?: number;
  pitLosses?: number;
  /** The creature foods, medicine and revives they carry (see creatures/items.ts). Missing means none. */
  items?: Inventory;
  /** How they look, if somebody made them a look (the story's rival). Missing: worked out from their id (npc/townsfolk.ts). */
  look?: CharacterAppearance;
  /** Creatures boarded at a kennel, beyond the 6 carried (see kennelSimulation.ts). */
  kennel?: Kennelled;
}

/**
 * A new person. Someone with no home to go to is homeless. Their town is
 * their home's, unless given (someone with no home should be given one).
 */
export function createPerson(
  name: string,
  role: Role,
  bank: number,
  homeId: string | null,
  traits: Traits = AVERAGE_TRAITS,
  townId: string = homeId ? townOfBuilding(homeId) : '',
): PersonState {
  return { name, role, bank, homeless: homeId === null, homeId, townId, traits, notoriety: 0, jailedUntil: null };
}

/** How often, in days, the oldest NPC dies of old age (2026-12-07: every 20 days, the user's rule). */
export const OLD_AGE_RULES = { everyDays: 20 } as const;

/** Someone who was there from the start: a made-up age from their id (18 to 80 years), so the same world always has the same ages. */
export function startingAgeDays(id: string): number {
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (18 + (hash % 63)) * 365;
}

/** A sort key for age: the day they came into the world (lower is older). */
export function ageKey(id: string, person: PersonState): number {
  return person.arrivedDay ?? -startingAgeDays(id);
}

/**
 * The named story characters (2026-12-07): they don't die of old age until the storyline is set, and the tests and the tutorial rely on them.
 */
export const STORY_CHARACTERS: ReadonlySet<string> = new Set(['marta', 'councillor-voss', 'officer-pike']);

/** The oldest NPC (never the player, a story character, a vampire, nor anyone in `exclude`), by id, or null if there's no one. */
export function oldestNpc(people: Readonly<Record<string, PersonState>>, exclude: ReadonlySet<string> = new Set()): string | null {
  let best: string | null = null;
  let bestKey = Infinity;
  for (const id of Object.keys(people).sort()) {
    if (id === PLAYER_ID || exclude.has(id) || STORY_CHARACTERS.has(id) || people[id].vampire) continue;
    const key = ageKey(id, people[id]);
    if (key < bestKey) {
      best = id;
      bestKey = key;
    }
  }
  return best;
}

/** The town a building is in, from its id (e.g. "crestview/building-5-6" is in Crestview). */
export function townOfBuilding(buildingId: string): string {
  return buildingId.split('/')[0];
}

const t = (ambition: number, ruthlessness: number, nerve: number): Traits => ({ ambition, ruthlessness, nerve });

/** Where the starting cast lives. */
export const HOMES = {
  /** The flat above Marta's shop. */
  martasShop: 'tin-street/building-26-8',
  /** The house the Tin Street Crew shares. */
  crewHouse: 'tin-street/building-6-8',
  /** A shared house on Tin Street's south side. */
  southHouse: 'tin-street/building-25-16',
  /** Councillor Voss's house on Crestview's top street, by the avenue. */
  vossHouse: 'crestview/building-34-6',
  /** Officer Hale's house, further along Crestview's top street. */
  haleHouse: 'crestview/building-43-6',
} as const;

/**
 * What the town calls someone in the news: officers and politicians by
 * title and surname ("Officer Pike", "Councillor Voss"), everyone else by
 * first name ("Marta"). Follows their current role, so it changes if their
 * career does.
 */
export function knownAs(person: PersonState): string {
  const parts = person.name.trim().split(/\s+/);
  const surname = parts[parts.length - 1];
  switch (person.role) {
    case 'officer':
      return `Officer ${surname}`;
    case 'politician':
      return `Councillor ${surname}`;
    default:
      return parts[0];
  }
}

/** A person by id. The world's people must include everyone the simulation refers to; a missing one is a bug. */
export function personOf(people: Readonly<Record<string, PersonState>>, id: string): PersonState {
  const person = people[id];
  if (!person) throw new Error(`Unknown person: ${id}`);
  return person;
}

// --- the starting cast ---

/** Everyone in a new world, by id. Created from data so that, later, the map can decide who lives where. */
export function createStartingPeople(): Record<string, PersonState> {
  return {
    marta: createPerson('Marta Quill', 'shop-owner', 0, HOMES.martasShop, t(0.4, 0.1, 0.5)),
    'officer-pike': createPerson('Dale Pike', 'officer', 0, HOMES.southHouse, t(0.5, 0.8, 0.6)),
    'officer-hale': createPerson('June Hale', 'officer', 0, HOMES.haleHouse, t(0.4, 0.15, 0.7)),
    'councillor-voss': createPerson('Edmund Voss', 'politician', POLITICS_RULES.startingBank, HOMES.vossHouse, t(0.95, 0.7, 0.6)),
    ...TIN_STREET_CREW_MEMBERS,
    ...JOB_SEEKERS,
  };
}

/** People looking for work at the start, with a little money put by. */
export const JOB_SEEKERS: Readonly<Record<string, PersonState>> = {
  'abel-coyle': createPerson('Abel Coyle', 'unemployed', 40, HOMES.southHouse, t(0.3, 0.6, 0.5)),
  'ivy-marsh': createPerson('Ivy Marsh', 'unemployed', 40, HOMES.southHouse, t(0.6, 0.2, 0.4)),
  'wren-halloway': createPerson('Wren Halloway', 'unemployed', 40, HOMES.southHouse, t(0.5, 0.5, 0.6)),
};

/** Someone already known around town as a gang member. */
function known(person: PersonState): PersonState {
  return { ...person, notoriety: GANG_MEMBER_NOTORIETY };
}

/** How known a gang member is for it (the same as joining a gang adds; see JUSTICE_RULES). */
const GANG_MEMBER_NOTORIETY = 20;

/** The Tin Street Crew's members at the start. */
export const TIN_STREET_CREW_MEMBERS: Readonly<Record<string, PersonState>> = {
  'dace-mercer': known(createPerson('Dace Mercer', 'gang-member', 0, HOMES.crewHouse, t(0.6, 0.9, 0.7))),
  'lonnie-vick': known(createPerson('Lonnie Vick', 'gang-member', 0, HOMES.crewHouse, t(0.3, 0.8, 0.6))),
  'tamsin-rook': known(createPerson('Tamsin Rook', 'gang-member', 0, HOMES.crewHouse, t(0.5, 0.85, 0.8))),
};
