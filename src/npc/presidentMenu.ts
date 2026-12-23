/**
 * Running for County President, from the Council key (G): put your name
 * down, and offer any number of gangs money to work the towns they're in.
 * The rules are in simulation/presidentialElection.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { savingsOf } from '../simulation/bankSimulation';
import { AD_AMOUNTS, reachWords } from '../simulation/electionAds';
import { PLAYER_ID } from '../simulation/people';
import { nextPresidentialVote, offerProblem, presidentOf, totalOffered, type PresidentialProblem } from '../simulation/presidentialElection';
import type { BusinessKind } from '../simulation/foodMarketSimulation';
import { BUSINESS_NAMES, boomingKinds, PRESIDENT_TAX_RULES, profitsByKind, withTax } from '../simulation/presidentTaxes';
import type { PresidentialElectionEvent, WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import { advertsLine, BRIBE_AMOUNTS } from './electionMenu';

export type PresidentChoice = { kind: 'menu' } | { kind: 'run'; stands: boolean } | { kind: 'gangs' } | { kind: 'gang'; gangId: string } | { kind: 'offer'; gangId: string; amount: number }
  | { kind: 'ads-menu' }
  | { kind: 'ads'; coins: number }
  | { kind: 'taxes' }
  | { kind: 'tax-kind'; business: BusinessKind }
  | { kind: 'tax'; business: BusinessKind; percent: number };

export function presidentChoiceId(choice: PresidentChoice): string {
  switch (choice.kind) {
    case 'menu': return 'president:menu';
    case 'run': return `president:run:${choice.stands ? 'yes' : 'no'}`;
    case 'gangs': return 'president:gangs';
    case 'gang': return `president:gang:${choice.gangId}`;
    case 'ads-menu': return 'president:adverts';
    case 'ads': return `president:ads:${choice.coins}`;
    case 'taxes': return 'president:taxes';
    case 'tax-kind': return `president:tax-kind:${choice.business}`;
    case 'tax': return `president:tax:${choice.business}:${choice.percent}`;
    case 'offer': return `president:offer:${choice.amount}:${choice.gangId}`;
  }
}

/** Turns a choice id back into what the player picked, or null if it isn't one of these. */
export function readPresidentChoice(id: string): PresidentChoice | null {
  const [head, kind, first, ...rest] = id.split(':');
  if (head !== 'president') return null;
  if (kind === 'menu') return { kind: 'menu' };
  if (kind === 'run') return { kind: 'run', stands: first === 'yes' };
  if (kind === 'adverts') return { kind: 'ads-menu' };
  if (kind === 'ads' && first) return { kind: 'ads', coins: Number(first) };
  if (kind === 'taxes') return { kind: 'taxes' };
  if (kind === 'tax-kind' && first in BUSINESS_NAMES) return { kind: 'tax-kind', business: first as BusinessKind };
  if (kind === 'tax' && first in BUSINESS_NAMES) return { kind: 'tax', business: first as BusinessKind, percent: Number(rest[0]) };
  if (kind === 'gangs') return { kind: 'gangs' };
  if (kind === 'gang' && first) return { kind: 'gang', gangId: [first, ...rest].join(':') };
  if (kind === 'offer' && rest.length > 0) return { kind: 'offer', amount: Number(first), gangId: rest.join(':') };
  return null;
}

const PROBLEM_WORDS: Record<PresidentialProblem, string> = {
  jailed: 'You are in jail, so you cannot run or bribe anyone.',
  'no-such-gang': 'That gang is gone.',
  'bad-amount': 'An offer must be a whole number of coins.',
  'too-poor': 'You cannot afford that on top of the rest of your plan.',
};
export const presidentReply = (problem: PresidentialProblem | null): string => (problem === null ? 'Done.' : PROBLEM_WORDS[problem]);

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const nameOf = (world: WorldState, id: string) => (id === PLAYER_ID ? 'you' : (world.people[id]?.name ?? world.departed[id]?.name ?? 'somebody'));

/** The way in, from the council campaign menu. */
export const presidentEntry = (world: WorldState): ChoiceOption => ({ id: presidentChoiceId({ kind: 'menu' }), label: `Run for County President (vote on day ${nextPresidentialVote(world.day)})` });

/** The plan for the next presidential vote, and what can be changed. `back` is the choice that goes back to the council campaign. */
export function presidentMenu(world: WorldState, back: ChoiceOption, note?: string): { line: string; choices: ChoiceOption[] } {
  const plan = world.presidentialCampaign;
  const president = presidentOf(world);
  const office = president === null ? 'There is no County President yet.' : president === PLAYER_ID ? 'You are County President!' : `${nameOf(world, president)} is County President.`;
  const offers = Object.keys(plan?.bids ?? {}).length;
  const standing = plan?.stands ? `Your name is on the ballot${offers > 0 ? `, with ${totalOffered(plan)} coins offered to ${offers} ${offers === 1 ? 'gang' : 'gangs'}` : ''}${plan.ads ? `${offers > 0 ? ' and' : ', with'} ${plan.ads} coins of adverts` : ''}.` : 'You are not standing.';
  const line = `${note ? `${note} ` : ''}${office} Every town votes on day ${nextPresidentialVote(world.day)}, and the most votes wins. ${standing}`;
  const choices: ChoiceOption[] = plan?.stands
    ? [
        { id: presidentChoiceId({ kind: 'gangs' }), label: 'Offer a gang money to work the vote' },
        { id: presidentChoiceId({ kind: 'ads-menu' }), label: plan.ads ? `Change my adverts (${plan.ads} coins)` : 'Pay a media company for adverts' },
        { id: presidentChoiceId({ kind: 'run', stands: false }), label: 'Take my name off the ballot (and drop every offer and advert)' },
      ]
    : [{ id: presidentChoiceId({ kind: 'run', stands: true }), label: 'Put my name on the ballot' }];
  if (president === PLAYER_ID) choices.unshift({ id: presidentChoiceId({ kind: 'taxes' }), label: 'Set special taxes' });
  return { line, choices: [...choices, back] };
}

/** How much to spend on adverts across the county. */
export function presidentAdvertsMenu(world: WorldState): { line: string; choices: ChoiceOption[] } {
  const voters = Object.values(world.people).filter((p) => p.jailedUntil === null).length;
  const spare = savingsOf(world, PLAYER_ID) - totalOffered(world.presidentialCampaign);
  const now = world.presidentialCampaign?.ads ?? 0;
  const choices: ChoiceOption[] = AD_AMOUNTS.filter((coins) => coins <= spare && coins !== now).map((coins) => ({ id: presidentChoiceId({ kind: 'ads', coins }), label: `${coins} coins (${reachWords(coins, voters)})` }));
  if (now > 0) choices.push({ id: presidentChoiceId({ kind: 'ads', coins: 0 }), label: 'Drop the adverts' });
  choices.push({ id: presidentChoiceId({ kind: 'menu' }), label: 'Back' });
  return { line: advertsLine(world, world.people[PLAYER_ID].townId), choices };
}

/** The player as President: the taxes in force, and the kinds of business doing well enough to tax. */
export function presidentTaxesMenu(world: WorldState, note?: string): { line: string; choices: ChoiceOption[] } {
  const taxes = world.president?.taxes ?? {};
  const profits = profitsByKind(world.markets).kinds;
  const booming = new Set(boomingKinds(world.markets).map((k) => k.kind));
  const choices: ChoiceOption[] = profits
    .filter((k) => booming.has(k.kind) || taxes[k.kind])
    .map((k) => ({
      id: presidentChoiceId({ kind: 'tax-kind', business: k.kind }),
      label: `${capital(BUSINESS_NAMES[k.kind])}: about ${Math.round(k.profit)} coins a day each${taxes[k.kind] ? ` (taxed ${taxes[k.kind]}%)` : ''}`,
    }));
  const raised = world.president?.raised ?? 0;
  const sofar = raised > 0 ? ` So far: ${raised} coins raised, ${world.president?.kept ?? 0} of them yours.` : '';
  const line = `${note ? `${note} ` : ''}${choices.length === 0 ? 'No kind of business is doing well enough to tax.' : `These are doing extra well. You keep ${PRESIDENT_TAX_RULES.presidentPercent}% of what you raise; the rest feeds the hungry, makes jobs, or tops up the poorer half.`}${sofar}`;
  return { line, choices: [...choices, { id: presidentChoiceId({ kind: 'menu' }), label: 'Back' }] };
}

/** How hard to tax one kind of business. */
export function presidentTaxMenu(world: WorldState, business: BusinessKind): { line: string; choices: ChoiceOption[] } {
  const now = world.president?.taxes?.[business] ?? 0;
  const choices: ChoiceOption[] = PRESIDENT_TAX_RULES.rates.filter((r) => r !== now).map((percent) => ({ id: presidentChoiceId({ kind: 'tax', business, percent }), label: `${percent}% of their profits` }));
  if (now > 0) choices.push({ id: presidentChoiceId({ kind: 'tax', business, percent: 0 }), label: 'Take the tax off' });
  choices.push({ id: presidentChoiceId({ kind: 'taxes' }), label: 'Back' });
  return { line: `How much should ${BUSINESS_NAMES[business]} pay? The owners pay it on each day's profit, you included. It ends by itself once they're no longer doing well.`, choices };
}

/** Sets one of the player's special taxes, if they're President and it's allowed. */
export function setPlayerTax(world: WorldState, business: BusinessKind, percent: number): { world: WorldState; note: string } {
  const taxes = world.president && presidentOf(world) === PLAYER_ID ? withTax(world.president.taxes ?? {}, business, percent, world.markets) : null;
  if (!taxes) return { world, note: "You can't tax that." };
  const name = capital(BUSINESS_NAMES[business]);
  return { world: { ...world, president: { ...world.president!, taxes } }, note: percent === 0 ? `${name} pay no special tax now.` : `${name} now pay ${percent}% of their profits.` };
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
