import { DT, ECONOMY } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import { rectsOverlap } from '../../core/math';
import { Body } from '../../physics/Body';
import { moveBody } from '../../physics/collide';
import type { SimApi } from '../../world/SimApi';
import { Entity } from '../Entity';

let nextId = 0;

/** A dropped currency bead (1 / 5 / 25). Bounces, then is magnetised to the player. */
export class Glimmer extends Entity {
  vx = 0;
  vy = 0;
  private body: Body;
  private age = 0;
  private magnet = false;

  constructor(
    x: number,
    y: number,
    readonly value: number,
  ) {
    super({ id: `glim${nextId++}`, type: 'glimmer', x: 0, y: 0 });
    const s = value >= 25 ? 6 : value >= 5 ? 5 : 4;
    this.w = this.h = s;
    this.x = x - s / 2;
    this.y = y - s / 2;
    this.body = new Body(this.x, this.y, s, s);
    this.layer = 40;
  }

  override update(sim: SimApi): void {
    this.age++;
    const p = sim.player.body;
    const dx = p.cx - this.cx;
    const dy = p.cy - this.cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (this.age > 20 && d < ECONOMY.GLIMMER_MAGNET_RANGE + 8) this.magnet = true;
    if (this.magnet) {
      const s = ECONOMY.GLIMMER_MAGNET_SPEED + this.age;
      this.x += (dx / (d || 1)) * s * DT;
      this.y += (dy / (d || 1)) * s * DT;
    } else {
      const b = this.body;
      b.x = this.x;
      b.y = this.y;
      b.vx = this.vx;
      b.vy = Math.min(this.vy + 900 * DT, 400);
      const prevVy = b.vy;
      moveBody(b, sim.col, DT);
      if (b.onGround && prevVy > 60) b.vy = -prevVy * 0.4;
      if (b.onGround) b.vx *= 0.8;
      if (b.vx === 0 && this.vx !== 0) b.vx = -this.vx * 0.5;
      this.x = b.x;
      this.y = b.y;
      this.vx = b.vx;
      this.vy = b.vy;
      if (this.y > sim.room.pxH + 32) this.alive = false;
    }
    if (this.age > 10 && rectsOverlap(this.rect(), p.rect())) {
      this.alive = false;
      sim.addGlimmer(this.value);
      sim.particles.burst(this.cx, this.cy, 4, '#ffe9a8', 50, { life: 16 });
    }
  }

  override render(r: Renderer, sim: SimApi): void {
    const key = this.value >= 25 ? 'glimmer.big' : this.value >= 5 ? 'glimmer.mid' : 'glimmer.small';
    const tw = Math.floor((sim.frame + this.value * 7) / 8) % 4;
    r.sprite(`${key}.${tw}`, this.cx, this.y + this.h);
  }
}
