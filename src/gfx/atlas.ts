import { makeCanvas, ctx2d } from './canvas';

export interface SpriteFrame {
  canvas: HTMLCanvasElement;
  /** Anchor (pixel inside the canvas placed at the draw position): default bottom-center. */
  ax: number;
  ay: number;
}

/** All generated sprites, keyed like `wren.run.3`. Built once at boot. */
export class Atlas {
  private frames = new Map<string, SpriteFrame>();
  private flashCache = new Map<string, HTMLCanvasElement>();
  private tintCache = new Map<string, HTMLCanvasElement>();

  add(key: string, canvas: HTMLCanvasElement, ax = canvas.width / 2, ay = canvas.height): void {
    this.frames.set(key, { canvas, ax: Math.round(ax), ay: Math.round(ay) });
  }

  /** Draw a sprite via a callback into a fresh w×h canvas. */
  draw(
    key: string,
    w: number,
    h: number,
    fn: (g: CanvasRenderingContext2D) => void,
    ax?: number,
    ay?: number,
  ): void {
    const c = makeCanvas(w, h);
    fn(ctx2d(c));
    this.add(key, c, ax, ay);
  }

  has(key: string): boolean {
    return this.frames.has(key);
  }

  get(key: string): SpriteFrame | undefined {
    return this.frames.get(key);
  }

  get size(): number {
    return this.frames.size;
  }

  /** White silhouette copy (for hit flash). */
  flash(key: string): HTMLCanvasElement | undefined {
    return this.tinted(key, '#ffffff', this.flashCache);
  }

  tint(key: string, color: string): HTMLCanvasElement | undefined {
    return this.tinted(key, color, this.tintCache, key + '|' + color);
  }

  private tinted(
    key: string,
    color: string,
    cache: Map<string, HTMLCanvasElement>,
    cacheKey = key,
  ): HTMLCanvasElement | undefined {
    const hit = cache.get(cacheKey);
    if (hit) return hit;
    const f = this.frames.get(key);
    if (!f) return undefined;
    const c = makeCanvas(f.canvas.width, f.canvas.height);
    const g = ctx2d(c);
    g.drawImage(f.canvas, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    cache.set(cacheKey, c);
    return c;
  }
}

/** Convert ASCII pixel art into a canvas. Each char maps to a palette color; '.' or ' ' is transparent. */
export function pixelSprite(rows: readonly string[], palette: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const c = makeCanvas(w, h);
  const g = ctx2d(c);
  for (let y = 0; y < h; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < row.length; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}
