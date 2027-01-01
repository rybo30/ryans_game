/**
 * The last fight (docs/STORYLINE.md, After the election; the user's design,
 * 2026-12-30): the player beside a Little Grey against the vampires' six
 * strongest hybrids, or beside the vampires against six Little Greys. It's
 * fought once, and whoever wins it wins the Earth.
 *
 * To make it harder or easier, change LEVELS or how many times whoever is
 * beside the player gets one of their creatures back up (REVIVES). Oo doesn't:
 * his Air moves put a glow out every time, which is worth more.
 */

import type { Ally } from '../battle/battle';
import { createCreature, type Creature } from '../creatures/creature';
import { FINALISTS, getSpecies, HYBRIDS } from '../creatures/creatures';

export type EndSide = 'greys' | 'vampires';

/** The six, in the order they come out (the user: all level 95 to 99). */
export const LEVELS = [95, 96, 96, 97, 98, 99] as const;
export const ALLY_LEVEL = 99;
export const REVIVES: Readonly<Record<EndSide, number>> = { greys: 0, vampires: 1 };
/** How many of the Greys, the biggest ones, have a glow of their own. (With none, any team at all beats them. With six, hardly any does.) */
const GLOWING_GREYS = 3;
const LITTLE_GREY = 'little-grey';
const STINGWOLF = FINALISTS[0].id;

const at = (speciesId: string, level: number): Creature => ({ ...createCreature(getSpecies(speciesId)), level, attack: level, health: level });

/** Who the player is up against, by the side they're on. The hybrids glow, as the first five did: an Air move blows it out. */
export const lastFoes = (side: EndSide): Creature[] =>
  side === 'greys' ? [...HYBRIDS.map((h) => h.id), STINGWOLF].map((id, i) => ({ ...at(id, LEVELS[i]), glow: true })) : LEVELS.map((level, i) => ({ ...at(LITTLE_GREY, level), ...(i >= LEVELS.length - GLOWING_GREYS ? { glow: true } : {}) }));

/** Who strikes beside them. */
export const lastAlly = (side: EndSide, name: string): Ally => ({ name, creature: at(side === 'greys' ? LITTLE_GREY : STINGWOLF, ALLY_LEVEL), revives: REVIVES[side], gentle: false });

/** Which side has won, going by whether the player did. */
export const winnerOf = (side: EndSide, playerWon: boolean): EndSide => (playerWon ? side : side === 'greys' ? 'vampires' : 'greys');

