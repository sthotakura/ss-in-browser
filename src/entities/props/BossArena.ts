import { TILE } from '../../config/display';
import type { Renderer } from '../../core/Renderer';
import { rectsOverlap } from '../../core/math';
import type { SimApi } from '../../world/SimApi';
import { Entity } from '../Entity';
import { createBoss } from '../bosses/bossRegistry';

type Def = ConstructorParameters<typeof Entity>[0];

/**
 * Trigger volume: when the player walks in (and the boss is not yet beaten) it locks
 * arena gates, spawns the boss at (bx, by) and starts boss music.
 */
export class BossArena extends Entity {
  private triggered = false;
  readonly bossId: string;
  constructor(def: Def) {
    super(def);
    this.bossId = this.str('boss', 'bobbinWarden');
    this.x = def.x * TILE;
    this.y = def.y * TILE;
    this.w = this.num('w', 10) * TILE;
    this.h = this.num('h', 8) * TILE;
    this.alwaysUpdate = true;
  }
  override init(sim: SimApi): void {
    if (sim.isBossDefeated(this.bossId)) this.triggered = true;
  }
  override update(sim: SimApi): void {
    if (this.triggered) return;
    if (!rectsOverlap(this.rect(), sim.player.body.rect()) || !sim.player.body.onGround) return;
    this.triggered = true;
    const bx = this.num('bx', this.def.x + 5);
    const by = this.num('by', this.def.y + 6);
    const boss = createBoss(this.bossId, {
      id: `boss_${this.bossId}`,
      type: 'boss',
      x: bx,
      y: by,
      arena: this.def,
    });
    if (boss) sim.spawn(boss);
    sim.startBoss(this.bossId);
  }
  override render(_r: Renderer): void {}
}
