import { TILE } from '../config/display';
import type { Rect } from '../core/math';

/** Tile type ids (stored in a Uint8Array). */
export const T = {
  EMPTY: 0,
  SOLID: 1,
  ONEWAY: 2,
  SPIKE_UP: 3,
  SPIKE_DOWN: 4,
  SPIKE_LEFT: 5,
  SPIKE_RIGHT: 6,
  WATER: 7,
  BREAKABLE: 8,
  THORN: 9,
  SLICK: 10,
  DARK: 11,
  /** Closed gate (drawn by its entity, not the tile layer). */
  GATE: 12,
  /** Breakable wall that looks exactly like a solid wall. */
  SECRET: 13,
} as const;
export type TileType = (typeof T)[keyof typeof T];

export const CHAR_TO_TILE: Record<string, TileType> = {
  '.': T.EMPTY,
  '#': T.SOLID,
  '=': T.ONEWAY,
  '^': T.SPIKE_UP,
  v: T.SPIKE_DOWN,
  '<': T.SPIKE_LEFT,
  '>': T.SPIKE_RIGHT,
  '~': T.WATER,
  x: T.BREAKABLE,
  X: T.THORN,
  g: T.SLICK,
  D: T.DARK,
};

export const TILE_CHARS = Object.keys(CHAR_TO_TILE);

export function isSolidTile(t: number): boolean {
  return (
    t === T.SOLID || t === T.BREAKABLE || t === T.THORN || t === T.SLICK || t === T.GATE || t === T.SECRET
  );
}
export function isSpikeTile(t: number): boolean {
  return t >= T.SPIKE_UP && t <= T.SPIKE_RIGHT;
}
export function isGrippable(t: number): boolean {
  return isSolidTile(t) && t !== T.SLICK && t !== T.GATE;
}
export function isBreakable(t: number): boolean {
  return t === T.BREAKABLE || t === T.SECRET;
}

/** Spike hazard area inside its tile (smaller than the tile, pointing away from its base). */
export function spikeRect(t: number, tx: number, ty: number): Rect {
  const x = tx * TILE;
  const y = ty * TILE;
  switch (t) {
    case T.SPIKE_UP:
      return { x: x + 1, y: y + 8, w: TILE - 2, h: 8 };
    case T.SPIKE_DOWN:
      return { x: x + 1, y, w: TILE - 2, h: 8 };
    case T.SPIKE_LEFT:
      return { x: x + 8, y: y + 1, w: 8, h: TILE - 2 };
    default:
      return { x, y: y + 1, w: 8, h: TILE - 2 };
  }
}

export type OutsideFn = (tx: number, ty: number) => TileType;

/** A rectangle (in tiles) drawn as solid wall over a secret pocket until its fake wall breaks. Visual only. */
export interface Cover {
  x: number;
  y: number;
  w: number;
  h: number;
  open: boolean;
}

export class TileMap {
  readonly data: Uint8Array;
  /** Incremented on every change so cached renders know to rebuild. */
  version = 0;
  outside: OutsideFn;
  readonly covers: Cover[] = [];

  /** Is this pixel inside a closed secret-pocket cover? */
  coveredAt(px: number, py: number): boolean {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    return this.coveredTile(tx, ty);
  }

  coveredTile(tx: number, ty: number): boolean {
    for (const c of this.covers)
      if (!c.open && tx >= c.x && tx < c.x + c.w && ty >= c.y && ty < c.y + c.h) return true;
    return false;
  }

  constructor(
    readonly w: number,
    readonly h: number,
    data?: Uint8Array,
  ) {
    this.data = data ?? new Uint8Array(w * h);
    this.outside = (tx, ty) => (ty >= this.h && tx >= 0 && tx < this.w ? T.EMPTY : T.SOLID);
  }

  static fromRows(rows: readonly string[]): TileMap {
    const h = rows.length;
    const w = rows[0]?.length ?? 0;
    const m = new TileMap(w, h);
    for (let y = 0; y < h; y++) {
      const row = rows[y] ?? '';
      for (let x = 0; x < w; x++) m.data[y * w + x] = CHAR_TO_TILE[row[x] ?? '.'] ?? T.EMPTY;
    }
    return m;
  }

  get pxW(): number {
    return this.w * TILE;
  }
  get pxH(): number {
    return this.h * TILE;
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h;
  }

  get(tx: number, ty: number): TileType {
    if (!this.inBounds(tx, ty)) return this.outside(tx, ty);
    return (this.data[ty * this.w + tx] ?? T.EMPTY) as TileType;
  }

  set(tx: number, ty: number, t: TileType): void {
    if (!this.inBounds(tx, ty)) return;
    this.data[ty * this.w + tx] = t;
    this.version++;
  }

  isSolidAt(px: number, py: number): boolean {
    return isSolidTile(this.get(Math.floor(px / TILE), Math.floor(py / TILE)));
  }

  rectHitsSolid(r: Rect): boolean {
    const x0 = Math.floor(r.x / TILE);
    const x1 = Math.floor((r.x + r.w - 0.001) / TILE);
    const y0 = Math.floor(r.y / TILE);
    const y1 = Math.floor((r.y + r.h - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) if (isSolidTile(this.get(tx, ty))) return true;
    return false;
  }

  /** Calls fn for every tile overlapping the rect. */
  forTilesInRect(r: Rect, fn: (t: TileType, tx: number, ty: number) => void): void {
    const x0 = Math.floor(r.x / TILE);
    const x1 = Math.floor((r.x + r.w - 0.001) / TILE);
    const y0 = Math.floor(r.y / TILE);
    const y1 = Math.floor((r.y + r.h - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) fn(this.get(tx, ty), tx, ty);
  }

  /** Grid raycast (Amanatides–Woo). Returns true if the segment is blocked by a solid tile. */
  raycastBlocked(x0: number, y0: number, x1: number, y1: number): boolean {
    let tx = Math.floor(x0 / TILE);
    let ty = Math.floor(y0 / TILE);
    const ex = Math.floor(x1 / TILE);
    const ey = Math.floor(y1 / TILE);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(TILE / dx) : Infinity;
    const tDeltaY = dy !== 0 ? Math.abs(TILE / dy) : Infinity;
    let tMaxX = dx !== 0 ? (stepX > 0 ? (tx + 1) * TILE - x0 : x0 - tx * TILE) / Math.abs(dx) : Infinity;
    let tMaxY = dy !== 0 ? (stepY > 0 ? (ty + 1) * TILE - y0 : y0 - ty * TILE) / Math.abs(dy) : Infinity;
    for (let i = 0; i < 256; i++) {
      if (isSolidTile(this.get(tx, ty))) return true;
      if (tx === ex && ty === ey) return false;
      if (tMaxX < tMaxY) {
        if (tMaxX > 1) return false;
        tMaxX += tDeltaX;
        tx += stepX;
      } else {
        if (tMaxY > 1) return false;
        tMaxY += tDeltaY;
        ty += stepY;
      }
    }
    return false;
  }
}
