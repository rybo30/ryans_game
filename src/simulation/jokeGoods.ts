/**
 * Cherry-Leaves and Zoom-Dust (the last step of gang politics; the names and prices are the user's, 2026-12-24).
 *
 * Two silly made-up products. Gangs make them out of nothing, and sell them every evening where they have turf:
 * Cherry-Leaves to people with little ambition, Zoom-Dust to people with a lot of nerve. Somebody who'd like both sticks to
 * the one that suits them more. It's 1 coin a day, more for people with savings, and never over `mostADay`. Nobody buys with
 * money they don't have: they keep enough in their pocket to eat. All it does to anyone is what they say about it.
 *
 * The money goes into the gang's kitty, and is shared out with the rest. Gangs working the same town split the customers.
 */

import { JOKE_GOODS_RULES } from '../config/economy';
import type { GangState } from './gangSimulation';
import { isJailed } from './justiceSimulation';
import { isPlayer, townOfBuilding, type PersonState } from './people';
export { JOKE_GOODS_RULES };

export type JokeGood = 'cherry-leaves' | 'zoom-dust';
export const JOKE_GOODS: Readonly<Record<JokeGood, string>> = { 'cherry-leaves': 'Cherry-Leaves', 'zoom-dust': 'Zoom-Dust' };
export type GoodsSold = Record<JokeGood, number>;

/** What someone would buy, if anything: the one that suits them more. */
export function favouriteOf(person: PersonState): JokeGood | null {
  const { ambition, nerve } = person.traits;
  const lazy = JOKE_GOODS_RULES.ambitionBelow - ambition;
  const bold = nerve - JOKE_GOODS_RULES.nerveAbove;
  if (lazy <= 0 && bold <= 0) return null;
  return lazy >= bold ? 'cherry-leaves' : 'zoom-dust';
}

/** What someone with this much in their pocket, and this much in all, spends a day: 0 if they'd go hungry for it. */
export function spendOn(pocket: number, savings: number): number {
  const spare = pocket - JOKE_GOODS_RULES.keepForFood;
  const wants = Math.min(JOKE_GOODS_RULES.mostADay, 1 + Math.floor(Math.max(0, savings) / JOKE_GOODS_RULES.savingsPerExtraCoin));
  return Math.max(0, Math.min(wants, spare));
}

/** Whether a gang works a town: it's based there, or has taken turf there. */
export function worksIn(gang: GangState, townId: string, people: Readonly<Record<string, PersonState>>, markets: Readonly<Record<string, { buildingId: string }>>): boolean {
  const base = gang.homeId ? townOfBuilding(gang.homeId) : people[gang.memberIds[0]]?.townId;
  return base === townId || Object.keys(gang.rackets).some((m) => markets[m] && townOfBuilding(markets[m].buildingId) === townId);
}

/** Whether someone is a customer: not the player, a gang member (they know what's in it) or anyone locked up. */
export const buysGoods = (id: string, person: PersonState): boolean => !isPlayer(id) && person.role !== 'gang-member' && !isJailed(person) && favouriteOf(person) !== null;

/** An evening's sales. */
export function sellJokeGoods(
  people: Readonly<Record<string, PersonState>>,
  gangs: Readonly<Record<string, GangState>>,
  gangsIn: (townId: string) => string[],
  savingsOf: (id: string) => number,
): { people: Record<string, PersonState>; gangs: Record<string, GangState> } {
  const paid: Record<string, PersonState> = {};
  const sold: Record<string, GoodsSold> = {};
  // Only a gang with somebody at large can sell.
  const sellers = new Map<string, string[]>();
  const sellersIn = (townId: string) => {
    let here = sellers.get(townId);
    if (!here) sellers.set(townId, (here = gangsIn(townId).filter((g) => gangs[g].memberIds.some((m) => people[m] && !isJailed(people[m])))));
    return here;
  };
  const served: Record<string, number> = {};
  for (const id of Object.keys(people).sort()) {
    const person = people[id];
    if (!buysGoods(id, person)) continue;
    const here = sellersIn(person.townId);
    if (here.length === 0) continue;
    const coins = spendOn(person.bank, savingsOf(id));
    if (coins === 0) continue;
    const turn = (served[person.townId] = (served[person.townId] ?? -1) + 1);
    const gangId = here[turn % here.length];
    paid[id] = { ...person, bank: person.bank - coins };
    const today = (sold[gangId] ??= { 'cherry-leaves': 0, 'zoom-dust': 0 });
    today[favouriteOf(person)!] += coins;
  }
  return {
    people: paid,
    gangs: Object.fromEntries(
      Object.entries(gangs).map(([id, { goodsSold: _yesterday, ...gang }]) => {
        const today = sold[id];
        return [id, today ? { ...gang, bank: gang.bank + today['cherry-leaves'] + today['zoom-dust'], goodsSold: today } : gang];
      }),
    ),
  };
}

const LINES: Readonly<Record<JokeGood, readonly string[]>> = {
  'cherry-leaves': [
    "I had big plans today. Then I had Cherry-Leaves. Now I have a favourite cloud.",
    "Cherry-Leaves! One coin, and suddenly the ceiling is very interesting.",
    "I was going to start a business. The Cherry-Leaves and I talked it over, and we decided on a sit-down.",
    "Do you ever think about how soft grass is? I've been here since Tuesday.",
  ],
  'zoom-dust': [
    "ZOOM-DUST! I've alphabetised my socks! I only own two!",
    "I ran here! From where? NO IDEA! One coin!",
    "I've had one pinch of Zoom-Dust and eleven business ideas, and ten of them are the same one!",
    "Can you hear colours? No? You should walk faster!",
  ],
};

/** What a customer says about it, or null for anyone who isn't one. It changes with the day. */
export function goodsLine(id: string, person: PersonState, gangs: Readonly<Record<string, GangState>>, people: Readonly<Record<string, PersonState>>, markets: Readonly<Record<string, { buildingId: string }>>, day: number): string | null {
  if (!buysGoods(id, person) || person.bank < JOKE_GOODS_RULES.keepForFood) return null;
  if (!Object.values(gangs).some((g) => worksIn(g, person.townId, people, markets))) return null;
  const lines = LINES[favouriteOf(person)!];
  const seed = [...id].reduce((n, c) => n + c.charCodeAt(0), day);
  return lines[seed % lines.length];
}
