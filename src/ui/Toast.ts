import { VIEW_W } from '../config/display';
import type { Renderer } from '../core/Renderer';

interface ToastItem {
  text: string;
  sub?: string;
  frames: number;
  total: number;
}

/** "Ability acquired"-style banners, shown one at a time. */
export class Toasts {
  private queue: ToastItem[] = [];

  push(text: string, sub?: string, frames = 150): void {
    if (this.queue.some((t) => t.text === text && t.sub === sub)) return;
    this.queue.push({ text, sub, frames, total: frames });
  }

  update(): void {
    const t = this.queue[0];
    if (!t) return;
    t.frames--;
    if (t.frames <= 0) this.queue.shift();
  }

  clear(): void {
    this.queue.length = 0;
  }

  render(r: Renderer, y = 34): void {
    const t = this.queue[0];
    if (!t) return;
    const age = t.total - t.frames;
    const inK = Math.min(1, age / 12);
    const outK = Math.min(1, t.frames / 12);
    const a = Math.min(inK, outK);
    const w = Math.max(r.measure(t.text), t.sub ? r.measure(t.sub) : 0) + 24;
    const h = t.sub ? 26 : 16;
    const x = VIEW_W / 2 - w / 2;
    const yy = y - (1 - inK) * 10;
    r.rect(x, yy, w, h, '#0c0806', 0.82 * a);
    r.rect(x, yy, w, 1, '#ffb347', a);
    r.rect(x, yy + h - 1, w, 1, '#ffb347', a * 0.6);
    r.text(t.text, VIEW_W / 2, yy + 4, { color: '#ffe8b8', align: 'center', alpha: a });
    if (t.sub) r.text(t.sub, VIEW_W / 2, yy + 15, { color: '#b8a888', align: 'center', alpha: a });
  }
}
