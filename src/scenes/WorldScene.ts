import * as Phaser from 'phaser';
import { Conversation, type ChoiceOption } from '../dialogue/Conversation';
import type { BattleState } from '../battle/battle';
import { outsideBattleMove } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { TYPE_COLORS } from '../entities/creatureArt';
import { NpcSprite } from '../entities/NpcSprite';
import { Player } from '../entities/Player';
import { WildCreatureSprite } from '../entities/WildCreatureSprite';
import { DirectionInput, KEY_DIRECTIONS } from '../input/DirectionInput';
import { conversationFor, recordConversation, starterChosenLines } from '../npc/npc';
import { NPCS } from '../npc/npcs';
import {
  chooseStarter,
  addToParty,
  createPlayerState,
  fighterIndex,
  hasStarter,
  healParty,
  isPartyFull,
  updatePartyCreature,
  type PlayerState,
} from '../player/playerState';
import { directionToward } from '../world/direction';
import { inflateRect, interactionPoint, rectContains } from '../world/interaction';
import { TEST_MAP, TEST_MAP_SPAWN } from '../world/testMap';
import { blast, blastRadius } from '../world/destruction';
import { parseAsciiMap, SOLID_TILES, TILE_SIZE, type TileId } from '../world/tiles';
import { pickWildSpecies, WILD_SPAWNS, type WildSpawn } from '../world/wildCreatures';
import type { BattleSceneData } from './BattleScene';
import { TILESET_KEY } from './BootScene';
import type { UIScene } from './UIScene';

/** Camera zoom. 2x gives a chunky retro look at the 640x360 game size. */
const ZOOM = 2;

/** Keys that talk to NPCs and advance dialogue. */
const INTERACT_KEYS = new Set(['Space', 'KeyE', 'Enter']);

/** How far in front of the player's feet to look for something to interact with. */
const INTERACT_REACH = 8;

/** Extra leeway around an NPC, so the player doesn't need pixel-perfect alignment. */
const INTERACT_MARGIN = 4;

/**
 * After a battle or a warning, ignore bumping into wild creatures for this
 * long. Timed with the game loop clock, which keeps running while this scene
 * is paused for a battle (the scene clock does not).
 */
const ENCOUNTER_COOLDOWN_MS = 1500;

/** Keys that open the creature power menu. */
const POWER_KEYS = new Set(['KeyQ']);

const CANCEL = 'cancel';

/**
 * What the dialogue box is currently showing: talking to an NPC, or the
 * menu for choosing which creature uses its power.
 */
interface ConversationState {
  kind: 'talk' | 'power';
  /** The NPC being talked to; null for the power menu. */
  npc: NpcSprite | null;
  speaker: string;
  subtitle: string;
  dialogue: Conversation;
  /** Heal the party when the conversation ends. */
  heals: boolean;
}

/** The explorable world: tile map, player, NPCs, collision, and camera. */
export class WorldScene extends Phaser.Scene {
  private player!: Player;
  private npcs: NpcSprite[] = [];
  private ui!: UIScene;
  private directionInput = new DirectionInput();
  private conversation: ConversationState | null = null;
  /** The map's tiles; the source of truth for what has been destroyed. */
  private grid: TileId[][] = [];
  private ground!: Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer;
  private playerState: PlayerState = createPlayerState();
  private inBattle = false;
  private encounterCooldownUntil = 0;

  constructor() {
    super('WorldScene');
  }

  create(): void {
    this.grid = parseAsciiMap(TEST_MAP);
    const map = this.make.tilemap({
      data: this.grid.map((row) => [...row]),
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });
    const tileset = map.addTilesetImage(TILESET_KEY);
    if (!tileset) throw new Error('Failed to create tileset');
    const ground = map.createLayer(0, tileset, 0, 0);
    if (!ground) throw new Error('Failed to create map layer');
    ground.setCollision([...SOLID_TILES]);
    this.ground = ground;

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

    this.player = new Player(
      this,
      (TEST_MAP_SPAWN.x + 0.5) * TILE_SIZE,
      (TEST_MAP_SPAWN.y + 0.5) * TILE_SIZE,
    );
    this.physics.add.collider(this.player, ground);

    this.npcs = NPCS.map((def) => new NpcSprite(this, def));
    this.physics.add.collider(this.player, this.npcs);

    for (const spawn of WILD_SPAWNS) this.spawnWild(spawn);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    camera.setZoom(ZOOM);
    camera.startFollow(this.player, true);

    this.setUpInput();
    this.scene.launch('UIScene');
    this.ui = this.scene.get('UIScene') as UIScene;
  }

  update(): void {
    if (this.conversation) {
      this.player.move(null);
      return;
    }
    this.player.move(this.directionInput.current);
    // Draw characters lower on screen in front of those above them.
    this.player.setDepth(this.player.y);

    const target = this.findInteractionTarget();
    this.ui.setPrompt(target ? `Space  Talk to ${target.definition.name}` : null);
  }

  /** The NPC the player is facing and close enough to talk to, if any. */
  private findInteractionTarget(): NpcSprite | null {
    const point = interactionPoint(this.player.feetCenter, this.player.facing, INTERACT_REACH);
    return this.npcs.find((npc) => rectContains(inflateRect(npc.feetRect, INTERACT_MARGIN), point)) ?? null;
  }

  private onInteract(): void {
    if (this.conversation?.dialogue.isChoosing) {
      this.confirmChoice();
      return;
    }
    if (this.conversation) {
      this.advanceConversation();
      return;
    }
    const npc = this.findInteractionTarget();
    if (npc) this.startConversation(npc);
  }

  private startConversation(npc: NpcSprite): void {
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    const { lines, choices, heals } = conversationFor(npc.definition, npc.npcState, this.playerState);
    const { name, occupation } = npc.definition;
    this.conversation = {
      kind: 'talk',
      npc,
      speaker: name,
      subtitle: occupation,
      dialogue: new Conversation(lines, choices),
      heals,
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  private advanceConversation(): void {
    if (!this.conversation) return;
    if (this.conversation.dialogue.advance()) {
      this.showCurrentLine();
      return;
    }
    const { npc, heals } = this.conversation;
    if (npc) {
      npc.npcState = recordConversation(npc.npcState);
      npc.faceIdle();
    }
    if (heals) {
      this.playerState = healParty(this.playerState);
      this.refreshParty();
    }
    this.conversation = null;
    this.ui.hideDialogue();
  }

  /** The player picked the highlighted option: a creature to use its power, or a starter. */
  private confirmChoice(): void {
    if (!this.conversation) return;
    const { kind, npc, dialogue } = this.conversation;
    const choice = dialogue.selectedChoice;
    if (!choice) return;

    if (kind === 'power') {
      this.conversation = null;
      this.ui.hideDialogue();
      if (choice.id !== CANCEL) this.usePower(Number(choice.id));
      return;
    }

    const offer = npc?.definition.starterOffer;
    if (!npc || !offer) return;
    this.playerState = chooseStarter(this.playerState, choice.id);
    this.refreshParty();
    // The NPC reacts to the choice; the conversation ends after that.
    this.conversation = {
      ...this.conversation,
      dialogue: new Conversation(starterChosenLines(offer, choice.id)),
      heals: false,
    };
    this.ui.hideChoices();
    this.showCurrentLine();
  }

  private showCurrentLine(): void {
    if (!this.conversation) return;
    const { speaker, subtitle, dialogue } = this.conversation;
    const hint = dialogue.isChoosing ? 'choose' : dialogue.hasMore ? 'more' : 'end';
    this.ui.showDialogue(speaker, subtitle, dialogue.line, hint);
    if (dialogue.isChoosing) {
      this.ui.showChoices(
        dialogue.choices.map((c) => c.label),
        dialogue.selectedIndex,
      );
    }
  }

  /** Asks which creature should use its outside-battle power. */
  private openPowerMenu(): void {
    if (!hasStarter(this.playerState)) {
      this.ui.showNotice("You don't have a creature yet.");
      return;
    }
    const choices: ChoiceOption[] = [];
    this.playerState.party.forEach((creature, index) => {
      const move = outsideBattleMove(creature);
      if (!move || creature.health <= 0) return;
      const name = getSpecies(creature.speciesId).name;
      choices.push({ id: String(index), label: `${name}: ${move.name} (reach ${blastRadius(creature)})` });
    });
    if (choices.length === 0) {
      this.ui.showNotice('None of your creatures can use a power right now. Maybe Marta can help.');
      return;
    }
    choices.push({ id: CANCEL, label: 'Never mind' });
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = {
      kind: 'power',
      npc: null,
      speaker: 'Creature power',
      subtitle: 'Destroys whatever is weak enough nearby',
      dialogue: new Conversation(['Which creature should use its power?'], choices),
      heals: false,
    };
    this.showCurrentLine();
  }

  /** The party creature at `index` unleashes its big move around the player. */
  private usePower(index: number): void {
    const creature = this.playerState.party[index];
    const move = creature && outsideBattleMove(creature);
    if (!move) return;

    const feet = this.player.feetCenter;
    const center = { x: Math.floor(feet.x / TILE_SIZE), y: Math.floor(feet.y / TILE_SIZE) };
    const result = blast(this.grid, center, creature);
    this.grid = result.grid;
    for (const { x, y, to } of result.changes) this.ground.putTileAt(to, x, y);

    this.playBlastEffect(blastRadius(creature), TYPE_COLORS[move.type]);
    const name = getSpecies(creature.speciesId).name;
    const count = result.changes.length;
    this.ui.showNotice(
      count > 0
        ? `${name} used ${move.name}! ${count} ${count === 1 ? 'thing was' : 'things were'} destroyed.`
        : `${name} used ${move.name}... but nothing nearby was weak enough to break.`,
    );
  }

  /** A shockwave ring in the move's colour, plus a flash and a shake. */
  private playBlastEffect(radiusTiles: number, color: number): void {
    const { x, y } = this.player.feetCenter;
    const ring = this.add.circle(x, y, Math.max(1, radiusTiles) * TILE_SIZE, color, 0.45).setDepth(10_000);
    ring.setScale(0.05);
    this.tweens.add({
      targets: ring,
      scale: 1,
      alpha: 0,
      duration: 450,
      ease: 'Cubic.out',
      onComplete: () => ring.destroy(),
    });
    const r = (color >> 16) & 0xff;
    const g = (color >> 8) & 0xff;
    const b = color & 0xff;
    this.cameras.main.flash(200, r, g, b).shake(300, 0.01);
  }

  /** Puts a new wild creature, of a randomly picked kind, at a spawn point. */
  private spawnWild(spawn: WildSpawn): void {
    const wild = new WildCreatureSprite(this, spawn, pickWildSpecies(spawn));
    const collider = this.physics.add.collider(this.player, wild, () => this.onBumpWild(wild));
    wild.once(Phaser.GameObjects.Events.DESTROY, () => collider.destroy());
  }

  private onBumpWild(wild: WildCreatureSprite): void {
    if (this.inBattle || this.conversation || this.game.loop.time < this.encounterCooldownUntil) return;
    // Only count bumps the player walks into, not the creature hopping against a player standing still.
    if (this.directionInput.current === null) return;
    if (!hasStarter(this.playerState)) {
      this.warn(`The wild ${wild.speciesName} hisses at you. Better not without a creature of your own.`);
      return;
    }
    const index = fighterIndex(this.playerState);
    if (index < 0) {
      const which = this.playerState.party.length === 1 ? `Your ${getSpecies(this.playerState.party[0].speciesId).name} is` : 'Your creatures are all';
      this.warn(`${which} too hurt to battle. Maybe Marta can help.`);
      return;
    }
    this.startBattle(wild, index);
  }

  private warn(text: string): void {
    this.ui.showNotice(text);
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
  }

  /** Starts a battle between the party creature at `index` and a wild creature. */
  private startBattle(wild: WildCreatureSprite, index: number): void {
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: this.playerState.party[index],
      wild: wild.toCreature(),
      canRecruit: !isPartyFull(this.playerState),
      onEnd: (state) => this.endBattle(wild, index, state),
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  private endBattle(wild: WildCreatureSprite, index: number, state: BattleState): void {
    this.playerState = updatePartyCreature(this.playerState, index, state.player);
    if (state.outcome === 'recruited') {
      // It joins as it is, hurt and all.
      this.playerState = addToParty(this.playerState, state.wild);
    }
    this.refreshParty();
    if (state.outcome === 'won' || state.outcome === 'recruited') {
      const { spawn } = wild;
      wild.destroy();
      this.time.delayedCall(spawn.respawnSeconds * 1000, () => this.spawnWild(spawn));
    }
    // Keys released during the battle were never seen by this scene.
    this.directionInput.clear();
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
    this.inBattle = false;
    this.scene.resume();
  }

  private refreshParty(): void {
    this.ui.setParty(
      this.playerState.party.map((c) => ({ name: getSpecies(c.speciesId).name, level: c.level, health: c.health })),
    );
  }

  private setUpInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');

    keyboard.on('keydown', (event: KeyboardEvent) => {
      if (this.inBattle) return;
      if (INTERACT_KEYS.has(event.code)) {
        event.preventDefault();
        if (!event.repeat) this.onInteract();
        return;
      }
      if (POWER_KEYS.has(event.code)) {
        if (!this.conversation && !event.repeat) this.openPowerMenu();
        return;
      }
      // Up and down move the highlight while a choice is open.
      if (this.conversation?.dialogue.isChoosing) {
        const direction = KEY_DIRECTIONS[event.code];
        if (direction === 'up' || direction === 'down') {
          event.preventDefault();
          this.conversation.dialogue.moveSelection(direction === 'up' ? -1 : 1);
          this.showCurrentLine();
          return;
        }
      }
      // preventDefault stops arrow keys from scrolling the page.
      if (this.directionInput.press(event.code)) event.preventDefault();
    });
    keyboard.on('keyup', (event: KeyboardEvent) => this.directionInput.release(event.code));

    // Key-up events are missed while the window is unfocused, so release
    // everything when focus is lost to avoid the player walking on forever.
    const clear = () => this.directionInput.clear();
    this.game.events.on(Phaser.Core.Events.BLUR, clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, clear);
    });
  }
}
