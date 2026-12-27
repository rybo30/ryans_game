/**
 * Cleaning up the player's name, from the businesses panel (I): the media
 * companies in the county, with their prices, and what happened. The
 * action is in simulation/playerMedia.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { JUSTICE_RULES } from '../simulation/justiceSimulation';
import { cleanedBy } from '../simulation/mediaSimulation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { mediaCompaniesNear, type CleanOutcome } from '../simulation/playerMedia';
import { townNameOf } from '../simulation/portfolio';
import type { WorldState } from '../simulation/world';

/** What a choice in the media menu means. */
export type MediaChoice = { kind: 'clean'; marketId: string } | { kind: 'done' };

const PREFIX = 'media|';

/** The choice a menu option stands for, or null if it isn't one of these. */
export function readMediaChoice(id: string): MediaChoice | null {
  if (!id.startsWith(PREFIX)) return null;
  const rest = id.slice(PREFIX.length);
  if (rest === 'done') return { kind: 'done' };
  return rest ? { kind: 'clean', marketId: rest } : null;
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** Who runs a media company, e.g. "Vera's media company in Crestview". */
function companyName(world: WorldState, marketId: string): string {
  const m = world.markets[marketId];
  const owner = m.ownerId === PLAYER_ID ? 'Your' : `${knownAs(world.people[m.ownerId])}'s`;
  return `${owner} media company in ${townNameOf(world, marketId)}`;
}

/** The media companies the player can go to from this town, or null if the county has none. */
export function mediaMenu(world: WorldState, townId: string): { line: string; choices: ChoiceOption[] } | null {
  const ids = mediaCompaniesNear(world, townId);
  if (ids.length === 0) return null;
  const notoriety = world.people[PLAYER_ID].notoriety;
  const standing =
    notoriety === 0
      ? 'Your name is spotless. For now.'
      : `Your notoriety is ${notoriety}${notoriety >= JUSTICE_RULES.unhireableFrom ? ', and nobody will hire you' : ''}.`;
  return {
    line: `${standing} A campaign takes ${cleanedBy(world.people[PLAYER_ID])} off.${world.people[PLAYER_ID].hits ? ' (It’d be more, but people do remember an assassin.)' : ''} Who should polish it?`,
    choices: [
      ...ids.map((id) => ({
        id: `${PREFIX}${id}`,
        label: `${companyName(world, id)}: ${coins(world.markets[id].price)}${world.markets[id].wrecked ? ' (wrecked)' : ''}`,
      })),
      { id: `${PREFIX}done`, label: 'Never mind' },
    ],
  };
}

/** What happened, as a short notice. */
export function mediaReply(world: WorldState, marketId: string, outcome: CleanOutcome): string {
  if (outcome.done) {
    return `${coins(outcome.price)} later, you're "a misunderstood local entrepreneur". Notoriety ${outcome.before} to ${outcome.after}.`;
  }
  switch (outcome.reason) {
    case 'clean-already':
      return 'Your name is already spotless. Suspiciously so.';
    case 'gone':
      return "That media company isn't there any more.";
    case 'wrecked':
      return "It's been wrecked. Even spin doctors need a roof.";
    case 'cannot-afford':
      return `"Reputations aren't cheap, friend. Come back with ${coins(world.markets[marketId].price)}."`;
  }
}
