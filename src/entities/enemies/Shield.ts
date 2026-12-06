import type { Renderer } from '../../core/Renderer';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import type { DamageBox } from '../Entity';
import { Enemy } from './Enemy';

/** Bobbin Guard: advances behind a front shield; hit it from behind, from above, or with Shear. */
export class Shield extends Enemy {
  private state: 'walk' | 'tele' | 'bash' | 'recover' = 'walk';
  private timer = 0;
  private boxes: DamageBox[] = [];
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 16, 22, 5);
    this.knockback = 0.4;
    this.drop = 6;
  }
  protected override blocks(hit: PlayerHit, sim: SimApi): boolean {
    if (hit.shear || hit.dir !== 'side') return false;
    const fromFront = (sim.player.body.cx - this.cx) * this.facing > 0;
    return fromFront && this.state !== 'recover';
  }
  ai(sim: SimApi): void {
    const b = this.body;
    const p = sim.player.body;
    this.boxes.length = 0;
    const dx = p.cx - this.cx;
    switch (this.state) {
      case 'walk': {
        const sees = this.canSeePlayer(sim, 170);
        if (sees) this.facing = dx < 0 ? -1 : 1;
        const blocked = this.wallAhead(sim, this.facing) || this.ledgeAhead(sim, this.facing);
        b.vx = sees && !blocked && Math.abs(dx) > 20 ? this.facing * (this.variant ? 52 : 40) : 0;
        if (sees && Math.abs(dx) < 46 && Math.abs(p.cy - this.cy) < 24) {
          this.state = 'tele';
          this.timer = this.tele(24);
        }
        break;
      }
      case 'tele':
        b.vx = 0;
        if (--this.timer <= 0) {
          this.state = 'bash';
          this.timer = 12;
          sim.events.emit('sound', { name: 'bash' });
        }
        break;
      case 'bash': {
        const blocked = this.wallAhead(sim, this.facing) || this.ledgeAhead(sim, this.facing);
        b.vx = blocked ? 0 : this.facing * 200;
        const x = this.facing > 0 ? this.x + this.w - 2 : this.x - 12;
        this.boxes.push({ rect: { x, y: this.y + 4, w: 14, h: 16 }, damage: 1, fromX: this.cx });
        if (--this.timer <= 0) {
          this.state = 'recover';
          this.timer = 36;
        }
        break;
      }
      case 'recover':
        b.vx = 0;
        if (--this.timer <= 0) this.state = 'walk';
        break;
    }
    this.physics(sim);
  }
  override damageBoxes(): readonly DamageBox[] {
    return this.boxes;
  }
  override render(r: Renderer): void {
    if (this.state === 'tele') this.drawSprite(r, 'tele', Math.floor(this.anim / 3) % 2);
    else if (this.state === 'bash') this.drawSprite(r, 'bash', 0);
    else if (this.state === 'recover') this.drawSprite(r, 'tele', 0, { dy: 1 });
    else this.drawSprite(r, 'walk', Math.abs(this.body.vx) > 0 ? Math.floor(this.anim / 8) % 4 : 0);
  }
}
