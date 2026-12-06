import type { Renderer } from '../../core/Renderer';
import type { SimApi } from '../../world/SimApi';
import { Seed } from '../projectiles/Seed';
import { Enemy } from './Enemy';

/** Seedspitter: stationary; telegraphs then fires a slow seed at the player. `mount`: floor | ceiling. */
export class Spitter extends Enemy {
  private state: 'idle' | 'tele' | 'cool' = 'idle';
  private timer = 30;
  private ceiling: boolean;
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 16, 14, 3);
    this.ceiling = def.mount === 'ceiling';
    this.gravityOn = false;
    this.knockback = 0;
    this.drop = 3;
    if (this.ceiling) {
      this.y = def.y * 16;
      this.body.y = this.y;
    }
  }
  ai(sim: SimApi): void {
    const p = sim.player.body;
    this.facing = p.cx < this.cx ? -1 : 1;
    switch (this.state) {
      case 'idle':
        if (--this.timer <= 0 && this.canSeePlayer(sim, 190)) {
          this.state = 'tele';
          this.timer = this.tele(30);
        }
        break;
      case 'tele':
        if (--this.timer <= 0) {
          const mx = this.cx;
          const my = this.ceiling ? this.y + this.h : this.y + 3;
          const dx = p.cx - mx;
          const dy = p.cy - my;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const s = this.variant ? 150 : 120;
          sim.spawn(new Seed(mx, my, (dx / d) * s, (dy / d) * s));
          sim.events.emit('sound', { name: 'spit' });
          this.state = 'cool';
          this.timer = 80;
        }
        break;
      case 'cool':
        if (--this.timer <= 0) {
          this.state = 'idle';
          this.timer = 20;
        }
        break;
    }
  }
  override render(r: Renderer): void {
    const anim = this.state === 'tele' ? 'tele' : 'idle';
    const f = this.state === 'tele' ? Math.floor(this.anim / 4) % 2 : Math.floor(this.anim / 24) % 2;
    r.sprite(this.spriteKey(anim, f), this.cx, this.ceiling ? this.y : this.y + this.h, {
      flip: this.facing < 0,
      flash: this.flash > 0,
      scaleY: this.ceiling ? -1 : 1,
    });
  }
}
