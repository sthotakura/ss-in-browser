import type { Renderer } from '../../core/Renderer';
import type { EntityDef } from '../../world/RoomLoader';
import type { SimApi } from '../../world/SimApi';
import { Seed } from '../projectiles/Seed';
import { Boss, type AttackDef } from './Boss';
import { Debris, TimedHazard } from './hazards';

/**
 * Thornmother: the gardens' gardener, rooted and overgrown.
 * Thorn bursts under the player, seed fans, burrowing to the far side, and (phase 2) a vine whip.
 * Rewards the Thread Line and the first seal.
 */
export class Thornmother extends Boss {
  readonly bossName = 'Thornmother';
  private destX = 0;
  private sink = 0;

  constructor(def: EntityDef) {
    super(def, 34, 46, 45, 'thornmother');
    this.contactDamage = 1;
    this.phaseAt = [0.5];
  }

  attacks(): AttackDef[] {
    return [
      { id: 'volley', weight: 3, tele: 36 },
      { id: 'sweep', weight: 2, tele: 28 },
      { id: 'thornwall', weight: 2, tele: 30 },
      { id: 'seedfan', weight: 1, tele: 24 },
      { id: 'burrow', weight: 1, tele: 26 },
      { id: 'burrow2', weight: 2, tele: 26, minPhase: 2 },
    ];
  }

  protected override onIdle(sim: SimApi): void {
    this.faceToPlayer(sim);
    this.body.vx = 0;
    this.physics(sim);
  }

  protected override onTeleStart(sim: SimApi, id: string): void {
    super.onTeleStart(sim, id);
    this.faceToPlayer(sim);
    const floor = this.arena.floor;
    const tele = this.teleLen;
    if (id === 'volley') {
      // Seeds rain down on marked spots (shadows warn for the whole telegraph).
      const px = sim.player.body.cx;
      const offs = this.phase > 1 ? [-96, -48, 0, 48, 96] : [-56, 0, 56];
      for (const o of offs) {
        const x = Math.max(this.arena.left + 10, Math.min(this.arena.right - 10, px + o));
        sim.spawn(new Debris(x, this.arena.top + 2, floor, tele, 'thornseed.0'));
      }
    } else if (id === 'sweep') {
      // A vine sweeps the whole floor: jump, or hang on a wall.
      sim.spawn(
        new TimedHazard(
          this.arena.left,
          floor - 12,
          this.arena.right - this.arena.left,
          12,
          tele,
          16,
          'thorn',
        ),
      );
    } else if (id === 'burrow' || id === 'burrow2') {
      const p = sim.player.body.cx;
      const left = this.arena.left + 40;
      const right = this.arena.right - 40;
      this.destX = Math.abs(p - left) > Math.abs(p - right) ? left : right;
      sim.spawn(new TimedHazard(this.destX - 22, floor - 30, 44, 30, tele + 30, 16, 'thorn'));
    }
  }

  protected override onTele(sim: SimApi, id: string, t: number): void {
    if ((id === 'burrow' || id === 'burrow2') && t % 3 === 0)
      sim.particles.spawn({
        x: this.destX + sim.rng.range(-16, 16),
        y: this.arena.floor - 2,
        vy: -70,
        vx: sim.rng.range(-20, 20),
        life: 18,
        color: '#6a5030',
        gravity: 300,
      });
    this.physics(sim);
  }

  protected onAttackStart(sim: SimApi, id: string): void {
    if (id === 'seedfan') {
      const n = this.phase > 1 ? 7 : 5;
      const p = sim.player.body;
      const base = Math.atan2(p.cy - (this.y + 14), p.cx - this.cx);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        sim.spawn(
          new Seed(
            this.cx,
            this.y + 14,
            Math.cos(a) * 130 * this.speedMult,
            Math.sin(a) * 130 * this.speedMult,
            'thornseed',
          ),
        );
      }
      sim.events.emit('sound', { name: 'spit' });
    } else if (id === 'burrow' || id === 'burrow2') {
      this.sink = 0;
      this.hurtable = false;
      this.contactDamage = 0;
      sim.events.emit('sound', { name: 'burrow' });
    } else if (id === 'thornwall') {
      // A wall of thorns crawls across the arena from her side: jump it or climb a wall.
      const dir = this.facing;
      const x = dir > 0 ? this.cx + 10 : this.cx - 24;
      sim.spawn(
        new TimedHazard(x, this.arena.floor - 34, 14, 34, 0, 400, 'thorn', dir * 150 * this.speedMult),
      );
      sim.events.emit('sound', { name: 'whip' });
    } else if (id === 'sweep') {
      sim.events.emit('sound', { name: 'whip' });
    }
  }

  protected onAttack(sim: SimApi, id: string, t: number): boolean {
    this.physics(sim);
    if (id === 'burrow' || id === 'burrow2') {
      if (t <= 24) this.sink = t / 24;
      if (t === 30) {
        this.body.x = this.destX - this.w / 2;
        this.x = this.body.x;
        this.faceToPlayer(sim);
      }
      if (t > 30) this.sink = Math.max(0, 1 - (t - 30) / 14);
      if (t >= 46) {
        this.sink = 0;
        this.hurtable = true;
        this.contactDamage = 1;
        return true;
      }
      return false;
    }
    if (id === 'volley') return t > 40;
    if (id === 'sweep') return t > 20;
    if (id === 'thornwall') return t > 50;
    return t > 30;
  }

  protected reward(sim: SimApi): void {
    this.grant(sim, 'threadLine');
  }

  protected draw(r: Renderer, sim: SimApi, shake: number): void {
    const flash = this.flash > 0;
    const c = (col: string): string => (flash ? '#ffffff' : col);
    const x = Math.round(this.cx + shake);
    const sinkPx = Math.round(this.sink * this.h);
    const by = Math.round(this.y + this.h);
    const top = by - this.h + sinkPx;
    r.ctx.save();
    r.ctx.beginPath();
    r.ctx.rect(x - 40, top - 20, 80, by - top + 20);
    r.ctx.clip();
    const sway = Math.sin(sim.frame * 0.05) * 2;
    // Skirt of leaves.
    for (let i = 0; i < 4; i++) {
      const w = 34 - i * 6;
      const yy = by - 8 - i * 7 + sinkPx;
      r.rect(x - w / 2 + Math.round(sway * (i / 3)), yy, w, 8, c(i % 2 ? '#3e6a2c' : '#4f8034'));
    }
    // Torso.
    const ty = by - 40 + sinkPx;
    r.rect(x - 6 + Math.round(sway), ty, 12, 14, c('#6a4a3a'));
    // Thorn arms.
    const raise = this.telegraphing ? -6 : 0;
    r.line(x - 6, ty + 4, x - 18, ty + 10 + raise, c('#5a3a2a'), 2);
    r.line(x + 6, ty + 4, x + 18, ty + 10 + raise, c('#5a3a2a'), 2);
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++)
        r.rect(x + s * (9 + k * 3), ty + 5 + k * 2 + (raise * k) / 3, 1, 2, c('#d8e0b0'));
    // Head and petal crown.
    const hy = ty - 8;
    r.circle(x + Math.round(sway), hy, 6, c('#7a5a48'));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + sim.frame * 0.01;
      r.circle(
        x + Math.round(sway + Math.cos(a) * 8),
        hy - 2 + Math.round(Math.sin(a) * 5),
        3,
        c(i % 2 ? '#d86a8a' : '#f08aa8'),
      );
    }
    r.rect(x + Math.round(sway) + this.facing * 2 - 2, hy - 1, 4, 2, '#ffe680');
    const glow = this.teleGlow(sim);
    if (glow > 0) r.rect(x - 18, top - 16, 36, by - top + 16, '#ffffff', glow * 0.45);
    r.ctx.restore();
  }
}
