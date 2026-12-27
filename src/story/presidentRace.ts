/**
 * Chapter 10 (docs/STORYLINE.md, decided with the user 2026-12-23): the
 * player against the rival for County President, with every person in every
 * town voting at once.
 *
 * - **The bidding war:** Police Chief Bobbins's desk outside the
 *   Presidential building has a list of who can be bought: the story's gangs,
 *   and any real gang in the county. The player and the rival bid until one
 *   gives up. The rival goes up to a limit set by what the player had when
 *   the race began, so it's a fight at any wealth. Whoever the player leaves
 *   works for the rival.
 * - **Who's on the list:** the Weir Wolves; the Squeeze, who charge the
 *   player double; and Claw & Order if the player sided with them, or else
 *   the politicians the player rescued, who are also for sale.
 * - **The campaign** (campaign.ts): six towns to win over, one by one, and a
 *   debate in the capital.
 * - **The vote** is the simulation's own (presidentialElection.ts), with the
 *   story's gangs each telling a share of the county how to vote. The rival
 *   has copied the player's policies, so everyone else goes by feelings:
 *   people who like the player vote for them, people who don't vote for the
 *   rival, and strangers split.
 * - **Adverts** (electionAds.ts): the player buys as many as they like at the
 *   desk, and the rival answers half of it, up to their usual limit.
 * - **What's paid** is spent around the towns by teatime (or goes to the real
 *   gang's bank), so no money is made or lost.
 *
 * Afterwards the rival is a real person in the world, for good.
 */

import type { MadeCharacter } from '../player/character';
import { savingsOf } from '../simulation/bankSimulation';
import { AD_AMOUNTS, adCompanyFor, paidForAds, reachWords, type ElectionAds } from '../simulation/electionAds';
import { createPerson, PLAYER_ID, type PersonState } from '../simulation/people';
import { intoPocket, record } from '../simulation/playerActions';
import { presidentOf, runPresidentialElection, type PresidentialResult } from '../simulation/presidentialElection';
import { SeededRandom } from '../simulation/random';
import { toxicCloud } from '../simulation/toxicCloud';
import type { ToxicCloudEvent, WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import { ADVERTS, ADVERTS_BOUGHT, AFTER_LOSS, AFTER_WIN, DESK_AGAIN, DESK_FIRST, LET_GO, OUTBID, PITCHES, PLAYER_WINS, RIVAL_ADVERTS, RIVAL_BROKE, RIVAL_FOLDS, RIVAL_RICH, RIVAL_WINS, SQUEEZE_REMEMBER } from './chapter10Lines';
import { POLICE_CHIEF } from './chapter9Lines';
import { rivalName, storyWords } from './colosseum';
import { campaignObjective, campaignTowns, campaignVotes, debated, startCampaign, townsLeft } from './campaign';
import { COUNCIL_BUILDING } from './island';
import { grannyFate } from './ranch';
import { usualLimit, WEALTH_KEY } from './raceMoney';
import type { StagedScene } from './martaOpening';
import { CHAPTER_2_TOWN, CHAPTER_3_TOWN, RIVAL_ID, rivalOf, type Objective } from './rockBottom';
import { isDone, markDone, type StoryState } from './storyState';
import { sideTaken } from './townHallChoice';

export const CHAPTER_10_BEATS = { desk: 'ch10-desk', voted: 'ch10-voted', ending: 'ch10-ending' } as const;
const RESULT_KEY = 'ch10-result';

export const RACE_RULES = {
  /** What the rival starts at, in percent of their limit, and how much they raise the player by, in percent. */
  opensAtPercent: 40,
  raisePercent: 15,
  /** The rival's adverts: this percentage of the player's, up to their usual limit for a backer. */
  rivalAdsPercent: 50,
  /** The share of the county's voters each of the story's backers brings, in percent. (It was 12 before the campaign: money alone shouldn't win it.) */
  storyBackerPercent: 7,
} as const;

/** Someone on the list. */
export interface Backer {
  id: string;
  name: string;
  /** What the player pays for every coin offered. */
  priceTimes: number;
  /** How far the rival goes for them, in percent of the usual limit. */
  limitTimesPercent: number;
  /** A real gang of the world's (its id), rather than one of the story's. */
  gangId?: string;
}

/** The race is on: Chapter 10 has begun and nobody has voted. */
export const isRaceOn = (story: StoryState): boolean => story.chapter === 10 && !isDone(story, CHAPTER_10_BEATS.voted);
/** The story is over. From here the world just goes on, and the player can run for President like anyone else. */
export const isStoryOver = (story: StoryState): boolean => isDone(story, CHAPTER_10_BEATS.ending);

/** Everyone who can be bought. */
export function backers(world: WorldState, story: StoryState): Backer[] {
  const third: Backer =
    sideTaken(story) === 'gang'
      ? { id: 'claw', name: 'Claw & Order', priceTimes: 1, limitTimesPercent: 125 }
      : { id: 'politicians', name: 'The politicians you rescued', priceTimes: 1, limitTimesPercent: 125 };
  const real = Object.values(world.gangs)
    .filter((g) => g.memberIds.some((id) => world.people[id]) && !g.memberIds.includes(PLAYER_ID))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((g): Backer => ({ id: `gang-${g.id}`, name: g.name.charAt(0).toUpperCase() + g.name.slice(1), priceTimes: 1, limitTimesPercent: 30, gangId: g.id }));
  return [
    { id: 'wolves', name: 'The Weir Wolves', priceTimes: 1, limitTimesPercent: 100 },
    third,
    // (They remember what the player did with Granny Poppy: ranch.ts.)
    { id: 'squeeze', name: 'The Squeeze', priceTimes: grannyFate(story) === 'spared' ? 1 : grannyFate(story) === 'finished' ? 4 : 2, limitTimesPercent: 100 },
    ...real,
  ];
}

// The bidding is kept in the story's record: each backer's last offer from the rival, and who got them.
const bidKey = (id: string) => `ch10-bid:${id}`;
const boughtKey = (id: string) => `ch10-bought:${id}`;
const withNote = (story: StoryState, key: string, value: string): StoryState => ({ ...story, choices: { ...story.choices, [key]: value } });

/** What the player paid for a backer (0 if they haven't got them), or null while they're still up for sale. */
export function boughtFor(story: StoryState, id: string): { byPlayer: boolean; paid: number } | null {
  const note = story.choices[boughtKey(id)];
  if (note === undefined) return null;
  return note === 'rival' ? { byPlayer: false, paid: 0 } : { byPlayer: true, paid: Number(note) };
}

export function rivalLimit(story: StoryState, backer: Backer): number {
  return Math.max(1, Math.round((usualLimit(story) * backer.limitTimesPercent) / 100));
}
/** What the rival is offering for a backer right now. */
export const rivalBid = (story: StoryState, backer: Backer): number =>
  Number(story.choices[bidKey(backer.id)] ?? Math.max(1, Math.round((rivalLimit(story, backer) * RACE_RULES.opensAtPercent) / 100)));

/** The three offers the player can make: a little more than the rival's, half as much again, or double. */
export function offersOver(story: StoryState, backer: Backer): number[] {
  const bid = rivalBid(story, backer);
  return [...new Set([Math.max(bid + 1, Math.ceil(bid * 1.1)), Math.max(bid + 1, Math.ceil(bid * 1.5)), Math.max(bid + 1, bid * 2)])];
}

/** The player sits down at the desk: the race begins, and what they're worth now sets how far the rival will go. */
export function startRace(world: WorldState, story: StoryState): StoryState {
  if (!isRaceOn(story) || isDone(story, CHAPTER_10_BEATS.desk)) return story;
  return startCampaign(world, markDone(withNote(story, WEALTH_KEY, String(Math.max(0, savingsOf(world, PLAYER_ID)))), CHAPTER_10_BEATS.desk));
}

const words = (text: string, story: StoryState, player: MadeCharacter, more: Readonly<Record<string, string | number>> = {}) =>
  storyWords(Object.entries(more).reduce((t, [key, value]) => t.replaceAll(`{${key}}`, String(value)), text), story, player);

export type OfferResult = 'won' | 'outbid' | 'too-poor' | 'gone';

/**
 * The player offers a backer this much. Over the rival's limit, they're the
 * player's and paid on the spot; otherwise the rival goes higher.
 */
export function offerBacker(world: WorldState, story: StoryState, player: MadeCharacter, id: string, amount: number): { world: WorldState; story: StoryState; result: OfferResult; line: string } {
  const backer = backers(world, story).find((b) => b.id === id);
  const refuse = (result: OfferResult, line: string) => ({ world, story, result, line });
  if (!isRaceOn(story) || !backer || boughtFor(story, id) || !Number.isInteger(amount) || amount <= rivalBid(story, backer)) return refuse('gone', "That's not on the list any more.");
  const price = amount * backer.priceTimes;
  if (savingsOf(world, PLAYER_ID) < price) return refuse('too-poor', `You can't cover ${price} coins.`);
  const limit = rivalLimit(story, backer);
  if (amount <= limit) {
    const raised = Math.min(limit, Math.max(amount + 1, Math.ceil((amount * (100 + RACE_RULES.raisePercent)) / 100)));
    // At their limit exactly, they match the player and can go no further.
    const next = withNote(story, bidKey(id), String(raised));
    return { world, story: next, result: 'outbid', line: words(OUTBID, story, player, { offer: raised }) };
  }
  let cashed: WorldState;
  try {
    cashed = intoPocket(world, price);
  } catch {
    return refuse('too-poor', `The bank hasn't got ${price} coins to hand over.`);
  }
  const me = cashed.people[PLAYER_ID];
  let next: WorldState = { ...cashed, people: { ...cashed.people, [PLAYER_ID]: { ...me, bank: me.bank - price } } };
  if (backer.gangId) {
    const gang = next.gangs[backer.gangId];
    next = { ...next, gangs: { ...next.gangs, [gang.id]: { ...gang, bank: gang.bank + price } } };
  } else {
    // The story's gangs aren't in the world, but their spending is: it's all gone in the capital by teatime.
    const town = COUNCIL_BUILDING?.townId ?? next.towns[0];
    next = { ...next, spending: { ...next.spending, [town]: (next.spending[town] ?? 0) + price } };
  }
  return { world: next, story: withNote(story, boughtKey(id), String(price)), result: 'won', line: words(RIVAL_FOLDS, story, player, { backer: backer.name, price }) };
}

/** The player lets the rival have a backer. */
export function letGo(world: WorldState, story: StoryState, player: MadeCharacter, id: string): { story: StoryState; line: string } {
  const backer = backers(world, story).find((b) => b.id === id);
  if (!isRaceOn(story) || !backer || boughtFor(story, id)) return { story, line: "That's not on the list any more." };
  return { story: withNote(story, boughtKey(id), 'rival'), line: words(LET_GO, story, player, { backer: backer.name }) };
}

// --- adverts ---

const ADS_KEY = 'ch10-ads';
/** What the player has spent on adverts in the race, and what the rival has answered with. */
export const playerAds = (story: StoryState): number => Number(story.choices[ADS_KEY] ?? 0);
export const rivalAds = (story: StoryState): number => Math.floor(Math.min(usualLimit(story), (playerAds(story) * RACE_RULES.rivalAdsPercent) / 100));
const mediaCompany = (world: WorldState) => adCompanyFor(PLAYER_ID, COUNCIL_BUILDING?.townId ?? world.towns[0], world.markets, world.towns);

/** The player buys more adverts, paid on the spot: to a media company, or if none is open, to printers in the capital. */
export function buyRaceAds(world: WorldState, story: StoryState, player: MadeCharacter, coins: number): { world: WorldState; story: StoryState; line: string } {
  if (!isRaceOn(story) || !Number.isInteger(coins) || coins < 1) return { world, story, line: "You can't buy that." };
  if (savingsOf(world, PLAYER_ID) < coins) return { world, story, line: `You can't cover ${coins} coins.` };
  let cashed: WorldState;
  try {
    cashed = intoPocket(world, coins);
  } catch {
    return { world, story, line: `The bank hasn't got ${coins} coins to hand over.` };
  }
  const me = cashed.people[PLAYER_ID];
  let next: WorldState = { ...cashed, people: { ...cashed.people, [PLAYER_ID]: { ...me, bank: me.bank - coins } } };
  const companyId = mediaCompany(next);
  if (companyId) next = { ...next, markets: { ...next.markets, [companyId]: paidForAds(next.markets[companyId], coins) } };
  else {
    const town = COUNCIL_BUILDING?.townId ?? next.towns[0];
    next = { ...next, spending: { ...next.spending, [town]: (next.spending[town] ?? 0) + coins } };
  }
  const bought = withNote(story, ADS_KEY, String(playerAds(story) + coins));
  const answer = rivalAds(bought) - rivalAds(story);
  const line = words(ADVERTS_BOUGHT, story, player, { coins }) + (answer > 0 ? words(RIVAL_ADVERTS, story, player, { coins: answer }) : '');
  return { world: next, story: bought, line };
}

// --- the desk's menu ---

export type RaceChoice = { kind: 'list' } | { kind: 'backer'; id: string } | { kind: 'offer'; id: string; amount: number } | { kind: 'let-go'; id: string } | { kind: 'ads-menu' } | { kind: 'ads'; coins: number } | { kind: 'ask-vote' } | { kind: 'vote' } | { kind: 'leave' };

export const raceChoiceId = (choice: RaceChoice): string =>
  ['race', choice.kind, ...('coins' in choice ? [String(choice.coins)] : []), ...('amount' in choice ? [String(choice.amount)] : []), ...('id' in choice ? [choice.id] : [])].join(':');
export function readRaceChoice(text: string): RaceChoice | null {
  const [head, kind, ...rest] = text.split(':');
  if (head !== 'race') return null;
  if (kind === 'ads' && rest.length === 1) return { kind, coins: Number(rest[0]) };
  if (kind === 'ads-menu' || kind === 'list' || kind === 'ask-vote' || kind === 'vote' || kind === 'leave') return { kind };
  if ((kind === 'backer' || kind === 'let-go') && rest.length > 0) return { kind, id: rest.join(':') };
  if (kind === 'offer' && rest.length > 1) return { kind, amount: Number(rest[0]), id: rest.slice(1).join(':') };
  return null;
}

type Menu = { line: string; choices: { id: string; label: string }[] };
const option = (choice: RaceChoice, label: string) => ({ id: raceChoiceId(choice), label });

/** Who's for sale, who's bought, and calling the vote. */
export function deskMenu(world: WorldState, story: StoryState, note?: string): Menu {
  const list = backers(world, story);
  const open = list.filter((b) => !boughtFor(story, b.id));
  const mine = list.filter((b) => boughtFor(story, b.id)?.byPlayer).map((b) => b.name);
  const line = note ?? (isDone(story, CHAPTER_10_BEATS.desk) ? DESK_AGAIN : DESK_FIRST.replaceAll('{rival}', rivalName(story)));
  return {
    line: `${line}${mine.length > 0 ? ` (Working for you: ${mine.join(', ')}.)` : ''}`,
    choices: [
      ...open.map((b) => option({ kind: 'backer', id: b.id }, `${b.name}: ${rivalName(story)} offers ${rivalBid(story, b)}${b.priceTimes > 1 ? ` (you pay ${b.priceTimes === 2 ? 'double' : `${b.priceTimes} times over`})` : ''}`)),
      option({ kind: 'ads-menu' }, `Buy adverts${playerAds(story) > 0 ? ` (you ${playerAds(story)}, ${rivalName(story)} ${rivalAds(story)})` : ''}`),
      option({ kind: 'ask-vote' }, 'Hold the election'),
      option({ kind: 'leave' }, 'Not yet'),
    ],
  };
}

export function backerMenu(world: WorldState, story: StoryState, id: string, note?: string): Menu {
  const backer = backers(world, story).find((b) => b.id === id);
  if (!backer || boughtFor(story, id)) return deskMenu(world, story);
  const have = savingsOf(world, PLAYER_ID);
  const offers = offersOver(story, backer).filter((n) => n * backer.priceTimes <= have);
  const granny = grannyFate(story);
  const pitch = note ?? (id === 'squeeze' && granny ? SQUEEZE_REMEMBER[granny] : PITCHES[id]) ?? `${backer.name}. They work the towns they live in, for whoever pays.`;
  return {
    line: `${pitch} ${rivalName(story)} is offering ${rivalBid(story, backer)}. You have ${have} coins.${offers.length === 0 ? " You can't beat that." : ''}`,
    choices: [
      ...offers.map((amount) => option({ kind: 'offer', id, amount }, `Offer ${amount} coins${backer.priceTimes > 1 ? ` (costs you ${amount * backer.priceTimes})` : ''}`)),
      option({ kind: 'let-go', id }, `Let ${rivalName(story)} have them`),
      option({ kind: 'list' }, 'Back'),
    ],
  };
}

/** How much more to spend on adverts. */
export function raceAdvertsMenu(world: WorldState, story: StoryState, player: MadeCharacter): Menu {
  const have = savingsOf(world, PLAYER_ID);
  const voters = Object.values(world.people).filter((p) => p.jailedUntil === null).length;
  const spent = playerAds(story);
  return {
    line: `${storyWords(ADVERTS, story, player)} You have ${have} coins.`,
    choices: [
      ...AD_AMOUNTS.filter((coins) => coins <= have).map((coins) => option({ kind: 'ads', coins }, `${coins} ${spent > 0 ? 'more ' : ''}coins (${reachWords(spent + coins, voters)})`)),
      option({ kind: 'list' }, 'Back'),
    ],
  };
}

/** What's left of the campaign, for the warning. */
function stillToWin(story: StoryState): string {
  const left = townsLeft(story).length;
  if (left > 0) return ` So do the ${left === 1 ? 'town' : `${left} towns`} nobody has won yet, and the capital.`;
  return campaignTowns(story).length > 0 && debated(story) === null ? " So does the capital: you haven't had your debate." : '';
}

/** The warning before the vote: what losing means, the player's own property included. */
export function voteMenu(world: WorldState, story: StoryState, towns: readonly { id: string; name: string }[]): Menu {
  const open = backers(world, story).filter((b) => !boughtFor(story, b.id)).length;
  const mine = Object.values(world.markets).filter((m) => m.ownerId === PLAYER_ID && towns.some((t) => m.buildingId.startsWith(`${t.id}/`))).length;
  const names = towns.map((t) => t.name).join(' and ');
  return {
    line: `There's no going back after this.${open > 0 ? ` Everyone still on the list goes to ${rivalName(story)}.` : ''}${stillToWin(story)} If you lose, the cloud reaches ${names}, and everything there is wrecked${mine > 0 ? `, including the ${mine === 1 ? 'business' : `${mine} businesses`} you own there` : ''}. Hold the election now?`,
    choices: [option({ kind: 'vote' }, 'Hold the election!'), option({ kind: 'list' }, 'Wait, not yet')],
  };
}

// --- the vote ---

/** The rival as a person in the world: broke, homeless and unemployed, until the ending says otherwise. */
export function rivalPerson(story: StoryState, world: WorldState, townId: string): PersonState {
  const rival = rivalOf(story);
  return {
    ...createPerson(rival?.name ?? 'Your rival', 'unemployed', 0, null, { ambition: 1, ruthlessness: 1, nerve: 0.6 }, townId),
    arrivedDay: world.day,
    ...(rival ? { look: rival.look } : {}),
  };
}

/** Everybody votes. Returns the world with its new President and the rival living in it, and the story with the result. */
export function holdElection(world: WorldState, story: StoryState): { world: WorldState; story: StoryState; result: PresidentialResult } {
  const rivalTown = 'tin-street';
  const rival = rivalPerson(story, world, rivalTown);
  const everyone: Record<string, PersonState> = { ...world.people, [RIVAL_ID]: rival };
  // For the vote only: the same policies and the same shop-window wealth, and money for the bids already settled.
  const purse = 1_000_000;
  const dressed = {
    ...everyone,
    [PLAYER_ID]: { ...everyone[PLAYER_ID], bank: purse, jailedUntil: null },
    [RIVAL_ID]: { ...rival, bank: purse, traits: everyone[PLAYER_ID].traits },
  };
  const random = new SeededRandom((world.rngSeed ^ 0x10e1ec7) >>> 0);
  const voters = Object.keys(world.people).filter((id) => id !== PLAYER_ID && world.people[id].jailedUntil === null).sort();
  for (let i = voters.length - 1; i > 0; i--) {
    const j = Math.floor(random.next() * (i + 1));
    [voters[i], voters[j]] = [voters[j], voters[i]];
  }
  const share = Math.floor((voters.length * RACE_RULES.storyBackerPercent) / 100);
  const told: Record<string, string> = {};
  const list = backers(world, story);
  const workingFor = (b: Backer) => (boughtFor(story, b.id)?.byPlayer ? PLAYER_ID : RIVAL_ID);
  const storyBackers = list.filter((b) => !b.gangId);
  storyBackers.forEach((b, i) => voters.slice(i * share, (i + 1) * share).forEach((id) => (told[id] = workingFor(b))));
  Object.assign(told, campaignVotes(world, story, told));
  const price = (b: Backer) => Math.max(1, boughtFor(story, b.id)?.paid || rivalBid(story, b));
  const companyId = mediaCompany(world) ?? 'printers';
  const { result: counted } = runPresidentialElection({
    day: world.day,
    seed: Math.floor(random.next() * 0xffffffff),
    people: dressed,
    gangs: world.gangs,
    candidates: [PLAYER_ID, RIVAL_ID],
    bids: list.filter((b) => b.gangId).map((b) => ({ gangId: b.gangId!, candidateId: workingFor(b), amount: price(b) })),
    previous: presidentOf(world),
    relationships: world.relationships ?? {},
    told,
    ads: [
      { candidateId: PLAYER_ID, companyId, coins: playerAds(story) },
      { candidateId: RIVAL_ID, companyId, coins: rivalAds(story) },
    ] satisfies ElectionAds[],
  });
  const result: PresidentialResult = { ...counted, backings: [...storyBackers.map((b) => ({ gangId: b.id, candidateId: workingFor(b), amount: price(b) })), ...counted.backings] };
  const won = result.winner === PLAYER_ID;
  const { presidentialCampaign: _plan, ...rest } = world;
  const next: WorldState = { ...rest, people: everyone, president: { id: won ? PLAYER_ID : RIVAL_ID, since: world.day } };
  const votes = (id: string) => String(result.tally.find((c) => c.id === id)?.votes ?? 0);
  const noted = [
    [RESULT_KEY, won ? 'won' : 'lost'],
    ['ch10-votes', votes(PLAYER_ID)],
    ['ch10-rival-votes', votes(RIVAL_ID)],
  ].reduce((s, [key, value]) => withNote(s, key, value), story);
  return {
    world: record(next, [{ type: 'presidential-election', marketId: null, ownerId: null, ...result }]),
    story: markDone(noted, CHAPTER_10_BEATS.voted),
    result,
  };
}

export const wonElection = (story: StoryState): boolean => story.choices[RESULT_KEY] === 'won';

/** The last scene of the story, once the votes are in. */
export function nextChapter10Scene(story: StoryState, player: MadeCharacter): StagedScene | null {
  if (story.chapter !== 10 || !isDone(story, CHAPTER_10_BEATS.voted) || isStoryOver(story) || !COUNCIL_BUILDING) return null;
  const ids = { player: PLAYER_ID, rival: RIVAL_ID, chief: POLICE_CHIEF.id };
  const score = { votes: story.choices['ch10-votes'] ?? '0', rivalVotes: story.choices['ch10-rival-votes'] ?? '0' };
  return {
    beatId: CHAPTER_10_BEATS.ending,
    buildingId: COUNCIL_BUILDING.id,
    actorIds: [POLICE_CHIEF.id, RIVAL_ID],
    lines: (wonElection(story) ? PLAYER_WINS : RIVAL_WINS).map(({ speaker, text }) => ({ speakerId: ids[speaker], text: words(text, story, player, score) })),
  };
}
export const isChapter10Scene = (scene: StagedScene): boolean => scene.beatId === CHAPTER_10_BEATS.ending;
export const playedChapter10Scene = (story: StoryState): StoryState => markDone(story, CHAPTER_10_BEATS.ending);

// --- after the vote ---

/** The towns in the cloud's way: the two the player knows best. */
export const CLOUD_TOWNS: readonly string[] = [CHAPTER_2_TOWN, CHAPTER_3_TOWN];
const CLOUD_DAY_KEY = 'ch10-cloud-day';
/** How long the ruins of homes and empty shops lie before they're rebuilt: from this many days, over this many. (A wrecked business stands again when the builders have repaired it.) */
const RUINS_LAST = { from: 7, over: 21 } as const;

/** The rival, as President, lets the cloud through: they move into the capital, and take what it leaves. Once only. */
export function letCloudThrough(world: WorldState, story: StoryState): { world: WorldState; story: StoryState; event: ToxicCloudEvent | null } {
  if (wonElection(story) || story.choices[CLOUD_DAY_KEY] !== undefined || !world.people[RIVAL_ID]) return { world, story, event: null };
  const capital = COUNCIL_BUILDING?.townId ?? world.people[RIVAL_ID].townId;
  const moved = { ...world, people: { ...world.people, [RIVAL_ID]: { ...world.people[RIVAL_ID], townId: capital } } };
  const { world: after, event } = toxicCloud(moved, CLOUD_TOWNS, RIVAL_ID);
  return { world: after, story: withNote(story, CLOUD_DAY_KEY, String(world.day)), event };
}

/** Whether a building in the cloud's towns still lies in ruins on this day (for one with a business in it, that's up to the builders). */
export function inCloudRuins(story: StoryState, building: { id: string; townId: string }, day: number): boolean {
  const hit = story.choices[CLOUD_DAY_KEY];
  if (hit === undefined || !CLOUD_TOWNS.includes(building.townId)) return false;
  let hash = 0;
  for (const c of building.id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return day < Number(hit) + RUINS_LAST.from + (hash % RUINS_LAST.over);
}

/** What the rival says in the street, once they're just another person in the world. */
export function rivalSays(world: WorldState, story: StoryState, player: MadeCharacter): string | null {
  if (!isStoryOver(story) || !world.people[RIVAL_ID]) return null;
  const lines = wonElection(story) ? RIVAL_BROKE : RIVAL_RICH;
  return words(lines[world.day % lines.length], story, player);
}

/** How the story ends, in the last notice. */
export const endingNotice = (story: StoryState, player: MadeCharacter, event: ToxicCloudEvent | null): string =>
  words(event ? AFTER_LOSS : AFTER_WIN, story, player, { dead: event?.dead ?? 0, survivors: event?.survivors ?? 0, towns: CLOUD_TOWNS.map((t) => TOWNS[t].name).join(' and ') });

export function chapter10Objective(world: WorldState, story: StoryState): Objective | null {
  if (!COUNCIL_BUILDING || story.chapter !== 10 || isStoryOver(story)) return null;
  if (!isRaceOn(story)) return { text: 'Goal: hear the result at the election desk.', targets: [{ buildingId: COUNCIL_BUILDING.id }] };
  const begun = isDone(story, CHAPTER_10_BEATS.desk);
  const campaign = campaignObjective(world, story);
  if (begun && campaign) return campaign;
  const list = backers(world, story);
  const mine = list.filter((b) => boughtFor(story, b.id)?.byPlayer).length;
  return {
    text: begun ? `Goal: win the election. ${mine} of ${list.length} backers are yours. Hold the vote at the Police Chief's desk.` : "Goal: run for President. Talk to the Police Chief outside the Presidential building.",
    targets: [{ buildingId: COUNCIL_BUILDING.id }],
  };
}
