import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { SHOP_ITEMS, type ShopItem } from '../content/items';
import { STR } from '../content/strings';
import { Menu } from '../ui/Menu';
import type { Scene } from './Scene';
import type { GameScene } from './GameScene';

/** Merchant shop: items with prices; disabled when unaffordable or already owned. */
export class ShopScene implements Scene {
  readonly opaque = false;
  readonly name = 'shop';
  private game!: Game;
  private gs!: GameScene;
  private menu!: Menu;
  private msg = '';
  private msgFrames = 0;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    this.gs = (params as { gameScene: GameScene }).gameScene;
    const items = SHOP_ITEMS.map((it) => ({
      label: it.name,
      value: () => (this.owned(it) ? STR.shop.owned : `${it.price}`),
      disabled: () => this.owned(it),
      onSelect: () => this.buy(it),
    }));
    items.push({
      label: STR.shop.leave,
      value: () => '',
      disabled: () => false,
      onSelect: () => this.game.pop(),
    });
    this.menu = new Menu(items, { width: 240 }, (n) => game.sfx(n));
  }

  private owned(it: ShopItem): boolean {
    return this.gs.sim.flag(`bought:${it.id}`);
  }

  private buy(it: ShopItem): void {
    const sim = this.gs.sim;
    if (this.owned(it)) return;
    if (sim.save.glimmer < it.price) {
      this.msg = STR.shop.cantAfford;
      this.msgFrames = 90;
      this.game.sfx('menuBack');
      return;
    }
    sim.save.glimmer -= it.price;
    sim.setFlag(`bought:${it.id}`);
    if (it.kind === 'fragment') sim.addSpoolFragment();
    else sim.addItem(it.id);
    this.msg = STR.shop.bought(it.name);
    this.msgFrames = 90;
    this.game.sfx('buy');
    this.game.saves.save(sim.syncSave());
  }

  exit(): void {}

  update(): void {
    if (this.msgFrames > 0) this.msgFrames--;
    if (this.menu.update(this.game.input) === 'back') this.game.pop();
  }

  render(r: Renderer): void {
    const w = 300;
    const h = 170;
    const x = VIEW_W / 2 - w / 2;
    const y = VIEW_H / 2 - h / 2;
    r.rect(x, y, w, h, '#0c0806', 0.93);
    r.rect(x, y, w, 1, '#ffb347');
    r.text(STR.shop.title, VIEW_W / 2, y + 8, { color: '#ffcf80', align: 'center' });
    r.sprite('hud.glimmer', x + w - 60, y + 7);
    r.text(String(this.gs.sim.save.glimmer), x + w - 12, y + 8, { color: '#ffe2a0', align: 'right' });
    this.menu.render(r, VIEW_W / 2, y + 30);
    const sel = SHOP_ITEMS[this.menu.index];
    if (sel) r.textBox(sel.desc, x + 14, y + h - 40, w - 28, { color: '#b8a888' });
    if (this.msgFrames > 0) r.text(this.msg, VIEW_W / 2, y + h - 14, { color: '#fff0c0', align: 'center' });
  }
}
