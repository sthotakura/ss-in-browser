import type { Renderer } from '../../core/Renderer';
import { rectsOverlap } from '../../core/math';
import { STR } from '../../content/strings';
import type { SimApi } from '../../world/SimApi';
import { Entity } from '../Entity';

/** The Glimmer you dropped when you died. Touch it to get it back. */
export class LostSkein extends Entity {
  constructor(
    x: number,
    feetY: number,
    readonly amount: number,
  ) {
    super({ id: 'lostSkein', type: 'lostSkein', x: 0, y: 0 });
    this.w = 14;
    this.h = 14;
    this.x = x - 7;
    this.y = feetY - 20;
    this.layer = 45;
  }

  override update(sim: SimApi): void {
    if (sim.frame % 6 === 0) {
      sim.particles.spawn({
        x: this.cx + sim.rng.range(-5, 5),
        y: this.cy + sim.rng.range(-5, 5),
        vy: -12,
        life: 40,
        color: '#ffc870',
        shape: 'glow',
      });
    }
    if (rectsOverlap(this.rect(), sim.player.body.rect()) && sim.player.alive) {
      this.alive = false;
      sim.save.lostSkein = null;
      sim.addGlimmer(this.amount);
      sim.events.emit('toast', { text: STR.lostSkein, sub: `+${this.amount}` });
      sim.events.emit('itemPicked', { kind: 'skein', name: STR.lostSkein });
      sim.particles.burst(this.cx, this.cy, 24, '#ffd890', 120, { life: 30 });
    }
  }

  override render(r: Renderer, sim: SimApi): void {
    const bob = Math.round(Math.sin(sim.frame / 20) * 2);
    r.sprite('skein.0', this.cx, this.y + this.h + bob);
  }

  override light() {
    return { x: this.cx, y: this.cy, r: 36 };
  }
}
