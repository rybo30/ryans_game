import { effectivenessOn, isKnockedOut, movesOf, useMove, type Creature, type MoveOptions } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { SUPER_EFFECTIVE_PERCENT } from '../creatures/elements';
import { getMove } from '../creatures/moves';
import { healthAfter, isHelpId, ITEM_RULES, ITEMS, type HealId, type HelpId } from '../creatures/items';
import { helpOptions } from '../creatures/helps';
import { intimidation, willEat, type Food } from '../creatures/recruit';

/** Which side of the battle: the player's creature or the wild one. */
export type Side = 'player' | 'wild';

/** `recruited` means the wild creature ate the player's food and joined them. */
export type BattleOutcome = 'ongoing' | 'won' | 'lost' | 'fled' | 'recruited';

/**
 * Boosts on the player's creature for one battle (from black-market items, see docs/BLACK_MARKET.md).
 * - `doubleTurn`: every round, its move is used twice before the wild creature answers once.
 * - `cannotMiss`: its moves always hit.
 * - `superEffective`: its moves are always at least super effective.
 * - `opponentCannotMiss`: the wild creature's moves always hit (the player's own moves are unchanged).
 */
export interface BattleBoost {
  doubleTurn: boolean;
  cannotMiss: boolean;
  superEffective: boolean;
  opponentCannotMiss: boolean;
}

export const NO_BOOST: BattleBoost = { doubleTurn: false, cannotMiss: false, superEffective: false, opponentCannotMiss: false };

/**
 * Someone fighting beside the player (Chapter 7's researcher). Their
 * creature attacks after the player's each round and can't be hit. When one
 * of the player's creatures falls they put it back on its feet, at full
 * health, up to `revives` times.
 */
export interface Ally {
  name: string;
  creature: Creature;
  /** How many more times they can do it in this battle. */
  revives: number;
  /** With a wild creature: never takes it below half its health, so it doesn't spoil a catch. */
  gentle: boolean;
}

/**
 * A battle between the player's creatures and a wild creature, or a team of
 * up to 6 of someone's creatures (a trainer's), fought one at a time.
 * Contains no Phaser code so it can be unit tested and, later, run by the
 * world simulation or a server.
 */
export interface BattleState {
  /** The player's creature in the fight: always `party[active]`, kept in step with it. */
  player: Creature;
  wild: Creature;
  outcome: BattleOutcome;
  /** All the player's creatures in party order (the fight can switch between them). */
  party: readonly Creature[];
  active: number;
  /**
   * The opponent's creatures in the order they come out: just the wild one,
   * or a trainer's team. `wild` is always `foes[foeActive]`, kept in step.
   * When one is knocked out the next standing one comes out; the battle is
   * won when none are left.
   */
  foes: readonly Creature[];
  foeActive: number;
  /** Boosts for the player's creature in this battle. */
  boost: BattleBoost;
  /** What each of the player's creatures (by its place in the party) has taken for this battle. */
  helps?: Readonly<Record<number, readonly HelpId[]>>;
  /** How many more of the opponent's turns a Tourniquet holds, for each creature wearing one. */
  shields?: Readonly<Record<number, number>>;
  ally?: Ally;
}

/** Something that happened during a turn, in order, for the battle screen to describe. */
export type BattleEvent =
  | {
      kind: 'attack';
      side: Side;
      moveId: string;
      hit: boolean;
      damage: number;
      /** 150 = super effective, 75 = not very effective, 100 = normal. */
      effectivenessPercent: number;
      /** It landed on a hybrid's glow, which soaked most of it up; `out` if it blew the glow out. */
      glow?: 'lit' | 'out';
      /** A Tourniquet held: it landed, and did nothing. */
      blocked?: boolean;
    }
  | { kind: 'knockout'; side: Side }
  /** The ally's creature attacked the opponent's. */
  | { kind: 'ally-attack'; moveId: string; hit: boolean; damage: number; glow?: 'lit' | 'out' }
  /** The ally put the player's fallen creature back on its feet. */
  | { kind: 'revive'; healed: number }
  | { kind: 'switch'; from: string; to: string }
  /** The opponent sent out their next creature after one was knocked out. */
  | { kind: 'send-out'; speciesId: string }
  | { kind: 'food'; food: Food; ate: boolean }
  | { kind: 'heal'; item: HealId; healed: number }
  | { kind: 'help'; item: HelpId }
  | { kind: 'fled' };

export interface TurnResult {
  state: BattleState;
  events: BattleEvent[];
}

/** The most creatures a side can bring to a battle. */
export const MAX_TEAM = 6;

/**
 * `party` is the player's whole party, with `player` one of its creatures (by default, the only one). `foes` is the
 * opponent's team, with `wild` the one that comes out first (by default, the only one).
 */
export function startBattle(
  player: Creature,
  wild: Creature,
  party: readonly Creature[] = [player],
  boost: BattleBoost = NO_BOOST,
  foes: readonly Creature[] = [wild],
  ally?: Ally,
): BattleState {
  if (isKnockedOut(player)) throw new Error("The player's creature is knocked out");
  if (isKnockedOut(wild)) throw new Error("The opponent's creature is knocked out");
  if (foes.length > MAX_TEAM) throw new Error(`A team has at most ${MAX_TEAM} creatures`);
  const foeActive = Math.max(0, foes.indexOf(wild));
  return { player, wild, outcome: 'ongoing', party, active: Math.max(0, party.indexOf(player)), boost, foes: foes.length > 0 ? foes : [wild], foeActive, ...(ally ? { ally } : {}) };
}

/** How many of the opponent's creatures are still standing, the one fighting included. */
export function foesStanding(state: BattleState): number {
  return state.foes.filter((c, i) => !isKnockedOut(i === state.foeActive ? state.wild : c)).length;
}

/**
 * The opponent's creature fighting is knocked out: the next standing one in
 * their team comes out (it doesn't attack as it comes in), or, if none is
 * left, the player has won.
 */
function foeDown(state: BattleState, events: BattleEvent[]): TurnResult {
  const foes = state.foes.map((c, i) => (i === state.foeActive ? state.wild : c));
  const next = foes.findIndex((c, i) => i !== state.foeActive && !isKnockedOut(c));
  if (next < 0) return { state: { ...state, foes, outcome: 'won' }, events };
  return {
    state: { ...state, foes, wild: foes[next], foeActive: next },
    events: [...events, { kind: 'send-out', speciesId: foes[next].speciesId }],
  };
}

/** Whether the player's creature is down and another must be sent out before the fight goes on. */
export function mustSwitch(state: BattleState): boolean {
  return state.outcome === 'ongoing' && isKnockedOut(state.player);
}

/** The same state with `creature` as the one fighting, and the party updated to match. */
function withActive(state: BattleState, creature: Creature): BattleState {
  return { ...state, player: creature, party: state.party.map((c, i) => (i === state.active ? creature : c)) };
}

/** Whether a creature other than the one fighting is still standing. */
function hasStandingReserve(state: BattleState): boolean {
  return state.party.some((c, i) => i !== state.active && !isKnockedOut(c));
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

  // A double turn uses the same move twice before the wild creature answers.
  let wild = state.wild;
  const uses = state.boost.doubleTurn ? 2 : 1;
  for (let i = 0; i < uses; i++) {
    const playerAttack = attack(state.player, moveId, wild, 'player', random, {
      sure: state.boost.cannotMiss,
      minEffectivenessPercent: state.boost.superEffective ? SUPER_EFFECTIVE_PERCENT : 0,
      ...helpOptions(helpsOf(state)),
    });
    wild = playerAttack.defender;
    events.push(...playerAttack.events);
    if (isKnockedOut(wild)) return foeDown({ ...state, wild }, events);
  }

  if (state.ally) {
    const helped = allyAttack(state.ally, wild, random);
    wild = helped.wild;
    events.push(...helped.events);
    if (isKnockedOut(wild)) return foeDown({ ...state, wild }, events);
  }

  const foes = state.foes.map((c, i) => (i === state.foeActive ? wild : c));
  return wildResponds({ ...state, wild, foes }, events, random);
}

/**
 * The player puts out food (free scraps, or a store food) instead of
 * attacking. If the wild creature eats, it joins the player and the battle
 * ends. If not, it attacks. See `creatures/recruit.ts` for how likely it is
 * to eat (a much stronger creature facing it scares it into eating). Taking a store food out of the player's bag is the caller's job.
 */
export function offerFood(state: BattleState, food: Food = 'scraps', random: () => number = Math.random): TurnResult {
  if (state.outcome !== 'ongoing') throw new Error('The battle is already over');
  if (willEat(state.wild, food, state.player.level, random)) {
    return { state: { ...state, outcome: 'recruited' }, events: [{ kind: 'food', food, ate: true }] };
  }
  return wildResponds(state, [{ kind: 'food', food, ate: false }], random);
}

/**
 * Sends out another of the player's creatures. If the one fighting is still
 * standing, the switch takes the turn, so the wild creature gets a free
 * attack; after a knockout (`mustSwitch`), the new creature comes in for free.
 */
export function switchCreature(state: BattleState, index: number, random: () => number = Math.random): TurnResult {
  if (state.outcome !== 'ongoing') throw new Error('The battle is already over');
  const next = state.party[index];
  if (!next || index === state.active) throw new Error('No other creature to send out');
  if (isKnockedOut(next)) throw new Error('That creature is knocked out');
  const events: BattleEvent[] = [
    { kind: 'switch', from: getSpecies(state.player.speciesId).name, to: getSpecies(next.speciesId).name },
  ];
  const swapped: BattleState = { ...state, player: next, active: index };
  if (isKnockedOut(state.player)) return { state: swapped, events };
  return wildResponds(swapped, events, random);
}

/** What the creature fighting has taken for this battle. */
export function helpsOf(state: BattleState): readonly HelpId[] {
  return state.helps?.[state.active] ?? [];
}

/** Whether the creature fighting could do with this right now: healing if it's hurt, a battle help if it hasn't had one. */
export function canUseItem(state: BattleState, item: HealId | HelpId): boolean {
  if (state.outcome !== 'ongoing' || isKnockedOut(state.player)) return false;
  return isHelpId(item) ? !helpsOf(state).includes(item) : state.player.health < state.player.level;
}

/** Whether using this leaves the player their turn: battle helps and Big Medicine do. */
export const isFreeTurn = (item: HealId | HelpId): boolean => isHelpId(item) || item === 'big-medicine';

/**
 * The player gives the creature fighting something they carry: healing (2026-12-08), which takes the turn unless it's Big
 * Medicine, or a help for this battle (2026-12-31), which doesn't. Taking it out of the player's bag is the caller's job.
 */
export function useItem(state: BattleState, item: HealId | HelpId, random: () => number = Math.random): TurnResult {
  if (!canUseItem(state, item)) throw new Error(`The creature fighting can't use ${item} now`);
  if (isHelpId(item)) {
    const next: BattleState = {
      ...state,
      helps: { ...state.helps, [state.active]: [...helpsOf(state), item] },
      ...(item === 'tourniquet' ? { shields: { ...state.shields, [state.active]: ITEM_RULES.tourniquetTurns } } : {}),
    };
    return { state: next, events: [{ kind: 'help', item }] };
  }
  const health = healthAfter(item, state.player);
  const events: BattleEvent[] = [{ kind: 'heal', item, healed: health - state.player.health }];
  const healed = withActive(state, { ...state.player, health });
  return isFreeTurn(item) ? { state: healed, events } : wildResponds(healed, events, random);
}

/** The ally's creature joins in with a random move. A gentle one holds back once a wild creature is down to half its health. */
function allyAttack(ally: Ally, wild: Creature, random: () => number): { wild: Creature; events: BattleEvent[] } {
  const floor = ally.gentle ? Math.ceil(wild.level / 2) : 0;
  if (wild.health <= floor) return { wild, events: [] };
  const moveId = chooseWildMove(ally.creature, random);
  const result = useMove(ally.creature, moveId, wild, random);
  const health = Math.max(floor, result.defender.health);
  const next = { ...result.defender, health };
  const glow = wild.glow && result.hit ? { glow: next.glow ? ('lit' as const) : ('out' as const) } : {};
  const events: BattleEvent[] = [{ kind: 'ally-attack', moveId, hit: result.hit, damage: wild.health - health, ...glow }];
  if (isKnockedOut(next)) events.push({ kind: 'knockout', side: 'wild' });
  return { wild: next, events };
}

/** The wild creature's half of a round: it attacks with a random move. */
function wildResponds(state: BattleState, events: BattleEvent[], random: () => number): TurnResult {
  const shield = state.shields?.[state.active] ?? 0;
  const wildAttack = attack(state.wild, chooseWildMove(state.wild, random), state.player, 'wild', random, {
    sure: state.boost.opponentCannotMiss,
    blocked: shield > 0,
    ...helpOptions([], helpsOf(state)),
  });
  const attacked = withActive(state, wildAttack.defender);
  const next = shield > 0 ? { ...attacked, shields: { ...state.shields, [state.active]: shield - 1 } } : attacked;
  const all = [...events, ...wildAttack.events];
  if (isKnockedOut(next.player) && state.ally && state.ally.revives > 0) {
    const revived = withActive(next, { ...next.player, health: next.player.level });
    return { state: { ...revived, ally: { ...state.ally, revives: state.ally.revives - 1 } }, events: [...all, { kind: 'revive', healed: next.player.level }] };
  }
  const outcome = isKnockedOut(next.player) && !hasStandingReserve(next) ? 'lost' : 'ongoing';
  return { state: { ...next, outcome }, events: all };
}

/** The player runs away. Always works, for now. */
export function flee(state: BattleState): TurnResult {
  if (state.outcome !== 'ongoing') throw new Error('The battle is already over');
  return { state: { ...state, outcome: 'fled' }, events: [{ kind: 'fled' }] };
}

/** Wild creatures pick one of their moves at random. */
export function chooseWildMove(creature: Creature, random: () => number = Math.random): string {
  const moves = movesOf(creature);
  return moves[Math.min(Math.floor(random() * moves.length), moves.length - 1)];
}


function attack(attacker: Creature, moveId: string, defender: Creature, side: Side, random: () => number, options: MoveOptions = {}) {
  const result = useMove(attacker, moveId, defender, random, options);
  const effectivenessPercent = effectivenessOn(getMove(moveId), defender, options.minEffectivenessPercent, options.maxEffectivenessPercent);
  const glow = defender.glow && result.hit ? { glow: result.defender.glow ? ('lit' as const) : ('out' as const) } : {};
  const events: BattleEvent[] = [
    { kind: 'attack', side, moveId, hit: result.hit, damage: result.damage, effectivenessPercent, ...glow, ...(options.blocked && result.hit ? { blocked: true } : {}) },
  ];
  if (isKnockedOut(result.defender)) events.push({ kind: 'knockout', side: side === 'player' ? 'wild' : 'player' });
  return { defender: result.defender, events };
}

/** What it looks like when a creature takes something for the battle. */
const HELP_LINES: Readonly<Record<HelpId, (name: string) => string>> = {
  tourniquet: (name) => `You strap up your ${name}. Nothing can hurt it for ${ITEM_RULES.tourniquetTurns} turns!`,
  'shuffle-truffle': (name) => `Your ${name} eats the truffle and starts to dance. It floats like a butterfly!`,
  'cold-cuts': (name) => `Your ${name} wolfs down the cold cuts. It's sweating. It's ANGRY.`,
  'special-sauce': (name) => `Your ${name} is glazed from head to tail. Nobody's sure what it's weak to now.`,
};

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
      if (event.blocked) return [...lines, `The tourniquet holds! ${target} doesn't feel a thing.`];
      if (event.glow) lines.push(event.glow === 'out' ? `WHOOSH! ${target}'s glow blows out like a candle!` : `${target}'s glow soaks most of it up!`);
      else if (event.effectivenessPercent > 100) lines.push("It's super effective!");
      else if (event.effectivenessPercent < 100) lines.push("It's not very effective...");
      lines.push(`${target} took ${event.damage} damage.`);
      return lines;
    }
    case 'ally-attack': {
      // (A Little Grey does its own fighting.)
      const { name, creature } = state.ally!;
      const who = creature.speciesId === 'little-grey' ? name : `${name}'s ${getSpecies(creature.speciesId).name}`;
      const lines = [`${who} joins in with ${getMove(event.moveId).name}!`];
      if (event.glow) lines.push(event.glow === 'out' ? `WHOOSH! ${wildName}'s glow blows out like a candle!` : `${wildName}'s glow soaks most of it up!`);
      return [...lines, event.hit ? `${wildName} took ${event.damage} damage.` : 'It missed!'];
    }
    case 'revive':
      return [`${state.ally?.name} rushes in with a plaster!`, `${playerName} is back on its feet!`];
    case 'knockout':
      return [`${nameOf(event.side)} was knocked out!`];
    case 'switch':
      return [`Come back, ${event.from}!`, `Go, ${event.to}!`];
    case 'send-out':
      return [owned ? `They send out ${getSpecies(event.speciesId).name}!` : `Out comes ${getSpecies(event.speciesId).name}!`];
    case 'heal':
      return [`You gave your ${playerName} ${event.item === 'bandage' || event.item === 'patch' ? `a ${ITEMS[event.item].name.toLowerCase()}` : 'some medicine'}. It got ${event.healed} health back.`];
    case 'help':
      return [HELP_LINES[event.item](playerName)];
    case 'food': {
      const put = event.food === 'scraps' ? 'You put out some food scraps.' : event.food === 'special' ? 'You put out the special food.' : `You put out some ${event.food === 'mega-food' ? 'Mega Food' : ITEMS[event.food].name.toLowerCase()}.`;
      if (event.ate && intimidation(state.wild, state.player.level) >= 1) {
        return [put, `${wildName} took one look at your ${playerName}... and ate every bite!`, `${wildName} joined your party!`];
      }
      return event.ate
        ? [put, `${wildName} sniffed it... and ate every bite!`, `${wildName} joined your party!`]
        : [put, `${wildName} turned its nose up at it!`];
    }
    case 'fled':
      return [owned ? 'You backed down.' : 'You got away safely.'];
  }
}
