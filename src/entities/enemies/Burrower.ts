import type { Renderer } from '../../core/Renderer';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import type { HitResponse } from '../Entity';
import { Enemy } from './Enemy';

/** Shaleworm: tunnels toward you, kicks up dirt (telegraph), bursts out, then dives again. */
export class Burrower extends Enemy {
  private state: 'hidden' | 'tele' | 'up' | 'down' = 'hidden';
  private timer = 60;
  private rise = 0;
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 14, 20, 4);
    this.knockback = 0;
    this.drop = 5;
    this.contactDamage = 0;
    this.hurtable = false;
  }
  ai(sim: SimApi): void {
    const b = this.body;
    const p = sim.player.body;
    const dx = p.cx - this.cx;
    switch (this.state) {
      case 'hidden': {
        this.hurtable = false;
        this.contactDamage = 0;
        this.rise = 0;
        if (this.timer > 0) this.timer--;
        const near = Math.abs(dx) < 150 && Math.abs(p.bottom - b.bottom) < 40 && sim.player.alive;
        if (near) {
          const dir = dx < 0 ? -1 : 1;
          if (!this.wallAhead(sim, dir) && !this.ledgeAhead(sim, dir) && Math.abs(dx) > 4)
            b.vx = dir * (this.variant ? 70 : 55);
          else b.vx = 0;
          if (this.timer === 0 && (Math.abs(dx) < 8 || b.vx === 0)) {
            this.state = 'tele';
            this.timer = this.tele(30);
            b.vx = 0;
          }
        } else b.vx = 0;
        if (Math.abs(b.vx) > 0 && sim.frame % 6 === 0)
          sim.particles.spawn({
            x: this.cx,
            y: b.bottom - 1,
            vy: -30,
            life: 14,
            color: '#6a5a48',
            gravity: 200,
          });
        break;
      }
      case 'tele':
        b.vx = 0;
        if (sim.frame % 2 === 0)
          sim.particles.spawn({
            x: this.cx + sim.rng.range(-8, 8),
            y: b.bottom - 1,
            vx: sim.rng.range(-30, 30),
            vy: sim.rng.range(-120, -60),
            life: 20,
            color: '#7a6a52',
            gravity: 500,
            size: 2,
          });
        if (--this.timer <= 0) {
          this.state = 'up';
          this.timer = 60;
          sim.events.emit('sound', { name: 'burst' });
          sim.camera.shake(2, 6);
        }
        break;
      case 'up':
        this.hurtable = true;
        this.contactDamage = 1;
        this.rise = Math.min(1, this.rise + 0.25);
        if (--this.timer <= 0) {
          this.state = 'down';
          this.timer = 20;
        }
        break;
      case 'down':
        this.rise = Math.max(0, this.rise - 0.06);
        this.contactDamage = this.rise > 0.5 ? 1 : 0;
        this.hurtable = this.rise > 0.3;
        if (--this.timer <= 0) {
          this.state = 'hidden';
          this.timer = 50;
        }
        break;
    }
    this.physics(sim);
  }
  override rect() {
    const h = Math.round(this.h * this.rise);
    return { x: this.x, y: this.y + this.h - h, w: this.w, h: Math.max(1, h) };
  }
  override onHit(hit: PlayerHit, sim: SimApi): HitResponse {
    if (this.rise < 0.3) return 'ignore';
    return super.onHit(hit, sim);
  }
  override render(r: Renderer): void {
    if (this.rise <= 0) return;
    const h = Math.round(this.h * this.rise);
    r.ctx.save();
    r.ctx.beginPath();
    r.ctx.rect(this.x - 4, this.y + this.h - h - 2, this.w + 8, h + 2);
    r.ctx.clip();
    this.drawSprite(r, 'up', Math.floor(this.anim / 6) % 2, { dy: this.h - h });
    r.ctx.restore();
  }
}
