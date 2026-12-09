import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { startBattle, useMedicine, type BattleEvent } from './battle';

function creature(speciesId: string, level: number, attack: number, health = level): Creature {
  return { speciesId, level, attack, health };
}

const rollsAlways = (value: number) => () => value;

describe('medicine in battle', () => {
  it('heals the creature fighting to full, and then the wild creature gets its turn', () => {
    const state = startBattle(creature('dragon', 50, 5, 20), creature('rhino', 50, 10));
    const { state: after, events } = useMedicine(state, rollsAlways(0.99));
    expect(after.player.health).toBe(50);
    expect(after.party[after.active].health).toBe(50);
    expect(events[0]).toEqual({ kind: 'medicine', healed: 30 });
    expect(events.some((e: BattleEvent) => e.kind === 'attack' && e.side === 'wild')).toBe(true);
  });

  it('is refused for a creature at full health, and for one that is knocked out', () => {
    expect(() => useMedicine(startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10)))).toThrow('full health');
    expect(() => useMedicine(startBattle(creature('dragon', 50, 5, 0), creature('rhino', 50, 10)))).toThrow('knocked out');
  });
});
