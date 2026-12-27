/**
 * What events leave behind in the street (the user, 2026-12-25): flowers,
 * placards, planks, a torn trouser leg. Nothing says what they mean; the
 * player can look closer, and draw their own conclusions. Worked out from
 * the world, never stored. No Phaser code here.
 */

import { getSpecies } from '../creatures/creatures';
import { townOfBuilding } from '../simulation/people';
import { isBuilding, pickOne, storiesOf, type StoryKind, type TownStory } from '../simulation/townStories';
import type { WorldState } from '../simulation/world';

export type TraceKind = 'flowers' | 'placard' | 'boycott' | 'planks' | 'trousers' | 'bowl' | 'glass' | 'boxes' | 'bunting' | 'scrawl' | 'bird-book';

export interface Trace {
  id: string;
  kind: TraceKind;
  /** The building it's outside. */
  buildingId: string;
  /** What the player finds, looking closer. */
  look: string;
  /** What's painted, for a scrawl. */
  paint?: string;
}

/** What each kind of story leaves, and what there is to see. */
const LEFT: Partial<Record<StoryKind, { kind: TraceKind; look: readonly string[] }>> = {
  'boss-killed': { kind: 'flowers', look: ['Flowers. The card says: “Sorry about your boss. Not THAT sorry.”', 'Flowers. The card says: “With deepest sympathy, from whoever did it.”'] },
  assassinated: { kind: 'flowers', look: ['Flowers. The card says: “So sudden! So unexpected! From a friend, who had no idea.”', 'A chalk outline. Somebody has drawn a hat on it. And a smaller outline of a sandwich.'] },
  'hit-failed': { kind: 'glass', look: ['A pair of dark glasses, snapped in half, and a map with an X on it. The X has a name.', 'A trail of dropped things, getting further apart. The last one’s a shoe.'] },
  'passed-away': { kind: 'flowers', look: ['Flowers. The card says: “You still owe me a ladder. Rest well.”', 'Flowers, and a pie. Somebody has eaten some of the pie.'] },
  wrecked: { kind: 'glass', look: ['Broken glass, and a note: “Next time, PAY.” It’s been spelled wrong, then corrected.', 'Glass everywhere. Somebody has swept it into the shape of a rude word.'] },
  robbed: { kind: 'glass', look: ['An empty cash box. There’s a thank-you card in it.', 'A trail of coins that stops where somebody noticed they were dropping coins.'] },
  'war-night': { kind: 'glass', look: ['Broken bottles, a tooth, and half a hat. The other half isn’t here.'] },
  'guard-won': { kind: 'trousers', look: ['A torn trouser leg. Black. The bite marks look like a {creature}’s.', 'One black shoe, still warm. Something has chewed the toe off. A {creature}, by the dribble.'] },
  'guard-lost': { kind: 'bowl', look: ['An empty food bowl. It says “{creature}” on it. The food’s still in it.', 'Drag marks, and an empty bowl. The {creature} did not want to go.'] },
  closed: { kind: 'boxes', look: ['Boxes. One is marked “TAX THINGS: DO NOT OPEN”. It’s been opened.', 'Boxes, and a sign: “BACK IN 5 MINUTES.” The 5 minutes have been crossed out.'] },
  'home-lost': { kind: 'boxes', look: ['A whole living room, on the grass. The lamp is still on, somehow.'] },
  opened: { kind: 'bunting', look: ['Bunting! It says “GRAND OPENNING”. They’ve only got the one.', 'Balloons. One’s already gone down. It’s a bit early for symbolism.'] },
  'looked-away': { kind: 'bird-book', look: ['A bird-spotting book, dropped in a hurry. There’s an envelope of coins marking the page.'] },
  'nothing-found': { kind: 'bird-book', look: ['A police notebook. Every page says “NOTHING TO SEE”. In advance.'] },
};

const lookOf = (story: TownStory, lines: readonly string[]) =>
  pickOne(lines, story.townId, story.day, story.kind).replaceAll('{creature}', story.speciesId ? getSpecies(story.speciesId).name : 'creature');

/** Everything lying about in a town, one of each kind outside any one building. */
export function tracesIn(world: WorldState, townId: string): Trace[] {
  const traces = new Map<string, Trace>();
  const leave = (kind: TraceKind, buildingId: string, look: string, paint?: string) => {
    const id = `${kind}-${buildingId}`;
    if (!traces.has(id) && isBuilding(buildingId)) traces.set(id, { id, kind, buildingId, look, ...(paint ? { paint } : {}) });
  };
  const local = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === townId).sort((a, b) => a.id.localeCompare(b.id));
  for (const m of local) {
    if (m.dispute?.kind === 'strike') leave('placard', m.buildingId, pickOne(['A placard: “WHAT DO WE WANT? MORE. WHEN DO WE WANT IT? PAYDAY.”', 'A placard: “HONK IF YOU’RE UNDERPAID.” Nobody here has a horn. They can’t afford one.'], m.id, m.dispute.untilDay));
    if (m.dispute?.kind === 'boycott') leave('boycott', m.buildingId, pickOne(['A sign: “DON’T SHOP HERE.” Underneath, smaller: “the tea is nice though.”', 'A sign: “HAVE YOU SEEN THESE PRICES?” There’s a queue of people, not buying.'], m.id, m.dispute.untilDay));
  }
  const wars = Object.values(world.wars ?? {}).filter((w) => w.townId === townId).sort((a, b) => a.id.localeCompare(b.id));
  for (const war of wars) {
    const [attacker, defender] = [world.gangs[war.attackerId]?.name, world.gangs[war.defenderId]?.name];
    // Spread through the town, whichever way it's sorted.
    const spots = [...new Set(local.map((m) => m.buildingId))];
    const at = (i: number) => spots[Math.floor(((i + 0.5) * spots.length) / 4)];
    if (spots.length === 0) continue;
    leave('planks', at(0), 'Planks and nails. The price has been crossed out and doubled. Twice.');
    leave('planks', at(2), 'Somebody’s been boarding up the windows from the outside. They’re now outside.');
    if (attacker && defender) {
      leave('scrawl', at(1), `Somebody has painted “${defender.toUpperCase()} SMELL” on the ground. It’s signed. Who SIGNS it?`, `${defender.toUpperCase()} SMELL`);
      leave('scrawl', at(3), `Fresh paint: “${attacker.toUpperCase()} CAN’T EVEN SWIM”. It’s oddly specific.`, `${attacker.toUpperCase()} CAN’T EVEN SWIM`);
    }
  }
  for (const story of [...storiesOf(world, townId)].sort((a, b) => b.day - a.day)) {
    const left = LEFT[story.kind];
    if (left && story.buildingId) leave(left.kind, story.buildingId, lookOf(story, left.look));
  }
  return [...traces.values()];
}

/** Buildings people drift over to: a picket line to watch, flowers to stand by, an opening to queue at. */
export function crowdSpots(world: WorldState, townId: string): string[] {
  const spots = Object.values(world.markets)
    .filter((m) => m.dispute && townOfBuilding(m.buildingId) === townId)
    .map((m) => m.buildingId);
  for (const s of storiesOf(world, townId)) {
    if (!s.buildingId || !isBuilding(s.buildingId) || s.day < world.day - 1) continue;
    if (s.kind === 'opened' || s.kind === 'boss-killed' || s.kind === 'assassinated' || s.kind === 'passed-away' || s.kind === 'wrecked') spots.push(s.buildingId);
  }
  return [...new Set(spots)].sort();
}
