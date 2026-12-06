import type { Renderer } from '../../core/Renderer';
import type { SimApi } from '../../world/SimApi';
import { Enemy } from './Enemy';

/** Lintcrawler: walks back and forth, turning at walls and ledges. */
export class Crawler extends Enemy {
  constructor(def: ConstructorParameters<typeof Enemy>[0]) {
    super(def, 16, 10, 2);
    this.drop = 2;
  }
  ai(sim: SimApi): void {
    const b = this.body;
    const speed = this.variant ? 45 : 32;
    if (b.onGround && (this.wallAhead(sim, this.facing) || this.ledgeAhead(sim, this.facing)))
      this.facing = this.facing > 0 ? -1 : 1;
    b.vx = this.facing * speed;
    this.physics(sim);
  }
  override render(r: Renderer): void {
    this.drawSprite(r, 'walk', Math.floor(this.anim / 8) % 4);
  }
}
