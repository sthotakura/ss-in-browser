import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { STR, formatTime } from '../content/strings';
import type { SaveData } from '../save/SaveData';
import type { Scene } from './Scene';
import { TitleScene } from './TitleScene';

/** Ending text (after the final boss), then credits with completion % and play time. */
export class CreditsScene implements Scene {
  readonly opaque = true;
  readonly name = 'credits';
  private game!: Game;
  private save: SaveData | null = null;
  private ending = false;
  private t = 0;
  private endIndex = 0;
  private lineT = 0;
  private scroll = 0;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    const p = params as { save: SaveData | null; ending: boolean };
    this.save = p.save;
    this.ending = p.ending;
    game.audio.playMusic(this.ending ? 'ending' : 'title');
  }
  exit(): void {}

  update(): void {
    this.t++;
    const i = this.game.input;
    const pressed = i.justPressed('confirm') || i.justPressed('jump') || i.justPressed('attack');
    if (this.ending && this.endIndex < STR.ending.length) {
      this.lineT++;
      if ((pressed && this.lineT > 20) || this.lineT > 240) {
        this.endIndex++;
        this.lineT = 0;
      }
      return;
    }
    this.scroll += 0.35;
    if (i.justPressed('cancel') || (pressed && this.scroll > 40) || i.justPressed('pause')) {
      this.game.replaceAll(new TitleScene(), { skipPress: true });
    }
  }

  render(r: Renderer): void {
    r.clear('#07050a');
    if (this.ending && this.endIndex < STR.ending.length) {
      const line = STR.ending[this.endIndex] ?? '';
      const a = Math.min(1, this.lineT / 30, (240 - this.lineT) / 30);
      r.text(line, VIEW_W / 2, VIEW_H / 2 - 4, { color: '#f4e6c8', align: 'center', alpha: a });
      for (let k = 0; k < 40; k++) {
        const x = (k * 53 + this.t * (1 + (k % 3))) % VIEW_W;
        r.rect(x, VIEW_H / 2 + 20 + Math.sin(k + this.t / 30) * 30, 1, 1, '#ffcf80', 0.4);
      }
      return;
    }
    const lines = [STR.credits.title, '', ...STR.credits.lines];
    if (this.save)
      lines.push('', STR.credits.stats(this.save.completion, formatTime(this.save.playTimeSeconds)));
    const y0 = VIEW_H - this.scroll;
    lines.forEach((l, k) => {
      const y = Math.max(30 + k * 14, y0 + k * 14);
      r.text(l, VIEW_W / 2, y, { color: k === 0 ? '#ffcf80' : '#e8d8b8', align: 'center' });
    });
    if (this.scroll > 40)
      r.text('Press confirm', VIEW_W / 2, VIEW_H - 16, { color: '#6a5a4a', align: 'center' });
  }
}
