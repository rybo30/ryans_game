import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { NO_BOOST, startBattle, takeTurn, type BattleEvent } from './battle';

function creature(speciesId: string, level: number, attack: number, health = level): Creature {
  return { speciesId, level, attack, health };
}

const HIT = 0;
const MISS = 0.99;
const rollsAlways = (value: number) => () => value;
const playerAttacks = (events: BattleEvent[]) => events.filter((e) => e.kind === 'attack' && e.side === 'player');
const wildAttacks = (events: BattleEvent[]) => events.filter((e) => e.kind === 'attack' && e.side === 'wild');

describe('a battle with no boost', () => {
  it('is the same as before: one attack each, and the wild creature answers', () => {
    const state = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10));
    expect(state.boost).toEqual(NO_BOOST);
    const { events } = takeTurn(state, 'baby-nuke', rollsAlways(HIT));
    expect(playerAttacks(events)).toHaveLength(1);
    expect(wildAttacks(events)).toHaveLength(1);
  });
});

describe('doubleTurn', () => {
  it('uses the move twice in a round, and the wild creature answers once', () => {
    const state = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10), undefined, { doubleTurn: true, cannotMiss: false });
    const { state: after, events } = takeTurn(state, 'baby-nuke', rollsAlways(HIT));
    expect(playerAttacks(events)).toHaveLength(2);
    expect(wildAttacks(events)).toHaveLength(1);
    // Both hits land on the rhino.
    expect(after.wild.health).toBeLessThan(state.wild.health - 1);
  });

  it('stops the round at once if the first use knocks the wild creature out', () => {
    const state = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10, 1), undefined, { doubleTurn: true, cannotMiss: false });
    const { state: after, events } = takeTurn(state, 'baby-nuke', rollsAlways(HIT));
    expect(after.outcome).toBe('won');
    expect(playerAttacks(events)).toHaveLength(1);
    expect(wildAttacks(events)).toHaveLength(0);
  });
});

describe('cannotMiss', () => {
  it('a move that would miss hits every time', () => {
    const plain = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10));
    const missed = takeTurn(plain, 'baby-nuke', rollsAlways(MISS)).events.find((e) => e.kind === 'attack' && e.side === 'player');
    expect(missed).toMatchObject({ hit: false });

    const sure = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10), undefined, { doubleTurn: false, cannotMiss: true });
    const hit = takeTurn(sure, 'baby-nuke', rollsAlways(MISS)).events.find((e) => e.kind === 'attack' && e.side === 'player');
    expect(hit).toMatchObject({ hit: true });
  });

  it('does not stop the wild creature from missing', () => {
    const sure = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10), undefined, { doubleTurn: false, cannotMiss: true });
    const { events } = takeTurn(sure, 'baby-nuke', rollsAlways(MISS));
    expect(wildAttacks(events)[0]).toMatchObject({ hit: false });
  });
});
