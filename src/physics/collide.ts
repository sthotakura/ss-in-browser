import { TILE } from '../config/display';
import { T, TileMap, isGrippable, isSolidTile } from './TileMap';
import type { Body, Platform } from './Body';

export interface CollisionWorld {
  map: TileMap;
  platforms: readonly Platform[];
}

const EPS = 0.001;
const MAX_STEP = 8;

/** Move a body by its velocity for `dt` seconds, resolving against tiles. X first, then Y. */
export function moveBody(b: Body, world: CollisionWorld, dt: number): void {
  const dx = b.vx * dt;
  const dy = b.vy * dt;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_STEP));
  const sx = dx / steps;
  const sy = dy / steps;
  b.onCeiling = false;
  let landed = false;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0 && b.vx !== 0) moveX(b, world.map, sx);
    if (sy !== 0 && b.vy !== 0) {
      if (moveY(b, world, sy)) landed = true;
    }
  }
  if (b.dropFrames > 0) b.dropFrames--;
  updateContacts(b, world, landed);
}

/** Horizontal move with tile resolution. Returns true if blocked. */
export function moveX(b: Body, map: TileMap, dx: number): boolean {
  b.x += dx;
  const y0 = Math.floor(b.y / TILE);
  const y1 = Math.floor((b.y + b.h - EPS) / TILE);
  if (dx > 0) {
    const tx = Math.floor((b.x + b.w - EPS) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolidTile(map.get(tx, ty))) {
        b.x = tx * TILE - b.w;
        b.vx = 0;
        return true;
      }
    }
  } else if (dx < 0) {
    const tx = Math.floor(b.x / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolidTile(map.get(tx, ty))) {
        b.x = (tx + 1) * TILE;
        b.vx = 0;
        return true;
      }
    }
  }
  return false;
}

/** Vertical move with tile, one-way and platform resolution. Returns true if it landed. */
export function moveY(b: Body, world: CollisionWorld, dy: number): boolean {
  const map = world.map;
  const prevBottom = b.y + b.h;
  b.y += dy;
  const x0 = Math.floor(b.x / TILE);
  const x1 = Math.floor((b.x + b.w - EPS) / TILE);
  if (dy > 0) {
    const bottom = b.y + b.h;
    const ty = Math.floor((bottom - EPS) / TILE);
    const top = ty * TILE;
    for (let tx = x0; tx <= x1; tx++) {
      const t = map.get(tx, ty);
      if (isSolidTile(t) || (t === T.ONEWAY && b.dropFrames === 0 && prevBottom <= top + EPS)) {
        b.y = top - b.h;
        b.vy = 0;
        return true;
      }
    }
    if (b.dropFrames === 0) {
      for (const p of world.platforms) {
        if (!p.active) continue;
        if (
          b.x + b.w > p.x &&
          b.x < p.x + p.w &&
          prevBottom <= p.y + EPS + Math.max(0, -p.dy) &&
          bottom >= p.y
        ) {
          b.y = p.y - b.h;
          b.vy = 0;
          return true;
        }
      }
    }
  } else if (dy < 0) {
    const ty = Math.floor(b.y / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (isSolidTile(map.get(tx, ty))) {
        b.y = (ty + 1) * TILE;
        b.vy = 0;
        b.onCeiling = true;
        return false;
      }
    }
  }
  return false;
}

/** Recompute ground / wall / water flags by probing just outside the body. */
export function updateContacts(b: Body, world: CollisionWorld, _landed = false): void {
  const map = world.map;
  const bottom = b.y + b.h;
  const x0 = Math.floor(b.x / TILE);
  const x1 = Math.floor((b.x + b.w - EPS) / TILE);
  b.onGround = false;
  b.groundKind = 'none';
  b.platform = null;
  if (b.vy >= 0) {
    const ty = Math.floor((bottom + 0.5) / TILE);
    const onTop = Math.abs(bottom - ty * TILE) < 0.01;
    for (let tx = x0; tx <= x1; tx++) {
      const t = map.get(tx, ty);
      if (isSolidTile(t) && onTop) {
        b.onGround = true;
        b.groundKind = 'solid';
        break;
      }
      if (t === T.ONEWAY && onTop && b.dropFrames === 0) {
        b.onGround = true;
        b.groundKind = 'oneway';
      }
    }
    if (!b.onGround && b.dropFrames === 0) {
      for (const p of world.platforms) {
        if (!p.active) continue;
        if (b.x + b.w > p.x && b.x < p.x + p.w && Math.abs(bottom - p.y) < 0.6) {
          b.onGround = true;
          b.groundKind = 'platform';
          b.platform = p;
          b.y = p.y - b.h;
          break;
        }
      }
    }
  }
  const y0 = Math.floor(b.y / TILE);
  const y1 = Math.floor((b.y + b.h - EPS) / TILE);
  const lx = Math.floor((b.x - 0.5) / TILE);
  const rx = Math.floor((b.x + b.w + 0.5) / TILE);
  b.onWallLeft = b.onWallRight = b.gripLeft = b.gripRight = false;
  for (let ty = y0; ty <= y1; ty++) {
    const lt = map.get(lx, ty);
    const rt = map.get(rx, ty);
    if (isSolidTile(lt) && Math.abs(b.x - (lx + 1) * TILE) < 0.6) {
      b.onWallLeft = true;
      if (isGrippable(lt)) b.gripLeft = true;
    }
    if (isSolidTile(rt) && Math.abs(b.x + b.w - rx * TILE) < 0.6) {
      b.onWallRight = true;
      if (isGrippable(rt)) b.gripRight = true;
    }
  }
  // Water: any of the lower half overlaps water tiles.
  b.inWater = false;
  const wy0 = Math.floor((b.y + b.h / 2) / TILE);
  const wy1 = Math.floor((bottom - EPS) / TILE);
  for (let ty = wy0; ty <= wy1 && !b.inWater; ty++)
    for (let tx = x0; tx <= x1; tx++)
      if (map.get(tx, ty) === T.WATER) {
        b.inWater = true;
        break;
      }
}

/** True if a body at this rect would be standing on a one-way platform (for drop-through). */
export function standingOnOneWay(b: Body, map: TileMap): boolean {
  if (!b.onGround) return false;
  if (b.groundKind === 'platform') return true;
  const ty = Math.floor((b.y + b.h + 0.5) / TILE);
  const x0 = Math.floor(b.x / TILE);
  const x1 = Math.floor((b.x + b.w - EPS) / TILE);
  let any = false;
  for (let tx = x0; tx <= x1; tx++) {
    const t = map.get(tx, ty);
    if (isSolidTile(t)) return false;
    if (t === T.ONEWAY) any = true;
  }
  return any;
}

/** Distance (px, up to maxDist) from the body's bottom to solid ground below its center. */
export function groundBelow(b: Body, map: TileMap, maxDist: number): number {
  const cx = b.x + b.w / 2;
  for (let d = 0; d <= maxDist; d += 2) {
    const t = map.get(Math.floor(cx / TILE), Math.floor((b.y + b.h + d) / TILE));
    if (isSolidTile(t) || t === T.ONEWAY) return d;
  }
  return Infinity;
}

/** Is there a solid wall touching the body on side `dir` (-1 left, 1 right)? */
export function wallAt(b: Body, map: TileMap, dir: -1 | 1): boolean {
  const x = dir < 0 ? b.x - 1 : b.x + b.w + 1;
  return map.rectHitsSolid({ x: Math.min(x, x), y: b.y + 1, w: 0.5, h: b.h - 2 });
}
