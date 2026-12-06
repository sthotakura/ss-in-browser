import { VIEW_H, VIEW_W } from '../config/display';
import { Atlas } from '../gfx/atlas';
import { ctx2d, makeCanvas } from '../gfx/canvas';
import { FONT_H, GLYPH_GAP, SPACE_W, glyphFor, GLYPHS, measureText, LINE_H, wrapText } from '../ui/font';

export interface SpriteOpts {
  flip?: boolean;
  alpha?: number;
  flash?: boolean;
  tint?: string;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
}

export interface TextOpts {
  color?: string;
  align?: 'left' | 'center' | 'right';
  shadow?: string | null;
  alpha?: number;
}

/**
 * Draws into a low-res 480×270 buffer, then integer-upscales to the visible canvas.
 * World drawing uses `beginWorld(camX, camY)` (a translate); HUD uses `endWorld()`.
 */
export class Renderer {
  readonly buffer: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly atlas = new Atlas();
  camX = 0;
  camY = 0;
  private screenCtx: CanvasRenderingContext2D;
  private fontSheets = new Map<string, HTMLCanvasElement>();
  private glyphX = new Map<string, number>();
  scale = 1;

  constructor(private readonly screen: HTMLCanvasElement) {
    this.buffer = makeCanvas(VIEW_W, VIEW_H);
    this.ctx = ctx2d(this.buffer);
    this.screenCtx = ctx2d(screen);
    this.buildFontLayout();
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.floor(window.innerWidth * dpr);
    const ch = Math.floor(window.innerHeight * dpr);
    if (this.screen.width !== cw || this.screen.height !== ch) {
      this.screen.width = cw;
      this.screen.height = ch;
    }
    const s = Math.min(cw / VIEW_W, ch / VIEW_H);
    this.scale = s >= 1 ? Math.floor(s) : s;
    this.screenCtx.imageSmoothingEnabled = false;
  }

  /** Copy the low-res buffer to the screen, centered and letterboxed. */
  present(): void {
    const g = this.screenCtx;
    const w = Math.round(VIEW_W * this.scale);
    const h = Math.round(VIEW_H * this.scale);
    const x = Math.floor((this.screen.width - w) / 2);
    const y = Math.floor((this.screen.height - h) / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.screen.width, this.screen.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.buffer, x, y, w, h);
  }

  beginWorld(camX: number, camY: number): void {
    this.camX = Math.round(camX);
    this.camY = Math.round(camY);
    this.ctx.setTransform(1, 0, 0, 1, -this.camX, -this.camY);
  }

  endWorld(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  clear(color = '#000'): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    const g = this.ctx;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    g.globalAlpha = 1;
  }

  strokeRect(x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    const g = this.ctx;
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = 1;
    g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
    g.globalAlpha = 1;
  }

  line(x1: number, y1: number, x2: number, y2: number, color: string, width = 1, alpha = 1): void {
    const g = this.ctx;
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    g.globalAlpha = 1;
  }

  circle(x: number, y: number, r: number, color: string, alpha = 1): void {
    const g = this.ctx;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.beginPath();
    g.arc(Math.round(x), Math.round(y), Math.max(0, r), 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }

  /** Draw a sprite with its anchor (default bottom-center) at (x, y). */
  sprite(key: string, x: number, y: number, o: SpriteOpts = {}): void {
    const f = this.atlas.get(key);
    if (!f) {
      this.rect(x - 4, y - 8, 8, 8, '#ff00ff');
      return;
    }
    const img = o.flash
      ? (this.atlas.flash(key) ?? f.canvas)
      : o.tint
        ? (this.atlas.tint(key, o.tint) ?? f.canvas)
        : f.canvas;
    const g = this.ctx;
    const a = o.alpha ?? 1;
    if (a <= 0) return;
    g.globalAlpha = a;
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (o.flip || o.rotation || o.scaleX !== undefined || o.scaleY !== undefined) {
      g.save();
      g.translate(rx, ry);
      if (o.rotation) g.rotate(o.rotation);
      g.scale((o.flip ? -1 : 1) * (o.scaleX ?? 1), o.scaleY ?? 1);
      g.drawImage(img, -f.ax, -f.ay);
      g.restore();
    } else {
      g.drawImage(img, rx - f.ax, ry - f.ay);
    }
    g.globalAlpha = 1;
  }

  // ---------- pixel text ----------

  private buildFontLayout(): void {
    let x = 0;
    for (const [ch, gl] of GLYPHS) {
      this.glyphX.set(ch, x);
      x += gl.w + 1;
    }
  }

  private fontSheet(color: string): HTMLCanvasElement {
    const hit = this.fontSheets.get(color);
    if (hit) return hit;
    let total = 0;
    for (const gl of GLYPHS.values()) total += gl.w + 1;
    const c = makeCanvas(total, FONT_H);
    const g = ctx2d(c);
    g.fillStyle = color;
    for (const [ch, gl] of GLYPHS) {
      const ox = this.glyphX.get(ch) ?? 0;
      gl.rows.forEach((row, y) => {
        for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(ox + i, y, 1, 1);
      });
    }
    this.fontSheets.set(color, c);
    return c;
  }

  measure(s: string): number {
    return measureText(s);
  }

  text(s: string, x: number, y: number, o: TextOpts = {}): void {
    const color = o.color ?? '#f4e6c8';
    const w = measureText(s);
    let sx = Math.round(x);
    if (o.align === 'center') sx = Math.round(x - w / 2);
    else if (o.align === 'right') sx = Math.round(x - w);
    const sy = Math.round(y);
    const shadow = o.shadow === undefined ? '#000000' : o.shadow;
    const g = this.ctx;
    g.globalAlpha = o.alpha ?? 1;
    if (shadow) this.drawGlyphs(s, sx + 1, sy + 1, this.fontSheet(shadow));
    this.drawGlyphs(s, sx, sy, this.fontSheet(color));
    g.globalAlpha = 1;
  }

  /** Word-wrapped text. Returns the number of lines drawn. */
  textBox(s: string, x: number, y: number, maxW: number, o: TextOpts = {}): number {
    const lines = wrapText(s, maxW);
    lines.forEach((l, i) => this.text(l, x, y + i * LINE_H, o));
    return lines.length;
  }

  private drawGlyphs(s: string, x: number, y: number, sheet: HTMLCanvasElement): void {
    let cx = x;
    for (const ch of s) {
      if (ch === ' ') {
        cx += SPACE_W + GLYPH_GAP;
        continue;
      }
      let gl = glyphFor(ch);
      let key = ch;
      if (!gl) {
        gl = GLYPHS.get('?');
        key = '?';
      } else if (!GLYPHS.has(ch)) {
        key = ch === '▲' ? '^' : ch.toUpperCase();
      }
      if (!gl) continue;
      const ox = this.glyphX.get(key) ?? 0;
      this.ctx.drawImage(sheet, ox, 0, gl.w, FONT_H, cx, y, gl.w, FONT_H);
      cx += gl.w + GLYPH_GAP;
    }
  }
}
