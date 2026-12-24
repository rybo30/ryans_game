/**
 * Gang wars on the gang page (K, then O): what's happening, and what the player can do about it as a boss, a member, or
 * the owner of a business in the way. The rules are in simulation/gangWars.ts and playerWar.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { savingsOf } from '../simulation/bankSimulation';
import { prizeOf, principal, sideOf, WAR_RULES, warChance, nightChance, gangStrength, warsOf, wouldJoin, type GangWar, type WarSide } from '../simulation/gangWars';
import { PLAYER_ID } from '../simulation/people';
import { allyShare, askable, buyOffPrice, enemySide, foughtToday, joinable, playersOdds, playersTargets, playersWar, sparePrice, threatenedBy, warFoes } from '../simulation/playerWar';
import type { GangState } from '../simulation/gangSimulation';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';

export type WarChoice =
  | { act: 'menu' | 'targets' | 'help' | 'join' | 'buy-off' }
  | { act: 'attack' | 'ask' | 'pay' | 'fight'; id: string }
  | { act: 'join-side'; side: WarSide; id: string };

type Menu = { line: string; choices: ChoiceOption[] };
const SHOWN = 7;
const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const townName = (id: string) => TOWNS[id]?.name ?? id;
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const percent = (chance: number) => `${Math.round(chance * 100)}%`;
const BACK: ChoiceOption = { id: 'orders:war', label: 'Back' };

/** Reads what follows "orders:war" in a choice's id. */
export function readWarChoice(parts: readonly string[]): WarChoice | null {
  const [act, ...rest] = parts;
  const id = rest.join(':');
  if (act === undefined) return { act: 'menu' };
  if (act === 'targets' || act === 'help' || act === 'join' || act === 'buy-off') return { act };
  if (act === 'attack' || act === 'ask' || act === 'pay' || act === 'fight') return { act, id };
  if (act === 'join-side' && (rest[0] === 'attack' || rest[0] === 'defend')) return { act, side: rest[0], id: rest.slice(1).join(':') };
  return null;
}

const named = (gangs: readonly GangState[]) => gangs.map((g) => g.name).join(' and ');

/** One line on each war, for the gang page. */
export function warLines(world: WorldState): string[] {
  return warsOf(world).map((war) => {
    const sides = `${capital(named(sideOf(world, war, 'attack')))} against ${named(sideOf(world, war, 'defend'))}, in ${townName(war.townId)}`;
    const { attack, defend } = war.score;
    return world.day < war.startsDay ? `${sides}: the fighting starts on day ${war.startsDay}.` : `${sides}: ${attack} ${attack === 1 ? 'night' : 'nights'} to ${defend}. First to ${WAR_RULES.nightsToWin} wins.`;
  });
}

/** Whether the war menu has anything in it for the player. */
export function warConcerns(world: WorldState): boolean {
  return playersWar(world) !== null || threatenedBy(world).length > 0 || playersTargets(world).length > 0 || joinable(world).length > 0;
}

const fightChoice = (world: WorldState, war: GangWar, label: string): ChoiceOption[] => (foughtToday(world, war) ? [] : [{ id: `orders:war:fight:${war.id}`, label }]);

/** The war menu: the player's gang's war if it's in one, then the ones that threaten what they own. */
export function warMenu(world: WorldState, note?: string): Menu {
  const lines: string[] = note ? [note] : [];
  const choices: ChoiceOption[] = [];
  const mine = playersWar(world);
  if (mine) {
    const { war, side, isBoss } = mine;
    const enemy = named(sideOf(world, war, side === 'attack' ? 'defend' : 'attack'));
    const when = world.day < war.startsDay ? `starts on day ${war.startsDay}` : `stands at ${war.score[side]} to ${war.score[side === 'attack' ? 'defend' : 'attack']}`;
    lines.push(`Your war with ${enemy} in ${townName(war.townId)} ${when}. Your side's chances: about ${percent(playersOdds(world) ?? 0)}.`);
    if (world.day >= war.startsDay) choices.push(...fightChoice(world, war, 'Fight for your side tonight'));
    if (isBoss && askable(world).length > 0) choices.push({ id: 'orders:war:help', label: 'Ask another gang for help' });
    const price = buyOffPrice(world);
    if (price !== null) choices.push(savingsOf(world, PLAYER_ID) >= price ? { id: 'orders:war:buy-off', label: `Pay them ${coins(price)} to call it off` } : { id: 'orders:war', label: `(Calling it off costs ${coins(price)})` });
  }
  for (const { war, marketIds } of threatenedBy(world)) {
    if (mine?.war.id === war.id) continue;
    const price = sparePrice(world, marketIds);
    const what = marketIds.length === 1 ? 'your business' : `your ${marketIds.length} businesses`;
    lines.push(`The war in ${townName(war.townId)} could wreck ${what} there from day ${war.startsDay}. You can pay, fight, or sell up (B, then S).`);
    if (world.gangs[war.attackerId] && savingsOf(world, PLAYER_ID) >= price) choices.push({ id: `orders:war:pay:${war.id}`, label: `Pay ${coins(price)} to be left alone in ${townName(war.townId)}` });
    choices.push(...fightChoice(world, war, `Fight them off in ${townName(war.townId)}`));
  }
  if (playersTargets(world).length > 0) choices.push({ id: 'orders:war:targets', label: 'Start a war' });
  if (joinable(world).length > 0) choices.push({ id: 'orders:war:join', label: "Join somebody else's war" });
  if (lines.length === 0) lines.push(choices.length > 0 ? 'Wars are expensive, and somebody has to win. What do you have in mind?' : 'All quiet. Nobody is at war with you, or near anything you own.');
  return { line: lines.join(' '), choices: [...choices, { id: 'orders:done', label: 'Carry on' }] };
}

/** The gangs a boss could attack, with the odds and what's in it. */
export function targetsMenu(world: WorldState): Menu {
  const gang = Object.values(world.gangs).find((g) => g.leaderId === PLAYER_ID)!;
  const mine = gangStrength(world, gang);
  return {
    line: `Who do you want gone? The fighting starts ${WAR_RULES.warningDays} days after you declare it, in their town. Win, and you get their turf, their people and their money. Lose, and you're robbed and thrown out, and your crew works for them.`,
    choices: [
      ...playersTargets(world).slice(0, SHOWN).map((g) => ({ id: `orders:war:attack:${g.id}`, label: `${capital(g.name)} (${percent(warChance(nightChance(mine, gangStrength(world, g))))} to win, turf worth ${prizeOf(g)})` })),
      BACK,
    ],
  };
}

/** The gangs a boss could ask for help, and whether they'd listen. */
export function helpMenu(world: WorldState): Menu {
  const mine = playersWar(world)!;
  const share = allyShare(mine.war, mine.side);
  return {
    line: `Who do you ask? They'd want ${share}% of the turf if you win.`,
    choices: [
      ...askable(world).slice(0, SHOWN).map((g) => ({ id: `orders:war:ask:${g.id}`, label: `${capital(g.name)} (${wouldJoin(world, mine.war, mine.side, g, share) ? 'interested' : "won't want to"})` })),
      BACK,
    ],
  };
}

/** The wars a boss could join, on either side. */
export function joinMenu(world: WorldState): Menu {
  return {
    line: "Whose side are you on? You'd get a share of the turf if they win. If they lose, you just go home.",
    choices: [
      ...joinable(world)
        .flatMap((war) =>
          (['attack', 'defend'] as const)
            .filter((side) => war.allies[side].length < WAR_RULES.mostAllies && world.gangs[principal(war, side)])
            .map((side) => ({ id: `orders:war:join-side:${side}:${war.id}`, label: `With ${world.gangs[principal(war, side)].name} in ${townName(war.townId)} (${allyShare(war, side)}% of the turf)` })),
        )
        .slice(0, SHOWN),
      BACK,
    ],
  };
}

/** Why the player can't fight in a war right now, or null if they can. */
export function cantFight(world: WorldState, war: GangWar, townHere: string | null, hasCreature: boolean): string | null {
  if (townHere !== war.townId) return `The fighting is in ${townName(war.townId)}. Go there first.`;
  if (foughtToday(world, war)) return "You've fought today. Get some sleep.";
  if (!hasCreature && warFoes(world, war).length > 0) return 'None of your creatures can stand. Heal up first.';
  return null;
}

/** What the player hears after a fight. */
export function warFightNews(world: WorldState, war: GangWar, won: boolean, inIt: boolean): string {
  const them = named(sideOf(world, war, enemySide(world, war)));
  if (inIt) return won ? `You sent ${them} limping home. Your side has a better chance tonight.` : `${capital(them)} saw you off. Your side is on its own tonight.`;
  return won ? `You saw ${them} off. Your businesses in ${townName(war.townId)} will be left alone.` : `${capital(them)} laughed you off the street. Your businesses are still in the way. You can try again tomorrow.`;
}
