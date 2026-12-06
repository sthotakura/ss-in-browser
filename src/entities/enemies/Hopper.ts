import type { Renderer } from '../../core/Renderer';
import { clamp } from '../../core/math';
import type { SimApi } from '../../world/SimApi';
import { Enemy } from './Enemy';

/** Burrhop: crouches (telegraph) when you're near, then leaps at where you are. */
export class Hopper extends Enemy {
  private state: 'idle' | 'crouch' | 'air' | 'rest' = 'idle';
  private timer = 0;
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 14, 14, 3);
    this.drop = 3;
  }
  ai(sim: SimApi): void {
    const b = this.body;
    const p = sim.player.body;
    switch (this.state) {
      case 'idle':
        b.vx = 0;
        if (b.onGround && this.canSeePlayer(sim, 120)) {
          this.facing = p.cx < this.cx ? -1 : 1;
          this.state = 'crouch';
          this.timer = this.tele(20);
        }
        break;
      case 'crouch':
        b.vx = 0;
        if (--this.timer <= 0) {
          b.vx = clamp((p.cx - this.cx) * 1.6, -170, 170);
          b.vy = -380;
          this.state = 'air';
          sim.events.emit('sound', { name: 'hop' });
        }
        break;
      case 'air':
        if (b.onGround && b.vy >= 0) {
          b.vx = 0;
          this.state = 'rest';
          this.timer = 40;
        }
        break;
      case 'rest':
        b.vx = 0;
        if (--this.timer <= 0) this.state = 'idle';
        break;
    }
    this.physics(sim);
  }
  protected override onKnocked(): void {
    if (this.state === 'crouch') this.state = 'rest';
    this.timer = 20;
  }
  override render(r: Renderer): void {
    if (this.state === 'crouch') this.drawSprite(r, 'crouch', Math.floor(this.anim / 3) % 2);
    else if (this.state === 'air') this.drawSprite(r, 'jump', this.body.vy < 0 ? 0 : 1);
    else this.drawSprite(r, 'idle', Math.floor(this.anim / 20) % 2);
  }
}
