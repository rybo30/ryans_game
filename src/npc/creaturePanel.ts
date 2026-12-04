/**
 * The creatures panel (C; the user, 2026-12-03: "everything creature
 * related goes there"): the player's party, the vet when they're standing
 * in a town with one, and (once creature stores open) their inventory of
 * foods, medicine and revives. Words only; no Phaser code.
 */

import { getSpecies } from '../creatures/creatures';
import { experienceToLevel } from '../creatures/experience';
import { getMove } from '../creatures/moves';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { vetIn, type VetOutcome } from '../simulation/playerVet';
import { TOWNS } from '../world/worldMap';
import { VET_RULES } from '../simulation/vetSimulation';
import type { WorldState } from '../simulation/world';

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** The panel's summary lines and sections, for the town the player stands in (null: between towns). */
export function creaturePanel(world: WorldState, townId: string | null): { summary: string[]; sections: { title: string; lines: string[] }[] } {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const vetId = townId ? vetIn(world, townId) : null;
  const town = townId ? (TOWNS[townId]?.name ?? 'town') : null;
  const vetLine = !townId
    ? 'Out of town: no vet out here. Creatures heal a little each day on their own.'
    : vetId
      ? `${knownAs(world.people[world.markets[vetId].ownerId])}'s vet clinic in ${town} heals every creature you have for ${coins(VET_RULES.fee)} (V).`
      : `${town} has no vet yet. Creatures heal a little each day on their own.`;
  const partyLines = party.map((c) => {
    const species = getSpecies(c.speciesId);
    const state = c.health <= 0 ? '!! knocked out' : `HP ${c.health}/${c.level}`;
    const exp = c.level >= 99 ? 'top level' : `exp ${c.exp ?? 0}/${experienceToLevel(c.level)}`;
    const moves = species.moveIds.map((m) => getMove(m).name).join(', ');
    return `${species.name} (${species.type}) · Lv ${c.level} · ${state} · attack ${c.attack} · ${exp} · ${moves}`;
  });
  return {
    summary: [`Party ${party.length}/${MAX_PARTY_SIZE}`, vetLine],
    sections: [
      { title: 'Your party', lines: partyLines.length > 0 ? partyLines : ['No creatures yet. Marta in Tin Street can help with that.'] },
      { title: 'Inventory', lines: ['Nothing yet. Creature stores (foods, medicine, revives) are coming.'] },
    ],
  };
}

/** What happened at the vet, as a short notice. */
export function vetReply(world: WorldState, outcome: VetOutcome): string {
  if (outcome.done) {
    const who = knownAs(world.people[world.markets[outcome.vetId].ownerId]);
    return `${who} patches up ${outcome.healed === 1 ? 'your hurt creature' : outcome.healed === 2 ? 'both your hurt creatures' : `all ${outcome.healed} of your hurt creatures`} for ${coins(outcome.fee)}. "Try not to let them get eaten."`;
  }
  switch (outcome.reason) {
    case 'out-of-town':
      return "There's no vet out here. Get back to town.";
    case 'no-vet':
      return 'This town has no vet yet.';
    case 'all-well':
      return 'Your creatures are all in fine shape. "Come back when something\'s bleeding."';
    case 'cannot-afford':
      return `The vet wants ${coins(VET_RULES.fee)}, and you don't have it.`;
  }
}
