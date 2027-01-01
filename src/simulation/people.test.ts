import { describe, expect, it } from 'vitest';
import { buildingById } from '../world/worldMap';
import { AVERAGE_TRAITS, createPerson, createStartingPeople, knownAs, personOf, ROLES } from './people';

describe('people', () => {
  it('a new person has a name, a role, some money and a home', () => {
    expect(createPerson('Marta Quill', 'shop-owner', 50, 'tin-street/building-26-8')).toEqual({
      name: 'Marta Quill',
      role: 'shop-owner',
      bank: 50,
      homeless: false,
      homeId: 'tin-street/building-26-8',
      townId: 'tin-street',
      traits: AVERAGE_TRAITS,
      notoriety: 0,
      jailedUntil: null,
    });
  });

  it('someone with nowhere to live is homeless', () => {
    expect(createPerson('Abel Coyle', 'unemployed', 0, null)).toMatchObject({ homeless: true, homeId: null });
  });

  it('everyone in the starting cast lives in a real building', () => {
    for (const person of Object.values(createStartingPeople())) {
      expect(() => buildingById(person.homeId!)).not.toThrow();
    }
  });

  it('the town calls officers and politicians by title and surname, everyone else by first name', () => {
    expect(knownAs(createPerson('Dale Pike', 'officer', 0, 'home'))).toBe('Officer Pike');
    expect(knownAs(createPerson('Edmund Voss', 'politician', 0, 'home'))).toBe('Councillor Voss');
    expect(knownAs(createPerson('Marta Quill', 'shop-owner', 0, 'home'))).toBe('Marta');
    expect(knownAs(createPerson('Dace Mercer', 'gang-member', 0, 'home'))).toBe('Dace');
  });

  it('what the town calls someone follows their career', () => {
    const marta = createPerson('Marta Quill', 'unemployed', 0, 'home');
    expect(knownAs(marta)).toBe('Marta');
    expect(knownAs({ ...marta, role: 'politician' })).toBe('Councillor Quill');
  });

  it('finds a person by id, and treats an unknown id as a bug', () => {
    const people = createStartingPeople();
    expect(personOf(people, 'marta').name).toBe('Marta Quill');
    expect(() => personOf(people, 'nobody')).toThrow(/Unknown person: nobody/);
  });

  it('the starting cast has someone in every career, and people looking for work, but nobody employed yet', () => {
    const roles = new Set(Object.values(createStartingPeople()).map((p) => p.role));
    // (Catchers come later: catching needs a creature store in town to sell to.)
    expect([...roles].sort()).toEqual(ROLES.filter((r) => r !== 'worker' && r !== 'catcher').sort());
  });
});
