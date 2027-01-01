import * as Phaser from 'phaser';
import {
  NO_BOOST,
  describeEvent,
  flee,
  mustSwitch,
  offerFood,
  startBattle,
  switchCreature,
  takeTurn,
  canUseItem,
  isFreeTurn,
  useItem,
  type Ally,
  type BattleEvent,
  type BattleState,
  type Side,
} from '../battle/battle';
import { isKnockedOut, movesOf, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { getMove } from '../creatures/moves';
import { eatChancePercent, eatsAtHealth, type Food } from '../creatures/recruit';
import { countOf, FOOD_IDS, HEAL_IDS, HELP_IDS, ITEMS, withItem, type FoodId, type HealId, type HelpId, type Inventory, type ItemId } from '../creatures/items';
import { creatureTextureKey, TYPE_COLORS } from '../entities/creatureArt';
import { createHybridGlow } from '../entities/hybridGlow';
import { KEY_DIRECTIONS } from '../input/DirectionInput';
import { GAME_FONT } from '../config/font';

/** What the world scene passes in when a battle starts. */
export interface BattleSceneData {
  player: Creature;
  /** The player's whole party, so the fight can send out another creature. Defaults to just `player`. */
  party?: readonly Creature[];
  wild: Creature;
  /** False when the party is full, so the wild creature can't join. */
  canRecruit: boolean;
  /** How many of each creature food the player carries. */
  foods: Partial<Record<FoodId, number>>;
  /** What the player carries: the healing (2026-12-08) and battle helps (2026-12-31) in it can be used. */
  bag?: Inventory;
  /** A Legendary, which eats only the researcher's special food: it's the one food on offer, and it never runs out. */
  specialFood?: boolean;
  /** Called once with the final state, the store foods put out, and the other items used, when the battle is over. */
  onEnd: (state: BattleState, foodsUsed: FoodId[], itemsUsed: ItemId[]) => void;
  /**
   * When the opponent is someone's creature (they set it on the player for
   * threatening them), their name: there's no food to offer, and running
   * means backing down.
   */
  ownerName?: string;
  /** What's riding on a battle with someone's creature: the loser pays it. */
  stake?: number;
  /**
   * A trainer's battle (with `ownerName`): their whole team, `wild` first, up
   * to 6, sent out one at a time. The player can switch creatures and use
   * items, but there's no food: a trainer's creatures can't be won over.
   */
  foes?: readonly Creature[];
  trainer?: boolean;
  /** A bout in a fighting pit (2026-12-20): fought in an arena, with a crowd, under this banner (the pit's name). */
  arena?: string;
  /** Fought in the Council's chamber (Chapter 9): marble, in the dark. */
  chamber?: boolean;
  /** Extra lines said before the player's first creature comes out. */
  opening?: readonly string[];
  /** Someone fighting beside the player (Chapter 7's researcher). */
  ally?: Ally;
  /** There's no giving up (the rival's attack that ends Chapter 7). */
  noRetreat?: boolean;
  /** The opponent's creatures never miss (the rival's, at the Colosseum). */
  sureHits?: boolean;
  /**
   * One of `foes` is fed black-market juice as it comes out (the rival's, at
   * the Colosseum): it's shown at `levelBefore`, then `lines` are said, and
   * on the last it swells up to what it really is.
   */
  juice?: { foe: number; levelBefore: number; lines: readonly string[] };
}

/** A line of battle text, and how full each health bar should look while it shows. */
interface Message {
  text: string;
  health: Record<Side, number>;
  /** Fade out this side's creature when the message shows. */
  knockout?: Side;
  /** The new creature comes onto the field with this message ("Go, ...!"). */
  swap?: boolean;
  /** The opponent's next creature comes onto the field with this message. */
  foeSwap?: boolean;
  /** The opponent's creature's glow blows out with this message. */
  glowOut?: boolean;
  /** The opponent's creature swells up with juice as this message shows. */
  juiced?: boolean;
  /** The opponent's creature's full health while this message shows (it changes when they send out another). */
  wildMax: number;
}

const CONFIRM_KEYS = new Set(['Space', 'KeyE', 'Enter']);
const RUN = 'run';
/** Free food scraps. (A store food's option is its item id.) */
const FOOD = 'food';
/** The researcher's special food, for a Legendary. */
const SPECIAL = 'special-food';
/** Opens the list of foods to put out; BACK closes it. */
const FOOD_MENU = 'food-menu';
const BACK = 'back';
/** Opens the list of the player's other creatures to send out. Each one is `SEND` plus its place in the party. */
const SWITCH = 'switch';
const SEND = 'send:';
/** The actions, which go in the right-hand column of the menu. The moves (and the lists of food and creatures) go on the left. */
/** Opens the list of things to give the creature fighting: healing if it's hurt, and battle helps it hasn't had. Each one is `USE` plus its id. */
const ITEM_MENU = 'item-menu';
const USE = 'use:';
/** Helps are listed on the left, healing on the right. */
const BATTLE_ITEMS: readonly (HealId | HelpId)[] = [...HELP_IDS, ...HEAL_IDS];
const ACTIONS = new Set([SWITCH, FOOD_MENU, ITEM_MENU, RUN, BACK, ...HEAL_IDS.map((h) => `${USE}${h}`)]);

const PANEL_TOP = 240;
const FONT = GAME_FONT;

/**
 * Full-screen, turn-based battle between the player's lead creature and a
 * wild creature. The rules live in `battle/battle.ts`; this scene only shows
 * them and collects the player's choices.
 */
export class BattleScene extends Phaser.Scene {
  private battle!: BattleState;
  private onEnd!: (state: BattleState, foodsUsed: FoodId[], itemsUsed: ItemId[]) => void;
  private bag: Inventory = {};
  private itemsUsed: ItemId[] = [];
  /** Whether the menu shows what the player can give the creature fighting. */
  private itemMenu = false;
  private canRecruit = true;
  private specialFood = false;
  /** The opponent's owner, when it isn't wild. */
  private ownerName: string | undefined;
  private stake = 0;
  /** A trainer's battle: switching and items, no food (see BattleSceneData.trainer). */
  private trainer = false;
  private noRetreat = false;
  /** The pit's name, when the battle is a pit bout: drawn as an arena with a crowd. */
  private arena: string | null = null;
  private juice: BattleSceneData['juice'];
  private chamber = false;
  private opening: readonly string[] = [];
  /** The glow behind a hybrid, while it's lit. */
  private glow: Phaser.GameObjects.Container | null = null;
  private foods: Partial<Record<FoodId, number>> = {};
  private foodsUsed: FoodId[] = [];
  /** Whether the menu shows the foods (scraps and what the player carries) instead of the moves. */
  private foodMenu = false;
  /** Whether the menu shows the player's other creatures. After a knockout it's the only menu (no way back). */
  private switchMenu = false;

  private mode: 'messages' | 'menu' | 'done' = 'messages';
  private messages: Message[] = [];
  private options: string[] = [];
  private selected = 0;

  private sprites!: Record<Side, Phaser.GameObjects.Image>;
  private hpBars!: Record<Side, Phaser.GameObjects.Graphics>;
  private hpTexts!: Record<Side, Phaser.GameObjects.Text>;
  private nameTexts!: Record<Side, Phaser.GameObjects.Text>;
  private levelTexts!: Record<Side, Phaser.GameObjects.Text>;
  /** The little squares showing a creature's type: the second half differs for a hybrid. */
  private typeChips!: Record<Side, readonly Phaser.GameObjects.Rectangle[]>;
  private messageText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private menu?: Phaser.GameObjects.Container;

  constructor() {
    super('BattleScene');
  }

  init(data: BattleSceneData): void {
    this.battle = startBattle(data.player, data.wild, data.party, data.sureHits ? { ...NO_BOOST, opponentCannotMiss: true } : NO_BOOST, data.foes, data.ally);
    this.trainer = !!data.trainer && data.ownerName !== undefined;
    this.noRetreat = !!data.noRetreat;
    this.onEnd = data.onEnd;
    this.canRecruit = data.canRecruit;
    this.specialFood = data.specialFood ?? false;
    this.ownerName = data.ownerName;
    this.stake = data.stake ?? 0;
    this.arena = data.arena ?? null;
    this.juice = data.juice;
    this.chamber = !!data.chamber;
    this.opening = data.opening ?? [];
    this.glow = null;
    this.foods = { ...data.foods };
    this.foodsUsed = [];
    this.bag = { ...data.bag };
    this.itemsUsed = [];
    this.itemMenu = false;
    this.foodMenu = false;
    this.switchMenu = false;
    this.mode = 'messages';
    this.options = [];
    this.selected = 0;
    this.setOptions();
  }

  /** The moves, food and run; or, in the food menu, scraps, each store food the player still has, and back. */
  private setOptions(): void {
    const highlighted = this.options[this.selected];
    const foods = FOOD_IDS.filter((f) => (this.foods[f] ?? 0) > 0);
    const moves = movesOf(this.battle.player);
    const others = this.standingOthers();
    const usable = BATTLE_ITEMS.filter((item) => countOf(this.bag, item) > 0 && canUseItem(this.battle, item));
    const items = usable.length > 0 ? [ITEM_MENU] : [];
    if (this.switchMenu) {
      // After a knockout there's no going back: a creature must be sent out.
      this.options = [...others.map((i) => `${SEND}${i}`), ...(mustSwitch(this.battle) ? [] : [BACK])];
    } else if (this.foodMenu) {
      this.options = this.specialFood ? [SPECIAL, BACK] : [FOOD, ...foods, BACK];
    } else if (this.itemMenu) {
      this.options = [...usable.map((item) => `${USE}${item}`), BACK];
    } else if (this.trainer) {
      this.options = [...moves, ...(others.length > 0 ? [SWITCH] : []), ...items, ...(this.noRetreat ? [] : [RUN])];
    } else if (this.ownerName !== undefined) {
      this.options = [...moves, RUN];
    } else {
      this.options = [...moves, ...(others.length > 0 ? [SWITCH] : []), FOOD_MENU, ...items, RUN];
    }
    // The cursor stays on the same choice if it's still there (the items come and go, moving the ones below it).
    const at = this.options.indexOf(highlighted);
    this.selected = at >= 0 ? at : Math.min(this.selected, this.options.length - 1);
  }

  /** The places in the party of the other creatures that are still standing. */
  private standingOthers(): number[] {
    return this.battle.party.flatMap((c, i) => (i !== this.battle.active && !isKnockedOut(c) ? [i] : []));
  }

  create(): void {
    this.drawBackground();
    this.sprites = {
      wild: this.add.image(470, this.wildY, creatureTextureKey(this.battle.wild.speciesId)).setScale(5),
      // Creature textures face left; flip the player's to face the opponent.
      player: this.add.image(165, 182, creatureTextureKey(this.battle.player.speciesId)).setScale(6).setFlipX(true),
    };
    this.lightGlow();
    const { ally } = this.battle;
    if (ally) {
      // The ally's creature stands beside the player's, hopping: raring to go.
      const helper = this.add.image(48, 212, creatureTextureKey(ally.creature.speciesId)).setScale(3).setFlipX(true);
      this.tweens.add({ targets: helper, y: 208, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    this.hpTexts = {
      wild: this.drawInfoBox(24, 24, 'wild'),
      player: this.drawInfoBox(376, 160, 'player'),
    };
    // Created after the info boxes so the bars draw on top of them.
    this.hpBars = { wild: this.add.graphics(), player: this.add.graphics() };

    this.add.rectangle(0, PANEL_TOP, 640, 360 - PANEL_TOP, 0x10141c).setOrigin(0);
    this.add.rectangle(8, PANEL_TOP + 6, 624, 360 - PANEL_TOP - 14).setOrigin(0).setStrokeStyle(2, 0xe8f5d0);
    this.messageText = this.add.text(24, PANEL_TOP + 18, '', {
      fontFamily: FONT,
      fontSize: '15px',
      color: '#ffffff',
      wordWrap: { width: 590 },
    });
    this.hintText = this.add
      .text(616, 344, '', { fontFamily: FONT, fontSize: '11px', color: '#9fbf8f' })
      .setOrigin(1, 1);

    const start = this.snapshot();
    const wildMax = this.battle.wild.level;
    const first = getSpecies(this.battle.wild.speciesId).name;
    const team = this.battle.foes.length;
    const opening: Message[] = this.arena !== null
      ? [
          { text: `Welcome to ${this.arena}! The crowd roars.`, health: start, wildMax },
          ...(team > 1 ? [{ text: `${this.ownerName ?? 'Your challenger'} has brought ${team} creatures.`, health: start, wildMax }] : []),
          { text: `${this.ownerName ?? 'Your challenger'} sends ${first} into the ring!`, health: start, wildMax },
        ]
      : this.trainer
      ? [
          { text: `${this.ownerName} wants to battle!`, health: start, wildMax },
          ...(team > 1 ? [{ text: `${this.ownerName} has ${team} creatures.`, health: start, wildMax }] : []),
          { text: `${this.ownerName} sends out ${first}!`, health: start, wildMax },
        ]
      : [
          {
            text: this.ownerName !== undefined ? `${this.ownerName} set their ${first} on you!` : `A wild ${first} appeared!`,
            health: start,
            wildMax,
          },
        ];
    this.queue([
      ...opening,
      ...(this.ownerName !== undefined && this.stake > 0 ? [{ text: `${this.stake} coins on it. The loser pays.`, health: start, wildMax }] : []),
      ...this.opening.map((text) => ({ text, health: start, wildMax })),
      { text: `Go, ${getSpecies(this.battle.player.speciesId).name}!`, health: start, wildMax },
    ]);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onKey(event));
  }

  private onKey(event: KeyboardEvent): void {
    if (CONFIRM_KEYS.has(event.code)) {
      event.preventDefault();
      if (event.repeat) return;
      if (this.mode === 'messages') this.nextMessage();
      else if (this.mode === 'menu') this.choose(this.options[this.selected]);
      return;
    }
    const direction = KEY_DIRECTIONS[event.code];
    if (this.mode === 'menu' && (direction === 'up' || direction === 'down')) {
      event.preventDefault();
      const n = this.options.length;
      this.selected = (this.selected + (direction === 'up' ? -1 : 1) + n) % n;
      this.showMenu();
    }
  }

  private choose(option: string): void {
    const before = this.snapshot();
    const wildBefore = this.battle.wild;
    if (option === SWITCH || (option === BACK && this.switchMenu)) {
      // Opening or closing the list of creatures doesn't use up the turn.
      this.switchMenu = option === SWITCH;
      this.setOptions();
      this.selected = this.switchMenu ? 0 : this.options.indexOf(SWITCH);
      this.showMenu();
      return;
    }
    if (option.startsWith(SEND)) {
      const index = Number(option.slice(SEND.length));
      // The creature coming in starts with its own health, not the one going out.
      const incoming = { player: this.battle.party[index].health, wild: this.battle.wild.health };
      const result = switchCreature(this.battle, index);
      this.battle = result.state;
      this.switchMenu = false;
      this.setOptions();
      this.hideMenu();
      this.queue(this.toMessages(result.events, incoming, wildBefore));
      return;
    }
    if (option === ITEM_MENU || (option === BACK && this.itemMenu)) {
      // Opening or closing the list of items doesn't use up the turn.
      this.itemMenu = option === ITEM_MENU;
      this.setOptions();
      this.selected = this.itemMenu ? 0 : Math.max(0, this.options.indexOf(ITEM_MENU));
      this.showMenu();
      return;
    }
    if (option === FOOD_MENU || option === BACK) {
      // Opening or closing the food list doesn't use up the turn.
      this.foodMenu = option === FOOD_MENU;
      this.setOptions();
      this.selected = this.foodMenu ? 0 : this.options.indexOf(FOOD_MENU);
      this.showMenu();
      return;
    }
    if (option.startsWith(USE)) {
      // Most healing uses up the turn: the creature heals, then the wild one attacks.
      const item = option.slice(USE.length) as HealId | HelpId;
      this.bag = withItem(this.bag, item, -1);
      this.itemsUsed.push(item);
      const result = useItem(this.battle, item);
      this.battle = result.state;
      this.itemMenu = false;
      this.setOptions();
      this.hideMenu();
      this.queue(this.toMessages(result.events, before, wildBefore));
      return;
    }
    const food = foodOf(option);
    if (food) {
      this.foodMenu = false;
      this.setOptions();
      this.selected = this.options.indexOf(FOOD_MENU);
    }
    if (food && !this.canRecruit) {
      // Doesn't use up the turn.
      this.hideMenu();
      this.queue([{ text: 'Your party is full. There is no room for another creature.', health: before, wildMax: wildBefore.level }]);
      return;
    }
    if (food === 'special' && this.battle.wild.health > eatsAtHealth(this.battle.wild)) {
      // It's still too strong to be interested. Doesn't use up the turn either.
      this.hideMenu();
      this.queue([{ text: `${getSpecies(this.battle.wild.speciesId).name} sniffs the special food and yawns. It's still full of fight! Wear it down to ${eatsAtHealth(this.battle.wild)} health first.`, health: before, wildMax: wildBefore.level }]);
      return;
    }
    if (food && food !== 'scraps' && food !== 'special') {
      this.foods[food] = (this.foods[food] ?? 0) - 1;
      this.foodsUsed.push(food);
      this.setOptions();
    }
    const result = option === RUN ? flee(this.battle) : food ? offerFood(this.battle, food) : takeTurn(this.battle, option);
    this.battle = result.state;
    this.hideMenu();
    this.queue(this.toMessages(result.events, before, wildBefore));
  }

  /**
   * Turns battle events into lines of text, tracking health as damage lands.
   * `wildBefore` is the opponent's creature as the turn began: events are
   * described with it until they send out another.
   */
  private toMessages(events: BattleEvent[], before: Record<Side, number>, wildBefore: Creature): Message[] {
    const health = { ...before };
    const messages: Message[] = [];
    let view: BattleState = { ...this.battle, wild: wildBefore };
    let wildMax = wildBefore.level;
    for (const event of events) {
      if (event.kind === 'send-out') {
        view = { ...view, wild: this.battle.wild };
        health.wild = this.battle.wild.health;
        wildMax = this.battle.wild.level;
        describeEvent(event, view, this.ownerName !== undefined).forEach((text) => messages.push({ text, health: { ...health }, foeSwap: true, wildMax }));
        const juice = this.juice?.foe === this.battle.foeActive ? this.juice : undefined;
        if (juice) {
          // It comes out as it was, and swells up on the last line.
          const plain = { health: { ...health, wild: juice.levelBefore }, wildMax: juice.levelBefore };
          Object.assign(messages[messages.length - 1], plain);
          juice.lines.forEach((text, i) => messages.push(i < juice.lines.length - 1 ? { text, ...plain } : { text, health: { ...health }, wildMax, juiced: true }));
        }
        continue;
      }
      const lines = describeEvent(event, view, this.ownerName !== undefined);
      if (event.kind === 'revive') {
        // It comes back onto the field, healed, on the second line.
        lines.forEach((text, i) => {
          if (i > 0) health.player = event.healed;
          messages.push({ text, health: { ...health }, swap: i > 0, wildMax });
        });
      } else if ((event.kind === 'attack' || event.kind === 'ally-attack') && event.hit) {
        // Show the damage on the bar at the same time as the "took N damage" line.
        const gust = event.glow === 'out';
        lines.slice(0, -1).forEach((text, i) => messages.push({ text, health: { ...health }, wildMax, ...(gust && i === 1 ? { glowOut: true } : {}) }));
        const target: Side = event.kind === 'ally-attack' || event.side === 'player' ? 'wild' : 'player';
        health[target] = Math.max(0, health[target] - event.damage);
        messages.push({ text: lines[lines.length - 1], health: { ...health }, wildMax });
      } else if (event.kind === 'heal') {
        // The bar fills on the healing's line.
        health.player = Math.min(this.battle.player.level, health.player + event.healed);
        lines.forEach((text) => messages.push({ text, health: { ...health }, wildMax }));
      } else if (event.kind === 'switch') {
        // The new creature takes the field on its "Go, ...!" line.
        lines.forEach((text, i) => messages.push({ text, health: { ...health }, swap: i === lines.length - 1, wildMax }));
      } else {
        const knockout = event.kind === 'knockout' ? event.side : undefined;
        lines.forEach((text) => messages.push({ text, health: { ...health }, knockout, wildMax }));
      }
    }
    if (this.battle.outcome === 'won') messages.push({ text: this.trainer ? `You beat ${this.ownerName}!` : 'You won the battle!', health: { ...health }, wildMax });
    if (this.battle.outcome === 'lost') {
      messages.push({ text: 'You scooped up your creature and hurried away.', health: { ...health }, wildMax });
    }
    return messages;
  }

  private queue(messages: Message[]): void {
    this.messages = messages;
    this.mode = 'messages';
    this.nextMessage();
  }

  private nextMessage(): void {
    const message = this.messages.shift();
    if (!message) {
      if (this.battle.outcome !== 'ongoing') return this.finish();
      if (mustSwitch(this.battle)) {
        this.switchMenu = true;
        this.selected = 0;
      }
      // The turn may have changed what's on offer: healing shows once the creature is hurt.
      this.setOptions();
      return this.showMenu();
    }
    this.messageText.setText(message.text);
    this.hintText.setText('Space ▼');
    this.drawHealth(message.health, message.wildMax);
    if (message.swap) this.showActive();
    if (message.foeSwap) this.showFoe();
    if (message.foeSwap && message.wildMax !== this.battle.wild.level) this.levelTexts.wild.setText(`Lv ${message.wildMax}`);
    if (message.glowOut) this.blowOutGlow();
    if (message.juiced) this.showJuiced(message.wildMax);
    if (message.knockout === 'wild') this.blowOutGlow();
    if (message.knockout) {
      this.tweens.add({ targets: this.sprites[message.knockout], alpha: 0, y: '+=12', duration: 400 });
    }
  }

  private finish(): void {
    this.mode = 'done';
    this.onEnd(this.battle, this.foodsUsed, this.itemsUsed);
    this.scene.stop();
  }

  /** Puts the creature now fighting on the field: its picture, name and level. */
  private showActive(): void {
    const { player } = this.battle;
    this.tweens.killTweensOf(this.sprites.player);
    this.sprites.player.setTexture(creatureTextureKey(player.speciesId)).setAlpha(1).setY(182);
    this.nameTexts.player.setText(getSpecies(player.speciesId).name);
    this.levelTexts.player.setText(`Lv ${player.level}`);
    this.showTypes('player');
  }

  /** Lights the opponent's glow, if it has one (behind the creature). */
  private lightGlow(): void {
    this.glow?.destroy();
    const { wild } = this.sprites;
    this.glow = this.battle.wild.glow ? createHybridGlow(this, wild.x, wild.y, wild.displayWidth, this.battle.wild.speciesId) : null;
    if (this.glow) this.children.moveBelow(this.glow, wild);
  }

  /** A gust: the glow streams away and is gone. */
  private blowOutGlow(): void {
    const { glow } = this;
    if (!glow) return;
    this.glow = null;
    this.cameras.main.shake(250, 0.005);
    this.tweens.add({ targets: glow, x: glow.x + 160, scaleX: 2.4, scaleY: 0.3, alpha: 0, duration: 600, ease: 'Cubic.out', onComplete: () => glow.destroy() });
  }

  /** How far down the opponent stands: a little higher in the chamber, so the hybrids' legs show above the player's box. */
  private get wildY(): number {
    return this.chamber ? 114 : 130;
  }

  private showTypes(side: Side): void {
    const { type, secondType } = getSpecies(this.battle[side].speciesId);
    this.typeChips[side][0].setFillStyle(TYPE_COLORS[type]);
    this.typeChips[side][1].setFillStyle(TYPE_COLORS[secondType ?? type]);
  }

  /** The juice kicks in: the opponent's creature swells up, green, and its level shoots up. */
  private showJuiced(level: number): void {
    this.levelTexts.wild.setText(`Lv ${level}`);
    this.sprites.wild.setTint(0x8cff66);
    this.tweens.add({ targets: this.sprites.wild, scale: 9, y: 96, duration: 700, ease: 'Back.out' });
    this.cameras.main.shake(700, 0.008);
  }

  /** Puts the opponent's creature now fighting on the field: its picture, name and level. */
  private showFoe(): void {
    const { wild } = this.battle;
    // The last one's knockout fade may still be playing: stop it, or it would fade the newcomer too.
    this.tweens.killTweensOf(this.sprites.wild);
    this.sprites.wild.setTexture(creatureTextureKey(wild.speciesId)).setAlpha(1).setY(this.wildY);
    this.nameTexts.wild.setText(getSpecies(wild.speciesId).name);
    this.levelTexts.wild.setText(`Lv ${wild.level}`);
    this.showTypes('wild');
    this.lightGlow();
  }

  private showMenu(): void {
    this.mode = 'menu';
    this.hideMenu();
    this.messageText.setText('');
    this.hintText.setText('↑↓ choose · Space use');

    // Two columns: the moves (or the list being chosen from) on the left, the actions on the right.
    let leftRows = 0;
    let rightRows = 0;
    const rows = this.options.map((option, i) => {
      const onLeft = !ACTIONS.has(option);
      const row = onLeft ? leftRows++ : rightRows++;
      const food = foodOf(option);
      const label =
        option === RUN ? (this.trainer && this.stake === 0 ? 'Give up' : this.ownerName !== undefined ? 'Back down' : 'Run')
        : option === FOOD_MENU ? 'Offer food'
        : option === ITEM_MENU ? 'Use an item'
        : option.startsWith(USE) ? `${ITEMS[option.slice(USE.length) as ItemId].name} x${countOf(this.bag, option.slice(USE.length) as ItemId)}`
        : option === SWITCH ? 'Switch creature'
        : option === BACK ? 'Back'
        : option.startsWith(SEND) ? this.partyLabel(Number(option.slice(SEND.length)))
        : food === 'scraps' ? 'Offer scraps'
        : food === 'special' ? 'Offer special food'
        : food ? `${ITEMS[food].name} x${this.foods[food] ?? 0}`
        : getMove(option).name;
      const isSelected = i === this.selected;
      return this.add.text(onLeft ? 28 : 240, PANEL_TOP + 14 + row * 16, `${isSelected ? '▶' : ' '} ${label}`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: isSelected ? '#f2e35c' : '#ffffff',
      });
    });

    const details = this.add.text(400, PANEL_TOP + 16, this.describeOption(this.options[this.selected]), {
      fontFamily: FONT,
      fontSize: '12px',
      color: '#cfe3c0',
      lineSpacing: 4,
      wordWrap: { width: 216 },
    });
    this.menu = this.add.container(0, 0, [...rows, details]);
  }

  private hideMenu(): void {
    this.menu?.destroy();
    this.menu = undefined;
  }

  /** "Sharky Lv 8 · 5/8" for a creature in the party, in the switch list. */
  private partyLabel(index: number): string {
    const c = this.battle.party[index];
    return `${getSpecies(c.speciesId).name} Lv ${c.level} · ${c.health}/${c.level}`;
  }

  private describeOption(option: string): string {
    if (option === SWITCH) return `Send out another of your creatures. It costs your turn: ${this.ownerName !== undefined ? 'their' : 'the wild'} creature attacks the one that comes in.`;
    if (option.startsWith(SEND)) {
      const index = Number(option.slice(SEND.length));
      const c = this.battle.party[index];
      const cost = mustSwitch(this.battle) ? 'Free: your creature is down, so this one comes in without a turn lost.' : `Costs your turn: ${this.ownerName !== undefined ? 'their' : 'the wild'} creature attacks.`;
      return [`${getSpecies(c.speciesId).name}, level ${c.level}, ${c.health}/${c.level} health.`, cost].join('\n');
    }
    if (option === RUN) {
      if (this.trainer && this.stake === 0) return 'Give up the fight. You can challenge them again later.';
      return this.ownerName !== undefined ? `Back down, and pay up${this.stake > 0 ? ` (${this.stake} coins)` : ''}.` : 'Get away from the battle.';
    }
    if (option === BACK) return 'Back to your moves.';
    if (option === ITEM_MENU) return 'Give your creature something from your bag: healing if it is hurt, or help for this battle.';
    if (option.startsWith(USE)) {
      const item = option.slice(USE.length) as HealId | HelpId;
      const { player } = this.battle;
      const does = ITEMS[item].does;
      return [
        `${does[0].toUpperCase()}${does.slice(1)}.`,
        `${getSpecies(player.speciesId).name} has ${player.health}/${player.level} health.`,
        isFreeTurn(item) ? "It doesn't cost your turn." : `It costs your turn: ${this.ownerName !== undefined ? 'their' : 'the wild'} creature attacks.`,
      ].join('\n');
    }
    if (option === FOOD_MENU) {
      if (!this.canRecruit) return 'Your party is full.';
      if (this.specialFood) return this.battle.wild.health > eatsAtHealth(this.battle.wild)
          ? ['It eats only the special food,', 'and not while it is this strong.', `Wear it down to ${eatsAtHealth(this.battle.wild)} health first,`, "but don't knock it out!"].join('\n')
          : ['It eats only the special food.', 'If it turns you down, just', 'offer it again.'].join('\n');
      return ['Put out food to win it over.', 'Free scraps, or store food', '(twice as tempting if it matches', "the creature's element). Weak ones", 'are scared of high levels.'].join('\n');
    }
    const food = foodOf(option);
    if (food) {
      const what = food === 'scraps' ? 'Put out free food scraps.' : food === 'special' ? 'Put out the special food.' : `Put out ${ITEMS[food].name.toLowerCase()} (uses one).`;
      if (!this.canRecruit) return [what, 'Your party is full.'].join('\n');
      return [
        what,
        'If it eats, it trusts you and joins',
        'your party. If not, it attacks.',
        `Chance it eats right now: ${eatChancePercent(this.battle.wild, food, this.battle.player.level)}%`,
      ].join('\n');
    }
    const move = getMove(option);
    const type = move.type[0].toUpperCase() + move.type.slice(1);
    const lines = [`Type: ${type}`, `Accuracy: ${move.accuracyPercent}%`, `Power: ${move.damagePercent}% of attack`];
    if (this.battle.wild.glow) lines.push(move.type === 'air' ? 'A gust: it could blow the glow out!' : 'Its glow will soak most of this up.');
    else if (move.usableOutsideBattle) lines.push('Can also be used outside battle');
    return lines.join('\n');
  }

  private snapshot(): Record<Side, number> {
    return { player: this.battle.player.health, wild: this.battle.wild.health };
  }

  private drawBackground(): void {
    if (this.arena !== null) {
      this.drawArena(this.arena);
      return;
    }
    if (this.chamber) {
      this.drawChamber();
      return;
    }
    this.add.rectangle(0, 0, 640, PANEL_TOP, 0xbfe3f2).setOrigin(0);
    this.add.rectangle(0, 120, 640, PANEL_TOP - 120, 0x7fbf5a).setOrigin(0);
    this.add.ellipse(470, 170, 200, 40, 0x5a9c4a);
    this.add.ellipse(165, 224, 230, 40, 0x5a9c4a);
  }

  /** The Council's chamber with the lights down: marble columns, red drapes and a carpet. */
  private drawChamber(): void {
    const FLOOR_TOP = 126;
    this.add.rectangle(0, 0, 640, FLOOR_TOP, 0x1f1c2e).setOrigin(0);
    for (const x of [30, 160, 290, 420, 550]) {
      this.add.rectangle(x + 65, 0, 74, 96, 0x4a1526).setOrigin(0.5, 0);
      for (const fold of [-24, 0, 24]) this.add.rectangle(x + 65 + fold, 0, 5, 96, 0x33101c).setOrigin(0.5, 0);
      this.add.rectangle(x, 0, 24, FLOOR_TOP, 0x57536b).setOrigin(0.5, 0);
      this.add.rectangle(x - 6, 0, 4, FLOOR_TOP, 0x6e6a85).setOrigin(0.5, 0);
      this.add.rectangle(x, FLOOR_TOP - 8, 34, 8, 0x6e6a85).setOrigin(0.5, 0);
    }
    this.add.rectangle(0, FLOOR_TOP, 640, PANEL_TOP - FLOOR_TOP, 0x34304a).setOrigin(0);
    for (let x = -40; x <= 680; x += 80) this.add.line(0, 0, 320 + (x - 320) * 0.6, FLOOR_TOP, x, PANEL_TOP, 0x47425f).setOrigin(0);
    for (const y of [148, 184]) this.add.rectangle(0, y, 640, 1, 0x47425f).setOrigin(0);
    this.add.ellipse(470, 154, 210, 36, 0x6b1f33);
    this.add.ellipse(165, 224, 240, 40, 0x6b1f33);
  }

  /**
   * A fighting pit: a dark hall with tiers of spectators cheering (some
   * bobbing up and down), a wooden barrier with the pit's banner, and a
   * sandy floor with a chalk ring where the creatures fight.
   */
  private drawArena(name: string): void {
    const FLOOR_TOP = 118;
    // The hall, dim, lit from above.
    this.add.rectangle(0, 0, 640, FLOOR_TOP, 0x1c1714).setOrigin(0);
    for (const x of [110, 320, 530]) {
      this.add.triangle(x, 0, 0, 0, -70, FLOOR_TOP + 20, 70, FLOOR_TOP + 20, 0xffe9a8, 0.07).setOrigin(0, 0);
      this.add.rectangle(x, 4, 18, 6, 0xf2d36b).setOrigin(0.5, 0);
    }
    // Three tiers of benches, the back ones darker, each full of spectators.
    const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
    const SHIRTS = [0xd94f3d, 0x3a6fd9, 0x4caf50, 0xf2c94c, 0x9b51e0, 0xeb5757, 0x2d9cdb, 0xf2994a, 0xbdbdbd];
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const tiers = [
      { y: 34, bench: 0x2e241d, spacing: 15, scale: 0.8 },
      { y: 62, bench: 0x3a2d24, spacing: 17, scale: 0.9 },
      { y: 92, bench: 0x47372b, spacing: 19, scale: 1 },
    ];
    for (const tier of tiers) {
      this.add.rectangle(0, tier.y + 6, 640, 8, tier.bench).setOrigin(0);
      for (let x = 6 + next() * 8; x < 640; x += tier.spacing + next() * 6) {
        const size = tier.scale;
        const body = this.add.rectangle(x, tier.y + 2, 10 * size, 10 * size, SHIRTS[Math.floor(next() * SHIRTS.length)]).setOrigin(0.5, 1);
        const head = this.add.circle(x, tier.y - 10 * size, 4 * size, SKINS[Math.floor(next() * SKINS.length)]);
        // About a third of the crowd is on its feet, cheering.
        if (next() < 0.35) {
          this.tweens.add({ targets: [body, head], y: '-=4', duration: 260 + next() * 260, yoyo: true, repeat: -1, delay: next() * 600, ease: 'Sine.inOut' });
        }
      }
    }
    // The barrier round the pit, with posts and the banner.
    this.add.rectangle(0, FLOOR_TOP - 14, 640, 14, 0x6b4a2f).setOrigin(0);
    this.add.rectangle(0, FLOOR_TOP - 14, 640, 3, 0x8a6240).setOrigin(0);
    for (let x = 0; x <= 640; x += 40) this.add.rectangle(x, FLOOR_TOP - 18, 6, 18, 0x4a3220).setOrigin(0.5, 0);
    const banner = name.toUpperCase();
    const label = this.add.text(320, FLOOR_TOP - 7, banner, { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#f2e35c' }).setOrigin(0.5);
    this.add.rectangle(320, FLOOR_TOP - 7, label.width + 24, 18, 0x8c1c13).setStrokeStyle(2, 0xf2c94c);
    label.setDepth(1);
    // The floor: packed sand, a few darker patches, and the chalk ring.
    this.add.rectangle(0, FLOOR_TOP, 640, PANEL_TOP - FLOOR_TOP, 0xc9a46a).setOrigin(0);
    for (let i = 0; i < 14; i++) this.add.ellipse(next() * 640, FLOOR_TOP + 10 + next() * (PANEL_TOP - FLOOR_TOP - 20), 20 + next() * 40, 6 + next() * 6, 0xb08a52, 0.7);
    this.add.ellipse(320, 182, 600, 110).setStrokeStyle(3, 0xf4ecd8, 0.8);
    this.add.ellipse(470, 170, 200, 40, 0x9c7a45);
    this.add.ellipse(165, 224, 230, 40, 0x9c7a45);
  }

  /** Name, level, and an empty health bar; returns the HP text so it can be updated. */
  private drawInfoBox(x: number, y: number, side: Side): Phaser.GameObjects.Text {
    const creature = this.battle[side];
    const species = getSpecies(creature.speciesId);
    this.add.rectangle(x, y, 240, 58, 0x10141c, 0.9).setOrigin(0).setStrokeStyle(2, 0xe8f5d0);
    this.typeChips = { ...this.typeChips, [side]: [0, 5].map((dx) => this.add.rectangle(x + 9 + dx, y + 12, 5, 9, 0xffffff).setOrigin(0)) };
    this.showTypes(side);
    const name = side === 'wild' && this.ownerName === undefined ? `Wild ${species.name}` : species.name;
    this.nameTexts = { ...this.nameTexts, [side]: this.add.text(x + 24, y + 8, name, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' }) };
    this.levelTexts = {
      ...this.levelTexts,
      [side]: this.add.text(x + 230, y + 9, `Lv ${creature.level}`, { fontFamily: FONT, fontSize: '12px', color: '#f2e35c' }).setOrigin(1, 0),
    };
    return this.add
      .text(x + 230, y + 40, '', { fontFamily: FONT, fontSize: '11px', color: '#cfe3c0' })
      .setOrigin(1, 0);
  }

  private drawHealth(health: Record<Side, number>, wildMax: number): void {
    const boxes: Record<Side, { x: number; y: number }> = { wild: { x: 24, y: 24 }, player: { x: 376, y: 160 } };
    for (const side of ['wild', 'player'] as const) {
      const max = side === 'wild' ? wildMax : this.battle.player.level;
      const fraction = max > 0 ? Math.max(0, Math.min(1, health[side] / max)) : 0;
      const color = fraction > 0.5 ? 0x5cd65c : fraction > 0.2 ? 0xf2c45c : 0xe0533d;
      const { x, y } = boxes[side];
      this.hpBars[side]
        .clear()
        .fillStyle(0x3a3a48)
        .fillRect(x + 10, y + 30, 220, 6)
        .fillStyle(color)
        .fillRect(x + 10, y + 30, Math.round(220 * fraction), 6);
      this.hpTexts[side].setText(`HP ${health[side]}/${max}`);
    }
  }
}

/** The food a menu option puts out, or null if it isn't food. */
function foodOf(option: string): Food | null {
  if (option === FOOD) return 'scraps';
  if (option === SPECIAL) return 'special';
  return (FOOD_IDS as readonly string[]).includes(option) ? (option as FoodId) : null;
}
