import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { CREATURES } from '../creatures/creatures';
import { fight, teamFight } from '../creatures/fight';
import { SeededRandom } from '../simulation/random';
import { canUseItem, startBattle, switchCreature, takeTurn, useItem, type BattleEvent, type BattleState } from './battle';

function creature(speciesId: string, level: number, attack: number, health = level): Creature {
  return { speciesId, level, attack, health };
}

const rollsAlways = (value: number) => () => value;
const HIT = rollsAlways(0);
/** Hits, and a Shuffle Truffle (25%) doesn't dodge it. */
const HIT_ANYWAY = rollsAlways(0.3);
const wildAttack = (events: readonly BattleEvent[]) => events.find((e) => e.kind === 'attack' && e.side === 'wild');
const hurt = (health = 20): BattleState => startBattle(creature('dragon', 50, 5, health), creature('rhino', 50, 10));

describe('healing in battle', () => {
  it('medicine heals the creature fighting to full, and then the wild creature gets its turn', () => {
    const { state: after, events } = useItem(hurt(), 'medicine', rollsAlways(0.99));
    expect(after.player.health).toBe(50);
    expect(after.party[after.active].health).toBe(50);
    expect(events[0]).toEqual({ kind: 'heal', item: 'medicine', healed: 30 });
    expect(wildAttack(events)).toBeDefined();
  });

  it('a bandage gives 5 health and a patch 15, never past full', () => {
    const healed = (health: number, item: 'bandage' | 'patch') => useItem(hurt(health), item, rollsAlways(0.99)).events[0];
    expect(healed(20, 'bandage')).toMatchObject({ healed: 5 });
    expect(healed(20, 'patch')).toMatchObject({ healed: 15 });
    expect(healed(47, 'patch')).toMatchObject({ healed: 3 });
  });

  it("big medicine heals fully and doesn't cost the turn", () => {
    const { state, events } = useItem(hurt(), 'big-medicine', HIT);
    expect(state.player.health).toBe(50);
    expect(events).toHaveLength(1);
  });

  it('is refused for a creature at full health, and for one that is knocked out', () => {
    expect(canUseItem(hurt(50), 'medicine')).toBe(false);
    expect(() => useItem(hurt(50), 'medicine')).toThrow();
    const down: BattleState = { ...hurt(), player: creature('dragon', 50, 5, 0) };
    expect(canUseItem(down, 'medicine')).toBe(false);
    expect(canUseItem(down, 'tourniquet')).toBe(false);
  });
});

describe('battle helps', () => {
  it("a tourniquet holds for two of the opponent's turns, and then it's over", () => {
    let state = useItem(hurt(), 'tourniquet', HIT).state;
    for (const health of [20, 20]) {
      const turn = takeTurn(state, 'baby-nuke', HIT);
      expect(wildAttack(turn.events)).toMatchObject({ hit: true, damage: 0, blocked: true });
      expect(turn.state.player.health).toBe(health);
      state = turn.state;
    }
    expect(takeTurn(state, 'baby-nuke', HIT).state.player.health).toBeLessThan(20);
  });

  it('each works once per creature, and only for the one that took it', () => {
    const two = startBattle(creature('dragon', 50, 5), creature('rhino', 50, 10), undefined, undefined, undefined);
    const team: BattleState = { ...two, party: [two.player, creature('dragon', 50, 5)] };
    const { state } = useItem(team, 'tourniquet', HIT);
    expect(canUseItem(state, 'tourniquet')).toBe(false);
    expect(canUseItem(state, 'cold-cuts')).toBe(true);
    const switched = switchCreature(state, 1, HIT);
    expect(switched.state.player.health).toBeLessThan(50);
    expect(canUseItem(switched.state, 'tourniquet')).toBe(true);
  });

  it('cold cuts make its attacks a quarter stronger', () => {
    const strong = startBattle(creature('dragon', 90, 80), creature('rhino', 99, 10));
    const damage = (s: BattleState) => (takeTurn(s, 'baby-nuke', HIT).events[0] as { damage: number }).damage;
    const plain = damage(strong);
    const fed = damage(useItem(strong, 'cold-cuts').state);
    expect(fed / plain).toBeGreaterThan(1.2);
    expect(fed / plain).toBeLessThan(1.3);
  });

  it('the truffle makes about a quarter of the attacks on it miss', () => {
    const dancing = useItem(hurt(), 'shuffle-truffle').state;
    expect(wildAttack(takeTurn(dancing, 'baby-nuke', HIT).events)).toMatchObject({ hit: false });
    expect(wildAttack(takeTurn(dancing, 'baby-nuke', HIT_ANYWAY).events)).toMatchObject({ hit: true });
  });

  it('with the sauce on, nothing is super effective', () => {
    // Water on a fire creature.
    const facing = startBattle(creature('dragon', 50, 5), creature('sharky', 50, 10));
    expect(wildAttack(takeTurn(facing, 'baby-nuke', HIT).events)).toMatchObject({ effectivenessPercent: 150 });
    const glazed = takeTurn(useItem(facing, 'special-sauce').state, 'baby-nuke', HIT);
    expect(wildAttack(glazed.events)).toMatchObject({ effectivenessPercent: 100 });
  });
});

describe('helps in fights between NPCs', () => {
  const seeded = () => {
    const random = new SeededRandom(11);
    return () => random.next();
  };
  const wins = (helps: Parameters<typeof fight>[3]) => {
    const random = seeded();
    // Every kind against every kind (one pairing alone can turn on how many hits it takes).
    const pairs = CREATURES.flatMap((a) => CREATURES.map((b) => [a.id, b.id]));
    const rounds = Math.ceil(4000 / pairs.length);
    const won = Array.from({ length: rounds }, () => pairs).flat().filter(([a, b]) => fight(creature(a, 40, 40), creature(b, 40, 40), random, helps).winner === 'a');
    return won.length / (rounds * pairs.length);
  };

  it('cold cuts and the truffle both help a creature win, on either side', () => {
    expect(wins({ a: ['cold-cuts'] })).toBeGreaterThan(wins({}) + 0.03);
    expect(wins({ a: ['shuffle-truffle'] })).toBeGreaterThan(wins({}) + 0.05);
    expect(wins({ b: ['cold-cuts'] })).toBeLessThan(wins({}) - 0.03);
  });

  it("in a team fight, they only last as long as the first creature does", () => {
    // The first is hopeless; the second should fight exactly as it would without.
    const team = [creature('rhino', 1, 1), creature('rhino', 40, 40)];
    const won = (helps: Parameters<typeof teamFight>[3]) => {
      const random = seeded();
      return Array.from({ length: 600 }, () => teamFight(team, [creature('rhino', 40, 40)], random, helps).winner).filter((w) => w === 'a').length / 600;
    };
    expect(Math.abs(won({ a: ['cold-cuts'] }) - won({}))).toBeLessThan(0.08);
  });
});
