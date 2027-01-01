/**
 * The player's develop menu (the user's design, 2026-12-11): stand on an
 * empty plot and press Space to put up a home or storefront; at a storefront
 * building in a town with no room left to grow out, "Build floors on top".
 * Then pick which of the county's builder firms does it, the soonest to
 * finish first. This file offers the choices and words the replies; the
 * rules are in simulation/playerDevelop.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { savingsOf } from '../simulation/bankSimulation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { developPlan, firmOffers, wholePrice, woodlandOffers, type DevelopOutcome, type DevelopPlan, type DevelopTarget } from '../simulation/playerDevelop';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';

/** What a choice in the develop menus means. */
export type DevelopChoice =
  | { kind: 'plot'; townId: string; plotIndex: number }
  /** At a tree company's door: the woods it could clear. */
  | { kind: 'woods'; companyId: string }
  | { kind: 'firms'; target: DevelopTarget }
  | { kind: 'start'; target: DevelopTarget; firmId: string | null }
  /** Back to the door of the building floors would go on (the scene reopens its menu). */
  | { kind: 'door'; buildingId: string }
  | { kind: 'done' };

const PREFIX = 'develop';

function targetText(t: DevelopTarget): string {
  if (t.kind === 'wood') return `wood,${t.townId},${t.lot},${t.companyId}`;
  return t.kind === 'plot' ? `plot,${t.townId},${t.plotIndex},${t.use}` : `floors,${t.baseId}`;
}

function readTarget(text: string | undefined): DevelopTarget | null {
  const [kind, a, b, c] = (text ?? '').split(',');
  if (kind === 'floors' && a) return { kind: 'floors', baseId: a };
  if (kind === 'wood' && a && Number.isInteger(Number(b)) && c) return { kind: 'wood', townId: a, lot: Number(b), companyId: c };
  if (kind === 'plot' && a && Number.isInteger(Number(b)) && (c === 'home' || c === 'shop')) return { kind: 'plot', townId: a, plotIndex: Number(b), use: c };
  return null;
}

export function developChoiceId(c: DevelopChoice): string {
  switch (c.kind) {
    case 'plot':
      return `${PREFIX}|plot|${c.townId}|${c.plotIndex}`;
    case 'woods':
      return `${PREFIX}|woods|${c.companyId}`;
    case 'firms':
      return `${PREFIX}|firms|${targetText(c.target)}`;
    case 'start':
      return `${PREFIX}|start|${targetText(c.target)}|${c.firmId ?? '-'}`;
    case 'door':
      return `${PREFIX}|door|${c.buildingId}`;
    case 'done':
      return `${PREFIX}|done`;
  }
}

/** The choice a menu option stands for, or null if it isn't one of these. */
export function readDevelopChoice(id: string): DevelopChoice | null {
  const [prefix, op, a, b] = id.split('|');
  if (prefix !== PREFIX) return null;
  if (op === 'done') return { kind: 'done' };
  if (op === 'plot' && a && Number.isInteger(Number(b))) return { kind: 'plot', townId: a, plotIndex: Number(b) };
  if (op === 'woods' && a) return { kind: 'woods', companyId: a };
  if (op === 'door' && a) return { kind: 'door', buildingId: a };
  const target = readTarget(a);
  if (!target) return null;
  if (op === 'firms') return { kind: 'firms', target };
  if (op === 'start' && b) return { kind: 'start', target, firmId: b === '-' ? null : b };
  return null;
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const townName = (townId: string) => TOWNS[townId]?.name ?? townId;
const whoOf = (world: WorldState, id: string) => (id === PLAYER_ID ? 'you' : world.people[id] ? knownAs(world.people[id]) : 'someone');

/** Why the town has no call for it, for the warning on a choice. */
function notWantedText(plan: DevelopPlan): string {
  if (plan.target.kind === 'floors') return "the town has no call for more homes or storefronts now, so they may stand empty";
  return plan.target.kind === 'plot' && plan.target.use === 'home' ? 'every home in town has room now, so it may stand empty' : 'the town has no call for another storefront now, so it may stand empty';
}

/** What the land or air rights cost, in a few words (empty if nothing). */
function landText(world: WorldState, plan: DevelopPlan): string {
  if (plan.land.price <= 0) return '';
  const to = plan.land.sellerId ? whoOf(world, plan.land.sellerId) : 'the council';
  return plan.target.kind === 'floors' ? `, plus ${coins(plan.land.price)} to ${to} for the air rights` : `, plus ${coins(plan.land.price)} to ${to} for the land`;
}

/** The menu on an empty plot: a home or a storefront, each with what it costs and what it would bring. */
export function plotMenu(world: WorldState, townId: string, plotIndex: number): { line: string; choices: ChoiceOption[] } {
  const choices: ChoiceOption[] = [];
  for (const use of ['home', 'shop'] as const) {
    const target: DevelopTarget = { kind: 'plot', townId, plotIndex, use };
    const planned = developPlan(world, target);
    if ('refusal' in planned) continue;
    const { plan } = planned;
    const word = use === 'home' ? 'A home' : 'A storefront';
    choices.push({
      id: developChoiceId({ kind: 'firms', target }),
      label: `${word} (${plan.what.replace(/^an? /, '')}): ${coins(plan.buildCost + plan.land.price)}, ${plan.rent} a day in rent${plan.wanted ? '' : ', may stand empty'}`,
    });
  }
  choices.push({ id: developChoiceId({ kind: 'done' }), label: 'Never mind' });
  return {
    line: `An empty plot in ${townName(townId)}. What should go up? You have ${coins(savingsOf(world, PLAYER_ID))} saved. It's yours when it's finished, and its rent comes to you.`,
    choices,
  };
}

/** The "clear some land" choice at a tree company's door, or null if it has no woods left to clear. */
export function clearLandChoice(world: WorldState, marketId: string): ChoiceOption | null {
  return woodlandOffers(world, marketId).length > 0 ? { id: developChoiceId({ kind: 'woods', companyId: marketId }), label: 'Hire them to clear some land' } : null;
}

/** Which woods a tree company should clear for the player: one lot by each farm town in its county, with the whole price. */
export function woodsMenu(world: WorldState, companyId: string): { line: string; choices: ChoiceOption[] } {
  const choices: ChoiceOption[] = woodlandOffers(world, companyId).flatMap((target) => {
    const planned = developPlan(world, target);
    if ('refusal' in planned) return [];
    const { plan } = planned;
    return [{ id: developChoiceId({ kind: 'firms', target }), label: `Woods by ${townName(plan.townId)}, for ${plan.what}: ${coins(wholePrice(plan))} in all${plan.wanted ? '' : ', may stand empty'}` }];
  });
  choices.push({ id: developChoiceId({ kind: 'done' }), label: 'Never mind' });
  return {
    line: `"You pay, we chop. The land's yours after that, and so is explaining it to the owls." Which woods? You have ${coins(savingsOf(world, PLAYER_ID))} saved.`,
    choices,
  };
}

/** The "Build floors on top" choice at a storefront building, or null if floors can't go up on it now. */
export function floorsChoice(world: WorldState, baseId: string): ChoiceOption | null {
  const planned = developPlan(world, { kind: 'floors', baseId });
  if ('refusal' in planned) return null;
  return { id: developChoiceId({ kind: 'firms', target: { kind: 'floors', baseId } }), label: `Build ${planned.plan.what.split(' (')[0]} on top (${coins(planned.plan.buildCost + planned.plan.land.price)})` };
}

/** Who builds it: the county's builder firms, the soonest to finish first, or booking it until one opens. */
export function firmsMenu(world: WorldState, target: DevelopTarget): { line: string; choices: ChoiceOption[] } {
  const back = target.kind === 'plot' ? developChoiceId({ kind: 'plot', townId: target.townId, plotIndex: target.plotIndex }) : target.kind === 'wood' ? developChoiceId({ kind: 'woods', companyId: target.companyId }) : developChoiceId({ kind: 'door', buildingId: target.baseId });
  const planned = developPlan(world, target);
  if ('refusal' in planned) {
    return { line: developReply(world, { done: false, reason: planned.refusal }), choices: [{ id: developChoiceId({ kind: 'done' }), label: 'Never mind' }] };
  }
  const { plan } = planned;
  const offers = firmOffers(world, plan.townId, plan.loads);
  const choices: ChoiceOption[] = offers.map((o) => ({
    id: developChoiceId({ kind: 'start', target, firmId: o.marketId }),
    label: `${o.ownerId === PLAYER_ID ? 'Your' : `${whoOf(world, o.ownerId)}'s`} builder firm in ${townName(o.townId)}: done in about ${o.daysToFinish} day${o.daysToFinish === 1 ? '' : 's'}${o.daysBooked > 0 ? ` (${o.daysBooked} booked before you)` : ''}`,
  }));
  if (offers.length === 0) choices.push({ id: developChoiceId({ kind: 'start', target, firmId: null }), label: 'Book it: the first builder firm to open in the county takes it on' });
  choices.push({ id: back, label: 'Back' }, { id: developChoiceId({ kind: 'done' }), label: 'Never mind' });
  const warning = plan.wanted ? '' : ` Mind: ${notWantedText(plan)}.`;
  const none = offers.length === 0 ? ' No builder firm in the county yet.' : '';
  if (plan.clearing) {
    const { trees, pricePerTree } = plan.clearing;
    const mind = plan.wanted ? '' : ` There are enough ${TOWNS[plan.townId].industry ? 'mines' : 'farms'} for now: run it yourself, or it may stand empty.`;
    return { line: `${trees} trees to fell for ${coins(trees * pricePerTree)}, then ${plan.what} to build for ${coins(plan.buildCost)}, paid as it's done. Rent: about ${coins(plan.rent)} a day.${mind} Who builds it?`, choices };
  }
  const what = `${plan.what.charAt(0).toUpperCase()}${plan.what.slice(1)}`;
  return {
    line: `${what}: ${plan.loads} loads of bricks at ${coins(plan.perLoad)} (${coins(plan.buildCost)}), paid as each goes in${landText(world, plan)}. About ${coins(plan.rent)} a day in rent.${warning}${none} Who builds it?`,
    choices,
  };
}

/** What happened when the player tried to start a development, in a line. */
export function developReply(world: WorldState, outcome: DevelopOutcome): string {
  if (outcome.done) {
    const { plan } = outcome;
    const firm = outcome.firmId ? world.markets[outcome.firmId] : null;
    const where = `${plan.what} in ${townName(plan.townId)}`;
    const who = firm
      ? `${firm.ownerId === PLAYER_ID ? 'Your own' : `${whoOf(world, firm.ownerId)}'s`} builder firm starts work on ${where}.`
      : `${where.charAt(0).toUpperCase()}${where.slice(1)} is booked for the first builder firm to open in the county.`;
    if (plan.clearing) {
      const company = world.markets[plan.clearing.companyId!];
      return `${company.ownerId === PLAYER_ID ? 'Your own' : `${whoOf(world, company.ownerId)}'s`} tree company heads for the woods by ${townName(plan.townId)}, and the builders follow once the last tree is down. It comes to ${coins(wholePrice(plan))} in all, paid as the work is done; keep that much saved or it stops. The land is yours.`;
    }
    const land = plan.land.price > 0 ? ` You paid ${coins(plan.land.price)} for the ${plan.target.kind === 'floors' ? 'air rights' : 'land'}.` : '';
    return `${who}${land} You pay ${coins(plan.perLoad)} a load as each goes in, ${coins(plan.buildCost)} in all; keep that much saved or the work stops. It's yours when it's done.`;
  }
  switch (outcome.reason) {
    case 'no-company':
      return "That tree company can't take the job on now.";
    case 'taken':
      return 'Something is already going up there.';
    case 'not-open':
      return "There's no plot there.";
    case 'not-a-base':
      return 'Floors can only go on top of a storefront or a home.';
    case 'room-to-grow':
      return 'This town still has empty plots, so nothing is built up yet.';
    case 'rising':
      return 'Floors are already going up on this building.';
    case 'wrecked':
      return 'The building is wrecked; it needs repairing first.';
    case 'no-firm':
      return "That builder firm can't take the job on now.";
    case 'cannot-afford': {
      const cost = outcome.plan ? wholePrice(outcome.plan) : 0;
      return `It costs ${coins(cost)} in all, and you have ${coins(savingsOf(world, PLAYER_ID))} saved.`;
    }
  }
}
