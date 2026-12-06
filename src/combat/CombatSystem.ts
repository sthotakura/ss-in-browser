import { TILE } from '../config/display';
import { ASSIST, CAMERA, PLAYER, PROPS } from '../config/tuning';
import { rectsOverlap, type Rect } from '../core/math';
import type { Entity, HitResponse } from '../entities/Entity';
import type { HitKind, PlayerHit } from '../entities/player/Player';
import { T, isSpikeTile, spikeRect } from '../physics/TileMap';
import type { SimApi } from '../world/SimApi';
import { scaledDamage } from './Damage';

const RESPONSE_TO_KIND: Record<HitResponse, HitKind | null> = {
  hit: 'enemy',
  blocked: 'blocked',
  bounce: 'bounce',
  prop: 'prop',
  ignore: null,
};

/** Player attack vs entities and tiles. */
export function resolvePlayerAttack(sim: SimApi, entities: readonly Entity[]): void {
  const p = sim.player;
  const hit = p.currentHit();
  if (!hit) return;
  let bestKind: HitKind | null = null;
  const rank = (k: HitKind): number => ({ enemy: 4, blocked: 3, bounce: 2, spike: 2, prop: 1, wall: 0 })[k];
  for (const e of entities) {
    if (!e.alive || !e.hurtable) continue;
    if (!rectsOverlap(hit.rect, e.rect())) continue;
    if (!p.markHit(e)) continue;
    const resp = e.onHit(hit, sim);
    const kind = RESPONSE_TO_KIND[resp];
    if (!kind) continue;
    const hx = (Math.max(hit.rect.x, e.x) + Math.min(hit.rect.x + hit.rect.w, e.x + e.w)) / 2;
    const hy = (Math.max(hit.rect.y, e.y) + Math.min(hit.rect.y + hit.rect.h, e.y + e.h)) / 2;
    sim.events.emit('attackHit', {
      x: hx,
      y: hy,
      kind: kind === 'enemy' ? 'enemy' : kind === 'blocked' ? 'blocked' : 'prop',
    });
    if (kind === 'enemy') {
      sim.time.hitstop(0.035);
      sim.camera.shake(CAMERA.SHAKE_HIT, CAMERA.SHAKE_HIT_FRAMES);
    }
    if (!bestKind || rank(kind) > rank(bestKind)) bestKind = kind;
  }
  const tileKind = hitTiles(sim, hit);
  if (tileKind && (!bestKind || rank(tileKind) > rank(bestKind))) bestKind = tileKind;
  if (bestKind) p.onHitResult(bestKind, hit.dir);
}

/** Breakable walls, thorn-veil and spike pogo. */
function hitTiles(sim: SimApi, hit: PlayerHit): HitKind | null {
  const map = sim.map;
  const p = sim.player;
  let result: HitKind | null = null;
  const groups: { t: number; tx: number; ty: number }[] = [];
  let spike = false;
  let wall = false;
  map.forTilesInRect(hit.rect, (t, tx, ty) => {
    if (!map.inBounds(tx, ty)) return;
    if (t === T.BREAKABLE || t === T.SECRET || t === T.THORN) groups.push({ t, tx, ty });
    else if (isSpikeTile(t) && rectsOverlap(hit.rect, spikeRect(t, tx, ty))) spike = true;
    else if (t === T.SOLID || t === T.SLICK) wall = true;
  });
  const done = new Set<string>();
  for (const g of groups) {
    const tiles = floodGroup(sim, g.tx, g.ty, g.t === T.THORN);
    const key = groupKey(tiles);
    if (done.has(key)) continue;
    done.add(key);
    if (!p.markHit('tile:' + key)) continue;
    const cx = g.tx * TILE + TILE / 2;
    const cy = g.ty * TILE + TILE / 2;
    if (g.t === T.THORN && !hit.shear) {
      sim.events.emit('attackHit', { x: cx, y: cy, kind: 'blocked' });
      sim.events.emit('sound', { name: 'clink' });
      result = result ?? 'wall';
      continue;
    }
    const need = hit.shear ? 1 : PROPS.BREAKABLE_HITS;
    const hits = (sim.room.breakHits.get(key) ?? 0) + 1;
    sim.room.breakHits.set(key, hits);
    sim.particles.burst(cx, cy, 6, g.t === T.THORN ? '#7a3b5a' : '#8a7a68', 90, { gravity: 300, life: 30 });
    sim.events.emit('attackHit', { x: cx, y: cy, kind: 'wall' });
    if (hits >= need) breakGroup(sim, tiles, g.t === T.THORN);
    else sim.camera.shake(1, 4);
    result = 'prop';
  }
  if (spike && hit.dir === 'down' && p.markHit('spikes')) {
    sim.events.emit('attackHit', { x: p.body.cx, y: p.body.bottom + 8, kind: 'spike' });
    result = 'spike';
  } else if (wall && hit.dir === 'side' && !result && p.markHit('wall')) {
    const r = hit.rect;
    sim.events.emit('attackHit', {
      x: p.facing > 0 ? r.x + r.w - 2 : r.x + 2,
      y: r.y + r.h / 2,
      kind: 'wall',
    });
  }
  return result;
}

function groupKey(tiles: { tx: number; ty: number }[]): string {
  let best = Infinity;
  let key = '';
  for (const t of tiles) {
    const v = t.ty * 100000 + t.tx;
    if (v < best) {
      best = v;
      key = `${t.tx},${t.ty}`;
    }
  }
  return key;
}

/** Connected tiles of the same breakable class (BREAKABLE+SECRET together; THORN alone). */
function floodGroup(sim: SimApi, sx: number, sy: number, thorn: boolean): { tx: number; ty: number }[] {
  const map = sim.map;
  const match = (t: number): boolean => (thorn ? t === T.THORN : t === T.BREAKABLE || t === T.SECRET);
  const out: { tx: number; ty: number }[] = [];
  const seen = new Set<number>();
  const stack: [number, number][] = [[sx, sy]];
  while (stack.length && out.length < 64) {
    const [x, y] = stack.pop() as [number, number];
    const k = y * map.w + x;
    if (seen.has(k) || !map.inBounds(x, y) || !match(map.get(x, y))) continue;
    seen.add(k);
    out.push({ tx: x, ty: y });
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return out;
}

function breakGroup(sim: SimApi, tiles: { tx: number; ty: number }[], thorn: boolean): void {
  for (const t of tiles) {
    sim.map.set(t.tx, t.ty, T.EMPTY);
    sim.markCollected(`t:${t.tx},${t.ty}`);
    const cx = t.tx * TILE + TILE / 2;
    const cy = t.ty * TILE + TILE / 2;
    sim.particles.burst(cx, cy, 5, thorn ? '#9b4d6e' : '#6e604f', 120, { gravity: 500, life: 40, size: 2 });
  }
  const first = tiles[0];
  if (first) sim.events.emit('wallBroken', { x: first.tx * TILE, y: first.ty * TILE });
  sim.camera.shake(3, 10);
}

/** Enemy contact / attack boxes vs the player, and spike tiles. */
export function resolvePlayerDamage(sim: SimApi, entities: readonly Entity[]): void {
  const p = sim.player;
  if (!p.alive || p.state === 'Cutscene' || p.state === 'Rest') return;
  const pr = p.body.rect();
  // Slightly smaller hurtbox than the collision box feels fairer.
  const hurt: Rect = { x: pr.x + 1, y: pr.y + 2, w: pr.w - 2, h: pr.h - 2 };
  // Spikes always send you back to safe ground, even during i-frames.
  let spiked = false;
  sim.map.forTilesInRect(hurt, (t, tx, ty) => {
    if (!spiked && isSpikeTile(t) && rectsOverlap(hurt, spikeRect(t, tx, ty))) spiked = true;
  });
  if (spiked) {
    sim.hazardRespawn(1);
    return;
  }
  if (p.iframes > 0) return;
  const iframes = sim.assist ? Math.round(PLAYER.HURT_IFRAMES * ASSIST.IFRAME_MULT) : PLAYER.HURT_IFRAMES;
  for (const e of entities) {
    if (!e.alive) continue;
    if (e.contactDamage > 0 && rectsOverlap(hurt, e.rect())) {
      if (damagePlayer(sim, e.contactDamage, e.cx, iframes)) return;
    }
    for (const b of e.damageBoxes()) {
      if (rectsOverlap(hurt, b.rect)) {
        if (damagePlayer(sim, b.damage, b.fromX ?? b.rect.x + b.rect.w / 2, iframes)) return;
      }
    }
  }
}

function damagePlayer(sim: SimApi, amount: number, fromX: number, iframes: number): boolean {
  const dmg = scaledDamage(amount, sim.assist, ASSIST.DAMAGE_MULT);
  if (!sim.player.hurt(dmg, fromX, iframes)) return false;
  sim.time.hitstop(PLAYER.HURT_HITSTOP);
  sim.camera.shake(CAMERA.SHAKE_HIT + 1, CAMERA.SHAKE_HIT_FRAMES + 4);
  return true;
}
