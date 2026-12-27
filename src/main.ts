import * as Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { CharacterScene } from './scenes/CharacterScene';
import { UIScene } from './scenes/UIScene';
import { WorldScene } from './scenes/WorldScene';
import { loadGameFont } from './config/font';
import { areSavesUnreachable, gameStore, openGameStore } from './save/gameStore';
import { becomeOnlyTab } from './save/oneTab';
import { saveIsReady, showRecoveryPage } from './save/recovery';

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

/** A page of plain words in the game's place. */
function showMessage(text: string): void {
  const message = document.createElement('p');
  message.textContent = text;
  message.style.cssText = 'color:#fff;font:18px sans-serif;max-width:32em;margin:20vh auto;padding:0 1em;text-align:center';
  document.getElementById('game')?.replaceChildren(message);
  document.body.dataset.started = 'yes';
}

/** Opens the saves once no other tab is playing: two would save over each other. */
async function openSaves(): Promise<void> {
  const waited = await becomeOnlyTab(navigator.locks, () =>
    showMessage('The game is already open in another tab or window. Close that one, and your game will carry on here.'),
  );
  // Start afresh, with whatever the other tab saved last.
  if (waited) {
    window.location.reload();
    await new Promise(() => {});
  }
  await openGameStore();
}

// The game starts once its saves are open and its font is ready, so text never flashes in a fallback font.
void Promise.all([loadGameFont(), openSaves()]).then(async () => {
  // Rather than start a new game over a player who has one, say what's wrong.
  if (areSavesUnreachable()) {
    showMessage("Your browser couldn't open your saved games just now. Close any other tabs with the game in them and reload the page.");
    return;
  }
  // Nor start one that isn't saved, over a save that can't be loaded: ask the player.
  const store = gameStore();
  const parent = document.getElementById('game');
  if (store && parent && !(await saveIsReady(store))) {
    await showRecoveryPage(store, parent);
    document.body.dataset.started = 'yes';
    return;
  }
  const game = new Phaser.Game(config);
  // Once a screen is up and running, index.html stops watching for a failed start.
  const markStarted = () => {
    if (!game.scene.isActive('CharacterScene') && !game.scene.isActive('WorldScene')) return;
    document.body.dataset.started = 'yes';
    game.events.off(Phaser.Core.Events.POST_STEP, markStarted);
  };
  game.events.on(Phaser.Core.Events.POST_STEP, markStarted);
  // In development, expose the game for debugging from the browser console
  // and for automated checks. Not included in production builds.
  if (import.meta.env.DEV) {
    (window as unknown as { game: Phaser.Game }).game = game;
  }
});

