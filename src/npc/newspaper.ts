/**
 * The local paper (the user, 2026-12-25): every town has its own, made from
 * what really happened there (townStories.ts) and told the way a small,
 * nervous newspaper would. It names the place, never the gang's crime. And
 * whoever owns the nearest printing press never has a bad day in it. No
 * Phaser code here.
 */

import { getSpecies } from '../creatures/creatures';
import { businessWord } from '../simulation/farmSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from '../simulation/people';
import { stolenGuards } from '../simulation/stolenGuards';
import { pickNumber, pickOne, storiesOf, whereabouts, type StoryKind, type TownStory } from '../simulation/townStories';
import type { WorldState } from '../simulation/world';
import { countyOf, TOWNS } from '../world/worldMap';
import { hintsIn } from './gossip';

export interface PaperItem {
  headline: string;
  text: string;
}

export interface Paper {
  name: string;
  motto: string;
  day: number;
  /** The big story, and the smaller ones. */
  lead: PaperItem;
  stories: PaperItem[];
  /** What people are saying. */
  heard: string[];
  /** Small ads. Some of them mean something. */
  ads: string[];
}

const NAMES = ['Trumpet', 'Bugle', 'Gazette', 'Whisper', 'Observer', 'Argus', 'Kettle', 'Post', 'Lantern', 'Gossip'];
const MOTTOES = ['All the news we’re allowed', 'Mostly true since Tuesday', 'If it happened, we were at lunch', 'Fearless, up to a point', 'Read by dozens', 'Now with more words'];

/** Each kind of story, as headline and text. `{Place}` and the rest as in gossip.ts; `{NAME}` and `{CREATURE}` in capitals for headlines. */
const PRINTED: Record<StoryKind, readonly (readonly [string, string])[]> = {
  uprising: [
    ['PEOPLE 1, LANDLORD OF EVERYTHING 0', 'Businesses changed hands for a coin each. Several owners have asked what an owner does.'],
    ['OUR SHOPS ARE OURS', 'Celebrations went on all night. This morning everyone remembered that somebody has to open up.'],
  ],
  assassinated: [['{NAME} FALLS ONTO CREATURE', 'Police say it was an accident, and then that it wasn’t, and then to stop asking. {By} has inherited the lot and is “inconsolable, but in a new hat”.'], ['ANIMAL ATTACK “OUT OF NOWHERE”', '{name} had no enemies, say several enemies. {By} spoke movingly at the reading of the will.']],
  'hit-failed': [['ASSASSIN HAS BAD DAY', '{name} is alive, and would like whoever it was to know that. {By} has asked for their shoe back.']],
  'boss-killed': [['{NAME} RETIRES SUDDENLY', 'Friends say {name} had “no plans to”. Colleagues from {by} have already divided up the hats.'], ['LOCAL FIGURE NO LONGER FIGURING', '{name} is not expected back. {By} thank everyone for not asking.']],
  'war-declared': [['TWO CLUBS FALL OUT', 'Residents of {town} are advised to stay in “a bit”. {By} say it’s about respect. It’s about money.'], ['PLANK SALES UP 900%', 'Nobody will tell this paper why. {By} suggested we “write about ducks”.']],
  'war-won': [['PEACE! (TERMS APPLY)', '{By} would like it known that everything is fine and always was.'], ['ONE CLUB NOW', 'The disagreement in {town} is over, and so is one of the clubs. {By} are accepting congratulations. In cash.']],
  'council-elected': [['{NAME} WINS! WHO KNEW?', 'Everybody who was paid to. The new mayor of {town} promises “change”, and has kept some of it.'], ['{TOWN} HAS SPOKEN', 'It said {name}. The council will now begin not listening.']],
  'war-night': [['NOISY NIGHT IN {TOWN}', 'Officials blame the wind. The wind was seen leaving with a crowbar.'], ['WINDOWS: ARE THEY WORTH IT?', 'After last night, {town} asks the big question.']],
  coup: [['CHANGE AT THE TOP', '{By} held a vote. There was one vote. It was thrown.'], ['MEETING RUNS OVER', 'A gathering of {by} ended with a new chairman and several fewer chairs.']],
  wrecked: [['{PLACE} GOES OPEN-PLAN', 'The {place} {where} has been redecorated by visitors. {name} had not asked for this.'], ['SURPRISE RENOVATION', 'The {place} {where} now has more doors than walls. Police say they weren’t there. You can look into it from the street.']],
  'guard-won': [['LOCAL {CREATURE} REFUSES TO PAY PROTECTION', 'It was asked nicely. It bit nicely. The {place} {where} remains open.'], ['{CREATURE} 1, VISITORS 0', 'Several gentlemen left the {place} {where} at speed. One left without his trousers.']],
  'guard-lost': [['{CREATURE} TAKES NEW JOB', 'It didn’t apply. The {place} {where} is looking for a replacement. Must be bigger.'], ['HAVE YOU SEEN THIS {CREATURE}?', 'Last seen leaving the {place} {where} with people it didn’t know. It looked back.']],
  'player-threat': [['FIRM WORDS EXCHANGED', '{name} describes meeting a stranger as “memorable”. {name} has asked us not to describe the stranger.'], ['{NAME} HAPPY TO HELP', '“It was entirely voluntary,” said {name}, from behind a cupboard.']],
  arrested: [['POLICE CATCH SOMEBODY', 'It surprised everyone, including the police. {By} are “disappointed”.'], ['ARREST! NO, REALLY!', 'A member of {by} is helping the police. Mostly by being in a cell.']],
  'nothing-found': [['NOTHING FOUND, SAYS {BY}', 'The search of the {place} {where} was thorough. {by} checked both of the places it wasn’t.'], ['CASE CLOSED BEFORE LUNCH', '{by} attended the {place} {where}, saw a hole in the wall, and admired it.'], ['“WHAT CRIME?” ASKS {BY}', 'It was a good question. The {place} {where} pointed at the floor, the walls and the ceiling.'], ['WITNESSES: 40. EVIDENCE: 0.', 'Everybody saw what happened at the {place} {where}, says {by}, “which makes it hearsay”.']],
  robbed: [['{PLACE} MAKES GENEROUS GIFT', '{name}, of the {place} {where}, gave everything to some men who asked. “I’m a giver,” said {name}, shaking.'], ['STOCK MOVES FAST', 'Shelves emptied in minutes at the {place} {where}. Nobody paid. Business experts call it “a start”.'], ['TILL TAKEN FOR A WALK', 'The till of the {place} {where} left with two gentlemen. {name} is keeping its chair free.'], ['{PLACE} WINS NOTHING', '{name} was told the {place} {where} had won a prize. It was the other way round.'], ['EVERYTHING MUST GO, AND DID', 'It took four minutes at the {place} {where}. {name} would like the shelves back, at least.']],
  closed: [['{PLACE} CLOSES', 'The {place} {where} has gone. {name} thanks both customers.'], ['ANOTHER ONE GONE', '{name} has shut the {place} {where}. The economy is said to be “thriving”, by people it’s thriving for.']],
  'gang-formed': [['NEW SOCIAL CLUB', '{By} say they’re “just friends”. They have a uniform and a price list.'], ['YOUNG PEOPLE FIND HOBBY', '{By} meet most evenings. Bring a bat. It is not a cricket club.']],
  'looked-away': [['OFFICER SPOTS RARE BIRD', '{by} missed an incident at the {place} {where}, but says the bird was “worth every coin”.'], ['A DAY IN THE LIFE OF {BY}', 'Up early. Looked left at the {place} {where}. Trouble was on the right.'], ['{BY} TIES SHOELACE', 'It took an hour, outside the {place} {where}. Things happened. The knot is excellent.']],
  busted: [['VERY FULL COAT STOPPED', '{name} told police it was “all medicine”. For whom? “Everyone.”']],
  opened: [['GRAND OPENING', 'The {place} {where} is open. {name} has put everything into it. Everything. Please go.'], ['QUEUE SPOTTED', 'There’s a new {place} {where}. {name} cut the ribbon, then checked what the ribbon cost.']],
  sold: [['{PLACE} CHANGES HANDS', '{name} has sold the {place} {where} to {by}, who has “always dreamed of owning another one”.']],
  'home-lost': [['BANK WELCOMES NEW HOUSE', 'The house {where} has gone to live with the bank. {name} has gone to live near it.']],
  finished: [['BUILDING BUILT', 'It’s {where}. It has walls. Rents are expected to be “ambitious”.']],
  'joke-goods': [['TOWN UNUSUALLY CHEERFUL', 'Doctors are baffled. Somebody at {by} isn’t.'], ['GARDEN HOOVERED', 'It’s the fourth this week. {By} say they “just sell leaves”.']],
  'passed-away': [['FAREWELL, {NAME}', '{name} lived in {town}, and always paid. Flowers welcome.']],
  born: [['ONE MORE', '{town} has a new resident: {name}. No comment yet. Lots of screaming.']],
};

/** What fills the page when nothing did. */
const QUIET: readonly (readonly [string, string])[] = [
  ['NOTHING HAPPENS', 'It’s the third time this month. Our reporter waited by the door.'],
  ['DUCK SEEN', 'It was near the water. More as we get it.'],
  ['MAN FINDS OTHER GLOVE', 'It was in the other pocket. The family has asked for privacy.'],
  ['LOCAL HEDGE “FINE”', 'A full report on the hedge is on page two. There is no page two.'],
  ['OPINION: SHOULD WE?', 'Our columnist says we shouldn’t. Letters agree. Letter agrees.'],
  ['PIE CONTEST ENDS IN DRAW', 'Both pies are being held for questioning.'],
];

const FILLER_ADS: readonly string[] = [
  'FOR SALE: ladder. One careful owner, one careless one.',
  'LOST: my temper. Outside the bank. Keep it.',
  'WANTED: someone to agree with me. Evenings.',
  'FREE to good home: opinions.',
  'FOR SALE: parachute. Used once. Small stain.',
  'LEARN TO READ! Write to this address.',
  'GIVEN AWAY: soup. No questions. Please, no questions.',
  'WANTED: second shoe.',
];

/** Kinds that reflect badly on whoever they happened to: never printed about the paper's owner. */
const BAD_NEWS: ReadonlySet<StoryKind> = new Set(['wrecked', 'robbed', 'guard-lost', 'closed', 'busted', 'home-lost', 'player-threat']);

/** Whoever owns the press the town's paper comes from: one in town, or else in its county. Null: nobody yet. */
export function paperOwner(world: WorldState, townId: string): string | null {
  const presses = Object.values(world.markets).filter((m) => m.kind === 'press').sort((a, b) => a.id.localeCompare(b.id));
  const here = presses.find((m) => townOfBuilding(m.buildingId) === townId) ?? presses.find((m) => countyOf(townOfBuilding(m.buildingId)) === countyOf(townId));
  return here?.ownerId ?? null;
}

const caps = (s: string) => s.toUpperCase();
/** How many stories a paper has. */
const FRONT_PAGE = 5;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

function print(story: TownStory, town: string, owner: string | null): PaperItem {
  const mine = story.who === PLAYER_ID;
  const name = mine ? 'the newcomer everyone’s talking about' : (story.name ?? 'somebody');
  const place = story.place ?? 'place';
  const where = story.buildingId ? whereabouts(story.buildingId) : 'in town';
  if (owner !== null && story.who === owner && BAD_NEWS.has(story.kind)) {
    return { headline: `NOTHING HAPPENED AT ${caps(place)}`, text: `Nothing at all took place at the ${place} ${where}, says the owner of this paper, who also owns the ${place}. Please stop looking at it.` };
  }
  const by = story.by ?? 'somebody';
  const words: Record<string, string> = {
    name, place, where, by, town,
    creature: story.speciesId ? getSpecies(story.speciesId).name : 'creature',
  };
  const fill = (line: string) =>
    line.replace(/\{(\w+)\}/g, (_, word: string) => {
      const value = words[word.toLowerCase()] ?? '';
      return word === word.toUpperCase() ? caps(value) : word[0] === word[0].toUpperCase() ? capital(value) : value;
    });
  const [headline, text] = pickOne(PRINTED[story.kind], story.townId, story.day, story.kind);
  // (Every sentence starts with a capital, whoever it's about.)
  return { headline: fill(headline).replace('THE NEWCOMER EVERYONE’S TALKING ABOUT', 'NEWCOMER'), text: capital(fill(text)).replace(/([.!?] )(\p{Ll})/gu, (_, stop: string, letter: string) => stop + letter.toUpperCase()) };
}

/** Today's paper in a town. The same all day, except for what people are saying. */
export function paperFor(world: WorldState, townId: string, dayFraction: number): Paper {
  const town = TOWNS[townId].name;
  const owner = paperOwner(world, townId);
  const stories = [...storiesOf(world, townId)].sort((a, b) => b.day - a.day).slice(0, FRONT_PAGE);
  const items = stories.map((s) => print(s, town, owner));
  const quiet = pickNumber(townId, world.day, 'quiet');
  for (let i = 0; items.length < FRONT_PAGE; i++) {
    const [headline, text] = QUIET[(quiet + i) % QUIET.length];
    items.push({ headline, text });
  }

  const ads: string[] = [];
  if (Object.values(world.wars ?? {}).some((w) => w.townId === townId && world.day < w.startsDay)) ads.push('FOR SALE: window boards. Going fast. Going VERY fast.');
  const taken = stolenGuards(world).find((s) => world.people[s.holderId]?.townId === townId);
  if (taken) ads.push(`FOUND: one ${getSpecies(taken.creature.speciesId).name}. Not giving it back. Do not call.`);
  const struck = Object.values(world.markets).find((m) => m.dispute && townOfBuilding(m.buildingId) === townId);
  if (struck) ads.push(struck.dispute!.kind === 'strike' ? `WANTED: staff for ${businessWord(struck.id)}. Must not own a placard.` : `EVERYTHING HALF PRICE at the ${businessWord(struck.id)}! Please! ANYONE!`);
  const filler = pickNumber(townId, world.day, 'ads');
  for (let i = 0; ads.length < 3; i++) ads.push(FILLER_ADS[(filler + i) % FILLER_ADS.length]);

  // (Not what the front page already says.)
  const printed = new Set(stories.map((s) => s.kind));
  const heard = hintsIn(world, townId, dayFraction)
    .filter((h) => ![...printed].some((kind) => h.id.startsWith(`${kind}-`)))
    .slice(0, 2)
    .map((h) => h.text);

  const ownerName = owner === null ? null : isPlayer(owner) ? 'you' : world.people[owner]?.name;
  return {
    name: `The ${town} ${NAMES[pickNumber(townId, 'paper') % NAMES.length]}`,
    motto: ownerName === null || ownerName === undefined ? pickOne(MOTTOES, townId) : ownerName === 'you' ? 'Proudly owned by you. You look well!' : `Proudly owned by ${ownerName}, who is wonderful`,
    day: world.day,
    lead: items[0],
    stories: items.slice(1),
    heard: heard.length > 0 ? heard : ['Nobody’s saying anything. That’s how you know.'],
    ads: ads.slice(0, 3),
  };
}
