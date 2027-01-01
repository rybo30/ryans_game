/**
 * The player's council campaign, from the Council key (2026-12-08): put
 * your name on the ballot in a town's next vote, and bribe one gang with
 * members in that town to supervise it. Since 2026-12-22 the player can
 * stand in any town: the one they're standing in when they open the menu.
 * They hold one seat at a time: with two, the menu asks which to keep. The rules are in
 * simulation/playerElection.ts; the vote is in councilElections.ts. No
 * Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { AD_AMOUNTS, adCompanyFor, reachWords } from '../simulation/electionAds';
import { ELECTION_RULES, electionsOn } from '../simulation/elections';
import { bribeProblem, campaignFunds, campaignTown, playerSeats, type CampaignProblem } from '../simulation/playerElection';
import type { BargainRefusal } from '../simulation/playerActions';
import type { WorldState } from '../simulation/world';
import { inAmerica, TIMES } from '../config/realAmerica';
import { TOWNS } from '../world/worldMap';
import { presidentEntry } from './presidentMenu';
import { kindInfo } from './buildingLabels';

/** The bribe amounts offered, in coins. Only those the player can pay are listed. */
export const BRIBE_AMOUNTS = [25, 50, 100, 250, 500, 1000] as const;
// (Ten times as much in Real America.)
inAmerica(BRIBE_AMOUNTS, Object.fromEntries(BRIBE_AMOUNTS.map((coins, i) => [i, coins * TIMES])));

const BACK = 'back';
const DROP = 'drop-bribe';

/** Choices the election menus can return. */
export type ElectionChoice =
  | { kind: 'menu' }
  | { kind: 'stand'; stands: boolean; townId?: string }
  | { kind: 'keep'; townId: string }
  | { kind: 'bribe-menu' }
  | { kind: 'gang'; gangId: string }
  | { kind: 'amount'; gangId: string; amount: number }
  | { kind: 'drop' }
  | { kind: 'ads-menu' }
  | { kind: 'ads'; coins: number }
  | { kind: 'bargains' }
  | { kind: 'bargain'; marketId: string }
  | { kind: 'back' };

export function electionChoiceId(choice: ElectionChoice): string {
  switch (choice.kind) {
    case 'menu': return 'election:menu';
    case 'stand': return `election:stand:${choice.stands ? 'yes' : 'no'}${choice.townId ? `:${choice.townId}` : ''}`;
    case 'keep': return `election:keep:${choice.townId}`;
    case 'bribe-menu': return 'election:bribe';
    case 'gang': return `election:gang:${choice.gangId}`;
    case 'amount': return `election:amount:${choice.gangId}:${choice.amount}`;
    case 'drop': return `election:${DROP}`;
    case 'ads-menu': return 'election:adverts';
    case 'ads': return `election:ads:${choice.coins}`;
    case 'bargains': return 'election:bargains';
    case 'bargain': return `election:bargain:${choice.marketId}`;
    case 'back': return `election:${BACK}`;
  }
}

/** Turns a choice id back into what the player picked, or null if it isn't an election choice. */
export function readElectionChoice(id: string): ElectionChoice | null {
  const parts = id.split(':');
  if (parts[0] !== 'election') return null;
  if (parts[1] === 'menu') return { kind: 'menu' };
  if (parts[1] === 'stand') return { kind: 'stand', stands: parts[2] === 'yes', ...(parts[3] ? { townId: parts.slice(3).join(':') } : {}) };
  if (parts[1] === 'keep' && parts[2]) return { kind: 'keep', townId: parts.slice(2).join(':') };
  if (parts[1] === 'bribe') return { kind: 'bribe-menu' };
  if (parts[1] === 'gang' && parts[2]) return { kind: 'gang', gangId: parts.slice(2).join(':') };
  if (parts[1] === 'amount' && parts[2] && parts[3]) {
    const amount = Number(parts[parts.length - 1]);
    return { kind: 'amount', gangId: parts.slice(2, -1).join(':'), amount };
  }
  if (parts[1] === DROP) return { kind: 'drop' };
  if (parts[1] === 'adverts') return { kind: 'ads-menu' };
  if (parts[1] === 'ads' && parts[2]) return { kind: 'ads', coins: Number(parts[2]) };
  if (parts[1] === 'bargains') return { kind: 'bargains' };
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
  'gang-not-in-town': 'That gang has no one in that town to supervise the vote.',
  'bad-amount': 'A bribe must be a whole number of coins.',
  'too-poor': 'You cannot afford that on top of the rest of your plan.',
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
      const kind = kindInfo(world.markets[b.marketId]).name;
      const owner = knownAs(world.people[b.ownerId]);
      return { id: electionChoiceId({ kind: 'bargain', marketId: b.marketId }), label: `Buy ${owner}'s ${kind} for ${b.price} coins (until day ${b.until})` };
    });
}

/** How the distressed businesses page works, said the first time a councillor opens it. Kept short: the box holds three lines. */
export const BARGAINS_EXPLAINED =
  'When a gang robs or wrecks a business in your town, its owner will sell to you cheap, for 7 days only. A wreck stays shut until you pay builders to repair it.';

/** The distressed businesses page: every open bargain, to buy. `explain` adds how it works, for the first time. */
export function bargainsMenu(world: WorldState, note?: string, explain = false): { line: string; choices: ChoiceOption[] } {
  const open = bargainChoices(world);
  const now = open.length > 0 ? 'Which will you take off their hands?' : 'Nobody in your town is desperate enough to sell today.';
  return {
    line: [note, explain ? BARGAINS_EXPLAINED : '', now].filter(Boolean).join(' '),
    choices: [...open, { id: electionChoiceId({ kind: 'menu' }), label: 'Back' }],
  };
}

export function campaignReply(problem: CampaignProblem | null): string {
  return problem === null ? 'Done.' : PROBLEM_WORDS[problem];
}

/** A town's name, as the menus say it. */
function townName(townId: string): string {
  return TOWNS[townId]?.name ?? townId;
}

/**
 * The player's campaign: stand or stop standing, bribe a gang, and see the
 * plan. `townHere` is the town the player is standing in (null on the
 * roads): they can sign up for its vote. With two seats, the only choices
 * are which one to keep.
 */
export function campaignMenu(world: WorldState, note?: string, townHere: string | null = null, canRunForPresident = true): { line: string; choices: ChoiceOption[] } {
  const seats = playerSeats(world);
  if (seats.length > 1) {
    return {
      line: `${note ? `${note} ` : ''}You've won a seat in ${seats.map(townName).join(' and ')}, but you can only hold one seat at a time. Which do you keep? You give up the other.`,
      choices: seats.map((townId) => ({ id: choiceId({ kind: 'keep', townId }), label: `Keep my seat in ${townName(townId)}` })),
    };
  }
  const plan = world.playerCampaign;
  const planTown = campaignTown(world);
  const vote = nextVoteDay(world, planTown);
  const seatWords = seats.length === 1 ? `You hold a council seat in ${townName(seats[0])}. ` : '';
  const planWords = plan
    ? `${plan.stands ? `You will stand in ${townName(planTown)}` : `You will not stand in ${townName(planTown)}`} ${plan.bid ? `and bribe ${world.gangs[plan.bid.gangId]?.name ?? 'a gang'} with ${plan.bid.amount} coins` : 'and bribe no one'}${plan.ads ? `, with ${plan.ads} coins of adverts` : ''}`
    : 'No plan yet';
  const when = vote === null ? '' : ` The next vote in ${townName(planTown)} is on day ${vote}.`;
  const line = `${note ? `${note} ` : ''}${seatWords}${planWords}.${when} A plan is used at that vote and then cleared. You can stand in any town: open this menu while you're there.`;
  const choices: ChoiceOption[] = [];
  if (world.politicians?.[PLAYER_ID]) choices.push({ id: choiceId({ kind: 'bargains' }), label: `Distressed businesses for sale (${bargainChoices(world).length})` });
  if (plan?.stands) choices.push({ id: choiceId({ kind: 'stand', stands: false }), label: `Take my name off the ballot in ${townName(planTown)}` });
  if (townHere && !(plan?.stands && planTown === townHere) && !seats.includes(townHere)) {
    const day = nextVoteDay(world, townHere);
    choices.push({ id: choiceId({ kind: 'stand', stands: true, townId: townHere }), label: `Stand in ${townName(townHere)}'s next vote${day === null ? '' : ` (day ${day})`}` });
  } else if (!townHere && !plan?.stands && !seats.includes(planTown)) {
    choices.push({ id: choiceId({ kind: 'stand', stands: true }), label: `Stand in ${townName(planTown)}'s next vote` });
  }
  choices.push({ id: choiceId({ kind: 'bribe-menu' }), label: `Bribe a gang to supervise the vote in ${townName(planTown)}` });
  if (plan?.bid) choices.push({ id: choiceId({ kind: 'drop' }), label: 'Drop the bribe' });
  if (plan?.stands) choices.push({ id: choiceId({ kind: 'ads-menu' }), label: plan.ads ? `Change my adverts (${plan.ads} coins)` : 'Pay a media company for adverts' });
  // (Not before the story lets the player run for President.)
  if (canRunForPresident) choices.push(presidentEntry(world));
  choices.push({ id: choiceId({ kind: 'back' }), label: 'Back' });
  return { line, choices };
}

/** The gangs with someone in the plan's town, to choose one to bribe. */
export function bribeGangMenu(world: WorldState): { line: string; choices: ChoiceOption[] } {
  const townId = campaignTown(world);
  const choices: ChoiceOption[] = Object.values(world.gangs)
    .filter((gang) => gang.memberIds.some((id) => world.people[id]?.townId === townId))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((gang) => ({ id: choiceId({ kind: 'gang', gangId: gang.id }), label: gang.name }));
  choices.push({ id: choiceId({ kind: 'menu' }), label: 'Back' });
  const line = choices.length === 1 ? `No gang in ${townName(townId)} will supervise a vote.` : 'Which gang should supervise the vote? It backs whoever pays it most, and is paid only if it wins the vote.';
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

/** What adverts do, for the menus: and whether there's anyone to run them. */
export function advertsLine(world: WorldState, townId: string): string {
  const companyId = adCompanyFor(PLAYER_ID, townId, world.markets, world.towns);
  const who = companyId ? '' : ' No media company is open today. If none opens by the vote, you keep your money.';
  return `Adverts make voters think they like you more than they do. You pay win or lose, and other candidates' adverts work against yours.${who}`;
}

/** How much to spend on adverts for the town's vote. */
export function advertsMenu(world: WorldState): { line: string; choices: ChoiceOption[] } {
  const townId = campaignTown(world);
  const voters = Object.values(world.people).filter((p) => p.townId === townId).length;
  const spare = campaignFunds(world) - (world.playerCampaign?.bid?.amount ?? 0);
  const now = world.playerCampaign?.ads ?? 0;
  const choices: ChoiceOption[] = AD_AMOUNTS.filter((coins) => coins <= spare && coins !== now).map((coins) => ({ id: choiceId({ kind: 'ads', coins }), label: `${coins} coins (${reachWords(coins, voters)})` }));
  if (now > 0) choices.push({ id: choiceId({ kind: 'ads', coins: 0 }), label: 'Drop the adverts' });
  choices.push({ id: choiceId({ kind: 'menu' }), label: 'Back' });
  return { line: advertsLine(world, townId), choices };
}

function choiceId(choice: ElectionChoice): string {
  return electionChoiceId(choice);
}
