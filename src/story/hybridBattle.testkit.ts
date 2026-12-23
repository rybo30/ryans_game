/** Plays the hybrid battle the way a sensible player would (shared by the tests, not used by the game). */
import { foesStanding, mustSwitch, startBattle, switchCreature, takeTurn, type Ally } from '../battle/battle';
import { createCreature, effectivenessOn, hitChancePercent, isKnockedOut, movesOf, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { getMove } from '../creatures/moves';

export const creatureAt = (id: string, level: number): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health: level });

/** The move that does the most on average; with a glow to put out, any gust comes first. */
function bestMove(c: Creature, foe: Creature): string {
  const worth = (id: string) => {
    const m = getMove(id);
    const hits = hitChancePercent(m.accuracyPercent, getSpecies(foe.speciesId).type) / 100;
    return foe.glow && m.type === 'air' ? 1000 * hits : Math.min(foe.health, (c.attack * m.damagePercent * effectivenessOn(m, foe)) / 10_000) * hits;
  };
  return movesOf(c).reduce((best, id) => (worth(id) > worth(best) ? id : best));
}

/** One battle, sending out the party in order. Gives back the foes as they ended it. */
export function playHybrids(party: readonly Creature[], foes: readonly Creature[], random: () => number, ally?: Ally): { won: boolean; foes: readonly Creature[]; left: number } {
  let state = startBattle(party[0], foes[0], party, undefined, foes, ally);
  while (state.outcome === 'ongoing') {
    if (mustSwitch(state)) state = switchCreature(state, state.party.findIndex((c) => !isKnockedOut(c)), random).state;
    else state = takeTurn(state, bestMove(state.player, state.wild), random).state;
  }
  return { won: state.outcome === 'won', foes: state.foes.map((c, i) => (i === state.foeActive ? state.wild : c)), left: foesStanding(state) };
}
