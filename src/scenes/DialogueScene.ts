import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { DIALOGUE } from '../content/dialogue';
import { wrapText } from '../ui/font';
import type { Scene } from './Scene';
import type { GameScene } from './GameScene';
import { ShopScene } from './ShopScene';

const CHARS_PER_SEC = 40;

/** Bottom text box with typewriter text. Confirm completes the line, then advances. */
export class DialogueScene implements Scene {
  readonly opaque = false;
  readonly name = 'dialogue';
  private game!: Game;
  private speaker = '';
  private lines: string[] = [];
  private index = 0;
  private shown = 0;
  private then: string | undefined;
  private gameScene: GameScene | undefined;
  private age = 0;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    const p = params as {
      id?: string;
      speaker?: string;
      lines?: string[];
      then?: string;
      gameScene?: GameScene;
    };
    if (p.id) {
      const d = DIALOGUE[p.id] ?? DIALOGUE.missing;
      this.speaker = d?.speaker ?? '';
      this.lines = d?.lines ?? [];
    } else {
      this.speaker = p.speaker ?? '';
      this.lines = p.lines ?? [];
    }
    this.then = p.then;
    this.gameScene = p.gameScene;
    if (this.lines.length === 0) this.lines = ['...'];
  }

  exit(): void {}

  update(dt: number): void {
    const i = this.game.input;
    this.age++;
    const line = this.lines[this.index] ?? '';
    this.shown = Math.min(line.length, this.shown + CHARS_PER_SEC * dt);
    if (
      this.age > 6 &&
      (i.justPressed('confirm') ||
        i.justPressed('jump') ||
        i.justPressed('attack') ||
        i.justPressed('cancel'))
    ) {
      if (this.shown < line.length) {
        this.shown = line.length;
      } else {
        this.index++;
        this.shown = 0;
        this.game.sfx('menuMove');
        if (this.index >= this.lines.length) {
          this.game.pop();
          if (this.then === 'shop' && this.gameScene)
            this.game.push(new ShopScene(), { gameScene: this.gameScene });
        }
      }
    }
  }

  render(r: Renderer): void {
    const w = VIEW_W - 60;
    const h = 64;
    const x = 30;
    const y = VIEW_H - h - 12;
    r.rect(x, y, w, h, '#0c0806', 0.9);
    r.rect(x, y, w, 1, '#ffb347');
    r.rect(x, y + h - 1, w, 1, '#8a6038');
    r.rect(x, y, 1, h, '#8a6038');
    r.rect(x + w - 1, y, 1, h, '#8a6038');
    if (this.speaker) {
      const sw = r.measure(this.speaker) + 10;
      r.rect(x + 8, y - 8, sw, 12, '#2a1c12');
      r.text(this.speaker, x + 13, y - 6, { color: '#ffcf80' });
    }
    const line = (this.lines[this.index] ?? '').slice(0, Math.floor(this.shown));
    const wrapped = wrapText(line, w - 20);
    wrapped.slice(0, 4).forEach((l, k) => r.text(l, x + 10, y + 10 + k * 11, { color: '#f4e6c8' }));
    const full = this.shown >= (this.lines[this.index] ?? '').length;
    if (full && Math.floor(this.age / 20) % 2 === 0)
      r.text('▼', x + w - 14, y + h - 12, { color: '#ffb347' });
  }
}
