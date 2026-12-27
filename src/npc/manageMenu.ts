/**
 * Running a business from the businesses panel (the user, 2026-12-03): R
 * opens a list of the businesses the player owns outright; picking one
 * shows how it's run, with choices to set its price, its wages, and to
 * hire or let someone go. This file offers the choices and words the
 * replies; the actions are in simulation/management.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { businessWord } from '../simulation/farmSimulation';
import { BANKRUPTCY_RULES, bankruptcyRefusal, closingRefusal, hasLosingWeek } from '../simulation/bankruptcy';
import { savingsOf } from '../simulation/bankSimulation';
import { canAdvertise, canSetCut, canSetPrice, isLandmark, MANAGE_RULES, PIT_CUT_CHOICES, priceOptions, usualPrice, type ManageOutcome } from '../simulation/management';
import { campaignCost } from '../simulation/advertisingSimulation';
import { PIT_RULES } from '../simulation/pitSimulation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { hiringRules } from '../simulation/playerActions';
import { townNameOf } from '../simulation/portfolio';
import { averageProfit, offeredWage, WORK_RULES } from '../simulation/workSimulation';
import type { Creature } from '../creatures/creature';
import { creatureLabel } from '../simulation/playerBreeder';
import { guardChoices, type GuardSource, type StationRefusal } from '../simulation/stolenGuards';
import type { WorldState } from '../simulation/world';

/** What a choice in the running menus means. */
export type ManageChoice =
  | { kind: 'pick'; marketId: string }
  | { kind: 'price-menu'; marketId: string }
  | { kind: 'price'; marketId: string; price: number | null }
  | { kind: 'cut-menu'; marketId: string }
  | { kind: 'cut'; marketId: string; cut: number | null }
  | { kind: 'wage-menu'; marketId: string }
  | { kind: 'wage'; marketId: string; wage: number | null }
  | { kind: 'hire'; marketId: string }
  | { kind: 'let-go'; marketId: string }
  | { kind: 'manager-staffs'; marketId: string }
  | { kind: 'advertise'; marketId: string }
  | { kind: 'bankrupt-menu'; marketId: string }
  | { kind: 'bankrupt'; marketId: string }
  | { kind: 'close-menu'; marketId: string }
  | { kind: 'close'; marketId: string }
  | { kind: 'guard-menu'; marketId: string }
  | { kind: 'station'; marketId: string; source: GuardSource }
  | { kind: 'recall'; marketId: string }
  | { kind: 'back'; marketId: string }
  | { kind: 'done' };

const PREFIX = 'run|';

function choiceId(c: ManageChoice): string {
  switch (c.kind) {
    case 'price':
      return `${PREFIX}price|${c.marketId}|${c.price ?? 'auto'}`;
    case 'wage':
      return `${PREFIX}wage|${c.marketId}|${c.wage ?? 'auto'}`;
    case 'cut':
      return `${PREFIX}cut|${c.marketId}|${c.cut ?? 'auto'}`;
    case 'station':
      return `${PREFIX}station|${c.marketId}|${c.source.from}:${c.source.index}`;
    case 'done':
      return `${PREFIX}done`;
    default:
      return `${PREFIX}${c.kind}|${c.marketId}`;
  }
}

/** The choice a menu option stands for, or null if it isn't one of these. */
export function readManageChoice(id: string): ManageChoice | null {
  if (!id.startsWith(PREFIX)) return null;
  const [kind, marketId, value] = id.slice(PREFIX.length).split('|');
  if (kind === 'done') return { kind };
  if (!marketId) return null;
  const amount = value === 'auto' ? null : Number(value);
  switch (kind) {
    case 'price':
      return value !== undefined && (amount === null || Number.isFinite(amount)) ? { kind, marketId, price: amount } : null;
    case 'wage':
      return value !== undefined && (amount === null || Number.isFinite(amount)) ? { kind, marketId, wage: amount } : null;
    case 'cut':
      return value !== undefined && (amount === null || Number.isFinite(amount)) ? { kind, marketId, cut: amount } : null;
    case 'station': {
      const [from, index] = (value ?? '').split(':');
      return (from === 'party' || from === 'kennel') && Number.isInteger(Number(index)) && index !== undefined ? { kind, marketId, source: { from, index: Number(index) } } : null;
    }
    case 'pick':
    case 'guard-menu':
    case 'recall':
    case 'cut-menu':
    case 'price-menu':
    case 'wage-menu':
    case 'hire':
    case 'let-go':
    case 'manager-staffs':
    case 'advertise':
    case 'bankrupt-menu':
    case 'bankrupt':
    case 'close-menu':
    case 'close':
    case 'back':
      return { kind, marketId };
    default:
      return null;
  }
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const capitalise = (text: string) => text[0].toUpperCase() + text.slice(1);

/** "the shop in Crestview". */
function nameOf(world: WorldState, marketId: string): string {
  return `the ${businessWord(marketId)} in ${townNameOf(world, marketId)}`;
}

/** The businesses the player owns outright (shares are run by their owners). Null if none. */
export function runMenu(world: WorldState): { line: string; choices: ChoiceOption[] } | null {
  const owned = Object.keys(world.markets)
    .sort()
    .filter((id) => world.markets[id].ownerId === PLAYER_ID && !world.markets[id].frozen);
  if (owned.length === 0) return null;
  return {
    line: 'Which business do you want to run?',
    choices: [
      ...owned.map((id) => ({ id: choiceId({ kind: 'pick', marketId: id }), label: capitalise(nameOf(world, id)) })),
      { id: choiceId({ kind: 'done' }), label: 'Never mind' },
    ],
  };
}

/** How the business is run now, in a line or two. */
export function businessLine(world: WorldState, marketId: string): string {
  const m = world.markets[marketId];
  const staff = m.workers.length;
  const pay = staff > 0 ? ` on ${[...new Set(m.workers.map((w) => w.wage))].join('/')}` : '';
  const price = canSetPrice(m) ? ` Price ${m.price}${m.setPrice !== undefined ? ' (yours)' : ''}, usual ${usualPrice(m)}.` : '';
  const cut = m.kind === 'pit' ? ` Takes ${PIT_RULES.cutPercent}% of the betting.` : '';
  const yours = [...(m.setWage !== undefined ? ['pay'] : []), ...(m.staffByHand ? ['hiring'] : [])];
  const who = yours.length > 0 ? ` You set: ${yours.join(', ')}.` : '';
  return `${capitalise(nameOf(world, marketId))}: ~${coins(averageProfit(m))} a day.${price}${cut} Staff ${staff}/${hiringRules(m).room}${pay}.${who}${m.guard ? ` On guard: ${creatureLabel(m.guard)}, HP ${m.guard.health}/${m.guard.level}.` : ''}`;
}

/** What the player can do with one business. */
export function businessMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const m = world.markets[marketId];
  const choices: ChoiceOption[] = [];
  if (canSetPrice(m)) choices.push({ id: choiceId({ kind: 'price-menu', marketId }), label: 'Set the price' });
  if (canSetCut(m)) choices.push({ id: choiceId({ kind: 'cut-menu', marketId }), label: 'Set the cut' });
  choices.push({ id: choiceId({ kind: 'wage-menu', marketId }), label: 'Set wages' });
  if (m.workers.length < hiringRules(m).room) choices.push({ id: choiceId({ kind: 'hire', marketId }), label: 'Hire someone' });
  if (m.workers.length > 0) choices.push({ id: choiceId({ kind: 'let-go', marketId }), label: 'Let someone go' });
  if (m.staffByHand) choices.push({ id: choiceId({ kind: 'manager-staffs', marketId }), label: 'Let the manager do the hiring' });
  choices.push({ id: choiceId({ kind: 'guard-menu', marketId }), label: m.guard ? 'Change the guard' : 'Post a creature on guard' });
  if (canAdvertise(m)) choices.push({ id: choiceId({ kind: 'advertise', marketId }), label: `Buy an advertising campaign (${coins(campaignCost(m))}, a week)` });
  if (bankruptcyRefusal(m, savingsOf(world, PLAYER_ID), isLandmark(m)) === null) choices.push({ id: choiceId({ kind: 'bankrupt-menu', marketId }), label: 'Declare bankruptcy' });
  if (closingRefusal(m, isLandmark(m)) === null) choices.push({ id: choiceId({ kind: 'close-menu', marketId }), label: 'Close the business' });
  choices.push({ id: choiceId({ kind: 'done' }), label: 'Done' });
  return { line: businessLine(world, marketId), choices };
}

/** How many creatures the guard menu offers: the strongest. */
const GUARDS_OFFERED = 8;

/** Posting one of the player's creatures on guard (the user, 2026-12-25; see simulation/stolenGuards.ts). */
export function guardMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const { guard } = world.markets[marketId];
  const able = guardChoices(world).slice(0, GUARDS_OFFERED);
  const now = guard ? `${creatureLabel(guard)} is on guard at ${nameOf(world, marketId)}.` : `Who should guard ${nameOf(world, marketId)}?`;
  const line = able.length > 0
    ? `${now} It fights any gang that comes, and learns on the job. If it loses, they take it! (Legendaries won't do shop work.)`
    : `${now} You've no creature to spare: you need one with you. (Legendaries won't do shop work.)`;
  return {
    line,
    choices: [
      ...able.map(({ source, creature }) => ({ id: choiceId({ kind: 'station', marketId, source }), label: `${creatureLabel(creature)}, HP ${creature.health}/${creature.level}${source.from === 'kennel' ? ' (kennel)' : ''}` })),
      ...(guard ? [{ id: choiceId({ kind: 'recall', marketId }), label: 'Bring the guard home' }] : []),
      { id: choiceId({ kind: 'back', marketId }), label: 'Back' },
    ],
  };
}

/** What happened posting a guard, as a short notice. */
export function stationReply(creature: Creature | undefined, refused: StationRefusal | undefined): string {
  if (creature) return `${creatureLabel(creature)} takes up its post and glares at the door.`;
  switch (refused) {
    case 'legendary':
      return 'It looks at the shop. It looks at you. No.';
    case 'last-one':
      return "That's your last creature. Who would protect you?";
    case 'none-there':
      return "There's no creature there.";
    default:
      return "That isn't yours to run any more.";
  }
}

/** The bankruptcy menu: what it means, and whether to go ahead. Only offered when the business is insolvent or has gone a losing week (see bankruptcy.ts). */
export function bankruptMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const m = world.markets[marketId];
  const savings = savingsOf(world, PLAYER_ID);
  const why = hasLosingWeek(m)
    ? `${capitalise(nameOf(world, marketId))} hasn't made a coin in ${BANKRUPTCY_RULES.losingDaysToClose} days. `
    : `${capitalise(nameOf(world, marketId))} owes ${coins(-m.cash)}, and your savings (${coins(savings)}) can't cover it. `;
  const line = why
    + `Declare bankruptcy and the business closes at the end of the day. Your savings go to the creditors, the rest of the debt is written off, `
    + `and you can't open or take on a business for ${BANKRUPTCY_RULES.banDays} days.`;
  return {
    line,
    choices: [
      { id: choiceId({ kind: 'bankrupt', marketId }), label: 'Declare bankruptcy' },
      { id: choiceId({ kind: 'back', marketId }), label: 'Never mind' },
    ],
  };
}

/** The closing menu (2026-12-10): what closing by choice means, and whether to go ahead. */
export function closeMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const m = world.markets[marketId];
  const till = m.cash >= 0 ? `Its till (${coins(m.cash)}) comes to you.` : `It owes ${coins(-m.cash)}, paid from your savings; anything they can't cover is written off as a bankruptcy.`;
  const line = `Close ${nameOf(world, marketId)} at the end of the day? ${till} The staff lose their jobs, and the building stands empty for someone else.`;
  return {
    line,
    choices: [
      { id: choiceId({ kind: 'close', marketId }), label: 'Close it' },
      { id: choiceId({ kind: 'back', marketId }), label: 'Never mind' },
    ],
  };
}

/** The prices to choose from, with what each means. */
export function priceMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const m = world.markets[marketId];
  const usual = usualPrice(m);
  const label = (p: number) => {
    const note = p === usual ? 'usual' : p < usual ? 'more customers' : 'fewer customers, more each';
    return `${coins(p)} (${note})${m.setPrice === p ? ' ◀' : ''}`;
  };
  return {
    line: `What should ${nameOf(world, marketId)} charge? Cheaper draws more customers; dearer, fewer.`,
    choices: [
      ...priceOptions(m).map((p) => ({ id: choiceId({ kind: 'price', marketId, price: p }), label: label(p) })),
      { id: choiceId({ kind: 'price', marketId, price: null }), label: `Let the manager decide${m.setPrice === undefined ? ' ◀' : ''}` },
      { id: choiceId({ kind: 'back', marketId }), label: 'Back' },
    ],
  };
}

/** The cuts a pit can take from its betting pools, with what each means. */
export function cutMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const m = world.markets[marketId];
  const usual = PIT_RULES.cutPercent;
  const label = (c: number) => {
    const note = c === usual ? 'usual' : c < usual ? 'more bettors may come' : 'bettors keep more of their winnings';
    return `${c}% (${note})${m.cutPercent === c ? ' ◀' : ''}`;
  };
  return {
    line: `What should ${nameOf(world, marketId)} take from the betting? A bigger cut means more for the pit, and fewer bets.`,
    choices: [
      ...PIT_CUT_CHOICES.map((c) => ({ id: choiceId({ kind: 'cut', marketId, cut: c }), label: label(c) })),
      { id: choiceId({ kind: 'cut', marketId, cut: null }), label: `Let the manager decide${m.cutPercent === undefined ? ' ◀' : ''}` },
      { id: choiceId({ kind: 'back', marketId }), label: 'Back' },
    ],
  };
}

/** The wages to choose from, with what each means. */
export function wageMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } {
  const m = world.markets[marketId];
  const usual = offeredWage(averageProfit(m));
  const label = (w: number) => {
    const note = w === WORK_RULES.minimumWage ? 'the legal minimum' : w >= 30 ? 'generous' : w > usual ? 'above the usual' : 'about the usual';
    return `${w} a day (${note})${m.setWage === w ? ' ◀' : ''}`;
  };
  return {
    line: `What should ${nameOf(world, marketId)} pay its staff? The manager would offer ${usual}. Underpaid workers start eyeing the gangs.`,
    choices: [
      ...MANAGE_RULES.wages.map((w) => ({ id: choiceId({ kind: 'wage', marketId, wage: w }), label: label(w) })),
      { id: choiceId({ kind: 'wage', marketId, wage: null }), label: `Let the manager decide${m.setWage === undefined ? ' ◀' : ''}` },
      { id: choiceId({ kind: 'back', marketId }), label: 'Back' },
    ],
  };
}

/** What happened, as a short notice. */
export function manageReply(world: WorldState, choice: ManageChoice, outcome: ManageOutcome): string {
  if (!outcome.done) {
    switch (outcome.reason) {
      case 'not-yours':
        return "That isn't yours to run any more.";
      case 'price-fixed-by-market':
        return 'Its prices follow the market. Nothing to set.';
      case 'not-a-pit':
        return 'Only a fighting pit takes a cut of the betting.';
      case 'no-room':
        return "There's no room for anyone else. They'd be standing on each other.";
      case 'nobody-looking':
        return 'Nobody in town is out of work and hireable right now. Lucky them.';
      case 'nobody-to-let-go':
        return "There's nobody to let go. It's just you.";
      case 'not-a-shop':
        return 'Campaigns are for shops. Pits fight it out on admission for now.';
      case 'wrecked':
        return "It's wrecked. Fix it first, then advertise.";
      case 'already-running':
        return "There's already a campaign running for it.";
      case 'no-media':
        return "There's no media company in the county to run one.";
      case 'cannot-afford':
        return "You can't cover a campaign from your savings.";
      case 'bank':
        return "Banks don't go bankrupt. A failing bank is taken on by someone else.";
      case 'landmark':
        return 'The Colosseum never closes. You can sell it, though.';
      case 'not-in-debt':
        return `It isn't in debt, and it hasn't gone ${BANKRUPTCY_RULES.losingDaysToClose} days without earning. You can still close it.`;
      case 'can-cover':
        return 'Your savings cover what it owes. You can pay it off yourself.';
      case 'already-declared':
        return "It's already closing at the end of the day.";
    }
  }
  const person = outcome.personId ? world.people[outcome.personId] : undefined;
  const who = person ? knownAs(person) : 'They';
  switch (choice.kind) {
    case 'price':
      return choice.price === null ? 'The manager sets the price again.' : `The price is now ${coins(choice.price)}, and it stays there.`;
    case 'wage':
      return choice.wage === null ? 'The manager sets the pay again.' : `Everyone's on ${outcome.wage} a day from today.`;
    case 'cut':
      return choice.cut === null ? 'The manager sets the cut again.' : `The pit takes ${choice.cut}% of the betting from now on.`;
    case 'hire':
      return `${who} starts today at ${outcome.wage} a day. "You won't regret this, boss." You might.`;
    case 'let-go':
      return `You let ${who} go. "Fine. I hear the gangs are hiring."`;
    case 'manager-staffs':
      return 'The manager does the hiring and firing again.';
    case 'advertise':
      return `The campaign cost ${coins(outcome.cost ?? 0)} and runs until day ${outcome.until}. Let's see who walks in.`;
    case 'bankrupt':
      return 'You declare bankruptcy. It closes at the end of the day, and your creditors take what your savings will cover.';
    case 'close':
      return 'You put the sign in the window. It closes at the end of the day.';
    default:
      return '';
  }
}

