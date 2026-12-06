import { DT } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import { Entity, type HitResponse } from '../Entity';

let n = 0;

/** A slow enemy projectile. Destroyed by walls or by being struck. */
export class Seed extends Entity {
  life = 300;
  constructor(
    x: number,
    y: number,
    public vx: number,
    public vy: number,
    readonly style = 'seed',
    public gravity = 0,
    damage = 1,
  ) {
    super({ id: `proj${n++}`, type: 'projectile', x: 0, y: 0 });
    this.w = 8;
    this.h = 8;
    this.x = x - 4;
    this.y = y - 4;
    this.contactDamage = damage;
    this.hurtable = true;
    this.layer = 35;
  }
  override update(sim: SimApi): void {
    this.vy += this.gravity * DT;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    if (--this.life <= 0 || sim.map.isSolidAt(this.cx, this.cy) || this.y > sim.room.pxH + 20) {
      this.pop(sim);
    }
  }
  pop(sim: SimApi): void {
    this.alive = false;
    sim.particles.burst(this.cx, this.cy, 5, this.style === 'bobbin' ? '#d9a860' : '#a8d070', 60, {
      life: 14,
    });
  }
  override onHit(_hit: PlayerHit, sim: SimApi): HitResponse {
    this.pop(sim);
    return 'hit';
  }
  override render(r: Renderer, sim: SimApi): void {
    r.sprite(`${this.style}.${Math.floor(sim.frame / 4) % 2}`, this.cx, this.y + this.h);
  }
  override light() {
    return { x: this.cx, y: this.cy, r: 18 };
  }
}
