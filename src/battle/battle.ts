import { isKnockedOut, useMove, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { typeEffectivenessPercent } from '../creatures/elements';
import { getMove } from '../creatures/moves';
import { ITEMS } from '../creatures/items';
import { willEat, type Food } from '../creatures/recruit';

/** Which side of the battle: the player's creature or the wild one. */
export type Side = 'player' | 'wild';

/** `recruited` means the wild creature ate the player's food and joined them. */
export type BattleOutcome = 'ongoing' | 'won' | 'lost' | 'fled' | 'recruited';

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
  | { kind: 'food'; food: Food; ate: boolean }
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

  return wildResponds({ player, wild, outcome: 'ongoing' }, events, random);
}

/**
 * The player puts out food (free scraps, or a store food) instead of
 * attacking. If the wild creature eats, it joins the player and the battle
 * ends. If not, it attacks. See `creatures/recruit.ts` for how likely it is
 * to eat. Taking a store food out of the player's bag is the caller's job.
 */
export function offerFood(state: BattleState, food: Food = 'scraps', random: () => number = Math.random): TurnResult {
  if (state.outcome !== 'ongoing') throw new Error('The battle is already over');
  if (willEat(state.wild, food, random)) {
    return { state: { ...state, outcome: 'recruited' }, events: [{ kind: 'food', food, ate: true }] };
  }
  return wildResponds(state, [{ kind: 'food', food, ate: false }], random);
}

/** The wild creature's half of a round: it attacks with a random move. */
function wildResponds(state: BattleState, events: BattleEvent[], random: () => number): TurnResult {
  const wildAttack = attack(state.wild, chooseWildMove(state.wild, random), state.player, 'wild', random);
  const player = wildAttack.defender;
  const all = [...events, ...wildAttack.events];
  const outcome = isKnockedOut(player) ? 'lost' : 'ongoing';
  return { state: { ...state, player, outcome }, events: all };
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
 * Pass `owned` when the opponent is someone's creature, not a wild one ("Their Rhino ...").
 */
export function describeEvent(event: BattleEvent, state: BattleState, owned = false): string[] {
  const playerName = getSpecies(state.player.speciesId).name;
  const wildName = `${owned ? 'Their' : 'Wild'} ${getSpecies(state.wild.speciesId).name}`;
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
    case 'food': {
      const put = event.food === 'scraps' ? 'You put out some food scraps.' : `You put out some ${ITEMS[event.food].name.toLowerCase()}.`;
      return event.ate
        ? [put, `${wildName} sniffed it... and ate every bite!`, `${wildName} joined your party!`]
        : [put, `${wildName} turned its nose up at it!`];
    }
    case 'fled':
      return [owned ? 'You backed down.' : 'You got away safely.'];
  }
}
