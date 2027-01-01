/**
 * What the player can do with someone they walk up to: talk, ask a
 * business owner for work (or quit), threaten them, or mob up with them.
 * This file offers the choices and words the replies; the actions
 * themselves are in simulation/playerActions.ts. No Phaser code.
 *
 * The menus: walking up to anyone gives Talk / (Ask for work or Quit my
 * job, and Make an offer, with a business owner) / Threaten / Mob up /
 * Never mind. An offer is to buy the business, or a share of it.
 * Threatening a business owner asks what for: Demand a job / Extort for
 * cash / Demand a cut / Force a sale; anyone else is simply robbed.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { playersJob } from '../simulation/playerHits';
import { doorServices, readStorefrontChoice, type DoorService } from './storefrontMenu';
import { businessWord } from '../simulation/farmSimulation';
import { PLAYER_ID } from '../simulation/people';
import { BANK_RULES, LOAN_RULES } from '../simulation/bankSimulation';
import {
  businessesOwnedBy,
  damageOf,
  earningsOf,
  loanOffer,
  type LoanOutcome,
  type LoanRefusal,
  forcedPrice,
  PLAYER_RULES,
  priceOf,
  sharePrice,
  type BuyOutcome,
  type BuyRefusal,
  type PressureOutcome,
  type DemandRefusal,
  type JobAnswer,
  type JobRefusal,
  type MobUpAnswer,
  type ThreatOutcome,
  type ThreatRefusal,
} from '../simulation/playerActions';
import type { WorldState } from '../simulation/world';
import { buyBlackMarketGood, goodsHeld } from '../simulation/playerStore';
import { blackMarketItem } from '../simulation/blackMarket';
import { gangOf } from '../simulation/playerActions';
import { getSpecies } from '../creatures/creatures';
import { heldBy } from '../simulation/stolenGuards';
import { readHitChoice, type HitChoice } from './hitmanLines';

export const NEVER_MIND = 'never-mind';

export type PlayerTalkChoice =
  | { kind: 'talk' }
  | { kind: 'goods' }
  | { kind: 'buy-good'; sellerId: string; goodId: string }
  | { kind: 'threaten' }
  | { kind: 'mob-up' }
  /** Fighting whoever has one of the player's guards, to get it back (simulation/stolenGuards.ts). */
  | { kind: 'take-back' }
  /** Having somebody done away with, asked of a gang member (npc/hitmanLines.ts). */
  | HitChoice
  | { kind: 'never-mind' }
  | { kind: 'ask-job'; marketId: string }
  | { kind: 'leave-job'; marketId: string }
  | { kind: 'demand-job'; marketId: string }
  | { kind: 'extort'; marketId: string }
  | { kind: 'offer' }
  | { kind: 'buy'; marketId: string }
  | { kind: 'buy-share'; marketId: string }
  | { kind: 'demand-cut'; marketId: string }
  | { kind: 'force-sale'; marketId: string }
  | { kind: 'pay-cash'; marketId: string; share: boolean }
  | { kind: 'loan-down'; marketId: string; share: boolean; downPercent: number }
  | { kind: 'loan'; marketId: string; share: boolean; downPercent: number; termDays: number }
  /** A creature business's service, asked of its owner (2026-12-20): the same as picking it at the door. */
  | { kind: 'service'; service: DoorService };

const SIMPLE = ['talk', 'goods', 'threaten', 'mob-up', 'take-back', 'offer', NEVER_MIND] as const;
// (Longest first where one name starts another's: "buy-share" before "buy".)
const WITH_BUSINESS = ['ask-job', 'leave-job', 'demand-job', 'extort', 'buy-share', 'buy', 'demand-cut', 'force-sale'] as const;

/** What a choice id from these menus means, or null if it isn't one of them (say, a starter creature). */
export function readPlayerTalkChoice(id: string): PlayerTalkChoice | null {
  if ((SIMPLE as readonly string[]).includes(id)) return { kind: id as (typeof SIMPLE)[number] };
  if (id.startsWith('service:')) {
    const service = readStorefrontChoice(`storefront|service|${id.slice('service:'.length)}`);
    return service?.kind === 'service' ? { kind: 'service', service: service.service } : null;
  }
  const hit = readHitChoice(id);
  if (hit) return hit;
  // A black-market good from a gang member: "buy-good:<sellerId>:<goodId>".
  if (id.startsWith('buy-good:')) {
    const [, sellerId, ...rest] = id.split(':');
    return rest.length > 0 ? { kind: 'buy-good', sellerId, goodId: rest.join(':') } : null;
  }
  for (const kind of WITH_BUSINESS) if (id.startsWith(`${kind}:`)) return { kind, marketId: id.slice(kind.length + 1) };
  // Paying for a business: "pay-cash:share:<id>", "loan-down:whole:10:<id>", "loan:share:10:300:<id>".
  const [kind, what, ...rest] = id.split(':');
  const share = what === 'share';
  if (what !== 'share' && what !== 'whole') return null;
  if (kind === 'pay-cash' && rest.length >= 1) return { kind, marketId: rest.join(':'), share };
  if (kind === 'loan-down' && rest.length >= 2) return { kind, marketId: rest.slice(1).join(':'), share, downPercent: Number(rest[0]) };
  if (kind === 'loan' && rest.length >= 3) return { kind, marketId: rest.slice(2).join(':'), share, downPercent: Number(rest[0]), termDays: Number(rest[1]) };
  return null;
}

const NEVER_MIND_CHOICE: ChoiceOption = { id: NEVER_MIND, label: 'Never mind' };

/** Whether the player is free to work (out of work, or in a job; not running with a gang). */
function playerFreeToWork(world: WorldState): boolean {
  const role = world.people[PLAYER_ID]?.role;
  return role === 'unemployed' || role === 'worker';
}

/** Choices about each business someone owns, labelled by the business when there are several. */
function perBusiness(world: WorldState, ownerId: string, make: (marketId: string, place: string, several: boolean) => ChoiceOption | null): ChoiceOption[] {
  const businesses = businessesOwnedBy(world, ownerId);
  const several = businesses.length > 1;
  return businesses.flatMap((m) => make(m.id, businessWord(m.id), several) ?? []);
}

/** What the player can do on walking up to someone. */
export function approachChoices(world: WorldState, personId: string): ChoiceOption[] {
  const jobs = playerFreeToWork(world)
    ? perBusiness(world, personId, (id, place, several) => {
        const worksHere = world.markets[id].workers.some((w) => w.personId === PLAYER_ID);
        if (worksHere) return { id: `leave-job:${id}`, label: several ? `Quit the ${place}` : 'Quit my job' };
        return { id: `ask-job:${id}`, label: several ? `Ask for work at the ${place}` : 'Ask for work' };
      })
    : [];
  const offer = businessesOwnedBy(world, personId).length > 0 ? [{ id: 'offer', label: 'Make an offer' }] : [];
  // Someone who runs a creature business does its business for you when asked: Knuckles puts you in his pit.
  const services = businessesOwnedBy(world, personId)
    .filter((m) => !m.wrecked)
    .flatMap((m) => doorServices(m.kind))
    .filter((s, i, all) => all.findIndex((o) => o.service === s.service) === i)
    .map((s) => ({ id: `service:${s.service}`, label: s.label }));
  // A gang member holding black-market goods will say what they have.
  const selling = goodsHeld({ goods: gangOf(world, personId)?.stash }).length > 0 ? [{ id: 'goods', label: 'What have you got?' }] : [];
  const [stolen] = heldBy(world, personId);
  const back = stolen ? [{ id: 'take-back', label: `Give me back my ${getSpecies(stolen.creature.speciesId).name}!` }] : [];
  const hits = gangOf(world, personId) ? [{ id: 'hit-page:0', label: 'I need somebody gone' }, { id: 'hit-work', label: 'Got any work for me?' }] : [];
  const job = playersJob(world)?.targetId === personId ? [{ id: 'hit-do', label: 'It’s nothing personal...' }, { id: 'hit-warn', label: 'Somebody’s paid me to kill you' }] : [];
  return [...job, ...back, { id: 'talk', label: 'Talk' }, ...services, ...selling, ...hits, ...jobs, ...offer, { id: 'threaten', label: 'Threaten' }, { id: 'mob-up', label: 'Mob up' }, NEVER_MIND_CHOICE];
}

/** What the player can offer to buy from a business owner: each business outright, or a share of it, priced. */
export function offerChoices(world: WorldState, personId: string): ChoiceOption[] {
  const buys = perBusiness(world, personId, (id, place) =>
    world.markets[id].kind === 'bank' ? null : { id: `buy:${id}`, label: `Buy the ${world.markets[id].wrecked ? 'wrecked ' : ''}${place} (${coins(priceOf(world, id))})` },
  );
  const shares = perBusiness(world, personId, (id, place, several) =>
    world.markets[id].kind === 'bank' || world.markets[id].wrecked
      ? null
      : { id: `buy-share:${id}`, label: `Buy a ${PLAYER_RULES.partnerSharePercent}% share${several ? ` of the ${place}` : ''} (${coins(sharePrice(world, id))})` },
  );
  return [...buys, ...shares, NEVER_MIND_CHOICE];
}

const which = (share: boolean) => (share ? 'share' : 'whole');

/** How the player can pay for a business (or a share): cash, or a bank loan with one of the down payments. */
export function payChoices(world: WorldState, marketId: string, share: boolean): ChoiceOption[] {
  const price = share ? sharePrice(world, marketId) : priceOf(world, marketId);
  return [
    { id: `pay-cash:${which(share)}:${marketId}`, label: `Pay cash (${coins(price)})` },
    ...LOAN_RULES.downPaymentPercents.map((down) => ({
      id: `loan-down:${which(share)}:${down}:${marketId}`,
      label: `Bank loan, ${down}% down (${coins(Math.ceil((price * down) / 100))})`,
    })),
    NEVER_MIND_CHOICE,
  ];
}

/** The question before paying: what it costs and what it makes. */
export function payQuestion(world: WorldState, marketId: string, share: boolean): string {
  const what = share ? `A ${PLAYER_RULES.partnerSharePercent}% share` : `The ${businessWord(marketId)}`;
  const damage = damageOf(world, marketId);
  const shut = damage?.waiting ? 'shut until a builder can be found' : `shut about ${damage?.daysShut} more days`;
  const wreck = damage
    ? ` Mind, it's wrecked: ${shut}${damage.repairs > 0 ? `, and ${coins(damage.repairs)} to pay the builders` : ''}.`
    : '';
  return `${what}, then. Cash, or the bank's money? It's been making about ${coins(earningsOf(world, marketId, share))} a day${share ? ' for a partner' : ''}.${wreck}`;
}

/** How long the player can take to pay off the loan, with each term's daily payment (and a warning where it's more than the business makes). */
export function termChoices(world: WorldState, marketId: string, share: boolean, downPercent: number): ChoiceOption[] {
  return [
    ...LOAN_RULES.termDays.map((days) => {
      const offer = loanOffer(world, marketId, share, downPercent, days);
      const short = offer.payment > offer.earns ? ', more than it makes' : '';
      return { id: `loan:${which(share)}:${downPercent}:${days}:${marketId}`, label: `Over ${days} days: ${coins(offer.payment)} a day${short}` };
    }),
    NEVER_MIND_CHOICE,
  ];
}

/** The bank's terms, before the player picks how long to take. */
export function termQuestion(world: WorldState, marketId: string, share: boolean, downPercent: number): string {
  const offer = loanOffer(world, marketId, share, downPercent, LOAN_RULES.termDays[0]);
  return `The bank lends ${coins(offer.borrowed)} at ${BANK_RULES.interestPercent}%, paid back daily. It's making about ${coins(offer.earns)} a day. How long do you want?`;
}

/** What the player says when making an offer. */
export const OFFER_QUESTION = 'You nod at the place. "What would you take for it?"';

/**
 * What the player can threaten a business owner for: a job (if they're
 * free to work and don't work there), or cash, at each of their
 * businesses. Null for someone who owns nothing: they're simply robbed.
 */
export function threatChoices(world: WorldState, personId: string): ChoiceOption[] | null {
  if (businessesOwnedBy(world, personId).length === 0) return null;
  const free = playerFreeToWork(world);
  const demands = perBusiness(world, personId, (id, place, several) => {
    if (!free || world.markets[id].workers.some((w) => w.personId === PLAYER_ID)) return null;
    return { id: `demand-job:${id}`, label: several ? `Demand a job at the ${place}` : 'Demand a job' };
  });
  const extortions = perBusiness(world, personId, (id, place, several) => ({ id: `extort:${id}`, label: several ? `Extort the ${place}` : 'Extort for cash' }));
  const forSale = (id: string) => world.markets[id].kind !== 'bank';
  const cuts = perBusiness(world, personId, (id, place, several) => (forSale(id) ? { id: `demand-cut:${id}`, label: several ? `Demand a cut of the ${place}` : 'Demand a cut' } : null));
  const sales = perBusiness(world, personId, (id, place, several) =>
    forSale(id) ? { id: `force-sale:${id}`, label: `${several ? `Force a sale of the ${place}` : 'Force a sale'} (${coins(forcedPrice(world, id))})` } : null,
  );
  return [...demands, ...extortions, ...cuts, ...sales, NEVER_MIND_CHOICE];
}

/** What the player says when walking up, before choosing. */
export function approachLine(name: string): string {
  return `${name.split(' ')[0]} looks you over. What do you want?`;
}

/** The question when threatening a business owner. */
export const THREAT_QUESTION = "You lean in close. \"Here's how this goes.\"";

// --- replies ---

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** The work someone does at a kind of business, e.g. "in the fields". */
const WORK_AT: Record<ReturnType<typeof businessWord>, string> = {
  farm: 'in the fields',
  'tree company': 'in the woods',
  warehouse: 'on the trucks',
  depot: 'at the depot',
  bank: 'behind the counter',
  'luxury store': 'behind the counter',
  mine: 'down the mine',
  factory: 'at the bench',
  builder: 'on the building gang',
  'media company': 'spinning stories',
  vet: 'at the vet clinic',
  'creature store': 'in the creature store',
  breeder: 'at the breeder\'s pens',
  kennel: 'at the kennel',
  'training company': 'at the training yard',
  'fighting pit': 'working the pit',
  mill: 'at the looms',
  workshop: 'at the sewing bench',
  'clothing store': 'on the shop floor',
  brewery: 'at the vats',
  tavern: 'behind the bar',
  barber: 'with the scissors',
  sawmill: 'at the big saw',
  joinery: 'at the workbench',
  'furniture store': 'on the shop floor',
  'paper mill': 'at the paper vats',
  'printing press': 'at the presses',
  newsstand: 'shouting the headlines',
  'coffee roaster': 'at the roasting drum',
  café: 'behind the coffee machine',
  shop: 'in the shop',
};

const JOB_REFUSALS: Record<JobRefusal, string> = {
  'works-here': 'You already work here. Did you forget?',
  'owns-it': "It's your own business.",
  jailed: "Not while you're in the cells.",
  notorious: "I know your name, and I know what it's known for. I'm not having you near the till.",
  wrecked: "Look at the place. I can't take anyone on till it's fixed.",
  'no-room': "I've got all the hands I've got room for. Try somewhere else.",
  'no-work': "There's not enough work for the hands I've got as it is.",
  'too-new': "I've barely opened. Ask me again once I know it pays.",
  'just-hired': "I've only just taken someone on. Try me again in a few days.",
  'not-earning': "Business isn't good enough to pay another wage. Come back when it picks up.",
};

/** What the owner says when the player asks for work. */
export function jobReplyLines(answer: JobAnswer, marketId: string): string[] {
  if (!answer.hired) return [JOB_REFUSALS[answer.reason]];
  return [`All right. You can start ${WORK_AT[businessWord(marketId)]} today. ${coins(answer.wage)} a day, paid at closing.`, "Don't make me regret it."];
}

/** What the owner says when the player quits. */
export function leaveReplyLines(): string[] {
  return ["Suit yourself. There's plenty who'd take your place."];
}

const THREAT_REFUSALS: Record<ThreatRefusal, string> = {
  'same-gang': "Easy. We run with the same crowd, remember?",
  'own-business': "That's your own till you're threatening.",
  'too-soon': "You cleaned me out already! There's nothing left. Give it a few days.",
  'nothing-to-take': "I've got nothing! Look, empty. Nothing!",
};

const gangNote = (outcome: Extract<ThreatOutcome, { done: true }>) => (outcome.gangCut > 0 ? ` (${coins(outcome.gangCut)} of it is the gang's.)` : '');

/** What someone says when the player robs them. */
export function robReplyLines(outcome: ThreatOutcome): string[] {
  if (!outcome.done) return [THREAT_REFUSALS[outcome.reason]];
  return ['All right, all right! Take it. Just take it.', `You walk off with ${coins(outcome.amount)}.${gangNote(outcome)}`];
}

/** What an owner says when the player extorts their business. */
export function extortReplyLines(outcome: ThreatOutcome): string[] {
  if (!outcome.done) return [THREAT_REFUSALS[outcome.reason]];
  return ["Here. That's everything I can spare. Now get out.", `You pocket ${coins(outcome.amount)}.${gangNote(outcome)}`];
}

const DEMAND_REFUSALS: Record<DemandRefusal, string> = {
  'not-free': "A job? You run with a gang. Go and do whatever it is they do.",
  'works-here': 'You already work here.',
  'own-business': "It's your own business.",
};

/** What an owner says when the player demands a job. */
export function demandReplyLines(outcome: { hired: true; wage: number } | { hired: false; reason: DemandRefusal }, marketId: string): string[] {
  if (!outcome.hired) return [DEMAND_REFUSALS[outcome.reason]];
  return [`Fine! Fine. You can start ${WORK_AT[businessWord(marketId)]}. ${coins(outcome.wage)} a day.`, "Just... don't hurt anyone."];
}

const MOB_UP_REFUSALS: Record<Extract<MobUpAnswer, { kind: 'no' }>['reason'], string> = {
  'same-gang': "We're already in this together.",
  'in-a-gang': "You've got your crew and I've got mine. Leave it there.",
  'not-free': "You've got too much going on to run with anyone.",
  'not-the-type': "Me? Throw in with you? I've got far too much to lose.",
  unwilling: "That's not the life for me. I'd rather scrape by honestly.",
};

/** What someone says when the player asks them to mob up, before anything's done. */
export function mobUpReplyLines(answer: MobUpAnswer, gangName: string | null): string[] {
  switch (answer.kind) {
    case 'no':
      return [MOB_UP_REFUSALS[answer.reason]];
    case 'join':
      return [`You want in with ${gangName}? We'll see what you're worth.`, "Bring money in. Go a month without, and you're out."];
    case 'recruit':
      return [`${gangName}, is it? Go on, then. I'm in.`];
    case 'found':
      return ["A crew of our own? Why not. What do we call ourselves?"];
  }
}

/** What the new partner says once the player names the gang. */
export function foundedLines(gangName: string): string[] {
  return [`${gangName[0].toUpperCase()}${gangName.slice(1)}. I like it.`, 'Bring money in, the both of us, or the town forgets we ever existed.'];
}

/** What the would-be partner says if the player backs out of naming it. */
export function notFoundedLines(): string[] {
  return ['Changed your mind? Suit yourself.'];
}

export const BUY_REFUSALS: Record<BuyRefusal, string> = {
  'own-business': "It's already yours.",
  'not-for-sale': "A bank? It isn't mine to sell, friend.",
  'too-new': "I've barely opened. I couldn't tell you what it's worth yet.",
  wrecked: "A share? Of this wreck? If you want it, buy the whole sorry thing.",
  'not-earning': "A share of what? It isn't making a coin. I wouldn't sell you a share in a sinking ship.",
  'already-partner': 'You already take your cut. Every day, like clockwork.',
  'shares-full': "I've sold all of it I'm going to. The rest stays mine.",
  'cannot-afford': "Come back when you've got the money.",
};

/** What the owner says when the player offers to buy. */
export function buyReplyLines(outcome: BuyOutcome, marketId: string, share: boolean): string[] {
  if (!outcome.done) return [BUY_REFUSALS[outcome.reason]];
  const place = businessWord(marketId);
  return share
    ? [`${coins(outcome.price)}? Done. A ${PLAYER_RULES.partnerSharePercent}% share of the ${place} is yours.`, 'Your cut of the takings comes to you at closing, every day it makes money.']
    : [`${coins(outcome.price)}. It's a deal. The ${place} is yours.`, 'The takings come to you at closing. Look after the place.'];
}

const PRESSURE_REFUSALS: Record<BuyRefusal | 'same-gang' | 'same-day', string> = {
  ...BUY_REFUSALS,
  'same-gang': THREAT_REFUSALS['same-gang'],
  'same-day': "You've leaned on me once today already. Let me think it over. Come back tomorrow.",
};

/** What the owner says when the player demands a cut of their business. */
export function demandCutReplyLines(outcome: PressureOutcome, marketId: string): string[] {
  if ('refused' in outcome) return [PRESSURE_REFUSALS[outcome.reason]];
  if (!outcome.gaveIn) return ["A cut? Of my business? Over my dead body.", '(They held out this time. The more you lean on them, the likelier they are to crack.)'];
  return [`All right! ${PLAYER_RULES.partnerSharePercent}% of the ${businessWord(marketId)}. Every day. Just leave me be.`, 'You are now a silent partner. Your cut comes to you at closing.'];
}

/** What the owner says when the player forces a sale. */
export function forceSaleReplyLines(outcome: PressureOutcome, marketId: string): string[] {
  if ('refused' in outcome) return [PRESSURE_REFUSALS[outcome.reason]];
  if (!outcome.gaveIn) return ["Sell? To you? You'll have to do worse than that.", '(They held out this time. The more you lean on them, the likelier they are to crack.)'];
  return [`Fine. ${coins(outcome.price)}. Take the ${businessWord(marketId)}, and the keys, and get out of my sight.`, 'The takings come to you at closing.'];
}

/** What a business owner says, having run over after the player's creature tore up the street nearby. */
export function panicLines(outcome: ThreatOutcome): string[] {
  if (!outcome.done) return ["What do you want from me? I've got nothing left!"];
  return ['FINE! FINE! Take everything!', 'Just... call that thing off. Please.', `You pocket ${coins(outcome.amount)}.${gangNote(outcome)}`];
}

const LOAN_REFUSALS: Record<Exclude<LoanRefusal, BuyRefusal>, string> = {
  'no-bank': "There's no bank anywhere near here to lend you a coin.",
  'bank-short': "The bank's lent out all it can spare right now. Try again in a few days.",
  'not-covered': "The bank won't do it: what you'd make each day wouldn't cover the payments. Put more down, or take longer.",
  'has-loan': "You're still paying the bank for your last stake in this place.",
};

/** What the owner (and the bank) say when the player buys on a loan. */
export function loanReplyLines(outcome: LoanOutcome, marketId: string, share: boolean): string[] {
  if (!outcome.done) return [(LOAN_REFUSALS as Record<string, string>)[outcome.reason] ?? BUY_REFUSALS[outcome.reason as BuyRefusal]];
  const { offer } = outcome;
  const place = businessWord(marketId);
  return [
    share ? `The bank's paid me. A ${PLAYER_RULES.partnerSharePercent}% share of the ${place} is yours.` : `The bank's paid me. The ${place} is yours.`,
    `You put down ${coins(offer.down)} and owe the bank ${coins(offer.owed)}: ${coins(offer.payment)} a day for ${offer.termDays} days, taken from your savings, good days and bad.`,
    `Miss ${LOAN_RULES.missedPaymentsToLose} payments in a row and the bank takes it back.`,
  ];
}


/** What a gang member can sell from the gang's stash, with prices and how many are left. */
export function goodsForSaleMenu(world: WorldState, sellerId: string): { line: string; choices: ChoiceOption[] } {
  const goods = goodsHeld({ goods: gangOf(world, sellerId)?.stash });
  const choices: ChoiceOption[] = goods.map((good) => ({
    id: `buy-good:${sellerId}:${good.id}`,
    label: `${good.name}: ${coins(blackMarketItem(good.id).price)} (${good.count} left)`,
  }));
  choices.push(NEVER_MIND_CHOICE);
  const line = goods.length > 0 ? 'Keep your voice down. Here is what I can shift.' : 'I have nothing left to shift right now.';
  return { line, choices };
}

/** What the seller says after a sale, or why it didn't happen. */
export function goodsReplyLines(outcome: Awaited<ReturnType<typeof buyBlackMarketGood>>['outcome']): string[] {
  if (outcome.done) return [`Pleasure doing business. That's ${coins(outcome.price)} for the gang.`];
  const why: Record<string, string> = {
    'not-a-gang-member': "I don't sell to people outside the gang.",
    'none-left': "That's gone. Ask me what else I have.",
    'cannot-afford': "You can't pay for that one.",
  };
  return [why[outcome.reason] ?? 'Not today.'];
}
