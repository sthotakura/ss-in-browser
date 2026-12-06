import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { STR } from '../content/strings';
import { buildEnemies } from '../gfx/sprites/enemies';
import { buildHud } from '../gfx/sprites/hud';
import { buildProps } from '../gfx/sprites/props';
import { buildWren } from '../gfx/sprites/wren';
import { tilesetFor } from '../gfx/tiles';
import { setReadbackMode } from '../gfx/canvas';
import { defaultSave } from '../save/SaveData';
import type { Scene } from './Scene';
import { GameScene } from './GameScene';
import { TitleScene } from './TitleScene';
import { bossStartFor } from '../entities/bosses/bossStarts';

/** Generates the sprite atlas (a few steps, one per frame, with a loading bar), then moves on. */
export class BootScene implements Scene {
  readonly opaque = true;
  readonly name = 'boot';
  private game!: Game;
  private step = 0;
  private steps: (() => void)[] = [];

  enter(game: Game): void {
    this.game = game;
    const a = game.renderer.atlas;
    this.steps = [
      () => buildWren(a),
      () => buildEnemies(a),
      () => buildProps(a),
      () => buildHud(a),
      () =>
        ['hollowLoom', 'mossbriar', 'spindleMines', 'glasswater', 'weftspire', 'gym'].forEach((r) =>
          tilesetFor(r),
        ),
    ];
  }
  exit(): void {}

  update(): void {
    if (this.step < this.steps.length) {
      setReadbackMode(true);
      this.steps[this.step]?.();
      setReadbackMode(false);
      this.step++;
      return;
    }
    const f = this.game.flags;
    if (f.play) {
      const save = defaultSave(0, this.game.world.startRoom);
      const boss = f.boss ? bossStartFor(f.boss) : null;
      if (boss) {
        save.abilities = [...boss.abilities];
        save.maxHealth = boss.maxHealth;
      }
      this.game.replaceAll(new GameScene(), {
        save,
        room: boss?.room ?? f.room ?? undefined,
        pos: boss?.pos ?? (f.x !== null && f.y !== null ? { x: f.x, y: f.y } : undefined),
        abilities: f.abilities ?? undefined,
      });
    } else this.game.replaceAll(new TitleScene());
  }

  render(r: Renderer): void {
    r.clear('#07050a');
    const w = 160;
    const k = this.step / Math.max(1, this.steps.length);
    r.text(STR.loading, VIEW_W / 2, VIEW_H / 2 - 16, { color: '#c8a878', align: 'center' });
    r.rect(VIEW_W / 2 - w / 2, VIEW_H / 2, w, 3, '#2a2018');
    r.rect(VIEW_W / 2 - w / 2, VIEW_H / 2, w * k, 3, '#ffb347');
  }
}
