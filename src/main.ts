import * as Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { CharacterScene } from './scenes/CharacterScene';
import { UIScene } from './scenes/UIScene';
import { WorldScene } from './scenes/WorldScene';
import { loadGameFont } from './config/font';

// Low internal resolution scaled up with crisp pixels, for a retro handheld feel.
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 640,
  height: 360,
  backgroundColor: '#1d2b1f',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  // Later scenes draw on top: the battle covers the world and its UI.
  scene: [BootScene, CharacterScene, WorldScene, UIScene, BattleScene],
};

// The game starts once its font is ready, so text never flashes in a fallback font.
void loadGameFont().then(() => {
  const game = new Phaser.Game(config);
  // In development, expose the game for debugging from the browser console
  // and for automated checks. Not included in production builds.
  if (import.meta.env.DEV) {
    (window as unknown as { game: Phaser.Game }).game = game;
  }
});

