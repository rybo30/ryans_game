/**
 * Story seeds: hand-written people laid over the generated world. The
 * Tin Street seed is the tutorial: Marta and her corner shop, the Tin
 * Street Crew, Officer Pike and the job-seekers on Tin Street, plus
 * Councillor Voss, Officer Hale and Knuckles Barr's fighting pit up in
 * Crestview. Each one takes the
 * place of someone the generator creates anyway (see worldGenerator.ts),
 * so the rules never depend on them, and the world works the same without
 * the seed.
 */

import { createStartingPeople, HOMES, type PersonState } from './people';
import type { StoryPerson, StorySeed } from './worldGenerator';
import { FOOD_PRICE } from '../config/economy';

const cast = createStartingPeople();

/** A cast member's identity, as the story seed gives it. */
function written(id: string, homeId?: string): StoryPerson {
  const person: PersonState = cast[id];
  return { id, name: person.name, traits: person.traits, bank: person.bank, ...(homeId ? { homeId } : {}) };
}

const MARTAS_SHOP = 'tin-street/building-26-8';

/** Crestview's empty storefront, which opens as the town's fighting pit (Chapter 2 of the story starts there). */
export const CRESTVIEW_PIT = 'crestview/building-52-15';

/** The pit's owner, who lives above it: a story identity of their own (not in the old starting cast). */
const PIT_BOSS: StoryPerson = {
  id: 'knuckles-barr',
  name: 'Knuckles Barr',
  traits: { ambition: 0.7, ruthlessness: 0.6, nerve: 0.8 },
};

export const TIN_STREET_STORY: StorySeed = {
  people: {
    [`owner:${MARTAS_SHOP}`]: written('marta'),
    'officer:tin-street:0': written('officer-pike', HOMES.southHouse),
    'officer:crestview:0': written('officer-hale', HOMES.haleHouse),
    'councillor:crestview:0': written('councillor-voss', HOMES.vossHouse),
    'gang-member:tin-street:0:0': written('dace-mercer'),
    'gang-member:tin-street:0:1': written('lonnie-vick'),
    'gang-member:tin-street:0:2': written('tamsin-rook'),
    [`resident:${HOMES.southHouse}:0`]: written('abel-coyle'),
    [`resident:${HOMES.southHouse}:1`]: written('ivy-marsh'),
    [`resident:${HOMES.southHouse}:2`]: written('wren-halloway'),
    [`owner:${CRESTVIEW_PIT}`]: PIT_BOSS,
  },
  markets: {
    [`market:${MARTAS_SHOP}`]: { id: 'marta-shop', get basePrice() { return FOOD_PRICE.basePrice; } },
    [`market:${CRESTVIEW_PIT}`]: { id: 'crestview-pit' },
  },
  gangs: {
    'gang:tin-street:0': { id: 'tin-street-crew', name: 'the Tin Street Crew' },
  },
};
