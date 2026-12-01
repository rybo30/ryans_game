import { describe, expect, it } from 'vitest';
import { createPerson, createStartingPeople, knownAs, personOf, ROLES } from './people';

describe('people', () => {
  it('a new person has a name, a role, some money and a home', () => {
    expect(createPerson('Marta Quill', 'shop-owner', 50)).toEqual({
      name: 'Marta Quill',
      role: 'shop-owner',
      bank: 50,
      homeless: false,
    });
  });

  it('the town calls officers and politicians by title and surname, everyone else by first name', () => {
    expect(knownAs(createPerson('Dale Pike', 'officer'))).toBe('Officer Pike');
    expect(knownAs(createPerson('Edmund Voss', 'politician'))).toBe('Councillor Voss');
    expect(knownAs(createPerson('Marta Quill', 'shop-owner'))).toBe('Marta');
    expect(knownAs(createPerson('Dace Mercer', 'gang-member'))).toBe('Dace');
  });

  it('what the town calls someone follows their career', () => {
    const marta = createPerson('Marta Quill', 'unemployed');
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
    expect([...roles].sort()).toEqual(ROLES.filter((r) => r !== 'worker').sort());
  });
});
