import * as Phaser from 'phaser';
import { Player } from '../entities/Player';
import { DirectionInput } from '../input/DirectionInput';
import { TEST_MAP, TEST_MAP_SPAWN } from '../world/testMap';
import { parseAsciiMap, SOLID_TILES, TILE_SIZE } from '../world/tiles';
import { TILESET_KEY } from './BootScene';

/** Camera zoom. 2x gives a chunky retro look at the 640x360 game size. */
const ZOOM = 2;

/** The explorable world: tile map, player, collision, and camera. */
export class WorldScene extends Phaser.Scene {
  private player!: Player;
  private directionInput = new DirectionInput();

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

    const camera = this.cameras.main;
    camera.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    camera.setZoom(ZOOM);
    camera.startFollow(this.player, true);

    this.setUpInput();
    this.scene.launch('UIScene');
  }

  update(): void {
    this.player.move(this.directionInput.current);
  }

  private setUpInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');

    keyboard.on('keydown', (event: KeyboardEvent) => {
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
