/**
 * The gang page (K): every gang's boss, members, money, turf and mood; and, for a player who is a boss, the orders they
 * can give (O). The rules are in simulation/gangBoss.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { BOSS_RULES, gangLedByPlayer, ordersOf, REFUSAL_ORDERS, SKIM_ORDERS, SQUEEZE_ORDERS, type GangOrders } from '../simulation/gangBoss';
import { LEADER_RULES } from '../simulation/gangLeaders';
import { cutOf, type GangState } from '../simulation/gangSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { BUSINESS_NAMES } from '../simulation/presidentTaxes';
import { loveScale, scoreBetween } from '../simulation/relationships';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import type { StatsPanel } from './townStatsPanel';

const NAMES_SHOWN = 6;
const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const nameOf = (world: WorldState, id: string) => (id === PLAYER_ID ? 'You' : (world.people[id]?.name ?? 'Somebody'));
/** One of a kind of business: "breweries" is "brewery". */
const oneOf = (names: string) => names.replace(/ies$/, 'y').replace(/sses$/, 'ss').replace(/([^s])s$/, '$1');
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The town a gang is based in. */
export function gangTown(world: WorldState, gang: GangState): string | null {
  return gang.homeId ? townOfBuilding(gang.homeId) : (world.people[gang.memberIds[0]]?.townId ?? null);
}

const SQUEEZE_WORDS: Record<GangOrders['squeeze'], string> = { light: 'goes easy on the shops', usual: 'squeezes the shops as much as most', heavy: 'wrings the shops dry' };
const REFUSAL_WORDS: Record<GangOrders['refusals'], string> = { patient: 'often lets a refusal go', usual: 'punishes most refusals', brutal: 'takes "no" very personally' };
const SKIM_WORDS: Record<GangOrders['skim'], string> = {
  fair: 'splits the money evenly',
  taste: `takes ${BOSS_RULES.skimPercent.taste}% off the top`,
  greedy: `takes ${BOSS_RULES.skimPercent.greedy}% off the top and calls it "admin"`,
};

const YOU_SKIM_WORDS: Record<GangOrders['skim'], string> = {
  fair: 'split the money evenly',
  taste: `take ${BOSS_RULES.skimPercent.taste}% off the top`,
  greedy: `take ${BOSS_RULES.skimPercent.greedy}% off the top and call it "admin"`,
};

function moodWords(mood: number, boss: string): string {
  const share = mood / LEADER_RULES.moodLimit;
  if (share >= 0.6) return `The members would walk through walls for ${boss}.`;
  if (share >= 0.2) return `The members are happy with ${boss}.`;
  if (share > -0.2) return `The members have no strong feelings about ${boss}.`;
  if (share > -0.6) return `The members are muttering about ${boss}.`;
  return `!! The members are sick of ${boss}.`;
}

function listed(names: readonly string[]): string {
  if (names.length <= NAMES_SHOWN) return names.join(', ');
  return `${names.slice(0, NAMES_SHOWN).join(', ')} and ${names.length - NAMES_SHOWN} more`;
}

function gangLines(world: WorldState, gang: GangState): string[] {
  const boss = gang.leaderId && gang.memberIds.includes(gang.leaderId) ? gang.leaderId : null;
  const orders = ordersOf(gang);
  const turf = Object.keys(gang.rackets).filter((id) => world.markets[id]).sort();
  const refusing = turf.filter((id) => gang.rackets[id].strikes > 0).length;
  const others = gang.memberIds.filter((id) => id !== boss).map((id) => nameOf(world, id)).sort();
  const lines = [
    boss === null ? 'Boss: nobody yet' : `Boss: ${nameOf(world, boss)}${boss === PLAYER_ID ? '' : ` (feels ${loveScale(scoreBetween(world.relationships ?? {}, PLAYER_ID, boss))}/10 about you)`}`,
    `The gang ${SQUEEZE_WORDS[orders.squeeze]}, and ${REFUSAL_WORDS[orders.refusals]}.`,
    ...(boss === null ? [] : [`${boss === PLAYER_ID ? 'You' : 'The boss'} ${boss === PLAYER_ID ? YOU_SKIM_WORDS[orders.skim] : SKIM_WORDS[orders.skim]}. ${moodWords(gang.leaderMood ?? 0, boss === PLAYER_ID ? 'you' : 'the boss')}`]),
    `Members: ${gang.memberIds.length}${others.length > 0 ? ` (${listed(others)}${boss ? ', and the boss' : ''})` : ''}`,
    `Money: ${coins(gang.bank)} in the kitty, and lately about ${coins(Math.round(gang.recentShare ?? 0))} a day for each member`,
  ];
  if (turf.length === 0) return [...lines, 'Turf: none. Nobody is paying them.'];
  const shops = turf.map((id) => {
    const { ownerId, kind } = world.markets[id];
    const what = oneOf(BUSINESS_NAMES[kind ?? 'shop']);
    return ownerId === PLAYER_ID ? `yours (${what})` : `${nameOf(world, ownerId)} (${what})`;
  });
  lines.push(`Turf: takes ${Math.max(1, Math.round(cutOf(gang)))}% of what ${turf.length} ${turf.length === 1 ? 'business earns' : 'businesses earn'}: ${listed(shops)}`);
  if (refusing > 0) lines.push(`${refusing} of them refused to pay last time.`);
  return lines;
}

/** Every gang: the player's own first, then the ones in `townHere`, then the biggest. */
export function gangPage(world: WorldState, townHere: string | null): StatsPanel {
  const gangs = Object.values(world.gangs);
  const mine = gangs.find((g) => g.memberIds.includes(PLAYER_ID)) ?? null;
  const rank = (g: GangState) => (g === mine ? 0 : townHere !== null && gangTown(world, g) === townHere ? 1 : 2);
  const sorted = [...gangs].sort((a, b) => rank(a) - rank(b) || b.memberIds.length - a.memberIds.length || a.name.localeCompare(b.name));
  const members = gangs.reduce((n, g) => n + g.memberIds.length, 0);
  const you = mine === null ? "You aren't in a gang." : mine.leaderId === PLAYER_ID ? `You are the boss of ${mine.name}. Press O to give orders.` : `You run with ${mine.name}.`;
  return {
    summary: [`${gangs.length} ${gangs.length === 1 ? 'gang' : 'gangs'} in the county, with ${members} ${members === 1 ? 'member' : 'members'}. ${you}`],
    sections: sorted.map((g) => {
      const town = gangTown(world, g);
      return { title: `${capital(g.name)}${town ? ` of ${TOWNS[town]?.name ?? town}` : ''}${g === mine ? ' (your gang)' : ''}`, lines: gangLines(world, g) };
    }),
  };
}

// --- the boss's orders ---

export type OrdersChoice = { kind: 'menu' } | { kind: 'ask'; order: keyof GangOrders } | { kind: 'give'; change: Partial<GangOrders> };

const OPTIONS = { squeeze: SQUEEZE_ORDERS, refusals: REFUSAL_ORDERS, skim: SKIM_ORDERS } as const;
const isOrder = (order: string | undefined): order is keyof GangOrders => order !== undefined && order in OPTIONS;

export function readOrdersChoice(id: string): OrdersChoice | null {
  const [head, order, value] = id.split(':');
  if (head !== 'orders') return null;
  if (order === 'menu') return { kind: 'menu' };
  if (!isOrder(order)) return null;
  if (value === undefined) return { kind: 'ask', order };
  return (OPTIONS[order] as readonly string[]).includes(value) ? { kind: 'give', change: { [order]: value } } : null;
}

const LABELS: { [K in keyof GangOrders]: Record<GangOrders[K], string> } = {
  squeeze: { light: 'Go easy on them', usual: 'The usual', heavy: 'Wring them dry' },
  refusals: { patient: 'Give them a chance', usual: 'The usual', brutal: 'Make an example of them' },
  skim: { fair: 'Nothing. We split it evenly', taste: `${BOSS_RULES.skimPercent.taste}% for me`, greedy: `${BOSS_RULES.skimPercent.greedy}% for me. Being boss is hard` },
};
const QUESTIONS: Record<keyof GangOrders, string> = {
  squeeze: 'How hard do we squeeze the shops? Squeeze harder and the members earn more, but more owners refuse. The cut moves a little each day.',
  refusals: "What happens to an owner who won't pay? Punishing them scares them into paying, but a wrecked shop earns us nothing.",
  skim: 'How much do you take before the members share the rest? The less they get, the more of them quit for honest work.',
};
const TITLES: Record<keyof GangOrders, string> = { squeeze: 'Squeezing the shops', refusals: 'Owners who refuse', skim: 'My cut off the top' };
export const ORDER_KEYS = ['squeeze', 'refusals', 'skim'] as const;

/** The boss's orders as they stand, to change one. Null if the player isn't a boss. */
export function ordersMenu(world: WorldState, choice: { kind: 'menu' } | { kind: 'ask'; order: keyof GangOrders }, note?: string): { line: string; choices: ChoiceOption[] } | null {
  const gang = gangLedByPlayer(world.gangs);
  if (!gang) return null;
  const orders = ordersOf(gang);
  const now = (order: keyof GangOrders) => (LABELS[order] as Record<string, string>)[orders[order]];
  if (choice.kind === 'menu') {
    return {
      line: `${note ? `${note} ` : ''}What are ${gang.name}'s orders, boss?`,
      choices: [...ORDER_KEYS.map((order) => ({ id: `orders:${order}`, label: `${TITLES[order]}: ${now(order)}` })), { id: 'orders:done', label: 'Carry on' }],
    };
  }
  const { order } = choice;
  return {
    line: QUESTIONS[order],
    choices: [...OPTIONS[order].map((value) => ({ id: `orders:${order}:${value}`, label: `${(LABELS[order] as Record<string, string>)[value]}${orders[order] === value ? ' (now)' : ''}` })), { id: 'orders:menu', label: 'Back' }],
  };
}
