import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { STR } from '../content/strings';
import { Menu } from '../ui/Menu';
import type { Scene } from './Scene';
import type { GameScene } from './GameScene';
import { MapScene } from './MapScene';
import { InventoryScene } from './InventoryScene';
import { SettingsScene } from './SettingsScene';
import { TitleScene } from './TitleScene';

export class PauseScene implements Scene {
  readonly opaque = false;
  readonly name = 'pause';
  private game!: Game;
  private menu!: Menu;
  private gs!: GameScene;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    this.gs = (params as { gameScene: GameScene }).gameScene;
    this.menu = new Menu(
      [
        { label: STR.menu.resume, onSelect: () => game.pop() },
        { label: STR.menu.map, onSelect: () => game.push(new MapScene(), { gameScene: this.gs }) },
        {
          label: STR.menu.inventory,
          onSelect: () => game.push(new InventoryScene(), { gameScene: this.gs }),
        },
        {
          label: STR.menu.settings,
          onSelect: () => game.push(new SettingsScene(), { onClose: () => this.gs.applySettings() }),
        },
        {
          label: STR.menu.quitToTitle,
          onSelect: () => {
            this.gs.persistPlayTime();
            game.replaceAll(new TitleScene(), { skipPress: true });
          },
        },
      ],
      {},
      (n) => game.sfx(n),
    );
  }
  exit(): void {}
  update(): void {
    const i = this.game.input;
    if (this.menu.update(i) === 'back' || i.justPressed('pause')) this.game.pop();
  }
  render(r: Renderer): void {
    r.rect(0, 0, VIEW_W, VIEW_H, '#000000', 0.6);
    r.text(STR.paused, VIEW_W / 2, 70, { color: '#ffcf80', align: 'center' });
    this.menu.render(r, VIEW_W / 2, 100);
  }
}
