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

export type Role = 'unemployed' | 'worker' | 'shop-owner' | 'gang-member' | 'officer' | 'politician';

export const ROLES: readonly Role[] = ['unemployed', 'worker', 'shop-owner', 'gang-member', 'officer', 'politician'];

/** What the simulation tracks about one person. Will grow as systems need it. */
export interface PersonState {
  /** Full name, e.g. "Marta Quill". */
  name: string;
  role: Role;
  /** Personal money, kept apart from any business or organisation they belong to. */
  bank: number;
  /** True once they have lost their home (for example, by selling the shop they lived above). */
  homeless: boolean;
  /** The building they live in (a world building id, see worldMap.ts), or null if they have nowhere. */
  homeId: string | null;
}

/** A new person. Someone with no home to go to is homeless. */
export function createPerson(name: string, role: Role, bank: number, homeId: string | null): PersonState {
  return { name, role, bank, homeless: homeId === null, homeId };
}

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
    marta: createPerson('Marta Quill', 'shop-owner', 0, HOMES.martasShop),
    'officer-pike': createPerson('Dale Pike', 'officer', 0, HOMES.southHouse),
    'councillor-voss': createPerson('Edmund Voss', 'politician', POLITICS_RULES.startingBank, HOMES.vossHouse),
    ...TIN_STREET_CREW_MEMBERS,
    ...JOB_SEEKERS,
  };
}

/** People looking for work at the start, with a little money put by. */
export const JOB_SEEKERS: Readonly<Record<string, PersonState>> = {
  'abel-coyle': createPerson('Abel Coyle', 'unemployed', 40, HOMES.southHouse),
  'ivy-marsh': createPerson('Ivy Marsh', 'unemployed', 40, HOMES.southHouse),
  'wren-halloway': createPerson('Wren Halloway', 'unemployed', 40, HOMES.southHouse),
};

/** The Tin Street Crew's members at the start. */
export const TIN_STREET_CREW_MEMBERS: Readonly<Record<string, PersonState>> = {
  'dace-mercer': createPerson('Dace Mercer', 'gang-member', 0, HOMES.crewHouse),
  'lonnie-vick': createPerson('Lonnie Vick', 'gang-member', 0, HOMES.crewHouse),
  'tamsin-rook': createPerson('Tamsin Rook', 'gang-member', 0, HOMES.crewHouse),
};
