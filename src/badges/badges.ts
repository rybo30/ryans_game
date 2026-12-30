/**
 * Badges (the user, 2026-12-25): side successes, earned by living in the
 * world any way the player likes. Most are read straight from the world;
 * a few need counting as they happen (`BadgeCount`). Once earned, a badge
 * is kept for good, whatever is lost afterwards. They sit on top of the
 * game like the story does: nothing in the simulation reads them. No
 * Phaser code here.
 */

import { CREATURES, isLegendary } from '../creatures/creatures';
import { gangLedByPlayer } from '../simulation/gangBoss';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { portfolioOf, type Portfolio } from '../simulation/portfolio';
import type { WorldEvent, WorldState } from '../simulation/world';
import type { StoryState } from '../story/storyState';
import { buildingById, buildingsInWorld, type WorldBuilding } from '../world/worldMap';
import { wallsBroken } from '../world/wallRepair';
import type { TileChange } from '../world/destruction';

/** Things that only count as they happen. */
export const BADGE_COUNTS = ['pitWins', 'warsWon', 'guardWins', 'defended', 'rescued', 'townsFlattened', 'looked', 'overheard', 'gaveIn', 'heldOut', 'assassinations'] as const;
export type BadgeCount = (typeof BADGE_COUNTS)[number];

export interface BadgeState {
  /** The day each badge was earned, by id. */
  earned: Readonly<Record<string, number>>;
  counts: Readonly<Partial<Record<BadgeCount, number>>>;
}

export const NO_BADGES: BadgeState = { earned: {}, counts: {} };

/** What a badge can look at. */
interface Scene {
  world: WorldState;
  story: StoryState;
  count: (what: BadgeCount) => number;
  money: Portfolio;
}

export interface Badge {
  id: string;
  group: string;
  name: string;
  /** How to get it. */
  how: string;
  /** Said when it's earned. */
  won: string;
  /** Not named, or explained, until it's earned. */
  secret?: true;
  /** How far along the player is, and how far there is to go. */
  progress: (s: Scene) => readonly [number, number];
}

/** How many of the subplots there are to see (story/subplotDeck.ts and wStoryDeck.ts; checked in the tests). */
export const SUBPLOTS_TO_SEE = 16;
/** The shortest street that counts as one. */
const LEAST_STREET = 5;
const TERRITORY = { wars: 2, towns: 3 };

const counted = (what: BadgeCount, need: number) => (s: Scene) => [s.count(what), need] as const;
const either = (yes: boolean) => [yes ? 1 : 0, 1] as const;
const creaturesOf = (s: Scene) => [...(s.world.people[PLAYER_ID]?.creatures ?? []), ...(s.world.people[PLAYER_ID]?.kennel?.creatures ?? []), ...Object.values(s.world.markets).flatMap((m) => (m.ownerId === PLAYER_ID && m.guard ? [m.guard] : []))];
const playerOwns = (s: Scene, kind: string) => Object.values(s.world.markets).some((m) => m.ownerId === PLAYER_ID && m.kind === kind);
const homesOwned = (s: Scene) => Object.entries(s.world.property).filter(([id, p]) => p.ownerId === PLAYER_ID && buildingById(id).kind === 'home').length;
/** Subplots the player took a hand in (or was at least there for). */
const subplotsSeen = (s: Scene) => Object.values(s.story.subplots ?? {}).filter((m) => m.ending !== 'ignored' && m.ending !== 'dropped').length;

const FOR_SALE: readonly WorldBuilding['kind'][] = ['home', 'storefront', 'farm', 'warehouse', 'depot', 'mine', 'factory'];

/** The buildings along each street of a town, both sides of the road (leaving out the council's own). */
export function streetsOf(world: Pick<WorldState, 'built'>, townId: string): WorldBuilding[][] {
  const streets = new Map<number, WorldBuilding[]>();
  for (const b of buildingsInWorld(townId, world.built ?? {})) {
    if (!FOR_SALE.includes(b.kind)) continue;
    // The road runs two and a half tiles out from every door, whichever way the door faces.
    const road = b.door.y + (b.door.y === b.y ? -2.5 : 2.5);
    streets.set(road, [...(streets.get(road) ?? []), b]);
  }
  return [...streets.values()];
}

/** The street the player owns most of: how many of its buildings are theirs, out of how many. */
function bestStreet(s: Scene): readonly [number, number] {
  const mine = Object.entries(s.world.property).filter(([, p]) => p.ownerId === PLAYER_ID).map(([id]) => id);
  const towns = new Set(mine.map(townOfBuilding));
  let best: readonly [number, number] = [0, LEAST_STREET];
  for (const town of towns) {
    for (const street of streetsOf(s.world, town)) {
      if (street.length < LEAST_STREET) continue;
      const owned = street.filter((b) => mine.includes(b.id)).length;
      if (owned / street.length > best[0] / best[1]) best = [owned, street.length];
    }
  }
  return best;
}

const turfTowns = (s: Scene): number => {
  const gang = gangLedByPlayer(s.world.gangs);
  return new Set(Object.keys(gang?.rackets ?? {}).flatMap((id) => (s.world.markets[id] ? [townOfBuilding(s.world.markets[id].buildingId)] : []))).size;
};

/** Every business paying a gang: how many pay the player's, out of all of them. It has to be a real spread of towns. */
function wholeMap(s: Scene): readonly [number, number] {
  const gang = gangLedByPlayer(s.world.gangs);
  const all = Object.values(s.world.gangs).reduce((n, g) => n + Object.keys(g.rackets).length, 0);
  const mine = gang ? Object.keys(gang.rackets).length : 0;
  const need = Math.max(1, all);
  return [turfTowns(s) >= TERRITORY.towns ? mine : Math.min(mine, need - 1), need];
}

const pit = (need: number, id: string, name: string, won: string): Badge => ({ id, group: 'The pits', name, how: `Win ${need} fights in the pits.`, won, progress: counted('pitWins', need) });

const hit = (need: number, id: string, name: string, won: string): Badge => ({ id, group: 'Assassinations', name, how: `Assassinate ${need} people yourself. (Hiring somebody doesn’t count.)`, won, progress: counted('assassinations', need) });

export const BADGES: readonly Badge[] = [
  // Money.
  { id: 'worth-1k', group: 'Money', name: 'Not Poor', how: 'Be worth 1,000 coins after your debts.', won: 'You can now afford to be ill.', progress: (s) => [s.money.totalAssets - s.money.totalOwed, 1_000] },
  { id: 'worth-10k', group: 'Money', name: 'New Friends', how: 'Be worth 10,000 coins after your debts.', won: 'Everyone laughs at your jokes now.', progress: (s) => [s.money.totalAssets - s.money.totalOwed, 10_000] },
  { id: 'worth-50k', group: 'Money', name: 'Self-Made', how: 'Be worth 50,000 coins after your debts.', won: 'You did it all yourself, apart from everyone who did it.', progress: (s) => [s.money.totalAssets - s.money.totalOwed, 50_000] },
  { id: 'assets-100k', group: 'Money', name: 'It’s Only Money', how: 'Own 100,000 coins’ worth of things, owed or not.', won: 'That’s money’s favourite thing for people with lots of it to say.', progress: (s) => [s.money.totalAssets, 100_000] },
  { id: 'debt', group: 'Money', name: 'Too Big to Fail', how: '', secret: true, won: 'You owe 10,000 coins. The bank now worries about YOU.', progress: (s) => [s.money.totalOwed, 10_000] },
  // Property.
  { id: 'street', group: 'Property', name: 'My Street', how: `Own every building on a street (${LEAST_STREET} or more, both sides; the council’s don’t count).`, won: 'You can walk home without leaving home.', progress: bestStreet },
  { id: 'slumlord', group: 'Property', name: 'Slumlord', how: 'Own 10 homes.', won: 'The roof’s SUPPOSED to do that.', progress: (s) => [homesOwned(s), 10] },
  { id: 'five-shops', group: 'Property', name: 'One More Won’t Hurt', how: 'Own 5 businesses at once.', won: 'How many shops do you NEED?', progress: (s) => [s.money.owned.length, 5] },
  { id: 'press', group: 'Property', name: 'Freedom of the Press', how: 'Own a printing press.', won: 'You look wonderful in today’s paper. You always will.', progress: (s) => either(playerOwns(s, 'press')) },
  { id: 'bank', group: 'Property', name: 'Easier Than Robbing One', how: 'Own a bank.', won: 'Now you can turn YOURSELF down for a loan.', progress: (s) => either(playerOwns(s, 'bank')) },
  // Guards.
  { id: 'guard-1', group: 'On guard', name: 'Beware of the Tortoise', how: 'Have a creature on guard see off a gang.', won: 'It kept a trouser leg. Let it have this.', progress: counted('guardWins', 1) },
  { id: 'guard-25', group: 'On guard', name: 'Employee of the Month', how: 'Have your guards win 25 fights.', won: 'There’s a photo by the till. It’s mostly teeth.', progress: counted('guardWins', 25) },
  { id: 'defend-5', group: 'On guard', name: 'We’re Closed', how: 'Chase a gang from your own door yourself, 5 times.', won: 'They were just BROWSING.', progress: counted('defended', 5) },
  { id: 'rescue', group: 'On guard', name: 'Give Me Back My Rhino', how: 'Win back a guard that a gang took.', won: 'It pretended not to have missed you.', progress: counted('rescued', 1) },
  // Creatures.
  { id: 'kinds-12', group: 'Creatures', name: 'Mouths to Feed', how: 'Own 12 different kinds of creature at once.', won: 'None of them like the same food.', progress: (s) => [new Set(creaturesOf(s).map((c) => c.speciesId)).size, Math.min(12, CREATURES.length)] },
  { id: 'raised', group: 'Creatures', name: 'Raised It Yourself', how: 'Get an ordinary creature to level 50. (Legendaries were born showing off.)', won: 'Legendary? No. It just works harder.', progress: (s) => [Math.max(0, ...creaturesOf(s).filter((c) => !isLegendary(c.speciesId)).map((c) => c.level)), 50] },
  // The pits.
  pit(10, 'pit-10', 'Pit Stop', 'The crowd knows your name. They’re saying it wrong.'),
  pit(20, 'pit-20', 'Pit of Despair', 'Somebody else’s despair, for once.'),
  pit(30, 'pit-30', 'Pit Boss', 'They’ve named a sandwich after you. It’s mostly crust.'),
  pit(40, 'pit-40', 'Bottomless Pit', 'They’ve started charging people to lose to you.'),
  pit(50, 'pit-50', 'The Pits', 'There’s nobody left to embarrass.'),
  // Assassinations.
  hit(5, 'hit-5', 'It Was Like That When I Got Here', 'Five funerals. You sent flowers to all of them, which was a mistake.'),
  hit(10, 'hit-10', 'People Person', 'You’ve met so many people. Briefly.'),
  hit(25, 'hit-25', 'Dead Good at It', 'The undertaker has started giving you a loyalty card.'),
  hit(100, 'hit-100', 'Housing Crisis Solved', 'A hundred homes have come free. Rents went up anyway.'),
  // Gangs.
  { id: 'boss', group: 'Gangs', name: 'Management Material', how: 'Lead a gang.', won: 'You’ll need a slogan, a hat, and somebody to blame.', progress: (s) => either(gangLedByPlayer(s.world.gangs) !== null) },
  { id: 'war-1', group: 'Gangs', name: 'Creative Differences', how: 'Win a gang war as the boss.', won: 'It was about respect. It was about money.', progress: counted('warsWon', 1) },
  {
    id: 'territory', group: 'Gangs', name: 'Franchise', how: `Win ${TERRITORY.wars} gang wars as the boss, and have your gang collecting in ${TERRITORY.towns} towns.`, won: 'Same great threats, now in more places.',
    progress: (s) => (s.count('warsWon') < TERRITORY.wars ? [s.count('warsWon'), TERRITORY.wars + TERRITORY.towns] : [TERRITORY.wars + Math.min(TERRITORY.towns, turfTowns(s)), TERRITORY.wars + TERRITORY.towns]),
  },
  { id: 'whole-map', group: 'Gangs', name: 'Monopoly', how: `Lead the only gang anyone pays, anywhere (in ${TERRITORY.towns} towns or more).`, won: 'There’s nobody left to blame it on.', progress: wholeMap },
  // Out and about.
  { id: 'subplots-5', group: 'Out and about', name: 'Can’t Walk Past', how: 'See 5 different subplots through.', won: 'It was none of your business. That’s what made it good.', progress: (s) => [subplotsSeen(s), 5] },
  { id: 'subplots-all', group: 'Out and about', name: 'Everybody’s Business', how: `See all ${SUBPLOTS_TO_SEE} subplots through.`, won: 'People have started crossing the road.', progress: (s) => [subplotsSeen(s), SUBPLOTS_TO_SEE] },
  { id: 'look-15', group: 'Out and about', name: 'Nosy', how: 'Look closer at 15 things left in the street.', won: 'You read the card on the flowers. ALL the flowers.', progress: counted('looked', 15) },
  { id: 'hear-40', group: 'Out and about', name: 'All Ears', how: 'Hear 40 bits of gossip.', won: 'You didn’t hear it from anyone. You heard it from everyone.', progress: counted('overheard', 40) },
  { id: 'union-hero', group: 'Out and about', name: 'Union Hero', how: 'Get an owner to give in to a strike or a boycott.', won: 'They’ve written a song about you. It’s very long.', progress: counted('gaveIn', 1) },
  { id: 'union-buster', group: 'Out and about', name: 'Union Buster', how: 'Help an owner beat a strike or a boycott.', won: 'They’ve written a song about you. It’s very short.', progress: counted('heldOut', 1) },
  { id: 'council', group: 'Out and about', name: 'Public Servant', how: 'Win a seat on a town council.', won: 'You serve the public. With what, they’ll find out.', progress: (s) => either(s.world.politicians[PLAYER_ID] !== undefined) },
  { id: 'president', group: 'Out and about', name: 'What’s the Worst That Could Happen', how: 'Become County President.', won: 'Everything’s your fault now. Congratulations!', progress: (s) => either(s.world.president?.id === PLAYER_ID) },
  { id: 'flatten', group: 'Out and about', name: 'Urban Planning', how: '', secret: true, won: 'You flattened an entire town in one move. Rents there are expected to rise.', progress: counted('townsFlattened', 1) },
  { id: 'broke', group: 'Out and about', name: 'Zero', how: '', secret: true, won: 'Not one coin, and you were worth 1,000 once. Easy come.', progress: (s) => either(s.money.totalAssets === 0) },
];

/** How far along each badge is now, never past the end. */
export function badgeProgress(badges: BadgeState, world: WorldState, story: StoryState): { badge: Badge; have: number; need: number; day: number | null }[] {
  const scene: Scene = { world, story, count: (what) => badges.counts[what] ?? 0, money: portfolioOf(world) };
  return BADGES.map((badge) => {
    const [have, need] = badge.progress(scene);
    return { badge, have: Math.max(0, Math.min(have, need)), need, day: badges.earned[badge.id] ?? null };
  });
}

/** Any badges just earned, and the record with them in. */
export function awardBadges(badges: BadgeState, world: WorldState, story: StoryState): { badges: BadgeState; won: Badge[] } {
  const won = badgeProgress(badges, world, story)
    .filter(({ badge, have, need, day }) => day === null && have >= need && (badge.id !== 'broke' || badges.earned['worth-1k'] !== undefined))
    .map(({ badge }) => badge);
  if (won.length === 0) return { badges, won };
  return { badges: { ...badges, earned: { ...badges.earned, ...Object.fromEntries(won.map((b) => [b.id, world.day])) } }, won };
}

export function tally(badges: BadgeState, what: BadgeCount, by = 1): BadgeState {
  return by === 0 ? badges : { ...badges, counts: { ...badges.counts, [what]: (badges.counts[what] ?? 0) + by } };
}

/** An older save's badges, with the people the player had already assassinated counted (the world has kept its own count of those since they last died). */
export function withPastHits(badges: BadgeState, world: WorldState): BadgeState {
  return badges.counts.assassinations === undefined ? tally(badges, 'assassinations', world.people[PLAYER_ID]?.hits ?? 0) : badges;
}

/** Counts what a day's events did for the player: fights their guards won, and wars their gang won with them as its boss. */
export function tallyEvents(badges: BadgeState, events: readonly WorldEvent[], world: WorldState): BadgeState {
  const gangId = gangLedByPlayer(world.gangs)?.id;
  const guards = events.filter((e) => e.type === 'guard-fight' && e.ownerId === PLAYER_ID && e.winner !== 'gang' && !e.inPerson).length;
  const wars = events.filter((e) => e.type === 'gang-war' && e.act === 'won' && gangId !== undefined && (e.side === 'attack' ? e.attackerId : e.defenderId) === gangId).length;
  return tally(tally(badges, 'guardWins', guards), 'warsWon', wars);
}

/** Whether one blast brought down every building in some town. */
export function flattenedTown(world: Pick<WorldState, 'built' | 'towns'>, changes: readonly TileChange[], townId: string | null): boolean {
  if (!townId) return false;
  const buildings = buildingsInWorld(townId, world.built ?? {});
  return buildings.length > 0 && buildings.every((b) => wallsBroken(b, changes));
}

/** The badge page: what's been earned first in each group, then what's still to come. */
export function badgePage(badges: BadgeState, world: WorldState, story: StoryState): { summary: string[]; sections: { title: string; lines: string[] }[] } {
  const all = badgeProgress(badges, world, story);
  const earned = all.filter((b) => b.day !== null).length;
  const groups = [...new Set(BADGES.map((b) => b.group))];
  const number = (n: number) => String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, ',');
  return {
    summary: [`${earned} of ${BADGES.length} badges`],
    sections: groups.map((group) => ({
      title: group,
      lines: all
        .filter((b) => b.badge.group === group)
        .sort((a, b) => Number(b.day !== null) - Number(a.day !== null))
        .map(({ badge, have, need, day }) => {
          if (day !== null) return `★ ${badge.name} (day ${day}): ${badge.won}`;
          if (badge.secret) return '☆ ???: a secret';
          return `☆ ${badge.name}: ${badge.how}${need > 1 ? ` ${number(have)}/${number(need)}` : ''}`;
        }),
    })),
  };
}

/** Reads the badges from a save. Ones the game no longer has are dropped. */
export function parseBadges(raw: unknown): BadgeState {
  if (raw === undefined) return NO_BADGES;
  if (typeof raw !== 'object' || raw === null) throw new Error('badges is not an object');
  const { earned = {}, counts = {} } = raw as { earned?: unknown; counts?: unknown };
  const numbers = (value: unknown, known: readonly string[], what: string): Record<string, number> => {
    if (typeof value !== 'object' || value === null) throw new Error(`badges.${what} is not an object`);
    return Object.fromEntries(
      Object.entries(value).filter(([key]) => known.includes(key)).map(([key, n]) => {
        if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Error(`badges.${what}.${key} is not a whole number`);
        return [key, n];
      }),
    );
  };
  return { earned: numbers(earned, BADGES.map((b) => b.id), 'earned'), counts: numbers(counts, BADGE_COUNTS, 'counts') };
}
