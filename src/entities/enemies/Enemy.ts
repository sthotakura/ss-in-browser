import { TILE } from '../../config/display';
import { ATTACK, DT, ENEMY } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import { Body } from '../../physics/Body';
import { moveBody } from '../../physics/collide';
import { T, isSolidTile } from '../../physics/TileMap';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import { Entity, type HitResponse } from '../Entity';

type Def = ConstructorParameters<typeof Entity>[0];

/** Shared enemy behaviour: health, hurt flash, knockback, death → Glimmer. */
export abstract class Enemy extends Entity {
  hp: number;
  maxHp: number;
  readonly body: Body;
  facing: -1 | 1 = 1;
  flash = 0;
  knockFrames = 0;
  readonly variant: boolean;
  /** Glimmer dropped on death. */
  drop = 3;
  gravityOn = true;
  /** Mass: 0 = no knockback. */
  knockback = 1;
  anim = 0;
  /** Sprite base name; variants use `${sprite}V`. */
  sprite: string;

  constructor(def: Def, w: number, h: number, hp: number) {
    super(def);
    this.variant = def.variant === true;
    this.hp = this.maxHp = Math.round(hp * (this.variant ? ENEMY.VARIANT_HP_MULT : 1));
    this.w = w;
    this.h = h;
    this.placeBottomCenter();
    this.body = new Body(this.x, this.y, w, h);
    this.hurtable = true;
    this.contactDamage = 1;
    this.layer = 30;
    this.sprite = def.type;
    if (typeof def.facing === 'number') this.facing = def.facing < 0 ? -1 : 1;
  }

  /** Telegraph length adjusted for variants (shorter, but never below the minimum). */
  tele(frames: number): number {
    return this.variant
      ? Math.max(ENEMY.MIN_TELEGRAPH, Math.round(frames * ENEMY.VARIANT_TELEGRAPH_MULT))
      : frames;
  }

  override update(sim: SimApi): void {
    this.anim++;
    if (this.flash > 0) this.flash--;
    if (this.knockFrames > 0) {
      this.knockFrames--;
      this.body.vx *= 0.85;
      this.physics(sim);
      return;
    }
    this.ai(sim);
  }

  abstract ai(sim: SimApi): void;

  physics(sim: SimApi): void {
    const b = this.body;
    if (this.gravityOn) b.vy = Math.min(b.vy + ENEMY.GRAVITY * DT, 500);
    moveBody(b, sim.col, DT);
    this.x = b.x;
    this.y = b.y;
    if (this.y > sim.room.pxH + 40) this.alive = false;
  }

  /** Can this attack damage us? Override for shields. */
  protected blocks(_hit: PlayerHit, _sim: SimApi): boolean {
    return false;
  }

  override onHit(hit: PlayerHit, sim: SimApi): HitResponse {
    if (this.blocks(hit, sim)) {
      sim.events.emit('sound', { name: 'clink' });
      return 'blocked';
    }
    this.hp -= hit.damage;
    this.flash = ENEMY.HURT_FLASH_FRAMES;
    sim.events.emit('enemyHurt', { x: this.cx, y: this.cy });
    const p = sim.player.body;
    const dir = this.cx >= p.cx ? 1 : -1;
    sim.particles.burst(this.cx, this.cy, 6, '#fff3d6', 120, {
      life: 14,
      shape: 'line',
      angle: dir > 0 ? 0 : Math.PI,
      spread: 1.6,
    });
    if (this.hp <= 0) {
      this.die(sim);
      return 'hit';
    }
    if (this.knockback > 0) {
      if (hit.dir === 'side') this.body.vx = dir * ATTACK.ENEMY_KNOCKBACK * this.knockback;
      else if (hit.dir === 'up') this.body.vy = -120 * this.knockback;
      else this.body.vy = 80 * this.knockback;
      this.knockFrames = Math.round(ENEMY.KNOCKBACK_FRAMES * this.knockback);
      this.onKnocked(sim);
    }
    return 'hit';
  }

  /** Hook: interrupted by knockback (cancel attack states, etc.). */
  protected onKnocked(_sim: SimApi): void {}

  die(sim: SimApi): void {
    this.alive = false;
    sim.dropGlimmer(this.cx, this.cy, this.variant ? Math.round(this.drop * 1.5) : this.drop);
    sim.particles.burst(this.cx, this.cy, 16, this.variant ? '#c7a0ff' : '#e8d8c0', 110, {
      life: 28,
      gravity: 150,
      size: 2,
    });
    sim.particles.burst(this.cx, this.cy, 8, '#fff7e6', 60, { life: 18, shape: 'glow' });
    sim.events.emit('enemyKilled', { type: this.type, x: this.cx, y: this.cy });
  }

  // ---------- helpers ----------

  distToPlayer(sim: SimApi): number {
    const p = sim.player.body;
    const dx = p.cx - this.cx;
    const dy = p.cy - this.cy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  canSeePlayer(sim: SimApi, range: number): boolean {
    const p = sim.player.body;
    if (!sim.player.alive) return false;
    if (this.distToPlayer(sim) > range) return false;
    return !sim.map.raycastBlocked(this.cx, this.cy, p.cx, p.cy);
  }

  /** Solid wall directly ahead at body height. */
  wallAhead(sim: SimApi, dir: number): boolean {
    const b = this.body;
    const x = dir > 0 ? b.x + b.w + 1 : b.x - 1;
    return sim.map.rectHitsSolid({ x, y: b.y + 2, w: 1, h: b.h - 4 });
  }

  /** No floor ahead (would walk off a ledge). */
  ledgeAhead(sim: SimApi, dir: number): boolean {
    const b = this.body;
    const x = dir > 0 ? b.x + b.w + 2 : b.x - 2;
    const t = sim.map.get(Math.floor(x / TILE), Math.floor((b.y + b.h + 2) / TILE));
    return !isSolidTile(t) && t !== T.ONEWAY;
  }

  spriteKey(anim: string, frame: number): string {
    return `${this.sprite}${this.variant ? 'V' : ''}.${anim}.${frame}`;
  }

  drawSprite(r: Renderer, anim: string, frame: number, o: { dy?: number; dx?: number } = {}): void {
    r.sprite(this.spriteKey(anim, frame), this.cx + (o.dx ?? 0), this.y + this.h + (o.dy ?? 0), {
      flip: this.facing < 0,
      flash: this.flash > 0,
    });
  }
}
