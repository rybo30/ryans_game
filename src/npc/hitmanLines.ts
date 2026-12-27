/**
 * What's said around an assassin (simulation/assassins.ts): hiring one from
 * a gang member, and meeting one in the street. The parts are whoever turns
 * up, so nothing here names anybody or gives them a gender. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { ASSASSIN_RULES, contractsIn, feeFor, hireRefusal, peopleWorthKilling, type Contract, type HireRefusal, type Stripped } from '../simulation/assassins';
import { businessWord } from '../simulation/farmSimulation';
import { PLAYER_ID } from '../simulation/people';
import { gangOf } from '../simulation/playerActions';
import { scoreBetween } from '../simulation/relationships';
import type { WorldState } from '../simulation/world';

const PER_PAGE = 5;
const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const NEVER_MIND: ChoiceOption = { id: 'never-mind', label: 'Never mind' };

export type HitChoice = { kind: 'hit'; page: number } | { kind: 'hit-price'; targetId: string } | { kind: 'hit-hire'; targetId: string };

/** What a choice id from the gang's menu means, or null if it isn't one of these. */
export function readHitChoice(id: string): HitChoice | null {
  if (id.startsWith('hit-page:')) return { kind: 'hit', page: Number(id.slice('hit-page:'.length)) || 0 };
  if (id.startsWith('hit-price:')) return { kind: 'hit-price', targetId: id.slice('hit-price:'.length) };
  return id.startsWith('hit-hire:') ? { kind: 'hit-hire', targetId: id.slice('hit-hire:'.length) } : null;
}

type Menu = { line: string; choices: ChoiceOption[] };

/** Why somebody's on the list. */
function whoTheyAre(world: WorldState, id: string): string {
  if (Object.values(world.gangs).some((g) => g.leaderId === id)) return 'gang boss';
  if (scoreBetween(world.relationships ?? {}, PLAYER_ID, id) <= ASSASSIN_RULES.dislikes) return 'can’t stand you';
  const owned = Object.values(world.markets).filter((m) => m.ownerId === id);
  return owned.length > 1 ? `owns ${owned.length} businesses` : owned[0] ? `has the ${businessWord(owned[0].id)}` : 'nobody much';
}

/** "Who's it to be?" The player picks from the people they might want gone. */
export function hitMenu(world: WorldState, memberId: string, townId: string, page = 0): Menu {
  const gang = gangOf(world, memberId);
  if (!gang) return { line: 'I don’t know what you mean. I sell buttons.', choices: [NEVER_MIND] };
  const mine = contractsIn(world).find((c) => c.hirerId === PLAYER_ID);
  if (mine) return { line: REFUSALS.busy, choices: [NEVER_MIND] };
  const people = peopleWorthKilling(world, townId, gang);
  if (people.length === 0) return { line: 'Around here? Everybody’s lovely. Try somewhere worse.', choices: [NEVER_MIND] };
  const shown = people.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  return {
    line: 'Keep your voice down! ...Who?',
    choices: [
      ...shown.map((id) => ({ id: `hit-price:${id}`, label: `${world.people[id].name} (${whoTheyAre(world, id)})` })),
      ...(people.length > (page + 1) * PER_PAGE ? [{ id: `hit-page:${page + 1}`, label: 'Somebody else' }] : []),
      NEVER_MIND,
    ],
  };
}

const REFUSALS: Record<HireRefusal, string> = {
  'not-them': 'Not that one. We’ve all had a talk about it, and no.',
  'one-of-ours': 'That’s one of OURS. I’m going to pretend you coughed.',
  busy: 'One at a time! We’re already doing one for you. This isn’t a bakery.',
  nobody: 'We’ve got nobody with an animal fit for it. Mine’s got a cold.',
  'cannot-afford': 'You can’t afford it. That’s how a lot of people stay alive.',
};

/** The price, and what it buys. */
export function hitPriceMenu(world: WorldState, memberId: string, targetId: string): Menu {
  const gang = gangOf(world, memberId);
  const refusal = gang ? hireRefusal(world, gang, PLAYER_ID, targetId) : 'not-them';
  const fee = world.people[targetId] ? feeFor(world, targetId) : 0;
  if (refusal) return { line: refusal === 'cannot-afford' ? `That’d be ${coins(fee)}. ${REFUSALS[refusal]}` : REFUSALS[refusal], choices: [{ id: 'hit-page:0', label: 'Somebody else, then' }, NEVER_MIND] };
  return {
    line: `${world.people[targetId].name}? ${coins(fee)}, now. If it works, everything they had is yours, less ${ASSASSIN_RULES.cutPercent}% for whoever does it. If it doesn’t, we never met.`,
    choices: [{ id: `hit-hire:${targetId}`, label: `Pay ${coins(fee)}` }, { id: 'hit-page:0', label: 'Somebody else' }, NEVER_MIND],
  };
}

export const HIRED_LINES: readonly string[] = ['Lovely doing business. It’ll be tomorrow, if there’s no police about.', 'If they get caught, they might say your name. They’re good, but they’re chatty.'];

// --- in the street ---

/** What an assassin says to themselves on the way. */
export const STROLLING: readonly string[] = ['Just a normal person. Walking normally.', 'La la la. Not up to anything.', 'What a nice day to have no plans.', 'Left, right, left... that’s how people walk.'];
/** With an officer looking. */
export const WAITING: readonly string[] = ['Evening, officer. I’m a tourist. I love... that wall.', 'Me? Birdwatching. There’s one. A brown one.', 'I’ll just stand here. Legally.'];

export const STREET = {
  strikes: ['Nothing personal!', 'Sorry! It’s a job!', 'Look, a balloon!'],
  spotted: ['I SEE you! You’ve followed me since the bakery!', 'That is the WORST disguise I’ve ever seen!'],
  survived: ['And STAY away!', 'I’m telling EVERYONE!'],
  fled: ['I’m not even getting PAID for this now!', 'Bad idea! Bad idea! Bad idea!'],
  thanks: ['You saved my life! I owe you a pie. A big one.', 'They were going to... and you... I need to sit down.'],
} as const;

/** The player walks up to an assassin. */
export function confrontMenu(world: WorldState, contract: Contract, creature: string, canFight: boolean): { lines: string[]; choices: ChoiceOption[] } {
  if (contract.targetId === PLAYER_ID) {
    return { lines: [`Who, me? I’m just walking my ${creature}. In a circle. Around you.`, 'All right, FINE. You weren’t supposed to look round.'], choices: [canFight ? { id: 'hitman:fight', label: 'Come on, then' } : { id: 'hitman:run', label: 'Run for it' }] };
  }
  const name = world.people[contract.targetId].name;
  const own = contract.hirerId === PLAYER_ID;
  return {
    lines: [own ? 'Boss! Go AWAY! We’re not supposed to know each other!' : `I’ve got business with ${name}. The short kind. Walk on, and you never saw me.`],
    choices: [...(canFight && !own ? [{ id: 'hitman:fight', label: `Leave ${name} alone!` }] : []), { id: 'hitman:leave', label: own ? 'Never seen you before' : 'Walk on' }],
  };
}

/** What the player's told, beaten by an assassin. */
export function strippedLines(world: WorldState, contract: Contract, lost: Stripped): string[] {
  const many = (n: number, one: string, more: string) => (n === 0 ? [] : [`${n} ${n === 1 ? one : more}`]);
  const things = [...many(lost.coins, 'coin', 'coins'), ...many(lost.businesses, 'business', 'businesses'), ...many(lost.buildings, 'building', 'buildings'), ...many(lost.creatures, 'creature', 'creatures')];
  const list = things.length > 1 ? `${things.slice(0, -1).join(', ')} and ${things.at(-1)}` : things[0];
  return [
    'I’m supposed to finish you off, but I’ve got a bad back. Lie there and look dead.',
    `${world.people[contract.hirerId].name} sends their regards.${list ? ` And wants your ${list}.` : ''}`,
    `I’ve left you ${ASSASSIN_RULES.playerKeeps} coins. For the bus. Your old friends wouldn’t come with me. One of them bit me.`,
  ];
}

/** What the player's told, having beaten one. */
export function beatenLines(world: WorldState, contract: Contract): string[] {
  const hirer = world.people[contract.hirerId]?.name ?? 'Somebody';
  return contract.targetId === PLAYER_ID ? [`All right! ALL RIGHT! It was ${hirer}! ${hirer} paid for it! I’ve got a receipt!`, 'I’m going to be a florist. I’ve always wanted to be a florist.'] : [...STREET.fled.slice(1), `(${world.people[contract.targetId]?.name ?? 'They'} will remember this. So will whoever paid.)`];
}
