import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import { ALL_ABILITIES, type AbilityId } from '../core/events';
import type { Renderer } from '../core/Renderer';
import { ITEM_DESCS, ITEM_NAMES } from '../content/items';
import { STR, formatTime } from '../content/strings';
import { BOSS_IDS } from '../entities/bosses/bossRegistry';
import { completionPercent } from '../world/progression';
import { withPrompts } from '../ui/prompts';
import type { Scene } from './Scene';
import type { GameScene } from './GameScene';

/** Abilities (with controls), items, fragments, guardians, completion. */
export class InventoryScene implements Scene {
  readonly opaque = false;
  readonly name = 'inventory';
  private game!: Game;
  private gs!: GameScene;
  private index = 0;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    this.gs = (params as { gameScene: GameScene }).gameScene;
  }
  exit(): void {}

  update(): void {
    const i = this.game.input;
    const n = ALL_ABILITIES.length;
    if (i.repeat('down')) {
      this.index = (this.index + 1) % n;
      this.game.sfx('menuMove');
    }
    if (i.repeat('up')) {
      this.index = (this.index - 1 + n) % n;
      this.game.sfx('menuMove');
    }
    if (i.justPressed('cancel') || i.justPressed('pause')) {
      this.game.sfx('menuBack');
      this.game.pop();
    }
  }

  render(r: Renderer): void {
    const sim = this.gs.sim;
    const save = sim.save;
    r.rect(0, 0, VIEW_W, VIEW_H, '#07050a', 0.94);
    r.text(STR.inventory.title, VIEW_W / 2, 10, { color: '#ffcf80', align: 'center' });
    // Abilities.
    r.text(STR.inventory.abilities, 20, 30, { color: '#c8a070' });
    ALL_ABILITIES.forEach((a: AbilityId, i) => {
      const has = sim.hasAbility(a);
      const sel = i === this.index;
      const label = has ? STR.abilities[a].name : '? ? ?';
      r.text((sel ? '> ' : '  ') + label, 20, 44 + i * 12, {
        color: has ? (sel ? '#ffe2a8' : '#e8d8b8') : '#5a5048',
      });
    });
    const a = ALL_ABILITIES[this.index] as AbilityId;
    if (sim.hasAbility(a)) {
      r.textBox(STR.abilities[a].desc, 20, 124, 200, { color: '#b8a888' });
      r.textBox(withPrompts(this.game, STR.abilityHint[a]), 20, 150, 200, { color: '#ffcf80' });
    }
    // Right column.
    const x = 260;
    r.text(STR.inventory.items, x, 30, { color: '#c8a070' });
    const items = save.items.filter((it) => ITEM_NAMES[it]);
    if (!items.length) r.text(STR.inventory.none, x, 44, { color: '#5a5048' });
    items.forEach((it, i) => {
      r.text(ITEM_NAMES[it] ?? it, x, 44 + i * 20, { color: '#e8d8b8' });
      r.text(ITEM_DESCS[it] ?? '', x + 6, 54 + i * 20, { color: '#8a7a68' });
    });
    const fy = 100;
    r.text(STR.inventory.fragments, x, fy, { color: '#c8a070' });
    for (let i = 0; i < 4; i++)
      r.sprite(i < save.spoolFragments ? 'hud.spool.full' : 'hud.spool.empty', x + i * 14, fy + 12);
    r.text(`${STR.inventory.bosses}`, x, fy + 34, { color: '#c8a070' });
    BOSS_IDS.forEach((b, i) => {
      const done = save.bossesDefeated.includes(b);
      r.text(done ? (STR.boss[b] ?? b) : '? ? ?', x + 6, fy + 46 + i * 10, {
        color: done ? '#e8d8b8' : '#5a5048',
      });
    });
    r.text(`${STR.inventory.seals}: ${sim.sealCount()}/3`, x, fy + 102, { color: '#ffd76a' });
    r.text(`${STR.inventory.completion}: ${completionPercent(save, sim.world)}%`, 20, VIEW_H - 18, {
      color: '#c8b89a',
    });
    r.text(`${STR.inventory.playTime}: ${formatTime(save.playTimeSeconds)}`, VIEW_W - 20, VIEW_H - 18, {
      color: '#c8b89a',
      align: 'right',
    });
  }
}
