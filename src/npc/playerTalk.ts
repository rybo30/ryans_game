/**
 * What the player can do with someone they walk up to: talk, ask a
 * business owner for work (or quit), threaten them, or mob up with them.
 * This file offers the choices and words the replies; the actions
 * themselves are in simulation/playerActions.ts. No Phaser code.
 *
 * The menus: walking up to anyone gives Talk / (Ask for work or Quit my
 * job, with a business owner) / Threaten / Mob up / Never mind. Threatening
 * a business owner asks what for: Demand a job / Extort for cash; anyone
 * else is simply robbed.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { businessWord } from '../simulation/farmSimulation';
import { PLAYER_ID } from '../simulation/people';
import {
  businessesOwnedBy,
  type DemandRefusal,
  type JobAnswer,
  type JobRefusal,
  type MobUpAnswer,
  type ThreatOutcome,
  type ThreatRefusal,
} from '../simulation/playerActions';
import type { WorldState } from '../simulation/world';

export const NEVER_MIND = 'never-mind';

export type PlayerTalkChoice =
  | { kind: 'talk' }
  | { kind: 'threaten' }
  | { kind: 'mob-up' }
  | { kind: 'never-mind' }
  | { kind: 'ask-job'; marketId: string }
  | { kind: 'leave-job'; marketId: string }
  | { kind: 'demand-job'; marketId: string }
  | { kind: 'extort'; marketId: string };

const SIMPLE = ['talk', 'threaten', 'mob-up', NEVER_MIND] as const;
const WITH_BUSINESS = ['ask-job', 'leave-job', 'demand-job', 'extort'] as const;

/** What a choice id from these menus means, or null if it isn't one of them (say, a starter creature). */
export function readPlayerTalkChoice(id: string): PlayerTalkChoice | null {
  if ((SIMPLE as readonly string[]).includes(id)) return { kind: id as (typeof SIMPLE)[number] };
  for (const kind of WITH_BUSINESS) if (id.startsWith(`${kind}:`)) return { kind, marketId: id.slice(kind.length + 1) };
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
  return [{ id: 'talk', label: 'Talk' }, ...jobs, { id: 'threaten', label: 'Threaten' }, { id: 'mob-up', label: 'Mob up' }, NEVER_MIND_CHOICE];
}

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
  return [...demands, ...extortions, NEVER_MIND_CHOICE];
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
  warehouse: 'on the trucks',
  depot: 'at the depot',
  bank: 'behind the counter',
  'luxury store': 'behind the counter',
  mine: 'down the mine',
  factory: 'at the bench',
  builder: 'on the building gang',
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
