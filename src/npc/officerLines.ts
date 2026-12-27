/**
 * What an officer says on catching the player in the act
 * (simulation/playerPolice.ts), and what they can see. No Phaser code here.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { bribeFor, canBribe, fineOn, lootOf, type Caught } from '../simulation/playerPolice';
import { pickOne } from '../simulation/townStories';
import { WITNESS_RULES } from '../simulation/witness';
import type { WorldState } from '../simulation/world';
import { SOLID_TILES, type TileId } from '../world/tiles';

const coinsText = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

interface Cell {
  x: number;
  y: number;
}

/** Whether someone standing here could see that tile: near enough, with nothing solid in between. */
export function inSight(grid: readonly (readonly TileId[])[], from: Cell, to: Cell, tiles: number = WITNESS_RULES.sightTiles): boolean {
  if (Math.hypot(to.x - from.x, to.y - from.y) > tiles) return false;
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let i = 1; i < steps; i++) {
    const tile = grid[Math.round(from.y + ((to.y - from.y) * i) / steps)]?.[Math.round(from.x + ((to.x - from.x) * i) / steps)];
    if (tile === undefined || SOLID_TILES.includes(tile)) return false;
  }
  return true;
}

const HALT: Readonly<Record<Caught['act'], readonly string[]>> = {
  robbed: ['HALT! I saw that! I was stood RIGHT THERE!', 'OI! That’s robbery! I’ve read about it!'],
  extorted: ['HALT! That sounded a LOT like menaces!', 'OI! I heard all that! You didn’t even whisper!'],
  'demanded-job': ['HALT! That’s not how you apply for a job!', 'OI! Most people send a letter!'],
  'demanded-cut': ['HALT! That is NOT what “partner” means!', 'OI! I know a shakedown when it’s in front of me!'],
  'forced-sale': ['HALT! Nobody’s hand shakes that much when they sign!', 'OI! I saw you hold the pen FOR them!'],
  wrecked: ['HALT! That was a BUILDING!', 'OI! I was going to have my lunch in there!'],
};

/** What the officer has to say, and what it'll cost. */
export function haltLines(world: WorldState, caught: Caught): string[] {
  const loot = lootOf(caught);
  const fine = fineOn(world, caught);
  const demand = loot > 0 ? `Hand back the ${coinsText(loot)}, and pay a ${fine}-coin fine.` : `That’s a ${fine}-coin fine.`;
  return [pickOne(HALT[caught.act], world.day, caught.officerId), fine + loot > 0 ? demand : 'You’ve got NOTHING? Then I’m writing your name down. In PEN.'];
}

export function haltChoices(world: WorldState, caught: Caught, canFight: boolean, refused = false): ChoiceOption[] {
  return [
    { id: 'police:pay', label: 'Own up' },
    ...(!refused && canBribe(world, caught) ? [{ id: 'police:bribe', label: `Slip them ${coinsText(bribeFor(caught))}` }] : []),
    ...(canFight ? [{ id: 'police:fight', label: 'Fight' }] : []),
  ];
}

export const POLICE_LINES = {
  bribed: 'Lovely weather. I’ve been looking at it this whole time.',
  refused: 'Was that a BRIBE? I’ve got a pension! ...It’s not a good one. But NO.',
  beaten: 'Right! Well! I’ll let you off with a warning! The warning is: I’m leaving!',
  won: 'And THAT is why you don’t fight the police. Now pay up.',
  pocket: 'Evening, boss. Didn’t see a thing.',
} as const;

export const ownedUpLines = (returned: number, fine: number): string => {
  const did = [...(returned > 0 ? [`handed back ${coinsText(returned)}`] : []), ...(fine > 0 ? [`paid a ${fine}-coin fine`] : [])];
  return `(${did.length > 0 ? `You ${did.join(' and ')}. ` : ''}Everybody saw. Your name is a lot worse.)`;
};
/** Added to a threat when an officer can see it. */
export const watchedLine = (officer: string) => `(${officer} is watching.)`;
