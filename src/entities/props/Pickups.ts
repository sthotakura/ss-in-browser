import type { Renderer } from '../../core/Renderer';
import { rectsOverlap } from '../../core/math';
import type { PlayerHit } from '../player/Player';
import type { SimApi } from '../../world/SimApi';
import { Entity, type HitResponse } from '../Entity';

/** A bundle of thread that bursts into Glimmer. Persistent. */
export class GlimmerCache extends Entity {
  private hits = 0;
  private shake = 0;
  constructor(def: ConstructorParameters<typeof Entity>[0]) {
    super(def);
    this.w = 16;
    this.h = 14;
    this.hurtable = true;
    this.placeBottomCenter();
  }
  override init(sim: SimApi): void {
    if (sim.isCollected(this.id)) this.alive = false;
  }
  override update(): void {
    if (this.shake > 0) this.shake--;
  }
  override onHit(_hit: PlayerHit, sim: SimApi): HitResponse {
    this.hits++;
    this.shake = 8;
    sim.particles.burst(this.cx, this.cy, 4, '#d9b37a', 60, { gravity: 200 });
    sim.events.emit('sound', { name: 'cacheHit' });
    if (this.hits >= 2) {
      this.alive = false;
      sim.markCollected(this.id);
      sim.dropGlimmer(this.cx, this.cy - 4, this.num('amount', 10));
      sim.particles.burst(this.cx, this.cy, 12, '#c9a46a', 110, { gravity: 400, life: 36, size: 2 });
      sim.events.emit('sound', { name: 'cacheBreak' });
    }
    return 'prop';
  }
  override render(r: Renderer): void {
    const dx = this.shake > 0 ? (this.shake % 2 ? 1 : -1) : 0;
    r.sprite(`cache.${Math.min(this.hits, 1)}`, this.cx + dx, this.y + this.h);
  }
}

/** A quarter of a health spool. Persistent. */
export class SpoolFragment extends Entity {
  constructor(def: ConstructorParameters<typeof Entity>[0]) {
    super(def);
    this.w = 12;
    this.h = 12;
    this.placeCenter();
    this.layer = 30;
  }
  override init(sim: SimApi): void {
    if (sim.isCollected(this.id)) this.alive = false;
  }
  override update(sim: SimApi): void {
    if (sim.frame % 10 === 0)
      sim.particles.spawn({
        x: this.cx + sim.rng.range(-6, 6),
        y: this.cy + 6,
        vy: -16,
        life: 40,
        color: '#ffe0b0',
      });
    if (rectsOverlap(this.rect(), sim.player.body.rect())) {
      this.alive = false;
      sim.markCollected(this.id);
      sim.addSpoolFragment();
      sim.events.emit('itemPicked', { kind: 'spoolFragment', name: 'Spool Fragment' });
      sim.particles.burst(this.cx, this.cy, 20, '#fff2d0', 100, { life: 30 });
    }
  }
  override render(r: Renderer, sim: SimApi): void {
    const bob = Math.round(Math.sin(sim.frame / 15) * 2);
    r.sprite('fragment.0', this.cx, this.y + this.h + bob);
  }
  override light() {
    return { x: this.cx, y: this.cy, r: 28 };
  }
}

/** A springy seed pod: pogo off it with a down attack. */
export class BouncePod extends Entity {
  private squash = 0;
  constructor(def: ConstructorParameters<typeof Entity>[0]) {
    super(def);
    this.w = 14;
    this.h = 10;
    this.hurtable = true;
    this.placeBottomCenter();
  }
  override update(): void {
    if (this.squash > 0) this.squash--;
  }
  override onHit(hit: PlayerHit, sim: SimApi): HitResponse {
    this.squash = 10;
    sim.events.emit('sound', { name: 'bounce' });
    return hit.dir === 'down' ? 'bounce' : 'prop';
  }
  override render(r: Renderer): void {
    r.sprite(`pod.${this.squash > 0 ? 1 : 0}`, this.cx, this.y + this.h);
  }
}
