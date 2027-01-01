/**
 * The gang page (K): every gang's boss, members, money, turf, mood and next vote; and, for a player in one, what they can
 * do about it (O): give orders as boss, stand, lean on members for votes, or stage a coup. The rules are in
 * simulation/gangBoss.ts and gangElections.ts. No Phaser code.
 */

import { goodsHeld } from '../simulation/playerStore';
import type { ChoiceOption } from '../dialogue/Conversation';
import { BOSS_RULES, gangLedByPlayer, ordersOf, REFUSAL_ORDERS, SKIM_ORDERS, SQUEEZE_ORDERS, type GangOrders } from '../simulation/gangBoss';
import { nextGangVote } from '../simulation/gangElections';
import { bossToTopple, coupFoes, coupTown, leanable, playersCoup } from '../simulation/playerGang';
import { gangOf } from '../simulation/playerActions';
import { protectionPercent, SMUGGLING_RULES } from '../simulation/smugglerProtection';
import { LEADER_RULES } from '../simulation/gangLeaders';
import { cutOf, type GangState } from '../simulation/gangSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { BUSINESS_NAMES } from '../simulation/presidentTaxes';
import { readWarChoice, warConcerns, warLines, warMenu, type WarChoice } from './warMenu';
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
  if (gang.memberIds.length > 1) lines.push(`Next vote for boss: ${voteWhen(world, gang)}${gang.campaign?.stands ? '. Your name is down' : ''}`);
  const clients = Object.keys(gang.clients ?? {}).filter((id) => world.people[id]).map((id) => nameOf(world, id)).sort();
  if (clients.length > 0) lines.push(`Smugglers: protects ${listed(clients)}, for ${protectionPercent(gang)}% of what they sell`);
  if (gang.goodsSold) lines.push(`Sold last night: ${coins(gang.goodsSold['cherry-leaves'])} of Cherry-Leaves and ${coins(gang.goodsSold['zoom-dust'])} of Zoom-Dust`);
  const stash = goodsHeld({ goods: gang.stash });
  if (stash.length > 0) lines.push(`Stash: ${stash.map((g) => `${g.count} ${g.name}`).join(', ')}`);
  const trade = Object.entries(gang.trade ?? {}).sort((a, b) => b[1] - a[1]);
  if (trade.length > 0) lines.push(`Sells about ${coins(Math.round(trade.reduce((n, [, c]) => n + c, 0)))} of it a day, most in ${TOWNS[trade[0][0]]?.name ?? trade[0][0]}`);
  if (turf.length === 0) return [...lines, 'Turf: no businesses pay them.'];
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
  const you = mine === null ? `You aren't in a gang.${warConcerns(world) ? ' But a war threatens what you own. Press O.' : ''}` : mine.leaderId === PLAYER_ID ? `You are the boss of ${mine.name}. Press O to give orders.` : `You run with ${mine.name}. Press O for gang politics.`;
  return {
    summary: [`${gangs.length} ${gangs.length === 1 ? 'gang' : 'gangs'} in the county, with ${members} ${members === 1 ? 'member' : 'members'}. ${you}`],
    sections: [...(warLines(world).length > 0 ? [{ title: 'Gang wars', lines: warLines(world) }] : []), ...sorted.map((g) => {
      const town = gangTown(world, g);
      return { title: `${capital(g.name)}${town ? ` of ${TOWNS[town]?.name ?? town}` : ''}${g === mine ? ' (your gang)' : ''}`, lines: gangLines(world, g) };
    })],
  };
}

// --- the boss's orders ---

export type OrdersChoice =
  | { kind: 'war'; choice: WarChoice }
  | { kind: 'stand'; stands: boolean }
  | { kind: 'lean-menu' }
  | { kind: 'lean'; memberId: string }
  | { kind: 'coup-ask' }
  | { kind: 'coup' }
  | { kind: 'menu' } | { kind: 'ask'; order: keyof GangOrders } | { kind: 'give'; change: Partial<GangOrders> };

const OPTIONS = { squeeze: SQUEEZE_ORDERS, refusals: REFUSAL_ORDERS, skim: SKIM_ORDERS } as const;
const isOrder = (order: string | undefined): order is keyof GangOrders => order !== undefined && order in OPTIONS;

export function readOrdersChoice(id: string): OrdersChoice | null {
  const [head, order, value] = id.split(':');
  if (head !== 'orders') return null;
  if (order === 'menu') return { kind: 'menu' };
  if (order === 'war') {
    const choice = readWarChoice(id.split(':').slice(2));
    return choice && { kind: 'war', choice };
  }
  if (order === 'stand') return { kind: 'stand', stands: value === 'yes' };
  if (order === 'lean') return value === undefined ? { kind: 'lean-menu' } : { kind: 'lean', memberId: id.slice('orders:lean:'.length) };
  if (order === 'coup') return { kind: value === 'go' ? 'coup' : 'coup-ask' };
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
  squeeze: `How hard do we squeeze the shops? Squeeze harder and the members earn more, but more owners refuse. Smugglers pay ${SMUGGLING_RULES.feePercent.light}, ${SMUGGLING_RULES.feePercent.usual} or ${SMUGGLING_RULES.feePercent.heavy}% for protection, if they think it's worth it.`,
  refusals: "What happens to an owner who won't pay? Punishing them scares them into paying, but a wrecked shop earns us nothing. The same goes for smugglers with no protection.",
  skim: 'How much do you take before the members share the rest? The less they get, the more of them quit for honest work.',
};
const TITLES: Record<keyof GangOrders, string> = { squeeze: 'Squeezing the shops', refusals: 'Owners who refuse', skim: 'My cut off the top' };
export const ORDER_KEYS = ['squeeze', 'refusals', 'skim'] as const;

/** When a gang votes next: tonight if it has no boss. */
const voteWhen = (world: WorldState, gang: GangState): string => {
  const day = gang.leaderId ? nextGangVote(gang.id, world.day) : world.day;
  return day === world.day ? 'tonight' : `day ${day}`;
};

type Menu = { line: string; choices: ChoiceOption[] };
const LEANS_SHOWN = 8;
const DONE = { id: 'orders:done', label: 'Carry on' };
const BACK = { id: 'orders:menu', label: 'Back' };
const nerveWords = (nerve: number) => (nerve < 1 / 3 ? 'looks nervous' : nerve > 2 / 3 ? 'looks fearless' : 'hard to read');

const leanEntry = (world: WorldState): ChoiceOption[] => (leanable(world).length > 0 ? [{ id: 'orders:lean', label: 'Lean on a member for their vote' }] : []);

const warEntry = (world: WorldState): ChoiceOption[] => (warConcerns(world) ? [{ id: 'orders:war', label: 'War' }] : []);

/** What the player can do in their gang: a boss's orders, or a member's politics. Null if they aren't in one. */
export function gangMenu(world: WorldState, note?: string): Menu | null {
  const gang = gangOf(world, PLAYER_ID);
  // (Someone in no gang can still own something in the way of a war.)
  if (!gang) return warConcerns(world) ? warMenu(world, note) : null;
  if (gang.leaderId === PLAYER_ID) return ordersMenu(world, { kind: 'menu' }, note);
  const stands = gang.campaign?.stands ?? false;
  const boss = bossToTopple(world);
  return {
    line: `${note ? `${note} ` : ''}${boss ? `${nameOf(world, boss.bossId)} runs ${gang.name}.` : `Nobody runs ${gang.name} yet.`} The next vote for boss is ${voteWhen(world, gang).replace(/^day/, 'on day')}.`,
    choices: [
      { id: `orders:stand:${stands ? 'no' : 'yes'}`, label: stands ? 'Take my name off the ballot' : 'Stand for boss' },
      ...leanEntry(world),
      ...(boss ? [{ id: 'orders:coup', label: 'Stage a coup' }] : []),
      ...warEntry(world),
      DONE,
    ],
  };
}

/** Who to lean on. */
export function leanMenu(world: WorldState): Menu {
  const members = leanable(world);
  return {
    line: "Who do you lean on? The nervous do as they're told. The fearless laugh, and vote for anyone but you. Nobody enjoys it.",
    choices: [
      ...members.slice(0, LEANS_SHOWN).map((id) => ({ id: `orders:lean:${id}`, label: `${nameOf(world, id)} (${nerveWords(world.people[id].traits.nerve)}, feels ${loveScale(scoreBetween(world.relationships ?? {}, PLAYER_ID, id))}/10 about you)` })),
      BACK,
    ],
  };
}

export const leanReply = (world: WorldState, memberId: string, gaveIn: boolean): string =>
  gaveIn ? `${nameOf(world, memberId)} swallows hard. "You've got my vote."` : `${nameOf(world, memberId)} laughs until it's uncomfortable. That's a no.`;

/** What a coup would look like, before the player commits. `townHere`: where they are. `canFight`: whether they've a creature on its feet. */
export function coupMenu(world: WorldState, townHere: string | null, canFight: boolean): Menu | null {
  const coup = bossToTopple(world);
  if (!coup) return null;
  const { gang, bossId } = coup;
  const boss = nameOf(world, bossId);
  const town = coupTown(world, gang);
  if (town !== null && town !== townHere) return { line: `You can't topple ${boss} from here. The gang is in ${TOWNS[town]?.name ?? town}.`, choices: [BACK] };
  const { backers, loyal } = playersCoup(world);
  const foes = coupFoes(world).length;
  if (foes > 0 && !canFight) return { line: `${boss} has creatures, and none of yours can stand. Heal up first.`, choices: [BACK] };
  const sides = backers.length + loyal.length === 0 ? "It's just the two of you." : `With you: ${backers.length > 0 ? listed(backers.map((id) => nameOf(world, id))) : 'nobody'}. With ${boss}: ${loyal.length > 0 ? listed(loyal.map((id) => nameOf(world, id))) : 'nobody'}.`;
  const pocket = Math.max(0, world.people[PLAYER_ID].bank);
  return {
    line: `${sides} You'd face ${foes === 0 ? 'no creatures at all' : `${foes} ${foes === 1 ? 'creature' : 'creatures'}`}. Lose, and they take the ${coins(pocket)} on you and throw you out.`,
    choices: [{ id: 'orders:coup:go', label: `Take ${boss}'s chair` }, { id: 'orders:menu', label: 'Not today' }],
  };
}

/** The boss's orders as they stand, to change one. Null if the player isn't a boss. */
export function ordersMenu(world: WorldState, choice: { kind: 'menu' } | { kind: 'ask'; order: keyof GangOrders }, note?: string): { line: string; choices: ChoiceOption[] } | null {
  const gang = gangLedByPlayer(world.gangs);
  if (!gang) return null;
  const orders = ordersOf(gang);
  const now = (order: keyof GangOrders) => (LABELS[order] as Record<string, string>)[orders[order]];
  if (choice.kind === 'menu') {
    return {
      line: `${note ? `${note} ` : ''}What are ${gang.name}'s orders, boss?`,
      choices: [...ORDER_KEYS.map((order) => ({ id: `orders:${order}`, label: `${TITLES[order]}: ${now(order)}` })), ...leanEntry(world), ...warEntry(world), DONE],
    };
  }
  const { order } = choice;
  return {
    line: QUESTIONS[order],
    choices: [...OPTIONS[order].map((value) => ({ id: `orders:${order}:${value}`, label: `${(LABELS[order] as Record<string, string>)[value]}${orders[order] === value ? ' (now)' : ''}` })), { id: 'orders:menu', label: 'Back' }],
  };
}
