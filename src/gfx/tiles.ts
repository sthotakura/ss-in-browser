import { TILE } from '../config/display';
import { hash2 } from '../core/Rng';
import { T, isSolidTile, type TileMap } from '../physics/TileMap';
import { makeCanvas, ctx2d } from './canvas';
import { line, px, rect, type G } from './draw';
import { mix, paletteFor, type RegionPalette } from './palette';

const N = 1;
const E = 2;
const S = 4;
const W = 8;

export interface Tileset {
  solid: HTMLCanvasElement[];
  interior: HTMLCanvasElement;
  oneway: HTMLCanvasElement;
  spikes: HTMLCanvasElement[];
  breakable: HTMLCanvasElement;
  thorn: HTMLCanvasElement;
  slick: HTMLCanvasElement[];
  pal: RegionPalette;
  region: string;
}

const cache = new Map<string, Tileset>();

function noise(g: G, pal: RegionPalette, seed: number, density: number): void {
  for (let i = 0; i < 16 * 16 * density; i++) {
    const h = hash2(i, seed, 3);
    const x = h % 16;
    const y = (h >> 4) % 16;
    px(g, x, y, (h >> 9) % 2 ? pal.tileLight : pal.tileDark);
  }
}

function solidTile(pal: RegionPalette, mask: number, region: string): HTMLCanvasElement {
  const c = makeCanvas(TILE, TILE);
  const g = ctx2d(c);
  const interior = mask === 15;
  rect(g, 0, 0, 16, 16, interior ? mix(pal.tileBase, pal.tileDark, 0.45) : pal.tileBase);
  noise(g, pal, mask + 17, interior ? 0.06 : 0.1);
  // Brick / plank seams per region flavour.
  if (region === 'hollowLoom' || region === 'gym') {
    rect(g, 0, 7, 16, 1, mix(pal.tileBase, pal.tileDark, 0.6));
    rect(g, 7, 0, 1, 7, mix(pal.tileBase, pal.tileDark, 0.6));
    rect(g, 12, 8, 1, 8, mix(pal.tileBase, pal.tileDark, 0.6));
  } else if (region === 'weftspire') {
    line(g, 0, 15, 15, 0, mix(pal.tileBase, pal.tileDark, 0.5));
  } else if (region === 'glasswater') {
    rect(g, 0, 11, 16, 1, mix(pal.tileBase, pal.tileLight, 0.4));
  }
  if (!(mask & W)) {
    rect(g, 0, 0, 1, 16, pal.tileDark);
    rect(g, 1, 0, 1, 16, pal.tileLight);
  }
  if (!(mask & E)) {
    rect(g, 15, 0, 1, 16, pal.tileDark);
    rect(g, 14, 0, 1, 16, mix(pal.tileBase, pal.tileDark, 0.5));
  }
  if (!(mask & S)) {
    rect(g, 0, 15, 16, 1, pal.tileDark);
    rect(g, 0, 14, 16, 1, mix(pal.tileBase, pal.tileDark, 0.5));
  }
  if (!(mask & N)) {
    rect(g, 0, 0, 16, 3, pal.tileEdge);
    rect(g, 0, 3, 16, 1, pal.tileLight);
    rect(g, 0, 0, 16, 1, mix(pal.tileEdge, '#ffffff', 0.25));
    // Drips of moss / trim.
    for (let x = 0; x < 16; x++) {
      const h = hash2(x, mask, 11) % 7;
      if (h === 0) rect(g, x, 3, 1, 2, pal.tileEdge);
      if (h === 1 && region === 'mossbriar') rect(g, x, 3, 1, 3, pal.tileEdge);
    }
    if (!(mask & W)) rect(g, 0, 0, 1, 4, pal.tileDark);
    if (!(mask & E)) rect(g, 15, 0, 1, 4, pal.tileDark);
  }
  return c;
}

function buildTileset(region: string): Tileset {
  const pal = paletteFor(region);
  const solid: HTMLCanvasElement[] = [];
  for (let m = 0; m < 16; m++) solid.push(solidTile(pal, m, region));
  const interior = solid[15] as HTMLCanvasElement;

  const oneway = makeCanvas(TILE, TILE);
  {
    const g = ctx2d(oneway);
    rect(g, 0, 0, 16, 4, pal.oneway);
    rect(g, 0, 0, 16, 1, mix(pal.oneway, '#ffffff', 0.3));
    rect(g, 0, 4, 16, 1, pal.tileDark);
    rect(g, 2, 5, 2, 3, mix(pal.oneway, pal.tileDark, 0.5));
    rect(g, 12, 5, 2, 3, mix(pal.oneway, pal.tileDark, 0.5));
  }
  const spikes: HTMLCanvasElement[] = [];
  for (let dir = 0; dir < 4; dir++) {
    const c = makeCanvas(TILE, TILE);
    const g = ctx2d(c);
    // Draw an "up" spike strip, then rotate.
    g.translate(8, 8);
    g.rotate((dir === 0 ? 0 : dir === 1 ? 2 : dir === 2 ? 3 : 1) * (Math.PI / 2));
    g.translate(-8, -8);
    rect(g, 0, 14, 16, 2, pal.tileDark);
    for (let i = 0; i < 4; i++) {
      const x = i * 4;
      for (let y = 0; y < 7; y++) {
        const half = Math.floor((7 - y) / 3.5);
        rect(g, x + 2 - half, 7 + y, half * 2 || 1, 1, y < 2 ? mix(pal.spike, '#ffffff', 0.3) : pal.spike);
      }
    }
    spikes.push(c);
  }
  const breakable = makeCanvas(TILE, TILE);
  {
    const g = ctx2d(breakable);
    rect(g, 0, 0, 16, 16, mix(pal.tileBase, pal.tileLight, 0.25));
    rect(g, 0, 0, 16, 1, pal.tileLight);
    rect(g, 0, 15, 16, 1, pal.tileDark);
    line(g, 3, 0, 7, 7, pal.tileDark);
    line(g, 7, 7, 5, 15, pal.tileDark);
    line(g, 7, 7, 14, 10, pal.tileDark);
    line(g, 12, 0, 10, 5, pal.tileDark);
  }
  const thorn = makeCanvas(TILE, TILE);
  {
    const g = ctx2d(thorn);
    rect(g, 0, 0, 16, 16, '#2a1420');
    for (let i = 0; i < 5; i++) {
      const y = i * 3 + 1;
      line(g, 0, y + (i % 2), 15, y + 2 - (i % 2), '#6a2a48');
      px(g, (i * 5) % 16, y, '#d07898');
      px(g, (i * 7 + 3) % 16, y + 1, '#e8a0b8');
    }
  }
  const slick = solid.map((s) => {
    const c = makeCanvas(TILE, TILE);
    const g = ctx2d(c);
    g.drawImage(s, 0, 0);
    g.globalAlpha = 0.35;
    rect(g, 0, 0, 16, 16, '#c8e8ff');
    g.globalAlpha = 1;
    line(g, 2, 14, 13, 3, 'rgba(255,255,255,0.5)');
    return c;
  });
  return { solid, interior, oneway, spikes, breakable, thorn, slick, pal, region };
}

export function tilesetFor(region: string): Tileset {
  let t = cache.get(region);
  if (!t) {
    t = buildTileset(region);
    cache.set(region, t);
  }
  return t;
}

const solidish = (t: number): boolean => isSolidTile(t) && t !== T.GATE;

const solidAt = (map: TileMap, x: number, y: number): boolean =>
  map.coveredTile(x, y) || solidish(map.get(x, y));

/** Draw closed secret-pocket covers as plain wall (call after entities so it hides what is inside). */
export function drawCovers(g: CanvasRenderingContext2D, map: TileMap, region: string): void {
  if (!map.covers.length) return;
  const ts = tilesetFor(region);
  for (const c of map.covers) {
    if (c.open) continue;
    const inside = (x: number, y: number): boolean => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h;
    const wallish = (x: number, y: number): boolean => inside(x, y) || solidish(map.get(x, y));
    for (let ty = c.y; ty < c.y + c.h; ty++)
      for (let tx = c.x; tx < c.x + c.w; tx++) {
        let m = 0;
        if (wallish(tx, ty - 1)) m |= N;
        if (wallish(tx + 1, ty)) m |= E;
        if (wallish(tx, ty + 1)) m |= S;
        if (wallish(tx - 1, ty)) m |= W;
        g.drawImage(ts.solid[m] as HTMLCanvasElement, tx * TILE, ty * TILE);
      }
  }
}

/** Pre-render a room's static tile layer (everything except animated water). */
export function renderTileLayer(map: TileMap, region: string, target?: HTMLCanvasElement): HTMLCanvasElement {
  const ts = tilesetFor(region);
  const pal = ts.pal;
  const c =
    target && target.width === map.pxW && target.height === map.pxH ? target : makeCanvas(map.pxW, map.pxH);
  const g = ctx2d(c);
  g.clearRect(0, 0, c.width, c.height);
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const t = map.coveredTile(tx, ty) ? T.SOLID : map.get(tx, ty);
      const x = tx * TILE;
      const y = ty * TILE;
      const hsh = hash2(tx, ty, 1);
      switch (t) {
        case T.SOLID:
        case T.SECRET:
        case T.SLICK: {
          let m = 0;
          if (solidAt(map, tx, ty - 1)) m |= N;
          if (solidAt(map, tx + 1, ty)) m |= E;
          if (solidAt(map, tx, ty + 1)) m |= S;
          if (solidAt(map, tx - 1, ty)) m |= W;
          g.drawImage((t === T.SLICK ? ts.slick[m] : ts.solid[m]) as HTMLCanvasElement, x, y);
          // Per-tile variation.
          const v = hsh % 23;
          if (m === 15) {
            if (v === 0) {
              line(g, x + 3, y + 4, x + 7, y + 9, pal.tileDark);
              line(g, x + 7, y + 9, x + 6, y + 13, pal.tileDark);
            } else if (v === 1 && (region === 'hollowLoom' || region === 'gym')) {
              px(g, x + 4, y + 4, pal.tileDetail);
              px(g, x + 11, y + 11, pal.tileDetail);
            } else if (v === 2 && region === 'spindleMines') {
              rect(g, x + 6, y + 6, 2, 3, pal.tileDetail);
              px(g, x + 7, y + 5, '#ffffff');
            } else if (v === 3 && region === 'weftspire') {
              rect(g, x + 7, y + 3, 1, 10, mix(pal.tileDetail, pal.tileBase, 0.5));
            }
          } else if (!(m & N)) {
            if (v < 3 && region === 'mossbriar') {
              px(g, x + (hsh % 14) + 1, y - 1, pal.tileEdge);
              px(g, x + (hsh % 14) + 1, y - 2, pal.tileDetail);
            } else if (v < 2 && region === 'glasswater') {
              px(g, x + (hsh % 14) + 1, y - 1, pal.tileEdge);
            }
          }
          break;
        }
        case T.ONEWAY:
          g.drawImage(ts.oneway, x, y);
          break;
        case T.SPIKE_UP:
          g.drawImage(ts.spikes[0] as HTMLCanvasElement, x, y);
          break;
        case T.SPIKE_DOWN:
          g.drawImage(ts.spikes[1] as HTMLCanvasElement, x, y);
          break;
        case T.SPIKE_LEFT:
          g.drawImage(ts.spikes[2] as HTMLCanvasElement, x, y);
          break;
        case T.SPIKE_RIGHT:
          g.drawImage(ts.spikes[3] as HTMLCanvasElement, x, y);
          break;
        case T.BREAKABLE:
          g.drawImage(ts.breakable, x, y);
          break;
        case T.THORN:
          g.drawImage(ts.thorn, x, y);
          break;
        case T.DARK:
          g.globalAlpha = 0.35;
          rect(g, x, y, 16, 16, '#000000');
          g.globalAlpha = 1;
          break;
      }
    }
  }
  return c;
}
