/**
 * What the player can do at an empty storefront: buy the building, or open a
 * business in it (see simulation/storefrontOpening.ts). This file offers the
 * choices and words the replies; the actions are in the simulation. The
 * purchase itself is the building menu's (buildingMenu.ts), so buying here
 * works exactly as it does from the B panel. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { kindInfo } from './buildingLabels';
import { LOAN_RULES, savingsOf } from '../simulation/bankSimulation';
import { overWords } from './loanWords';
import { openingBasePrice, openingCost } from '../simulation/businessSimulation';
import { buildingInfo } from '../simulation/landlord';
import { knownAs, PLAYER_ID, townOfBuilding } from '../simulation/people';
import { loanOffer, noShare, PLAYER_RULES, priceOf, sharePrice, unsellable } from '../simulation/playerActions';
import { payQuestion, termQuestion } from './playerTalk';
import { isOpenableKind, OPENABLE_NAMES, openingOptions, type OpenableKind, type OpeningOption, type OpenOutcome } from '../simulation/storefrontOpening';
import type { WorldState } from '../simulation/world';
import { buildingById, floorsOf, floorUnits, readFloorUnitId, TOWNS } from '../world/worldMap';
import { buyChoiceId, downChoiceId } from './buildingMenu';
import { clearLandChoice, floorsChoice } from './developMenu';

/** What a choice in the storefront menus means. */
export type StorefrontChoice =
  | { kind: 'menu'; buildingId: string }
  | { kind: 'floors'; buildingId: string; page: number }
  | { kind: 'home'; buildingId: string }
  | { kind: 'pay'; buildingId: string }
  | { kind: 'open-menu'; buildingId: string }
  | { kind: 'open'; buildingId: string; businessKind: OpenableKind }
  | { kind: 'talk'; personId: string }
  | { kind: 'knock'; personId: string }
  | { kind: 'pay-menu'; marketId: string; share: boolean }
  | { kind: 'cash'; marketId: string; share: boolean }
  | { kind: 'term-menu'; marketId: string; share: boolean; downPercent: number }
  | { kind: 'loan'; marketId: string; share: boolean; downPercent: number; termDays: number }
  | { kind: 'service'; service: DoorService }
  | { kind: 'done' };

/**
 * What a creature business does for the player at its door (the user,
 * 2026-12-20: walk up to the vet, the pit, the creature store and the rest and
 * use them). Each opens the same page of the creatures panel (C) as before.
 */
export type DoorService = 'heal' | 'shop' | 'pit-shop' | 'buy-creature' | 'sell-creature' | 'kennel' | 'fights';
const DOOR_SERVICES: readonly DoorService[] = ['heal', 'shop', 'pit-shop', 'buy-creature', 'sell-creature', 'kennel', 'fights'];

/** The services at a business's door, first in its menu, with their labels. */
export function doorServices(kind: string): { service: DoorService; label: string }[] {
  switch (kind) {
    case 'vet':
      return [{ service: 'heal', label: 'Heal your creatures' }];
    case 'creatureStore':
      return [
        { service: 'shop', label: 'Shop for food, healing and treats' },
        { service: 'buy-creature', label: 'Buy a creature' },
        { service: 'sell-creature', label: 'Sell a creature' },
      ];
    case 'kennel':
      return [{ service: 'kennel', label: 'Board or fetch creatures' }];
    case 'pit':
      return [
        { service: 'fights', label: 'Enter the pit: fight, or bet on tonight\'s bouts' },
        { service: 'pit-shop', label: 'Buy something for the next fight' },
      ];
    default:
      return [];
  }
}

const PREFIX = 'storefront';
const which = (share: boolean) => (share ? 'share' : 'whole');

function choiceId(c: StorefrontChoice): string {
  switch (c.kind) {
    case 'menu':
      return `${PREFIX}|menu|${c.buildingId}`;
    case 'floors':
      return `${PREFIX}|floors|${c.buildingId}|${c.page}`;
    case 'home':
      return `${PREFIX}|home|${c.buildingId}`;
    case 'pay':
      return `${PREFIX}|pay|${c.buildingId}`;
    case 'open-menu':
      return `${PREFIX}|open-menu|${c.buildingId}`;
    case 'open':
      return `${PREFIX}|open|${c.buildingId}|${c.businessKind}`;
    case 'talk':
      return `${PREFIX}|talk|${c.personId}`;
    case 'knock':
      return `${PREFIX}|knock|${c.personId}`;
    case 'pay-menu':
      return `${PREFIX}|paymenu|${which(c.share)}|${c.marketId}`;
    case 'cash':
      return `${PREFIX}|cash|${which(c.share)}|${c.marketId}`;
    case 'term-menu':
      return `${PREFIX}|termmenu|${which(c.share)}|${c.downPercent}|${c.marketId}`;
    case 'loan':
      return `${PREFIX}|loan|${which(c.share)}|${c.downPercent}|${c.termDays}|${c.marketId}`;
    case 'service':
      return `${PREFIX}|service|${c.service}`;
    case 'done':
      return `${PREFIX}|done`;
  }
}

/** The choice a menu option stands for, or null if it isn't one of these. */
export function readStorefrontChoice(id: string): StorefrontChoice | null {
  const parts = id.split('|');
  const [prefix, op, buildingId, kind] = parts;
  if (prefix !== PREFIX) return null;
  if (op === 'done') return { kind: 'done' };
  if (op === 'service') return DOOR_SERVICES.includes(buildingId as DoorService) ? { kind: 'service', service: buildingId as DoorService } : null;
  // Buying a business or share: "storefront|paymenu|whole|<id>", "...|cash|...", "...|termmenu|whole|<down>|<id>", "...|loan|whole|<down>|<days>|<id>".
  if (op === 'paymenu' || op === 'cash') {
    const marketId = parts[3];
    if (!marketId || (parts[2] !== 'whole' && parts[2] !== 'share')) return null;
    return op === 'cash' ? { kind: 'cash', marketId, share: parts[2] === 'share' } : { kind: 'pay-menu', marketId, share: parts[2] === 'share' };
  }
  if (op === 'termmenu' && parts.length === 5) return { kind: 'term-menu', share: parts[2] === 'share', downPercent: Number(parts[3]), marketId: parts[4] };
  if (op === 'loan' && parts.length === 6) return { kind: 'loan', share: parts[2] === 'share', downPercent: Number(parts[3]), termDays: Number(parts[4]), marketId: parts[5] };
  if (op === 'talk' && buildingId) return { kind: 'talk', personId: buildingId };
  if (op === 'knock' && buildingId) return { kind: 'knock', personId: buildingId };
  if (!buildingId) return null;
  if (op === 'menu') return { kind: 'menu', buildingId };
  if (op === 'floors') return { kind: 'floors', buildingId, page: Math.max(0, Math.floor(Number(kind) || 0)) };
  if (op === 'home') return { kind: 'home', buildingId };
  if (op === 'pay') return { kind: 'pay', buildingId };
  if (op === 'open-menu') return { kind: 'open-menu', buildingId };
  if (op === 'open' && kind && isOpenableKind(kind)) return { kind: 'open', buildingId, businessKind: kind };
  return null;
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The first menu at an empty storefront: open a business here, or buy the building. */
export function storefrontMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } {
  const info = buildingInfo(world, buildingId);
  const town = TOWNS[info.townId]?.name ?? info.townId;
  const owner = info.ownerId === null ? 'the council' : info.ownerId === PLAYER_ID ? 'you' : knownAs(world.people[info.ownerId]);
  const rent = openingBasePrice(info.townId);
  const what = emptyBuildingName(buildingId);
  const choices: ChoiceOption[] = [{ id: choiceId({ kind: 'open-menu', buildingId }), label: what === 'storefront' ? 'Open a business here' : `Open a ${what} here` }];
  if (info.price !== null) choices.push({ id: choiceId({ kind: 'pay', buildingId }), label: `Buy ${whatIsBought(buildingId)} (${coins(info.price)})` });
  choices.push(...buildUp(world, buildingId));
  choices.push({ id: choiceId({ kind: 'done' }), label: 'Never mind' });
  return withBackToFloors(world, buildingId, {
    line: `An empty ${what} in ${town}, owned by ${owner}. A business here would pay about ${coins(rent)} a day in rent.`,
    choices,
  });
}

/** How to pay for the building: cash, or a bank loan on the standard term. */
export function storefrontPayMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } | null {
  const info = buildingInfo(world, buildingId);
  if (info.price === null) return null;
  const price = info.price;
  return {
    line: `Buying ${whatIsBought(buildingId)} costs ${coins(price)}. Its rent comes to you from then on, not to its current owner.`,
    choices: [
      { id: buyChoiceId(buildingId, 100, 0), label: `Pay cash (${coins(price)})` },
      ...LOAN_RULES.downPaymentPercents.map((down) => ({
        // (A mortgage's length is worth choosing.)
        id: LOAN_RULES.yearlyPercents ? downChoiceId(buildingId, down) : buyChoiceId(buildingId, down, LOAN_RULES.termDays[0]),
        label: `Bank loan, ${down}% down (${coins(Math.ceil((price * down) / 100))})`,
      })),
      { id: choiceId(buildingById(buildingId).kind === 'home' ? { kind: 'home', buildingId } : { kind: 'menu', buildingId }), label: 'Back' },
    ],
  };
}

/**
 * "Build floors on top" at a storefront or a home with no floors yet, once its town can only grow up (see
 * developMenu.ts). A high-rise offers it in its list of floors instead.
 */
function buildUp(world: WorldState, buildingId: string): ChoiceOption[] {
  if (buildingById(buildingId).floor !== undefined || highRiseOf(world, buildingId)) return [];
  const up = floorsChoice(world, buildingId);
  return up ? [up] : [];
}

/** What buying a building gets you, in words: the building, or just this storefront or home on a high-rise's floor. */
function whatIsBought(buildingId: string): string {
  const building = buildingById(buildingId);
  if (building.kind === 'home') return 'this home';
  return building.floor !== undefined ? 'this storefront' : 'the building';
}

/** What each kind would cost and make here, the best earners nearby first. */
function optionLabel(o: OpeningOption): string {
  const nearby =
    o.averageProfit !== null
      ? `nearby average ${o.averageProfit} a day (${o.count} in the county)`
      : o.count === 0
        ? 'none in the county yet'
        : 'none with a track record yet';
  if (o.warning) return `${o.name}: can't open, ${o.warning}`;
  return `${o.name}: ${coins(o.cost)} to open, ${nearby}`;
}

/** What an empty building is called: a storefront, or the farm, warehouse, depot, mine or factory it was built as. */
export function emptyBuildingName(buildingId: string): string {
  const kind = buildingById(buildingId).kind;
  return kind === 'mine' ? 'mine head' : kind;
}

/** The kinds of business that can open here, with the county's averages as the guide. */
export function openingMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } {
  const options = openingOptions(world, buildingId);
  const cost = options[0]?.cost ?? openingCost(openingBasePrice(townOfBuilding(buildingId)));
  const savings = savingsOf(world, PLAYER_ID);
  const best = options.find((o) => o.averageProfit !== null);
  const suggestion = best ? ` The best earner nearby is ${OPENABLE_NAMES[best.kind]}, averaging ${best.averageProfit} a day.` : '';
  return {
    line: `What should open here? It costs ${coins(cost)} from your savings (you have ${coins(savings)}).${suggestion} The averages are a guide, not a promise.`,
    choices: [
      ...options.map((o) => ({ id: choiceId({ kind: 'open', buildingId, businessKind: o.kind }), label: optionLabel(o) })),
      { id: choiceId({ kind: 'menu', buildingId }), label: 'Back' },
    ],
  };
}

/**
 * Walking up to a business's door: talk to whoever runs it, or to whoever
 * owns the building, if they're out and in view (`canTalkTo`); buy the
 * building; or, for your own business, a reminder that the B panel runs it.
 */
export function doorMenu(world: WorldState, buildingId: string, canTalkTo: (personId: string) => boolean): { line: string; choices: ChoiceOption[] } {
  const market = Object.values(world.markets).find((m) => m.buildingId === buildingId);
  if (!market) throw new Error(`${buildingId} has no business`);
  const info = buildingInfo(world, buildingId);
  const town = TOWNS[info.townId]?.name ?? info.townId;
  const ownerIsPlayer = market.ownerId === PLAYER_ID;
  const who = (personId: string) => (personId === PLAYER_ID ? 'you' : knownAs(world.people[personId]));
  const landlordIsCouncil = info.ownerId === null;
  const landlordText = landlordIsCouncil ? 'the council' : who(info.ownerId!);
  const name = kindInfo(market).name;
  const choices: ChoiceOption[] = doorServices(market.kind).map((s) => ({ id: choiceId({ kind: 'service', service: s.service }), label: s.label }));

  // Whoever runs the business, and whoever owns the building, always answers the door: they're talked to if they're
  // out and in view, otherwise they call down from upstairs. Buying doesn't need them to be there at all.
  const answer = (personId: string, role: string): ChoiceOption =>
    canTalkTo(personId)
      ? { id: choiceId({ kind: 'talk', personId }), label: `Talk to ${who(personId)}${role}` }
      : { id: choiceId({ kind: 'knock', personId }), label: `Knock for ${who(personId)}${role}` };
  if (!ownerIsPlayer) choices.push(answer(market.ownerId, ''));
  const landlord = info.ownerId;
  if (landlord !== null && landlord !== PLAYER_ID && landlord !== market.ownerId) choices.push(answer(landlord, ", the building's owner"));
  if (!ownerIsPlayer && unsellable(world, market.id) === null) {
    choices.push({ id: choiceId({ kind: 'pay-menu', marketId: market.id, share: false }), label: `Buy the ${name} (${coins(priceOf(world, market.id))})` });
  }
  if (!ownerIsPlayer && noShare(world, market.id) === null) {
    choices.push({ id: choiceId({ kind: 'pay-menu', marketId: market.id, share: true }), label: `Buy a ${PLAYER_RULES.partnerSharePercent}% share (${coins(sharePrice(world, market.id))})` });
  }
  if (info.price !== null) choices.push({ id: choiceId({ kind: 'pay', buildingId }), label: `Buy ${whatIsBought(buildingId)} (${coins(info.price)})` });
  const clearLand = clearLandChoice(world, market.id);
  if (clearLand) choices.push(clearLand);
  choices.push(...buildUp(world, buildingId));
  choices.push({ id: choiceId({ kind: 'done' }), label: 'Never mind' });

  const owner = ownerIsPlayer ? "It's your business: run it from the B panel (R)." : `Run by ${who(market.ownerId)}.`;
  const building = landlordIsCouncil ? 'The council owns the building' : `The building belongs to ${landlordText}`;
  return withBackToFloors(world, buildingId, {
    line: `${capitalise(name)} in ${town}. ${owner} ${building}, and it pays ${coins(market.rent)} a day in rent.`,
    choices,
  });
}

/** How to pay for a business (or a share of one) from its door: cash, or a bank loan with a down payment. */
export function businessPayMenu(world: WorldState, marketId: string, share: boolean): { line: string; choices: ChoiceOption[] } {
  const price = share ? sharePrice(world, marketId) : priceOf(world, marketId);
  return {
    line: payQuestion(world, marketId, share),
    choices: [
      { id: choiceId({ kind: 'cash', marketId, share }), label: `Pay cash (${coins(price)})` },
      ...LOAN_RULES.downPaymentPercents.map((down) => ({
        id: choiceId({ kind: 'term-menu', marketId, share, downPercent: down }),
        label: `Bank loan, ${down}% down (${coins(Math.ceil((price * down) / 100))})`,
      })),
      { id: choiceId({ kind: 'done' }), label: 'Never mind' },
    ],
  };
}

/** How long to take paying a bank loan off, with each term's daily payment. */
export function businessTermMenu(world: WorldState, marketId: string, share: boolean, downPercent: number): { line: string; choices: ChoiceOption[] } {
  return {
    line: termQuestion(world, marketId, share, downPercent),
    choices: [
      ...LOAN_RULES.termDays.map((days) => {
        const offer = loanOffer(world, marketId, share, downPercent, days);
        const short = offer.payment > offer.earns ? ', more than it makes' : '';
        return { id: choiceId({ kind: 'loan', marketId, share, downPercent, termDays: days }), label: `${overWords(days)}: ${coins(offer.payment)} a day${short}` };
      }),
      { id: choiceId({ kind: 'done' }), label: 'Never mind' },
    ],
  };
}

/** What happened when the player tried to open a business, in a line. */
export function openingReply(world: WorldState, buildingId: string, outcome: OpenOutcome): string {
  if (outcome.done) {
    return `You open a ${OPENABLE_NAMES[outcome.kind].toLowerCase()} here for ${coins(outcome.cost)}. Set its prices, wages and staff from the B panel (R).`;
  }
  switch (outcome.reason) {
    case 'not-empty':
      return 'Someone already has a business in here.';
    case 'not-openable':
      return "That kind of business can't open here.";
    case 'no-supply': {
      const option = openingOptions(world, buildingId).find((o) => o.kind === outcome.kind);
      return `It can't open yet: ${option?.warning ?? 'nothing in the area can supply it'}. Supply chains are built from the bottom up.`;
    }
    case 'cannot-afford': {
      const cost = openingCost(openingBasePrice(townOfBuilding(buildingId)));
      return `Opening costs ${coins(cost)}, and you have ${coins(savingsOf(world, PLAYER_ID))} saved.`;
    }
  }
}

// --- high-rises (the user's design, 2026-12-11): walk up to the door and see every storefront and home in it ---

/** Storefronts and homes listed on each page of a high-rise's floors. */
export const FLOORS_PER_PAGE = 8;

/** The building at the bottom of a high-rise a building belongs to (a floor's, or its own), or null if it has no floors on top. */
export function highRiseOf(world: WorldState, buildingId: string): string | null {
  const baseId = readFloorUnitId(buildingId)?.baseId ?? buildingId;
  return floorsOf(baseId, world.built ?? {}) > 1 ? baseId : null;
}

/** Every storefront and home in a high-rise, from the ground floor up, each with its floor. */
export function highRiseUnits(world: WorldState, baseId: string): { buildingId: string; floor: number; home: 'a' | 'b' | null }[] {
  const units: { buildingId: string; floor: number; home: 'a' | 'b' | null }[] = [{ buildingId: baseId, floor: 1, home: null }];
  const top = floorsOf(baseId, world.built ?? {});
  for (let floor = 2; floor <= top; floor++) {
    for (const id of floorUnits(baseId, floor)) units.push({ buildingId: id, floor, home: readFloorUnitId(id)!.home });
  }
  return units;
}

/** Who lives in a home, in a few words: "Ada Pike", "Ada Pike and 2 others", "you", or "nobody". */
function residentsText(world: WorldState, buildingId: string): string {
  const residents = Object.keys(world.people)
    .filter((id) => world.people[id].homeId === buildingId)
    .sort((a, b) => Number(b === PLAYER_ID) - Number(a === PLAYER_ID) || a.localeCompare(b));
  if (residents.length === 0) return 'nobody';
  const first = residents[0] === PLAYER_ID ? 'you' : knownAs(world.people[residents[0]]);
  const more = residents.length - 1;
  return more === 0 ? first : `${first} and ${more} ${more === 1 ? 'other' : 'others'}`;
}

const isHome = (buildingId: string) => buildingById(buildingId).kind === 'home';

/** One line in the list of a high-rise's floors: what's there, and who runs it or lives in it. */
function unitLabel(world: WorldState, unit: { buildingId: string; floor: number; home: 'a' | 'b' | null }): string {
  const where = unit.home ? `Floor ${unit.floor}, home ${unit.home.toUpperCase()}` : `Floor ${unit.floor}`;
  if (isHome(unit.buildingId)) return `${where}: ${residentsText(world, unit.buildingId) === 'nobody' ? 'empty' : `home of ${residentsText(world, unit.buildingId)}`}`;
  const market = Object.values(world.markets).find((m) => m.buildingId === unit.buildingId);
  if (!market) return `${where}: empty storefront`;
  const runner = market.ownerId === PLAYER_ID ? 'yours' : `run by ${knownAs(world.people[market.ownerId])}`;
  return `${where}: ${kindInfo(market).name}, ${runner}`;
}

/** The list of a high-rise's floors: pick a storefront to visit it (buy it, open one), or a home to see who lives there. */
export function floorsMenu(world: WorldState, baseId: string, page = 0): { line: string; choices: ChoiceOption[] } {
  const units = highRiseUnits(world, baseId);
  const floors = floorsOf(baseId, world.built ?? {});
  const pages = Math.max(1, Math.ceil(units.length / FLOORS_PER_PAGE));
  const at = Math.min(Math.max(0, page), pages - 1);
  const shown = units.slice(at * FLOORS_PER_PAGE, (at + 1) * FLOORS_PER_PAGE);
  const stores = units.filter((u) => !isHome(u.buildingId)).length;
  const homes = units.length - stores;
  const town = TOWNS[townOfBuilding(baseId)]?.name ?? townOfBuilding(baseId);
  const choices: ChoiceOption[] = shown.map((u) => ({
    id: choiceId(isHome(u.buildingId) ? { kind: 'home', buildingId: u.buildingId } : { kind: 'menu', buildingId: u.buildingId }),
    label: unitLabel(world, u),
  }));
  if (at + 1 < pages) choices.push({ id: choiceId({ kind: 'floors', buildingId: baseId, page: at + 1 }), label: 'Higher floors' });
  if (at > 0) choices.push({ id: choiceId({ kind: 'floors', buildingId: baseId, page: at - 1 }), label: 'Lower floors' });
  const up = floorsChoice(world, baseId);
  if (up) choices.push(up);
  choices.push({ id: choiceId({ kind: 'done' }), label: 'Never mind' });
  const pageNote = pages > 1 ? ` (page ${at + 1} of ${pages})` : '';
  return {
    line: `A ${floors}-floor building in ${town}: ${stores === 0 ? '' : `${stores} storefront${stores === 1 ? '' : 's'} and `}${homes} home${homes === 1 ? '' : 's'}${pageNote}. Which one?`,
    choices,
  };
}

/** A home, in a high-rise or by itself: who lives there, who owns it, buying it, and building on top of it. */
export function homeMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } {
  const unit = readFloorUnitId(buildingId);
  const info = buildingInfo(world, buildingId);
  const town = TOWNS[info.townId]?.name ?? info.townId;
  const owner = info.ownerId === null ? 'the council' : info.ownerId === PLAYER_ID ? 'you' : knownAs(world.people[info.ownerId]);
  const where = unit ? `Home ${unit.home?.toUpperCase()} on floor ${unit.floor}` : 'A home';
  const living = residentsText(world, buildingId);
  const choices: ChoiceOption[] = [];
  if (info.price !== null) choices.push({ id: choiceId({ kind: 'pay', buildingId }), label: `Buy this home (${coins(info.price)})` });
  choices.push(...buildUp(world, buildingId));
  const base = highRiseOf(world, buildingId);
  if (base) choices.push({ id: choiceId({ kind: 'floors', buildingId: base, page: 0 }), label: 'Back to the floors' });
  choices.push({ id: choiceId({ kind: 'done' }), label: 'Never mind' });
  const rent = info.rent > 0 ? ` Its rent comes to ${coins(info.rent)} a day.` : '';
  return {
    line: `${where}${unit ? ' of a building' : ''} in ${town}. ${living === 'nobody' ? 'Nobody lives here.' : `${capitalise(living)} ${living.includes(' and ') ? 'live' : living === 'you' ? 'live' : 'lives'} here.`} Owned by ${owner}.${rent}`,
    choices,
  };
}

/** A storefront or business menu inside a high-rise gets a way back to the list of floors, before "Never mind". */
function withBackToFloors(world: WorldState, buildingId: string, menu: { line: string; choices: ChoiceOption[] }): { line: string; choices: ChoiceOption[] } {
  const base = highRiseOf(world, buildingId);
  if (!base) return menu;
  const unit = readFloorUnitId(buildingId);
  const back = { id: choiceId({ kind: 'floors', buildingId: base, page: unit ? Math.floor(highRiseUnits(world, base).findIndex((u) => u.buildingId === buildingId) / FLOORS_PER_PAGE) : 0 }), label: 'Back to the floors' };
  const choices = [...menu.choices];
  choices.splice(Math.max(0, choices.length - 1), 0, back);
  return { line: unit ? `Floor ${unit.floor}: ${menu.line}` : menu.line, choices };
}

