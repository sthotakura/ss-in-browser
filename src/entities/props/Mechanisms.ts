import { TILE } from '../../config/display';
import { DT, ENEMY, PROPS } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import { rectsOverlap } from '../../core/math';
import type { Platform } from '../../physics/Body';
import { moveX, moveY } from '../../physics/collide';
import { T, isBreakable, isSolidTile, type Cover } from '../../physics/TileMap';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import { Entity, type DamageBox, type HitResponse } from '../Entity';
import { anchorInRange } from '../player/PlayerAbilities';

type Def = ConstructorParameters<typeof Entity>[0];

/** Thread Line target. */
export class Anchor extends Entity {
  private point = { x: 0, y: 0 };
  constructor(def: Def) {
    super(def);
    this.w = 12;
    this.h = 12;
    this.placeCenter();
    this.point = { x: this.cx, y: this.cy };
    this.layer = 12;
  }
  override init(sim: SimApi): void {
    sim.room.anchors.push(this.point);
  }
  override render(r: Renderer, sim: SimApi): void {
    const p = sim.player.body;
    const can = sim.hasAbility('threadLine');
    const inRange = can && anchorInRange(p.cx, p.cy, this.point, sim.map);
    const f = inRange ? 1 + (Math.floor(sim.frame / 6) % 2) : 0;
    r.sprite(`anchor.${f}`, this.cx, this.y + this.h);
    const t = sim.player.threadTarget;
    if (t === this.point) {
      r.line(p.cx, p.cy, this.point.x, this.point.y, '#fff6d8', 1, 0.9);
    }
  }
  override light() {
    return { x: this.cx, y: this.cy, r: 30 };
  }
}

/**
 * Writes breakable tiles into the map (3 hits, or one Shear). `secret: true` looks like normal wall.
 * An optional `cover` rect (tiles) hides the pocket behind a secret wall until the wall is broken.
 */
export class BreakableWall extends Entity {
  private cover: Cover | null = null;
  override init(sim: SimApi): void {
    const w = this.num('w', 1);
    const h = this.num('h', 1);
    const t = this.bool('secret') ? T.SECRET : T.BREAKABLE;
    let intact = true;
    for (let ty = this.def.y; ty < this.def.y + h; ty++)
      for (let tx = this.def.x; tx < this.def.x + w; tx++) {
        if (!sim.isCollected(`t:${tx},${ty}`)) sim.map.set(tx, ty, t);
        else intact = false;
      }
    const c = this.def.cover as { x: number; y: number; w: number; h: number } | undefined;
    if (intact && c && typeof c.x === 'number') {
      this.cover = { x: c.x, y: c.y, w: c.w, h: c.h, open: false };
      sim.map.covers.push(this.cover);
    } else this.alive = false;
  }
  override update(sim: SimApi): void {
    const cv = this.cover;
    if (!cv) return;
    const w = this.num('w', 1);
    const h = this.num('h', 1);
    for (let ty = this.def.y; ty < this.def.y + h; ty++)
      for (let tx = this.def.x; tx < this.def.x + w; tx++) {
        if (!isBreakable(sim.map.get(tx, ty))) {
          cv.open = true;
          sim.map.version++;
          this.alive = false;
          sim.particles.burst((cv.x + cv.w / 2) * TILE, (cv.y + cv.h / 2) * TILE, 24, '#d8c8a8', 90, {
            life: 30,
            gravity: 120,
          });
          sim.events.emit('sound', { name: 'rockBreak' });
          return;
        }
      }
  }
  override render(): void {}
}

/** Gate: solid while closed. Opened by a lever (targetId) or, with `arena: true`, by a boss fight. */
export class Gate extends Entity {
  closed = true;
  private anim = 0;
  private tilesH: number;
  constructor(def: Def) {
    super(def);
    this.tilesH = this.num('h', 3);
    this.w = TILE;
    this.h = this.tilesH * TILE;
    this.x = def.x * TILE;
    this.y = def.y * TILE;
    this.layer = 4;
  }
  override init(sim: SimApi): void {
    if (this.bool('arena')) {
      this.closed = false;
    } else {
      this.closed = !sim.isCollected(this.id);
    }
    this.anim = this.closed ? 0 : this.h;
    this.apply(sim);
  }
  private apply(sim: SimApi): void {
    for (let i = 0; i < this.tilesH; i++)
      sim.map.set(this.def.x, this.def.y + i, this.closed ? T.GATE : T.EMPTY);
  }
  open(sim: SimApi, persist = false): void {
    if (!this.closed) return;
    this.closed = false;
    if (persist) sim.markCollected(this.id);
    this.apply(sim);
    sim.events.emit('gateOpen', { x: this.cx, y: this.cy });
  }
  close(sim: SimApi): void {
    if (this.closed) return;
    // Don't trap the player inside the gate tiles.
    if (rectsOverlap(this.rect(), sim.player.body.rect())) {
      const p = sim.player.body;
      p.x = p.cx < this.cx ? this.x - p.w - 1 : this.x + this.w + 1;
    }
    this.closed = true;
    this.apply(sim);
    sim.events.emit('sound', { name: 'gateClose' });
    sim.camera.shake(2, 8);
  }
  override update(): void {
    const target = this.closed ? 0 : this.h;
    if (this.anim < target) this.anim = Math.min(target, this.anim + 3);
    if (this.anim > target) this.anim = Math.max(target, this.anim - 6);
  }
  override render(r: Renderer): void {
    const visible = this.h - this.anim;
    if (visible <= 0) return;
    for (let y = 0; y < visible; y += 4) {
      r.rect(this.x + 3, this.y + y, 2, 4, '#5a4a3a');
      r.rect(this.x + 11, this.y + y, 2, 4, '#5a4a3a');
    }
    r.rect(this.x + 1, this.y, 14, visible, '#3a2c22', 0.55);
    for (let y = 2; y < visible; y += 10) r.rect(this.x, this.y + y, 16, 2, '#8a6a48');
    r.rect(this.x, this.y + visible - 3, 16, 3, '#a88456');
  }
}

/** Strike it to open the gate with id == targetId. Persistent. */
export class Lever extends Entity {
  private pulled = false;
  constructor(def: Def) {
    super(def);
    this.w = 12;
    this.h = 18;
    this.placeBottomCenter();
    this.hurtable = true;
    this.layer = 9;
  }
  override init(sim: SimApi): void {
    this.pulled = sim.isCollected(this.id);
  }
  override onHit(_hit: PlayerHit, sim: SimApi): HitResponse {
    if (this.pulled) return 'prop';
    this.pulled = true;
    sim.markCollected(this.id);
    sim.events.emit('leverHit', { x: this.cx, y: this.cy });
    const target = this.str('targetId', '');
    for (const g of sim.entitiesOfType<Gate>('gate')) if (g.id === target) g.open(sim, true);
    return 'prop';
  }
  override render(r: Renderer): void {
    r.sprite(`lever.${this.pulled ? 1 : 0}`, this.cx, this.y + this.h);
  }
}

/** Moves along `path` (tile points) at `speed` px/s, ping-pong, carrying riders. */
export class MovingPlatform extends Entity {
  private plat: Platform;
  private path: { x: number; y: number }[];
  private seg = 0;
  private dir = 1;
  private speed: number;
  constructor(def: Def) {
    super(def);
    const tw = this.num('w', 3);
    this.w = tw * TILE;
    this.h = 8;
    const raw = Array.isArray(def.path) ? (def.path as { x: number; y: number }[]) : [{ x: def.x, y: def.y }];
    this.path = [{ x: def.x, y: def.y }, ...raw].map((p) => ({ x: p.x * TILE, y: p.y * TILE }));
    this.x = this.path[0]?.x ?? 0;
    this.y = this.path[0]?.y ?? 0;
    this.speed = this.num('speed', 50);
    this.plat = { x: this.x, y: this.y, w: this.w, h: this.h, dx: 0, dy: 0, active: true };
    this.layer = 18;
  }
  override init(sim: SimApi): void {
    sim.room.platforms.push(this.plat);
  }
  override update(sim: SimApi): void {
    const next = this.path[this.seg + this.dir];
    let dx = 0;
    let dy = 0;
    if (next && this.path.length > 1) {
      const tx = next.x - this.x;
      const ty = next.y - this.y;
      const d = Math.sqrt(tx * tx + ty * ty);
      const step = this.speed * DT;
      if (d <= step) {
        dx = tx;
        dy = ty;
        this.seg += this.dir;
        if (this.seg + this.dir < 0 || this.seg + this.dir >= this.path.length) this.dir = -this.dir;
      } else {
        dx = (tx / d) * step;
        dy = (ty / d) * step;
      }
    }
    this.x += dx;
    this.y += dy;
    const pl = this.plat;
    pl.x = this.x;
    pl.y = this.y;
    pl.dx = dx;
    pl.dy = dy;
    const pb = sim.player.body;
    if (pb.platform === pl && pb.onGround) {
      moveX(pb, sim.map, dx);
      moveY(pb, { map: sim.map, platforms: [] }, dy);
      pb.y = Math.min(pb.y, pl.y - pb.h);
    }
  }
  override render(r: Renderer): void {
    const n = this.w / TILE;
    for (let i = 0; i < n; i++)
      r.sprite(`platform.${i === 0 ? 0 : i === n - 1 ? 2 : 1}`, this.x + i * TILE + 8, this.y + this.h);
  }
}

/** Crumbles shortly after being stood on; reforms later. */
export class CrumblePlatform extends Entity {
  private plat: Platform;
  private timer = -1;
  private gone = 0;
  constructor(def: Def) {
    super(def);
    this.w = this.num('w', 2) * TILE;
    this.h = 8;
    this.x = def.x * TILE;
    this.y = def.y * TILE;
    this.plat = { x: this.x, y: this.y, w: this.w, h: this.h, dx: 0, dy: 0, active: true };
    this.layer = 18;
  }
  override init(sim: SimApi): void {
    sim.room.platforms.push(this.plat);
  }
  override update(sim: SimApi): void {
    const pb = sim.player.body;
    if (this.gone > 0) {
      this.gone--;
      if (this.gone === 0) {
        this.plat.active = true;
        sim.particles.burst(this.cx, this.cy, 6, '#9a8a70', 30);
      }
      return;
    }
    if (this.timer < 0 && pb.platform === this.plat && pb.onGround) {
      this.timer = PROPS.CRUMBLE_DELAY;
      sim.events.emit('sound', { name: 'crumble' });
    }
    if (this.timer >= 0) {
      this.timer--;
      if (this.timer < 0) {
        this.plat.active = false;
        this.gone = PROPS.CRUMBLE_RESPAWN;
        sim.particles.burst(this.cx, this.cy, 14, '#8a7a60', 80, { gravity: 400, size: 2 });
      }
    }
  }
  override render(r: Renderer, sim: SimApi): void {
    if (this.gone > 0) return;
    const shake = this.timer >= 0 ? ((sim.frame >> 1) % 2 ? 1 : -1) : 0;
    const n = this.w / TILE;
    for (let i = 0; i < n; i++) r.sprite('crumble.0', this.x + i * TILE + 8 + shake, this.y + this.h);
  }
}

/** Hangs from the ceiling; shakes when you pass beneath, then drops. */
export class FallingRock extends Entity {
  private homeX: number;
  private homeY: number;
  private phase: 'idle' | 'shake' | 'fall' | 'gone' = 'idle';
  private timer = 0;
  private vy = 0;
  private boxes: DamageBox[] = [];
  constructor(def: Def) {
    super(def);
    this.w = 14;
    this.h = 14;
    this.x = def.x * TILE + 1;
    this.y = def.y * TILE;
    this.homeX = this.x;
    this.homeY = this.y;
    this.layer = 25;
  }
  override update(sim: SimApi): void {
    const p = sim.player.body;
    if (this.phase === 'idle') {
      if (
        Math.abs(p.cx - this.cx) < 20 &&
        p.y > this.y &&
        !sim.map.raycastBlocked(this.cx, this.y + this.h + 1, this.cx, p.y)
      ) {
        this.phase = 'shake';
        this.timer = PROPS.FALLING_ROCK_SHAKE;
        sim.events.emit('sound', { name: 'rumble' });
      }
    } else if (this.phase === 'shake') {
      if (--this.timer <= 0) this.phase = 'fall';
      if (this.timer % 6 === 0)
        sim.particles.spawn({ x: this.cx, y: this.y, vy: 30, life: 20, color: '#7a6a5a', gravity: 300 });
    } else if (this.phase === 'fall') {
      this.vy = Math.min(this.vy + ENEMY.GRAVITY * DT, 420);
      this.y += this.vy * DT;
      const ty = Math.floor((this.y + this.h) / TILE);
      const tx = Math.floor(this.cx / TILE);
      if (isSolidTile(sim.map.get(tx, ty)) || sim.map.get(tx, ty) === T.ONEWAY || this.y > sim.room.pxH) {
        this.phase = 'gone';
        this.timer = PROPS.FALLING_ROCK_RESPAWN;
        sim.particles.burst(this.cx, this.y + this.h, 12, '#8a7a6a', 120, { gravity: 500, size: 2 });
        sim.events.emit('sound', { name: 'rockBreak' });
        sim.camera.shake(2, 6);
      }
    } else if (--this.timer <= 0) {
      this.phase = 'idle';
      this.x = this.homeX;
      this.y = this.homeY;
      this.vy = 0;
    }
    this.boxes.length = 0;
    if (this.phase === 'fall') this.boxes.push({ rect: this.rect(), damage: 1 });
  }
  override damageBoxes(): readonly DamageBox[] {
    return this.boxes;
  }
  override render(r: Renderer, sim: SimApi): void {
    if (this.phase === 'gone') return;
    const dx = this.phase === 'shake' ? ((sim.frame >> 1) % 2 ? 1 : -1) : 0;
    r.sprite('rock.0', this.cx + dx, this.y + this.h);
  }
}

/** Area that updates the hazard-respawn point when you stand in it. */
export class CheckpointTrigger extends Entity {
  constructor(def: Def) {
    super(def);
    this.x = def.x * TILE;
    this.y = def.y * TILE;
    this.w = this.num('w', 1) * TILE;
    this.h = this.num('h', 2) * TILE;
  }
  override update(sim: SimApi): void {
    const p = sim.player;
    if (p.body.onGround && rectsOverlap(this.rect(), p.body.rect())) {
      p.lastSafe = { x: p.body.x, y: p.body.y };
    }
  }
}

/** Sets the light radius for a dark room. */
export class DarkZone extends Entity {
  override init(sim: SimApi): void {
    const r = this.num('radius', 0);
    if (r > 0) sim.setLightRadius(r);
    sim.room.darkness = this.num('darkness', 0.94);
    this.alive = false;
  }
}

/** Decorative light source (lamp, crystal). Shows up in dark rooms. */
export class Lamp extends Entity {
  constructor(def: Def) {
    super(def);
    this.w = 10;
    this.h = 14;
    this.placeBottomCenter();
    this.layer = 3;
  }
  override render(r: Renderer, sim: SimApi): void {
    const style = this.str('style', 'lamp');
    r.sprite(`${style}.${Math.floor(sim.frame / 12) % 2}`, this.cx, this.y + this.h);
  }
  override light() {
    return { x: this.cx, y: this.cy, r: this.num('radius', 56) };
  }
}
