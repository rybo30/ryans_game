/**
 * The player's council campaign, from the Council key (2026-12-08): put
 * your name on the ballot in your town's next vote, and bribe one gang
 * with members in town to supervise the vote. The rules are in
 * simulation/playerElection.ts; the vote is in councilElections.ts. No
 * Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { ELECTION_RULES, electionsOn } from '../simulation/elections';
import { bribeProblem, type CampaignProblem } from '../simulation/playerElection';
import type { BargainRefusal } from '../simulation/playerActions';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import { BUSINESS_KINDS } from './buildingLabels';

/** The bribe amounts offered, in coins. Only those the player can pay are listed. */
export const BRIBE_AMOUNTS = [25, 50, 100, 250, 500, 1000] as const;

const BACK = 'back';
const DROP = 'drop-bribe';

/** Choices the election menus can return. */
export type ElectionChoice =
  | { kind: 'menu' }
  | { kind: 'stand'; stands: boolean }
  | { kind: 'bribe-menu' }
  | { kind: 'gang'; gangId: string }
  | { kind: 'amount'; gangId: string; amount: number }
  | { kind: 'drop' }
  | { kind: 'bargain'; marketId: string }
  | { kind: 'back' };

export function electionChoiceId(choice: ElectionChoice): string {
  switch (choice.kind) {
    case 'menu': return 'election:menu';
    case 'stand': return `election:stand:${choice.stands ? 'yes' : 'no'}`;
    case 'bribe-menu': return 'election:bribe';
    case 'gang': return `election:gang:${choice.gangId}`;
    case 'amount': return `election:amount:${choice.gangId}:${choice.amount}`;
    case 'drop': return `election:${DROP}`;
    case 'bargain': return `election:bargain:${choice.marketId}`;
    case 'back': return `election:${BACK}`;
  }
}

/** Turns a choice id back into what the player picked, or null if it isn't an election choice. */
export function readElectionChoice(id: string): ElectionChoice | null {
  const parts = id.split(':');
  if (parts[0] !== 'election') return null;
  if (parts[1] === 'menu') return { kind: 'menu' };
  if (parts[1] === 'stand') return { kind: 'stand', stands: parts[2] === 'yes' };
  if (parts[1] === 'bribe') return { kind: 'bribe-menu' };
  if (parts[1] === 'gang' && parts[2]) return { kind: 'gang', gangId: parts.slice(2).join(':') };
  if (parts[1] === 'amount' && parts[2] && parts[3]) {
    const amount = Number(parts[parts.length - 1]);
    return { kind: 'amount', gangId: parts.slice(2, -1).join(':'), amount };
  }
  if (parts[1] === DROP) return { kind: 'drop' };
  if (parts[1] === 'bargain' && parts[2]) return { kind: 'bargain', marketId: parts.slice(2).join(':') };
  if (parts[1] === BACK) return { kind: 'back' };
  return null;
}

/** The next day a town votes, counting from today. */
export function nextVoteDay(world: WorldState, townId: string): number | null {
  for (let day = world.day; day <= world.day + ELECTION_RULES.everyDays; day++) {
    if (electionsOn(day, world.towns).towns.includes(townId)) return day;
  }
  return null;
}

const PROBLEM_WORDS: Record<CampaignProblem, string> = {
  jailed: 'You are in jail, so you cannot stand or bribe anyone.',
  'no-such-gang': 'That gang is gone.',
  'gang-not-in-town': 'That gang has no one in your town to supervise the vote.',
  'bad-amount': 'A bribe must be a whole number of coins.',
  'too-poor': 'You cannot afford that bribe.',
};

const BARGAIN_WORDS: Record<BargainRefusal, string> = {
  'not-councillor': 'Only a councillor can buy from a bargain.',
  'no-bargain': 'That bargain is gone.',
  expired: 'That bargain has run out.',
  'cannot-afford': 'You cannot afford that bargain.',
};

export function bargainReply(refusal: BargainRefusal | null): string {
  return refusal === null ? 'Bought.' : BARGAIN_WORDS[refusal];
}

/** The councillor's open bargains, as menu choices: the businesses a gang has robbed or wrecked, at the locked-in price. */
export function bargainChoices(world: WorldState): ChoiceOption[] {
  if (!world.politicians?.[PLAYER_ID]) return [];
  return Object.values(world.bargains ?? {})
    .filter((b) => b.until >= world.day && world.markets[b.marketId]?.ownerId === b.ownerId)
    .sort((a, b) => a.until - b.until || a.marketId.localeCompare(b.marketId))
    .map((b) => {
      const kind = BUSINESS_KINDS[world.markets[b.marketId].kind]?.name ?? 'business';
      const owner = knownAs(world.people[b.ownerId]);
      return { id: electionChoiceId({ kind: 'bargain', marketId: b.marketId }), label: `Buy ${owner}'s ${kind} for ${b.price} coins (until day ${b.until})` };
    });
}

export function campaignReply(problem: CampaignProblem | null): string {
  return problem === null ? 'Done.' : PROBLEM_WORDS[problem];
}

/** The player's campaign: stand or stop standing, bribe a gang, and see the plan. */
export function campaignMenu(world: WorldState, note?: string): { line: string; choices: ChoiceOption[] } {
  const player = world.people[PLAYER_ID];
  const townId = player?.townId ?? '';
  const town = TOWNS[townId]?.name ?? townId;
  const plan = world.playerCampaign;
  const vote = nextVoteDay(world, townId);
  const planWords = plan
    ? [plan.stands ? 'You will stand' : 'You will not stand', plan.bid ? `and bribe ${world.gangs[plan.bid.gangId]?.name ?? 'a gang'} with ${plan.bid.amount} coins` : 'and bribe no one']
    : 'No plan yet';
  const when = vote === null ? '' : ` The next vote in ${town} is on day ${vote}.`;
  const line = `${note ? `${note} ` : ''}${planWords}.${when} A plan is used at that vote and then cleared.`;
  const choices: ChoiceOption[] = [
    plan?.stands
      ? { id: choiceId({ kind: 'stand', stands: false }), label: 'Take my name off the ballot' }
      : { id: choiceId({ kind: 'stand', stands: true }), label: 'Stand in the next vote' },
    { id: choiceId({ kind: 'bribe-menu' }), label: 'Bribe a gang to supervise the vote' },
  ];
  if (plan?.bid) choices.push({ id: choiceId({ kind: 'drop' }), label: 'Drop the bribe' });
  choices.push(...bargainChoices(world));
  choices.push({ id: choiceId({ kind: 'back' }), label: 'Back' });
  return { line, choices };
}

/** The gangs with someone in the player's town, to choose one to bribe. */
export function bribeGangMenu(world: WorldState): { line: string; choices: ChoiceOption[] } {
  const player = world.people[PLAYER_ID];
  const choices: ChoiceOption[] = Object.values(world.gangs)
    .filter((gang) => gang.memberIds.some((id) => world.people[id]?.townId === player?.townId))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((gang) => ({ id: choiceId({ kind: 'gang', gangId: gang.id }), label: gang.name }));
  choices.push({ id: choiceId({ kind: 'menu' }), label: 'Back' });
  const line = choices.length === 1 ? 'No gang in your town will supervise a vote.' : 'Which gang should supervise the vote? It backs whoever pays it most, and is paid only if it wins the vote.';
  return { line, choices };
}

/** How much to bribe the gang: the amounts the player can afford. */
export function bribeAmountMenu(world: WorldState, gangId: string): { line: string; choices: ChoiceOption[] } {
  const gangName = world.gangs[gangId]?.name ?? 'the gang';
  const choices: ChoiceOption[] = BRIBE_AMOUNTS.filter((amount) => bribeProblem(world, gangId, amount) === null).map((amount) => ({
    id: choiceId({ kind: 'amount', gangId, amount }),
    label: `${amount} coins`,
  }));
  choices.push({ id: choiceId({ kind: 'bribe-menu' }), label: 'Back' });
  return { line: `How much to bribe ${gangName}? It is paid only if the gang backs you.`, choices };
}

function choiceId(choice: ElectionChoice): string {
  return electionChoiceId(choice);
}
