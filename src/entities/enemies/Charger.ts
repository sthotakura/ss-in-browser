import type { Renderer } from '../../core/Renderer';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import type { HitResponse } from '../Entity';
import { Enemy } from './Enemy';

/** Tidehorn: paws the ground, then charges until it hits a wall (stunned, takes double damage). */
export class Charger extends Enemy {
  private state: 'patrol' | 'paw' | 'charge' | 'stun' | 'cool' = 'patrol';
  private timer = 0;
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 22, 16, 6);
    this.contactDamage = 2;
    this.knockback = 0.3;
    this.drop = 8;
  }
  ai(sim: SimApi): void {
    const b = this.body;
    const p = sim.player.body;
    const dx = p.cx - this.cx;
    switch (this.state) {
      case 'patrol': {
        if (b.onGround && (this.wallAhead(sim, this.facing) || this.ledgeAhead(sim, this.facing)))
          this.facing = this.facing > 0 ? -1 : 1;
        b.vx = this.facing * 20;
        if (Math.abs(dx) < 170 && Math.abs(p.cy - this.cy) < 40 && this.canSeePlayer(sim, 180)) {
          this.facing = dx < 0 ? -1 : 1;
          this.state = 'paw';
          this.timer = this.tele(30);
        }
        break;
      }
      case 'paw':
        b.vx = 0;
        if (sim.frame % 5 === 0)
          sim.particles.spawn({
            x: this.cx - this.facing * 8,
            y: b.bottom,
            vx: -this.facing * 40,
            vy: -40,
            life: 16,
            color: '#8fb0b0',
            gravity: 300,
          });
        if (--this.timer <= 0) {
          this.state = 'charge';
          this.timer = 180;
          sim.events.emit('sound', { name: 'charge' });
        }
        break;
      case 'charge':
        b.vx = this.facing * (this.variant ? 290 : 260);
        if (sim.frame % 3 === 0)
          sim.particles.spawn({
            x: this.cx - this.facing * 10,
            y: b.bottom - 2,
            vy: -20,
            life: 12,
            color: '#c0d8d8',
          });
        if (this.wallAhead(sim, this.facing)) {
          this.state = 'stun';
          this.timer = 60;
          b.vx = -this.facing * 60;
          b.vy = -120;
          sim.camera.shake(3, 8);
          sim.events.emit('sound', { name: 'thud' });
        } else if (this.ledgeAhead(sim, this.facing) || --this.timer <= 0) {
          this.state = 'cool';
          this.timer = 40;
        }
        break;
      case 'stun':
        if (b.onGround) b.vx = 0;
        if (--this.timer <= 0) {
          this.state = 'cool';
          this.timer = 20;
        }
        break;
      case 'cool':
        b.vx = 0;
        if (--this.timer <= 0) this.state = 'patrol';
        break;
    }
    this.physics(sim);
  }
  override onHit(hit: PlayerHit, sim: SimApi): HitResponse {
    if (this.state === 'stun') hit = { ...hit, damage: hit.damage * 2 };
    return super.onHit(hit, sim);
  }
  override render(r: Renderer): void {
    switch (this.state) {
      case 'paw':
        return this.drawSprite(r, 'paw', Math.floor(this.anim / 5) % 2);
      case 'charge':
        return this.drawSprite(r, 'charge', Math.floor(this.anim / 3) % 2);
      case 'stun':
        return this.drawSprite(r, 'stun', Math.floor(this.anim / 8) % 2);
      default:
        return this.drawSprite(r, 'walk', Math.floor(this.anim / 10) % 4);
    }
  }
}
