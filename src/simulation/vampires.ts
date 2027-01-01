/**
 * The vampires (the user's joke about who owns everything, 2026-12-30): a
 * few dozen very tall, very pale, very blond people who have been alive so
 * long that they own nearly every building in the county. Being a vampire
 * is about property, and nothing else: they're ordinary people of the
 * generated world who start with the deeds, never die of old age (so their
 * buildings never go back to the council, as everyone else's do), and
 * don't take jobs. No assassin has ever beaten one (assassins.ts), and
 * there's nobody more ambitious. Otherwise they live, invest and bid by the
 * same rules as anybody (buildingBids.ts).
 *
 * New games only; worlds without them run exactly as before.
 */

import { VAMPIRE_RULES } from '../config/economy';
import { buildingsInWorld, type WorldBuilding } from '../world/worldMap';
import { STORY_CHARACTERS, type PersonState } from './people';
import { SeededRandom } from './random';
import type { WorldState } from './world';

/** The kinds of building people can own. */
const DEEDS: readonly WorldBuilding['kind'][] = ['home', 'storefront', 'farm', 'warehouse', 'depot', 'mine', 'factory'];

/**
 * Their families: old Nordic names, invented (never a real family's), each
 * with a hint in it for anyone who looks it up: eternal, fallen star, the
 * undead, night, shadow, winter dark, iron and fangs, old blood, wolves,
 * hunger. Nobody else ever has one, and nobody says so (the player isn't to
 * know what they are until the end).
 */
export const VAMPIRE_FAMILIES = [
  'Evigvald', 'Stjernfall', 'Draugsholm', 'Nattergard', 'Skyggenhjelm', 'Vintermørk', 'Isenfang', 'Gammelblod', 'Ulvenstrand', 'Hungersten',
] as const;
/** Everybody keeps their first name and takes the next family's, unless somebody in it is called that already. */
function familyNames(people: WorldState['people'], ids: readonly string[]): string[] {
  const used = new Set<string>();
  return ids.map((id, i) => {
    const first = people[id].name.split(' ')[0];
    const names = VAMPIRE_FAMILIES.map((_, n) => `${first} ${VAMPIRE_FAMILIES[(i + n) % VAMPIRE_FAMILIES.length]}`);
    const name = names.find((n) => !used.has(n)) ?? people[id].name;
    used.add(name);
    return name;
  });
}

export const isVampire = (person: PersonState | undefined): boolean => person?.vampire === true;
export const vampiresIn = (people: WorldState['people']): string[] => Object.keys(people).filter((id) => isVampire(people[id])).sort();

/** Every building in the world that could have an owner, by id. (Not the gangs' own houses.) */
export function deedsIn(world: Pick<WorldState, 'towns' | 'built' | 'gangs'>): string[] {
  const hideouts = new Set(Object.values(world.gangs).map((g) => g.homeId));
  return world.towns.flatMap((t) => buildingsInWorld(t, world.built ?? {}).filter((b) => DEEDS.includes(b.kind) && !hideouts.has(b.id)).map((b) => b.id));
}

/** A new world with its vampires in place. Uses dice of its own, so the rest of the world is the one the seed always made. */
export function withVampires(world: WorldState): WorldState {
  const dice = new SeededRandom((world.rngSeed ^ 0x5a5a1e) >>> 0);
  const shuffled = (ids: string[]) => ids.map((id) => ({ id, at: dice.next() })).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)).map(({ id }) => id);
  const eligible = (role: PersonState['role']) => shuffled(Object.keys(world.people).sort().filter((id) => world.people[id].role === role && !STORY_CHARACTERS.has(id)));
  const wanted = Math.max(1, Math.round((Object.keys(world.people).length * VAMPIRE_RULES.perThousand) / 1000));
  const seats = eligible('politician');
  const inOffice = seats.slice(0, Math.min(wanted, Math.round((seats.length * VAMPIRE_RULES.politiciansPercent) / 100)));
  const chosen = [...inOffice, ...eligible('unemployed').slice(0, wanted - inOffice.length)];
  if (chosen.length === 0) return world;
  const people = { ...world.people };
  const names = familyNames(people, chosen);
  for (const [i, id] of chosen.entries()) people[id] = { ...people[id], name: names[i], vampire: true, traits: { ...people[id].traits, ambition: 1 } };
  // The older they are, the more they've picked up: the first few own several times what the last do.
  const pull = chosen.map((_, i) => 1 / (i + VAMPIRE_RULES.evenness));
  const total = pull.reduce((a, b) => a + b, 0);
  const pick = () => {
    let left = dice.next() * total;
    return chosen[Math.max(0, pull.findIndex((p) => (left -= p) <= 0))];
  };
  const property = { ...world.property };
  for (const id of deedsIn(world)) {
    if (dice.next() * 100 >= VAMPIRE_RULES.ownPercent) continue;
    property[id] = { ownerId: pick(), owed: 0, payment: 0, missed: 0 };
  }
  return { ...world, people, property };
}
