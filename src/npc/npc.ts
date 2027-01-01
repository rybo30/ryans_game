import { STARTER_IDS, getSpecies } from '../creatures/creatures';
import type { ChoiceOption } from '../dialogue/Conversation';
import { hasStarter, partyNeedsHealing, type PlayerState } from '../player/playerState';
import type { MarketActionKind } from '../simulation/foodMarketSimulation';
import type { WorldEvent } from '../simulation/world';
import type { CharacterAppearance } from '../world/appearance';
import type { Direction } from '../world/direction';

/**
 * Everything fixed about an NPC: who they are, where they live, and what
 * they can say. Contains no Phaser code so it can later be shared with the
 * world simulation and a multiplayer server.
 */
export interface NpcDefinition {
  /** Stable unique id, also used for texture keys and save data. */
  id: string;
  name: string;
  occupation: string;
  /** Tile the NPC stands on. */
  home: { x: number; y: number };
  /** Direction the NPC faces while idle. */
  facing: Direction;
  appearance: CharacterAppearance;
  dialogue: NpcDialogue;
  /** If set, this NPC offers the player a starter creature until they have one. */
  starterOffer?: StarterOffer;
  /**
   * If set, this NPC heals the player's creatures when talked to while any
   * of them are hurt, and says these lines first. `{creature}` is replaced
   * with the name of the first hurt creature in the party.
   */
  healLines?: readonly string[];
  /**
   * If set, the NPC mentions their latest news from the world simulation
   * (after the first meeting), using the line for that kind of news.
   */
  newsLines?: Partial<Record<NewsKind, string>>;
  /** The world simulation's id for the shop this NPC runs, if any (so we know if it has closed). */
  shopId?: string;
}

/**
 * The kinds of news an NPC can talk about: what they last decided for
 * their shop, being in debt or closed, their latest run-in with a gang,
 * dealings with the police, an offer to buy them out, or taking on or
 * letting go of a worker.
 */
export type NewsKind =
  | MarketActionKind
  | 'in-debt'
  | 'closed'
  | 'paid-gang'
  | 'gang-backed-off'
  | 'robbed'
  | 'wrecked'
  | 'police-offer'
  | 'police-protected'
  | 'police-betrayed'
  | 'buyout-refused'
  | 'sold-shop'
  | 'hired-worker'
  | 'let-worker-go'
  | 'cut-pay'
  | 'new-gang'
  | 'gang-arrested'
  | 'police-found-nothing'
  | 'shop-closed'
  | 'shop-opened';

/** What kind of news a world event is for the NPC it involves. */
export function newsKindFor(event: WorldEvent | null): NewsKind | null {
  if (!event) return null;
  switch (event.type) {
    case 'protection':
      if (event.paid) return 'paid-gang';
      if (event.punishment === 'wrecked') return 'wrecked';
      if (event.punishment) return 'robbed';
      return 'gang-backed-off';
    case 'police-offer':
      return 'police-offer';
    case 'police-visit':
      // The owner doesn't know about a bribe until the officer actually looks away.
      return event.lookedAway ? 'police-betrayed' : 'police-protected';
    case 'business-bought':
      return 'sold-shop';
    case 'building-started':
    case 'land-cleared':
    case 'building-finished':
    case 'building-abandoned':
      return null;
    case 'buyout-offer':
      return event.accepted ? 'sold-shop' : 'buyout-refused';
    // A bargain is for the councillor, not the owner: nobody in town hears of it as their own news.
    case 'bargain-offered':
      return null;
    case 'job':
      if (event.change === 'hired') return 'hired-worker';
      if (event.change === 'quit' || event.change === 'left') return null;
      return event.change === 'pay-cut' ? 'cut-pay' : 'let-worker-go';
    case 'shop-claimed':
      return 'new-gang';
    case 'investigation':
      return event.arrestedId ? 'gang-arrested' : 'police-found-nothing';
    case 'shop-closed':
      return 'shop-closed';
    case 'shop-opened':
      return 'shop-opened';
    case 'joined-gang':
    case 'catcher':
    case 'guard-fight':
    case 'stolen-guard':
    case 'kennel':
    case 'pit-night':
    case 'gang-formed':
    case 'released':
    case 'moved-away':
    case 'arrived':
    case 'moved':
    case 'born':
    case 'passed-away':
    case 'came-of-age':
    case 'home-bought':
    case 'bank-taken-over':
    case 'creature-sold':
    case 'luxury-sales':
    case 'black-market-sales':
    case 'media-sales':
    case 'home-lost':
    case 'property-bought':
    case 'council-job':
    case 'allowance-paid':
    case 'killed':
    case 'gang-disbanded':
    case 'gang-leader':
    case 'gang-vote':
    case 'smuggling':
    case 'gang-war':
    case 'joke-goods':
    case 'gang-coup':
    case 'rent-set':
    case 'police-change':
    case 'police-pay':
    case 'threat':
    case 'kicked-out':
    case 'left-gang':
    case 'avenger':
    case 'changed-trade':
    case 'dividend':
    case 'election-day':
    case 'council-election':
    case 'presidential-election':
    case 'special-taxes':
    case 'toxic-cloud':
    case 'assassination':
    case 'uprising':
    case 'player-caught':
    case 'share-bought':
    case 'sale-offer':
    case 'building-offer':
    case 'repaired':
    case 'business-loan':
      return null;
    case 'market-day':
      if (event.cash < 0) return 'in-debt';
      if (event.closed && event.action !== 'repair') return 'closed';
      return event.action;
  }
}

/** Bigger news first: what an NPC would bring up before anything else. */
const NEWS_PRIORITY: readonly NewsKind[] = [
  'shop-closed',
  'sold-shop',
  'shop-opened',
  'wrecked',
  'police-betrayed',
  'buyout-refused',
  'police-found-nothing',
  'gang-arrested',
  'robbed',
  'in-debt',
  'closed',
  'let-worker-go',
  'cut-pay',
  'new-gang',
  'police-offer',
  'police-protected',
  'gang-backed-off',
  'paid-gang',
  'hired-worker',
  'repair',
  'raise-price',
  'lower-price',
  'restock',
  'carry-on',
];

/** The most important news among several events (for example, everything from one day). */
export function mostNotableNews(events: readonly WorldEvent[]): NewsKind | null {
  const kinds = events.map(newsKindFor).filter((kind): kind is NewsKind => kind !== null);
  if (kinds.length === 0) return null;
  return kinds.reduce((best, kind) => (NEWS_PRIORITY.indexOf(kind) < NEWS_PRIORITY.indexOf(best) ? kind : best));
}

export interface NpcDialogue {
  /** Lines for the first time the player talks to this NPC. */
  firstMeeting: readonly string[];
  /**
   * Lines for later conversations, used in order. Once they run out, the
   * last entry repeats.
   */
  returning: readonly (readonly string[])[];
  /**
   * If set, lines used instead of `returning` once the NPC has lost their
   * home, every time. One set rather than a sequence, so the player hears
   * the whole story however many times they talked to the NPC before.
   */
  homeless?: readonly string[];
  /** If set, used instead of `homeless` when they lost their home because their shop closed for good. */
  homelessAfterClosing?: readonly string[];
}

export interface StarterOffer {
  /** Lines leading up to the offer. The last one is the question. */
  lines: readonly string[];
  /** Lines after the player picks. `{creature}` is replaced with the creature's name. */
  afterChoice: readonly string[];
  /** The same, for a player who has died and come back with nothing (story/freshStart.ts): said instead of anything else. */
  again?: { lines: readonly string[]; afterChoice: readonly string[] };
}

/** What an NPC remembers. Changes as the player interacts with them. */
export interface NpcState {
  timesTalkedTo: number;
}

export function createNpcState(): NpcState {
  return { timesTalkedTo: 0 };
}

/** What the world simulation says about an NPC's life right now. */
export interface NpcCircumstances {
  homeless: boolean;
  /** True if the shop they ran has closed for good. */
  shopClosed?: boolean;
  /** True if the player has died, and hasn't had a new starter yet. */
  freshStart?: boolean;
}

/** The lines the NPC will say in their next conversation. */
export function dialogueFor(
  npc: NpcDefinition,
  state: NpcState,
  circumstances: NpcCircumstances = { homeless: false },
): readonly string[] {
  const { firstMeeting, returning, homeless, homelessAfterClosing } = npc.dialogue;
  if (state.timesTalkedTo === 0) return firstMeeting;
  if (circumstances.homeless && circumstances.shopClosed && homelessAfterClosing?.length) return homelessAfterClosing;
  if (circumstances.homeless && homeless?.length) return homeless;
  if (returning.length === 0) return firstMeeting;
  return returning[Math.min(state.timesTalkedTo - 1, returning.length - 1)];
}

/** The NPC's state after finishing a conversation with the player. */
export function recordConversation(state: NpcState): NpcState {
  return { ...state, timesTalkedTo: state.timesTalkedTo + 1 };
}

/** What the NPC will say next, and what happens because of it. */
export interface NpcConversation {
  lines: readonly string[];
  /** A choice the player must make at the end, if any. */
  choices: readonly ChoiceOption[];
  /** Whether the player's creatures are healed when the conversation ends. */
  heals: boolean;
}

/**
 * The NPC's next conversation: their usual lines (different once they've
 * lost their home), then a line about their latest news if they have
 * something to say about it, plus a starter offer
 * if they have one and the player has no creature yet, or healing if they
 * can heal and the player's creatures are hurt.
 */
export function conversationFor(
  npc: NpcDefinition,
  state: NpcState,
  player: PlayerState,
  news: NewsKind | null = null,
  circumstances: NpcCircumstances = { homeless: false },
): NpcConversation {
  if (npc.starterOffer?.again && circumstances.freshStart) return { lines: npc.starterOffer.again.lines, choices: starterChoices(), heals: false };
  const newsLine = state.timesTalkedTo > 0 && news ? npc.newsLines?.[news] : undefined;
  const usual = dialogueFor(npc, state, circumstances);
  const lines = newsLine ? [...usual, newsLine] : usual;
  if (npc.starterOffer && !hasStarter(player)) {
    return { lines: [...lines, ...npc.starterOffer.lines], choices: starterChoices(), heals: false };
  }
  if (npc.healLines && partyNeedsHealing(player)) {
    const hurt = player.party.find((c) => c.health < c.level) ?? player.party[0];
    return { lines: [...lines, ...withCreatureName(npc.healLines, hurt.speciesId)], choices: [], heals: true };
  }
  return { lines, choices: [], heals: false };
}

/** The starter creatures as menu options, e.g. "Dragon (Fire)". */
export function starterChoices(): ChoiceOption[] {
  return STARTER_IDS.map((id) => {
    const species = getSpecies(id);
    const type = species.type[0].toUpperCase() + species.type.slice(1);
    return { id, label: `${species.name} (${type})` };
  });
}

/** What the NPC says after the player picks a starter. */
export function starterChosenLines(offer: StarterOffer, speciesId: string, freshStart = false): string[] {
  return withCreatureName((freshStart && offer.again?.afterChoice) || offer.afterChoice, speciesId);
}

/** Replaces `{creature}` in each line with the creature's name. */
function withCreatureName(lines: readonly string[], speciesId: string): string[] {
  const name = getSpecies(speciesId).name;
  return lines.map((line) => line.replaceAll('{creature}', name));
}
