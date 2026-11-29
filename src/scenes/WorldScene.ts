import * as Phaser from 'phaser';
import { Conversation } from '../dialogue/Conversation';
import { NpcSprite } from '../entities/NpcSprite';
import { Player } from '../entities/Player';
import { DirectionInput } from '../input/DirectionInput';
import { dialogueFor, recordConversation } from '../npc/npc';
import { NPCS } from '../npc/npcs';
import { directionToward } from '../world/direction';
import { inflateRect, interactionPoint, rectContains } from '../world/interaction';
import { TEST_MAP, TEST_MAP_SPAWN } from '../world/testMap';
import { parseAsciiMap, SOLID_TILES, TILE_SIZE } from '../world/tiles';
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

/** The explorable world: tile map, player, NPCs, collision, and camera. */
export class WorldScene extends Phaser.Scene {
  private player!: Player;
  private npcs: NpcSprite[] = [];
  private ui!: UIScene;
  private directionInput = new DirectionInput();
  private conversation: { npc: NpcSprite; dialogue: Conversation } | null = null;

  constructor() {
    super('WorldScene');
  }

  create(): void {
    const map = this.make.tilemap({
      data: parseAsciiMap(TEST_MAP),
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });
    const tileset = map.addTilesetImage(TILESET_KEY);
    if (!tileset) throw new Error('Failed to create tileset');
    const ground = map.createLayer(0, tileset, 0, 0);
    if (!ground) throw new Error('Failed to create map layer');
    ground.setCollision([...SOLID_TILES]);

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

    this.player = new Player(
      this,
      (TEST_MAP_SPAWN.x + 0.5) * TILE_SIZE,
      (TEST_MAP_SPAWN.y + 0.5) * TILE_SIZE,
    );
    this.physics.add.collider(this.player, ground);

    this.npcs = NPCS.map((def) => new NpcSprite(this, def));
    this.physics.add.collider(this.player, this.npcs);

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
    if (this.conversation) {
      this.advanceConversation();
      return;
    }
    const npc = this.findInteractionTarget();
    if (npc) this.startConversation(npc);
  }

  private startConversation(npc: NpcSprite): void {
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    this.conversation = { npc, dialogue: new Conversation(dialogueFor(npc.definition, npc.npcState)) };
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
    const { npc } = this.conversation;
    npc.npcState = recordConversation(npc.npcState);
    npc.faceIdle();
    this.conversation = null;
    this.ui.hideDialogue();
  }

  private showCurrentLine(): void {
    if (!this.conversation) return;
    const { npc, dialogue } = this.conversation;
    this.ui.showDialogue(npc.definition.name, npc.definition.occupation, dialogue.line, dialogue.hasMore);
  }

  private setUpInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');

    keyboard.on('keydown', (event: KeyboardEvent) => {
      if (INTERACT_KEYS.has(event.code)) {
        event.preventDefault();
        if (!event.repeat) this.onInteract();
        return;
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
