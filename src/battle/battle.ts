import { isKnockedOut, useMove, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { typeEffectivenessPercent } from '../creatures/elements';
import { getMove } from '../creatures/moves';

/** Which side of the battle: the player's creature or the wild one. */
export type Side = 'player' | 'wild';

export type BattleOutcome = 'ongoing' | 'won' | 'lost' | 'fled';

/**
 * A one-on-one battle between the player's creature and a wild creature.
 * Contains no Phaser code so it can be unit tested and, later, run by the
 * world simulation or a server.
 */
export interface BattleState {
  player: Creature;
  wild: Creature;
  outcome: BattleOutcome;
}

/** Something that happened during a turn, in order, for the battle screen to describe. */
export type BattleEvent =
  | {
      kind: 'attack';
      side: Side;
      moveId: string;
      hit: boolean;
      damage: number;
      /** 200 = super effective, 50 = not very effective, 100 = normal. */
      effectivenessPercent: number;
    }
  | { kind: 'knockout'; side: Side }
  | { kind: 'fled' };

export interface TurnResult {
  state: BattleState;
  events: BattleEvent[];
}

export function startBattle(player: Creature, wild: Creature): BattleState {
  if (isKnockedOut(player)) throw new Error("The player's creature is knocked out");
  return { player, wild, outcome: 'ongoing' };
}

/**
 * One round: the player's creature uses `moveId`, then, if the wild creature
 * is still standing, it answers with a random move of its own.
 *
 * `random` works like Math.random and is passed in so tests (and later the
 * seeded simulation) can control every roll.
 */
export function takeTurn(state: BattleState, moveId: string, random: () => number = Math.random): TurnResult {
  if (state.outcome !== 'ongoing') throw new Error('The battle is already over');
  const events: BattleEvent[] = [];
  let { player, wild } = state;

  const playerAttack = attack(player, moveId, wild, 'player', random);
  wild = playerAttack.defender;
  events.push(...playerAttack.events);
  if (isKnockedOut(wild)) return { state: { player, wild, outcome: 'won' }, events };

  const wildAttack = attack(wild, chooseWildMove(wild, random), player, 'wild', random);
  player = wildAttack.defender;
  events.push(...wildAttack.events);
  if (isKnockedOut(player)) return { state: { player, wild, outcome: 'lost' }, events };

  return { state: { player, wild, outcome: 'ongoing' }, events };
}

/** The player runs away. Always works, for now. */
export function flee(state: BattleState): TurnResult {
  if (state.outcome !== 'ongoing') throw new Error('The battle is already over');
  return { state: { ...state, outcome: 'fled' }, events: [{ kind: 'fled' }] };
}

/** Wild creatures pick one of their moves at random. */
export function chooseWildMove(creature: Creature, random: () => number = Math.random): string {
  const { moveIds } = getSpecies(creature.speciesId);
  return moveIds[Math.min(Math.floor(random() * moveIds.length), moveIds.length - 1)];
}

function attack(attacker: Creature, moveId: string, defender: Creature, side: Side, random: () => number) {
  const result = useMove(attacker, moveId, defender, random);
  const effectivenessPercent = typeEffectivenessPercent(
    getMove(moveId).type,
    getSpecies(defender.speciesId).type,
  );
  const events: BattleEvent[] = [
    { kind: 'attack', side, moveId, hit: result.hit, damage: result.damage, effectivenessPercent },
  ];
  if (isKnockedOut(result.defender)) events.push({ kind: 'knockout', side: side === 'player' ? 'wild' : 'player' });
  return { defender: result.defender, events };
}

/**
 * The lines the battle screen shows for an event, e.g.
 * ["Wild Rhino used Mud Blitz!", "It's not very effective...", "Sharky took 3 damage."].
 */
export function describeEvent(event: BattleEvent, state: BattleState): string[] {
  const playerName = getSpecies(state.player.speciesId).name;
  const wildName = `Wild ${getSpecies(state.wild.speciesId).name}`;
  const nameOf = (side: Side) => (side === 'player' ? playerName : wildName);

  switch (event.kind) {
    case 'attack': {
      const target = nameOf(event.side === 'player' ? 'wild' : 'player');
      const lines = [`${nameOf(event.side)} used ${getMove(event.moveId).name}!`];
      if (!event.hit) return [...lines, 'It missed!'];
      if (event.effectivenessPercent > 100) lines.push("It's super effective!");
      if (event.effectivenessPercent < 100) lines.push("It's not very effective...");
      lines.push(`${target} took ${event.damage} damage.`);
      return lines;
    }
    case 'knockout':
      return [`${nameOf(event.side)} was knocked out!`];
    case 'fled':
      return ['You got away safely.'];
  }
}
