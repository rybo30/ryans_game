/**
 * What people are saying (the user, 2026-12-25: clues are hints, never
 * announcements). Everything here is true, or about to be: what's going on
 * in a town now, what a gang means to do later today, and what happened in
 * the last few days, told sideways and with a direction to go and look in.
 * No Phaser code here.
 */

import { getSpecies } from '../creatures/creatures';
import { businessWord } from '../simulation/farmSimulation';
import { contractsIn } from '../simulation/assassins';
import { avengersIn } from '../simulation/avengers';
import { electionsOn } from '../simulation/elections';
import { isPlayer, PLAYER_ID, townOfBuilding } from '../simulation/people';
import { stolenGuards } from '../simulation/stolenGuards';
import { pickOne, storiesOf, whereabouts, type StoryKind, type TownStory } from '../simulation/townStories';
import { isMurmuring } from '../simulation/uprising';
import type { WorldState } from '../simulation/world';
import { dayBuildingOf } from './townsfolk';

/** One thing worth passing on. */
export interface Hint {
  /** The same thing has the same id however often it's told. */
  id: string;
  text: string;
  /** People who'd never bring it up: it's about them. */
  about: readonly string[];
}

/** A gang visit still to come today (see gangVisits.ts). */
export interface ComingVisit {
  marketId: string;
  buildingId: string;
  startsAt: number;
  ownerId: string;
  gangIds: readonly string[];
}

const first = (name: string | undefined) => name?.split(' ')[0] ?? 'Somebody';

/** How each kind of story is told, a day or more on. `{place}` is "the shop on the east side", `{name}` a first name, `{by}` a gang or an officer, `{creature}` a kind of creature. */
const TOLD: Partial<Record<StoryKind, readonly string[]>> = {
  assassinated: ['{name}’s gone. In broad daylight! {by} got the lot. {by} brought a tape measure to the funeral.', 'Poor {name}. It’s always the ones with the most furniture.'],
  'hit-failed': ['Somebody went for {name} with an animal! And MISSED! With an ANIMAL!'],
  'boss-killed': ['Nobody’s saying what happened to {name}. They’re all saying it at once.', '{name} won’t be needing that table by the window any more.'],
  'war-night': ['Did you hear the noise last night? Me neither. I was under the bed.', 'I slept like a baby. I woke up every hour and cried.'],
  'war-won': ['It’s gone quiet. I don’t trust quiet.', '{by} are being very polite. It’s horrible.'],
  coup: ['There’s been a change of management. Not at a shop.', '{by} had what they’re calling a “meeting”. With chairs. Thrown.'],
  wrecked: ['Don’t go to {place}. There isn’t one.', 'Somebody’s rearranged {place}. With a hammer.'],
  robbed: ['They’re not giving change at {place}. They’ve nothing to give it from.', '{name} at {place} says it was “a donation”. While crying.', '{name} at {place} has started sleeping on the till.', 'You want {place}? Follow the crying.'],
  'guard-won': ['There’s a {creature} by {place} with somebody’s trouser leg.', 'Whatever you do, don’t raise your voice near {place}. The {creature} takes it personally.'],
  'guard-lost': ['Has anyone seen the {creature} from {place}? It went off with some new friends.', 'There’s an empty bowl outside {place}. It’s the bowl that gets me.'],
  'player-threat': ['Funny. {name} goes pale whenever your name comes up.', 'You’re the one who had a “chat” with {name}. I’ve got nothing. I’m not even wearing a watch.'],
  arrested: ['There’s a free chair in {by}’s usual spot.', 'Somebody from {by} is staying somewhere with very firm beds.'],
  'nothing-found': ['{by} looked very hard at {place} and found nothing. There was a hole in the WALL.', '{by} came to {place}, wrote something down, and left. It was a shopping list.', '{by} asked if anyone at {place} had seen anything. They all looked at {by}.'],
  'looked-away': ['{by}’s got new shoes. On THAT wage.', 'Did you know {by} is suddenly interested in birds? Only when there’s shouting.'],
  closed: ['I went to {place}. Now it’s a door with a letter behind it.', '{name} says they’re “between shops”.'],
  opened: ['There’s a queue at {place}. I joined it. I don’t know what it’s for.', '{name}’s opened something. They look so happy. It won’t last.'],
  'gang-formed': ['Some lads have started a club. They won’t say what the club’s for.', '“{by}”. Is that a band? Tell me it’s a band.'],
  busted: ['{name} got stopped with a very full coat.', 'They made {name} turn out their pockets. It took an hour.'],
  'home-lost': ['{name}’s furniture is having a nice day outside.', 'The bank’s got another house. That’s nice for the bank.'],
  finished: ['There’s a new building. I went and touched it.', 'They’ve finished {whereabouts}. It’s got a roof and everything.'],
  'joke-goods': ['There’s something going round. Everyone’s very... talkative.', 'My neighbour’s been hoovering since Tuesday. The garden.'],
  sold: ['{by} bought {place}. They already owned a shop! How many shops do you NEED?'],
  'council-elected': ['The new mayor shook my hand. I counted my fingers after.', '{name} won. I voted for the other one. Don’t write that down.'],
  'passed-away': ['Lovely turnout for {name}. They’d have hated it.'],
  born: ['That’s a new one crying. You learn to tell them apart.'],
};

/** A story's line, its blanks filled in; null if it's missing something the line needs. */
function told(story: TownStory): string | null {
  const lines = TOLD[story.kind];
  if (!lines) return null;
  const words: Record<string, string | undefined> = {
    name: story.name && first(story.name),
    by: story.by && (/^the /i.test(story.by) ? story.by : story.by),
    place: story.buildingId && story.place ? `the ${story.place} ${whereabouts(story.buildingId)}` : undefined,
    whereabouts: story.buildingId && whereabouts(story.buildingId),
    creature: story.speciesId && getSpecies(story.speciesId).name,
  };
  // The player's own doings aren't gossiped to their face, except threats, where `who` is the victim.
  const whole = lines.filter((line) => [...line.matchAll(/\{(\w+)\}/g)].every(([, word]) => words[word]));
  if (whole.length === 0) return null;
  const text = pickOne(whole, story.townId, story.day, story.kind).replace(/\{(\w+)\}/g, (_, word: string) => words[word]!);
  return text[0].toUpperCase() + text.slice(1);
}

/** Everything worth passing on in a town now: what's still going on first, then what's coming today, then what happened. */
export function hintsIn(world: WorldState, townId: string, dayFraction: number, visits: readonly ComingVisit[] = []): Hint[] {
  const hints: Hint[] = [];
  const say = (id: string, lines: readonly string[], about: readonly string[] = []) => hints.push({ id, text: pickOne(lines, id, world.day), about });
  const placeOf = (marketId: string) => {
    const m = world.markets[marketId];
    return `${isPlayer(m.ownerId) ? 'your' : 'the'} ${businessWord(marketId)} ${whereabouts(m.buildingId)}`;
  };

  // What the player owns, while there's still time to sell some of it (simulation/uprising.ts).
  if (world.uprising) say(`uprising-${world.uprising.comesDay}`, ['The shop’s sold out of torches. And pitchforks. And, for some reason, crayons.', 'I’m not allowed to say what the meeting’s about. It’s about YOU.', 'We’re just going for a walk later. All of us. With sticks.']);
  else if (isMurmuring(world)) say('murmurs', ['I work for you, my mum works for you, and my dog works for you. When did THAT happen?', 'I tried to spend a coin somewhere you don’t own. I had to go on a TRAIN.', 'How many shops do you need? There are only so many days to be in them.']);
  // Somebody's been paid to do somebody in: word always gets round first (simulation/assassins.ts).
  for (const { targetId, hirerId, assassinId, why } of contractsIn(world)) {
    if (isPlayer(targetId) && why === 'greed') say(`hit-${targetId}-${assassinId}`, ['That one who did a job for you? They’ve been in here with a pencil, working out what nine tenths is.', 'I hear somebody you hired isn’t happy with the pay. I’d not turn my back on them.'], [assassinId]);
    else if (isPlayer(targetId)) say(`hit-${targetId}-${assassinId}`, ['Somebody was in here asking what you look like. They had a drawing. It was quite good.', 'You’ve got no reason to look behind you. I’d do it anyway.', 'A stranger asked me where you’ll be tomorrow. I said “around”. Was that all right?'], [hirerId, assassinId]);
    else if (world.people[targetId]?.townId === townId) say(`hit-${targetId}-${assassinId}`, [`Somebody’s been asking where ${first(world.people[targetId].name)} has lunch. They weren’t hungry.`, `I’d not stand next to ${first(world.people[targetId].name)} tomorrow. No reason. Just a feeling. And a rumour.`], [hirerId, assassinId, targetId]);
  }
  // And friends of the dead ask around (simulation/avengers.ts).
  for (const { id, victim, killerId } of avengersIn(world)) if (world.people[id]?.townId === townId) say(`avenger-${id}-${victim}`, isPlayer(killerId) ? [`${first(world.people[id].name)} keeps asking who killed ${victim}. I said nothing. I did point at you a bit.`, `${first(world.people[id].name)} is looking for you. It’s about ${victim}. I’d wear a hat.`] : [`${first(world.people[id].name)} has been asking who killed ${victim}. They’ve got a notebook.`], [id, killerId]);
  for (const war of Object.values(world.wars ?? {})) {
    if (war.townId !== townId) continue;
    if (world.day < war.startsDay) say(`war-soon-${war.id}`, ['My cousin’s boarding up the windows. No reason. It’s just board season.', 'All the shops have sold out of planks. Isn’t that funny? I’m not laughing.', 'I’d get my shopping in, if I were you. LOTS of shopping.']);
    else say(`war-on-${war.id}`, ['I’d be indoors by dark, if I were you. Under something.', 'People keep asking me whose side I’m on. The INSIDE.']);
  }
  for (const m of Object.values(world.markets)) {
    if (!m.dispute || townOfBuilding(m.buildingId) !== townId) continue;
    const place = placeOf(m.id);
    if (m.dispute.kind === 'strike') say(`strike-${m.id}`, [`Have you been past ${place}? Everyone’s working very hard at not working.`, `They’re all standing outside ${place}. I asked for service. They SANG at me.`], [m.ownerId]);
    else say(`boycott-${m.id}`, [`Nobody’s going to ${place}. I went, by accident. My own mother tutted.`, `You could hear a pin drop at ${place}. They’re selling pins. Nobody’s buying.`], [m.ownerId]);
  }
  for (const v of visits) {
    if (v.startsAt <= dayFraction || townOfBuilding(v.buildingId) !== townId || !world.markets[v.marketId]) continue;
    say(`visit-${world.day}-${v.marketId}`, [`Two people in black were asking what time ${placeOf(v.marketId)} opens.`, `Somebody was counting the windows at ${placeOf(v.marketId)}. Out loud. Smiling.`], v.gangIds);
  }
  for (const s of stolenGuards(world)) {
    const holder = world.people[s.holderId];
    if (holder?.townId !== townId) continue;
    const by = dayBuildingOf(s.holderId, world);
    const it = getSpecies(s.creature.speciesId).name;
    say(`stolen-${s.marketId}`, [`I saw somebody ${by ? whereabouts(by) : 'in town'} walking a ${it} that clearly hates them.`, `There’s a ${it} about that only answers to somebody else’s name.`], [s.holderId]);
  }
  for (let days = 1; days <= 2; days++) {
    if (electionsOn(world.day + days, [townId]).towns.length === 0) continue;
    say(`election-${townId}`, ['A councillor held a door open for me. There’s an election coming, isn’t there?', 'Three councillors have asked about my knee. I haven’t GOT a bad knee.']);
    break;
  }
  const past = [...storiesOf(world, townId)].sort((a, b) => b.day - a.day);
  for (const story of past) {
    if (story.who === PLAYER_ID) continue;
    const text = told(story);
    if (text) hints.push({ id: `${story.kind}-${story.day}-${story.buildingId ?? story.who ?? story.by ?? ''}`, text, about: story.who ? [story.who] : [] });
  }
  return hints;
}

/** Something for this person to pass on: one the player hasn't heard, if there is one. */
export function gossipFrom(personId: string, hints: readonly Hint[], heard: ReadonlySet<string>): Hint | null {
  return hints.find((h) => !heard.has(h.id) && !h.about.includes(personId)) ?? null;
}

/** What whoever's listening says back. */
export const REACTIONS: readonly string[] = ['No!', 'NO.', 'You didn’t hear it from me.', 'I heard it was worse.', 'Shh! They’re LOOKING.', 'On a weekday?', 'I’ve said too much. YOU’VE said too much.', 'That’s what you get.', 'And they seemed so normal.', 'I’m telling everyone.', 'Is that legal?', 'My lips are sealed. Who else knows?'];
