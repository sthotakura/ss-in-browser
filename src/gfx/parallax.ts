import { VIEW_H, VIEW_W } from '../config/display';
import type { Renderer } from '../core/Renderer';
import { Rng } from '../core/Rng';
import { makeCanvas, ctx2d } from './canvas';
import { disc, ellipse, line, poly, rect, type G } from './draw';
import { mix, paletteFor, type RegionPalette } from './palette';

const LW = VIEW_W * 2;
const LH = VIEW_H + 180;

interface Layers {
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  near: HTMLCanvasElement;
}

const cache = new Map<string, Layers>();

function sky(pal: RegionPalette): HTMLCanvasElement {
  const c = makeCanvas(VIEW_W, VIEW_H);
  const g = ctx2d(c);
  const bands = 18;
  for (let i = 0; i < bands; i++)
    rect(
      g,
      0,
      Math.floor((i * VIEW_H) / bands),
      VIEW_W,
      Math.ceil(VIEW_H / bands) + 1,
      mix(pal.skyTop, pal.skyBottom, i / (bands - 1)),
    );
  return c;
}

type LayerFn = (g: G, pal: RegionPalette, rng: Rng) => void;

const FAR: Record<string, LayerFn> = {
  hollowLoom: (g, pal, rng) => {
    // Great loom frames and spindles.
    for (let x = 0; x < LW; x += rng.int(90, 140)) {
      const h = rng.int(160, 300);
      rect(g, x, LH - h, 10, h, pal.far);
      rect(g, x + 50, LH - h + 30, 10, h, pal.far);
      rect(g, x - 6, LH - h, 72, 8, pal.far);
      for (let i = 0; i < 9; i++)
        line(g, x + 10, LH - h + 12 + i * 4, x + 50, LH - h + 40 + i * 4, mix(pal.far, pal.accent, 0.12));
    }
    for (let i = 0; i < 14; i++)
      disc(g, rng.int(0, LW), rng.int(60, LH - 80), rng.int(1, 2), mix(pal.far, pal.accent, 0.5));
  },
  mossbriar: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(30, 60)) {
      const h = rng.int(140, 320);
      rect(g, x, LH - h, rng.int(6, 12), h, pal.far);
      ellipse(g, x + 5, LH - h, rng.int(20, 34), rng.int(14, 24), pal.far);
    }
  },
  spindleMines: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(16, 40)) {
      const h = rng.int(30, 120);
      poly(
        g,
        [
          [x, 0],
          [x + rng.int(8, 18), 0],
          [x + 6, h],
        ],
        pal.far,
      );
      const h2 = rng.int(20, 90);
      poly(
        g,
        [
          [x, LH],
          [x + rng.int(8, 18), LH],
          [x + 6, LH - h2],
        ],
        pal.far,
      );
    }
    for (let i = 0; i < 30; i++) disc(g, rng.int(0, LW), rng.int(0, LH), 1, mix(pal.far, pal.accent, 0.4));
  },
  glasswater: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(60, 110)) {
      const w = rng.int(18, 30);
      rect(g, x, 40, w, LH, pal.far);
      ellipse(g, x + w / 2, 40, w / 2 + 6, 10, pal.far);
      rect(g, x + 4, 60, w - 8, LH, mix(pal.far, pal.accent, 0.06));
    }
    rect(g, 0, 80, LW, 6, pal.far);
  },
  weftspire: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(70, 120)) {
      const w = rng.int(20, 40);
      const h = rng.int(200, LH);
      rect(g, x, LH - h, w, h, pal.far);
      poly(
        g,
        [
          [x - 4, LH - h],
          [x + w / 2, LH - h - 40],
          [x + w + 4, LH - h],
        ],
        pal.far,
      );
    }
    for (let i = 0; i < 40; i++) rect(g, rng.int(0, LW), rng.int(0, LH), 1, 1, mix(pal.far, pal.accent, 0.5));
  },
};

const MID: Record<string, LayerFn> = {
  hollowLoom: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(50, 90)) {
      const top = rng.int(0, 60);
      const len = rng.int(80, 200);
      const w = rng.int(14, 26);
      // Hanging cloth.
      poly(
        g,
        [
          [x, top],
          [x + w, top],
          [x + w - 3, top + len],
          [x + w / 2, top + len - 10],
          [x + 3, top + len],
        ],
        pal.mid,
      );
      rect(g, x - 4, top, w + 8, 3, mix(pal.mid, pal.accent, 0.2));
    }
    rect(g, 0, 30, LW, 5, pal.mid);
  },
  mossbriar: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(80, 130)) {
      const w = rng.int(50, 80);
      const base = LH - rng.int(0, 60);
      rect(g, x, base - 160, 8, 160, pal.mid);
      rect(g, x + w, base - 160, 8, 160, pal.mid);
      ellipse(g, x + w / 2 + 4, base - 160, w / 2 + 4, 26, pal.mid);
      ellipse(g, x + w / 2 + 4, base - 158, w / 2 - 4, 20, mix(pal.skyBottom, pal.mid, 0.3));
      for (let i = 0; i < 6; i++)
        disc(g, x + rng.int(0, w), base - rng.int(100, 190), 2, mix(pal.mid, pal.accent, 0.6));
    }
  },
  spindleMines: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(100, 160)) {
      rect(g, x, 0, 8, LH, pal.mid);
      rect(g, x + 60, 0, 8, LH, pal.mid);
      for (let y = 40; y < LH; y += 90) rect(g, x - 4, y, 76, 6, pal.mid);
      disc(g, x + 34, 46, 3, mix(pal.mid, pal.accent, 0.6));
    }
  },
  glasswater: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(120, 180)) {
      const y = rng.int(20, 80);
      rect(g, x, y, 60, 90, pal.mid);
      ellipse(g, x + 30, y, 30, 24, pal.mid);
      rect(g, x + 6, y + 4, 48, 80, mix(pal.mid, pal.accent, 0.08));
      rect(g, x + 29, y, 2, 84, pal.mid);
      rect(g, x + 6, y + 40, 48, 2, pal.mid);
    }
    for (let x = 0; x < LW; x += 40) rect(g, x, LH - 30, 30, 30, pal.mid);
  },
  weftspire: (g, pal, rng) => {
    for (let i = 0; i < 26; i++) {
      const x = rng.int(0, LW);
      const y = rng.int(0, LH);
      const s = rng.int(6, 18);
      poly(
        g,
        [
          [x, y - s],
          [x + s, y],
          [x, y + s],
          [x - s, y],
        ],
        pal.mid,
      );
      line(g, x, y + s, x + rng.int(-20, 20), y + s + rng.int(20, 60), mix(pal.mid, pal.accent, 0.3));
    }
  },
};

const NEAR: Record<string, LayerFn> = {
  hollowLoom: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(40, 110)) {
      const len = rng.int(20, 70);
      line(g, x, 0, x + rng.int(-4, 4), len, pal.near);
      disc(g, x, len, 2, pal.near);
    }
  },
  mossbriar: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(30, 80)) {
      const len = rng.int(20, 90);
      for (let y = 0; y < len; y += 6) ellipse(g, x + Math.sin(y / 9) * 3, y, 4, 3, pal.near);
    }
  },
  spindleMines: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(50, 120))
      poly(
        g,
        [
          [x, 0],
          [x + rng.int(10, 20), 0],
          [x + 7, rng.int(20, 50)],
        ],
        pal.near,
      );
  },
  glasswater: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(60, 140)) {
      rect(g, x, 0, 6, rng.int(10, 30), pal.near);
      disc(g, x + 3, rng.int(36, 60), 1, mix(pal.near, pal.accent, 0.6));
    }
  },
  weftspire: (g, pal, rng) => {
    for (let x = 0; x < LW; x += rng.int(40, 100)) {
      const len = rng.int(30, 100);
      for (let y = 0; y < len; y += 2)
        rect(g, x + Math.round(Math.sin(y / 7) * 3), y, 1, 2, mix(pal.near, pal.accent, 0.35));
    }
  },
};

function build(region: string): Layers {
  const pal = paletteFor(region);
  const key = region in FAR ? region : 'hollowLoom';
  const mk = (fn: LayerFn | undefined, seed: number): HTMLCanvasElement => {
    const c = makeCanvas(LW, LH);
    if (fn) fn(ctx2d(c), pal, new Rng(seed));
    return c;
  };
  const seed = [...region].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  return {
    sky: sky(pal),
    far: mk(FAR[key], seed),
    mid: mk(MID[key], seed + 1),
    near: mk(NEAR[key], seed + 2),
  };
}

function layersFor(region: string): Layers {
  let l = cache.get(region);
  if (!l) {
    l = build(region);
    cache.set(region, l);
  }
  return l;
}

function drawLayer(
  r: Renderer,
  c: HTMLCanvasElement,
  camX: number,
  camY: number,
  fx: number,
  fy: number,
  roomH: number,
  alpha = 1,
): void {
  const g = r.ctx;
  const ox = -Math.round(camX * fx) % LW;
  // Vertical: map camera range onto the layer's spare height.
  const range = Math.max(1, roomH - VIEW_H);
  const t = Math.max(0, Math.min(1, camY / range));
  const oy = -Math.round(t * Math.min(LH - VIEW_H, range * fy));
  g.globalAlpha = alpha;
  for (let x = ox - LW; x < VIEW_W; x += LW) if (x + LW > 0) g.drawImage(c, x, oy);
  g.globalAlpha = 1;
}

/** Sky + far + mid layers (behind the tiles). */
export function drawBackground(r: Renderer, region: string, camX: number, camY: number, roomH: number): void {
  const l = layersFor(region);
  r.ctx.drawImage(l.sky, 0, 0);
  drawLayer(r, l.far, camX, camY, 0.2, 0.2, roomH);
  drawLayer(r, l.mid, camX, camY, 0.5, 0.5, roomH, 0.9);
}

/** Near foreground layer (in front of everything, sparse). */
export function drawForeground(r: Renderer, region: string, camX: number, camY: number, roomH: number): void {
  const l = layersFor(region);
  drawLayer(r, l.near, camX, camY, 1.2, 0.0, roomH, 0.85);
}
