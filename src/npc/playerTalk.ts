/**
 * What the player can do when talking to someone, beyond chatting: ask a
 * business owner for work, or tell their boss they're leaving. This file
 * offers the choices and words the replies; the actions themselves are in
 * simulation/playerActions.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { businessWord } from '../simulation/farmSimulation';
import { PLAYER_ID } from '../simulation/people';
import { businessesOwnedBy, type JobAnswer, type JobRefusal } from '../simulation/playerActions';
import type { WorldState } from '../simulation/world';

/** Choice ids: asking for work at a business, leaving one, and saying never mind. */
const ASK = 'ask-job:';
const LEAVE = 'leave-job:';
export const NEVER_MIND = 'never-mind';

export type PlayerTalkChoice = { kind: 'ask-job'; marketId: string } | { kind: 'leave-job'; marketId: string } | { kind: 'never-mind' };

/** What a choice id from playerTalkChoices means, or null if it isn't one of them. */
export function readPlayerTalkChoice(id: string): PlayerTalkChoice | null {
  if (id === NEVER_MIND) return { kind: 'never-mind' };
  if (id.startsWith(ASK)) return { kind: 'ask-job', marketId: id.slice(ASK.length) };
  if (id.startsWith(LEAVE)) return { kind: 'leave-job', marketId: id.slice(LEAVE.length) };
  return null;
}

/**
 * What the player can do with someone they're talking to: for each
 * business they own, ask for work there, or leave it if the player already
 * works there. Empty if they own nothing, or if the player isn't free to
 * take a job (only someone out of work or in a job can).
 */
export function playerTalkChoices(world: WorldState, personId: string): ChoiceOption[] {
  const player = world.people[PLAYER_ID];
  if (!player || (player.role !== 'unemployed' && player.role !== 'worker')) return [];
  const businesses = businessesOwnedBy(world, personId);
  if (businesses.length === 0) return [];
  const several = businesses.length > 1;
  const choices = businesses.map((m): ChoiceOption => {
    const place = businessWord(m.id);
    const worksHere = m.workers.some((w) => w.personId === PLAYER_ID);
    if (worksHere) return { id: `${LEAVE}${m.id}`, label: several ? `Quit the ${place}` : 'Quit my job' };
    return { id: `${ASK}${m.id}`, label: several ? `Ask for work at the ${place}` : 'Ask for work' };
  });
  return [...choices, { id: NEVER_MIND, label: 'Never mind' }];
}

/** The work someone does at a kind of business, e.g. "on the farm". */
const WORK_AT: Record<ReturnType<typeof businessWord>, string> = {
  farm: 'in the fields',
  warehouse: 'on the trucks',
  depot: 'at the depot',
  bank: 'behind the counter',
  'luxury store': 'behind the counter',
  mine: 'down the mine',
  factory: 'at the bench',
  builder: 'on the building gang',
  shop: 'in the shop',
};

const REFUSALS: Record<JobRefusal, string> = {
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
  if (!answer.hired) return [REFUSALS[answer.reason]];
  const coins = `${answer.wage} ${answer.wage === 1 ? 'coin' : 'coins'}`;
  return [`All right. You can start ${WORK_AT[businessWord(marketId)]} today. ${coins} a day, paid at closing.`, "Don't make me regret it."];
}

/** What the owner says when the player quits. */
export function leaveReplyLines(): string[] {
  return ["Suit yourself. There's plenty who'd take your place."];
}
