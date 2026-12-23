/**
 * Running for County President, from the Council key (G): put your name
 * down, and offer any number of gangs money to work the towns they're in.
 * The rules are in simulation/presidentialElection.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { savingsOf } from '../simulation/bankSimulation';
import { PLAYER_ID } from '../simulation/people';
import { nextPresidentialVote, offerProblem, presidentOf, totalOffered, type PresidentialProblem } from '../simulation/presidentialElection';
import type { PresidentialElectionEvent, WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import { BRIBE_AMOUNTS } from './electionMenu';

export type PresidentChoice = { kind: 'menu' } | { kind: 'run'; stands: boolean } | { kind: 'gangs' } | { kind: 'gang'; gangId: string } | { kind: 'offer'; gangId: string; amount: number };

export function presidentChoiceId(choice: PresidentChoice): string {
  switch (choice.kind) {
    case 'menu': return 'president:menu';
    case 'run': return `president:run:${choice.stands ? 'yes' : 'no'}`;
    case 'gangs': return 'president:gangs';
    case 'gang': return `president:gang:${choice.gangId}`;
    case 'offer': return `president:offer:${choice.amount}:${choice.gangId}`;
  }
}

/** Turns a choice id back into what the player picked, or null if it isn't one of these. */
export function readPresidentChoice(id: string): PresidentChoice | null {
  const [head, kind, first, ...rest] = id.split(':');
  if (head !== 'president') return null;
  if (kind === 'menu') return { kind: 'menu' };
  if (kind === 'run') return { kind: 'run', stands: first === 'yes' };
  if (kind === 'gangs') return { kind: 'gangs' };
  if (kind === 'gang' && first) return { kind: 'gang', gangId: [first, ...rest].join(':') };
  if (kind === 'offer' && rest.length > 0) return { kind: 'offer', amount: Number(first), gangId: rest.join(':') };
  return null;
}

const PROBLEM_WORDS: Record<PresidentialProblem, string> = {
  jailed: 'You are in jail, so you cannot run or bribe anyone.',
  'no-such-gang': 'That gang is gone.',
  'bad-amount': 'An offer must be a whole number of coins.',
  'too-poor': 'You cannot afford that on top of your other offers.',
};
export const presidentReply = (problem: PresidentialProblem | null): string => (problem === null ? 'Done.' : PROBLEM_WORDS[problem]);

const nameOf = (world: WorldState, id: string) => (id === PLAYER_ID ? 'you' : (world.people[id]?.name ?? world.departed[id]?.name ?? 'somebody'));

/** The way in, from the council campaign menu. */
export const presidentEntry = (world: WorldState): ChoiceOption => ({ id: presidentChoiceId({ kind: 'menu' }), label: `Run for County President (vote on day ${nextPresidentialVote(world.day)})` });

/** The plan for the next presidential vote, and what can be changed. `back` is the choice that goes back to the council campaign. */
export function presidentMenu(world: WorldState, back: ChoiceOption, note?: string): { line: string; choices: ChoiceOption[] } {
  const plan = world.presidentialCampaign;
  const president = presidentOf(world);
  const office = president === null ? 'There is no County President yet.' : president === PLAYER_ID ? 'You are County President!' : `${nameOf(world, president)} is County President.`;
  const offers = Object.keys(plan?.bids ?? {}).length;
  const standing = plan?.stands ? `Your name is on the ballot${offers > 0 ? `, with ${totalOffered(plan)} coins offered to ${offers} ${offers === 1 ? 'gang' : 'gangs'}` : ''}.` : 'You are not standing.';
  const line = `${note ? `${note} ` : ''}${office} Every town votes on day ${nextPresidentialVote(world.day)}, and the most votes wins. ${standing}`;
  const choices: ChoiceOption[] = plan?.stands
    ? [
        { id: presidentChoiceId({ kind: 'gangs' }), label: 'Offer a gang money to work the vote' },
        { id: presidentChoiceId({ kind: 'run', stands: false }), label: 'Take my name off the ballot (and take back every offer)' },
      ]
    : [{ id: presidentChoiceId({ kind: 'run', stands: true }), label: 'Put my name on the ballot' }];
  return { line, choices: [...choices, back] };
}

/** Every gang in the county: how many members, which towns, and what the player has offered. */
export function presidentGangsMenu(world: WorldState): { line: string; choices: ChoiceOption[] } {
  const choices: ChoiceOption[] = Object.values(world.gangs)
    .map((gang) => ({ gang, members: gang.memberIds.filter((id) => world.people[id]?.jailedUntil === null) }))
    .filter(({ members }) => members.length > 0)
    .sort((a, b) => b.members.length - a.members.length || a.gang.name.localeCompare(b.gang.name))
    .map(({ gang, members }) => {
      const towns = [...new Set(members.map((id) => world.people[id].townId))].map((t) => TOWNS[t]?.name ?? t).sort();
      const offered = world.presidentialCampaign?.bids[gang.id];
      return { id: presidentChoiceId({ kind: 'gang', gangId: gang.id }), label: `${gang.name}: ${members.length} in ${towns.join(', ')}${offered ? ` (offered ${offered})` : ''}` };
    });
  const line = choices.length === 0 ? 'There are no gangs in the county to bribe. You will have to be liked.' : 'Which gang? Each works every town it has members in, for whoever offers most. Turned down, you keep your money.';
  return { line, choices: [...choices, { id: presidentChoiceId({ kind: 'menu' }), label: 'Back' }] };
}

/** How much to offer a gang: what the player can cover, their other offers counted. */
export function presidentOfferMenu(world: WorldState, gangId: string): { line: string; choices: ChoiceOption[] } {
  const wealth = savingsOf(world, PLAYER_ID);
  const offered = world.presidentialCampaign?.bids[gangId] ?? 0;
  const choices: ChoiceOption[] = BRIBE_AMOUNTS.filter((amount) => amount !== offered && offerProblem(world, gangId, amount, wealth) === null).map((amount) => ({
    id: presidentChoiceId({ kind: 'offer', gangId, amount }),
    label: `${amount} coins`,
  }));
  if (offered > 0) choices.push({ id: presidentChoiceId({ kind: 'offer', gangId, amount: 0 }), label: `Take back the offer of ${offered} coins` });
  choices.push({ id: presidentChoiceId({ kind: 'gangs' }), label: 'Back' });
  return { line: `How much for ${world.gangs[gangId]?.name ?? 'the gang'}? You have ${wealth} coins, with ${totalOffered(world.presidentialCampaign)} offered in all. It is paid only if they back you.`, choices };
}

/** The result, as the new day opens: said to the player whether or not they stood. */
export function presidentialNews(world: WorldState, event: PresidentialElectionEvent): string {
  const mine = event.tally.find((c) => c.id === PLAYER_ID);
  if (!event.winner) return 'Nobody stood for County President.';
  const [first, second] = event.tally;
  if (event.winner === PLAYER_ID) return `You won! You are County President, with ${first.votes} votes${second ? ` to ${second.votes} for ${nameOf(world, second.id)}` : ''}!`;
  return `${nameOf(world, first.id)} is County President, with ${first.votes} votes${mine ? ` to your ${mine.votes}. You can run again on day ${nextPresidentialVote(world.day)}` : ''}.`;
}
