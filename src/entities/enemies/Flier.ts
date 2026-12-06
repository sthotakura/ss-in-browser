import { DT } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import { moveBody } from '../../physics/collide';
import type { SimApi } from '../../world/SimApi';
import { Enemy } from './Enemy';

/** Mothwisp: hovers in a sine pattern, telegraphs, then swoops in a straight line and returns. */
export class Flier extends Enemy {
  private state: 'hover' | 'tele' | 'swoop' | 'return' = 'hover';
  private timer = 0;
  private homeX: number;
  private homeY: number;
  private dx = 0;
  private dy = 0;
  private cooldown = 60;
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 14, 12, 2);
    this.gravityOn = false;
    this.drop = def.summoned === true ? 0 : 3;
    this.y -= 16;
    this.body.y = this.y;
    this.homeX = this.x;
    this.homeY = this.y;
  }
  override init(): void {
    this.homeY = this.y;
  }
  ai(sim: SimApi): void {
    const b = this.body;
    const p = sim.player.body;
    if (this.cooldown > 0) this.cooldown--;
    switch (this.state) {
      case 'hover': {
        const t = this.anim / 40;
        const tx = this.homeX + Math.sin(t) * 18;
        const ty = this.homeY + Math.sin(t * 2) * 6;
        b.vx = (tx - b.x) * 3;
        b.vy = (ty - b.y) * 3;
        this.facing = p.cx < this.cx ? -1 : 1;
        if (this.cooldown === 0 && this.canSeePlayer(sim, 120)) {
          this.state = 'tele';
          this.timer = this.tele(24);
        }
        break;
      }
      case 'tele':
        b.vx = b.vy = 0;
        if (--this.timer <= 0) {
          const ddx = p.cx - this.cx;
          const ddy = p.cy - this.cy;
          const d = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
          this.dx = ddx / d;
          this.dy = ddy / d;
          this.state = 'swoop';
          this.timer = 45;
          sim.events.emit('sound', { name: 'swoop' });
        }
        break;
      case 'swoop': {
        const s = this.variant ? 230 : 200;
        b.vx = this.dx * s;
        b.vy = this.dy * s;
        this.timer--;
        if (this.timer <= 0 || b.onWallLeft || b.onWallRight || b.onGround || b.onCeiling) {
          this.state = 'return';
        }
        break;
      }
      case 'return': {
        const ddx = this.homeX - b.x;
        const ddy = this.homeY - b.y;
        const d = Math.sqrt(ddx * ddx + ddy * ddy);
        if (d < 3) {
          this.state = 'hover';
          this.cooldown = 70;
        }
        b.vx = (ddx / (d || 1)) * 70;
        b.vy = (ddy / (d || 1)) * 70;
        // Fly through walls on the way home if stuck.
        b.x += b.vx * DT;
        b.y += b.vy * DT;
        this.x = b.x;
        this.y = b.y;
        return;
      }
    }
    moveBody(b, sim.col, DT);
    this.x = b.x;
    this.y = b.y;
  }
  protected override onKnocked(): void {
    if (this.state === 'tele' || this.state === 'swoop') this.state = 'return';
  }
  override physics(sim: SimApi): void {
    const b = this.body;
    moveBody(b, sim.col, DT);
    b.vy *= 0.85;
    this.x = b.x;
    this.y = b.y;
  }
  override render(r: Renderer): void {
    if (this.state === 'tele') this.drawSprite(r, 'tele', Math.floor(this.anim / 3) % 2);
    else this.drawSprite(r, 'fly', Math.floor(this.anim / 5) % 3);
  }
}
