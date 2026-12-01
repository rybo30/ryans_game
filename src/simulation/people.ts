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
}

export function createPerson(name: string, role: Role, bank = 0): PersonState {
  return { name, role, bank, homeless: false };
}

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
    marta: createPerson('Marta Quill', 'shop-owner'),
    'officer-pike': createPerson('Dale Pike', 'officer'),
    'councillor-voss': createPerson('Edmund Voss', 'politician', POLITICS_RULES.startingBank),
    ...TIN_STREET_CREW_MEMBERS,
    ...JOB_SEEKERS,
  };
}

/** People looking for work at the start, with a little money put by. */
export const JOB_SEEKERS: Readonly<Record<string, PersonState>> = {
  'abel-coyle': createPerson('Abel Coyle', 'unemployed', 40),
  'ivy-marsh': createPerson('Ivy Marsh', 'unemployed', 40),
  'wren-halloway': createPerson('Wren Halloway', 'unemployed', 40),
};

/** The Tin Street Crew's members at the start. */
export const TIN_STREET_CREW_MEMBERS: Readonly<Record<string, PersonState>> = {
  'dace-mercer': createPerson('Dace Mercer', 'gang-member'),
  'lonnie-vick': createPerson('Lonnie Vick', 'gang-member'),
  'tamsin-rook': createPerson('Tamsin Rook', 'gang-member'),
};
