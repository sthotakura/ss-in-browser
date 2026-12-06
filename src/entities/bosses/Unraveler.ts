import { DT } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import type { EntityDef } from '../../world/RoomLoader';
import type { SimApi } from '../../world/SimApi';
import { Seed } from '../projectiles/Seed';
import { Boss, type AttackDef } from './Boss';
import { Lash, Ring } from './hazards';

const PHASE_COLORS = ['#ff8ad0', '#ff8ad0', '#c88aff', '#ff6a6a'];

/**
 * The Unraveler: every knot that ever gave way, wound into one thing.
 * Three phases: thread lashes, knot spirals, swoops, and (phase 2+) rings from the knot.
 * Defeating it ends the game.
 */
export class Unraveler extends Boss {
  readonly bossName = 'The Unraveler';
  private hoverY: number;
  private swoopDir = 1;
  private swoopY = 0;
  private swoopLow = false;
  private spiral = 0;
  private loops: { a: number; b: number; s: number; o: number }[] = [];

  constructor(def: EntityDef) {
    super(def, 46, 46, 90, 'unraveler');
    this.contactDamage = 1;
    this.gravityOn = false;
    this.phaseAt = [0.66, 0.33];
    this.hoverY = this.arena.top + 50;
    for (let i = 0; i < 9; i++)
      this.loops.push({ a: 10 + (i % 3) * 5, b: 6 + ((i * 7) % 4) * 3, s: 0.02 + i * 0.006, o: i * 0.7 });
  }

  attacks(): AttackDef[] {
    return [
      { id: 'lash', weight: 3, tele: 30 },
      { id: 'spiral', weight: 2, tele: 24 },
      { id: 'swoop', weight: 2, tele: 28 },
      { id: 'knots', weight: 2, tele: 26, minPhase: 2 },
    ];
  }

  private moveTo(tx: number, ty: number, speed: number): void {
    const b = this.body;
    const dx = tx - this.cx;
    const dy = ty - this.cy;
    const d = Math.hypot(dx, dy);
    const step = speed * DT;
    if (d <= step) {
      b.x += dx;
      b.y += dy;
    } else {
      b.x += (dx / d) * step;
      b.y += (dy / d) * step;
    }
    b.x = Math.max(this.arena.left - b.w, Math.min(this.arena.right, b.x));
    b.y = Math.max(this.arena.top, Math.min(this.arena.floor - b.h, b.y));
    this.x = b.x;
    this.y = b.y;
  }

  protected override onIdle(sim: SimApi): void {
    this.faceToPlayer(sim);
    const px = sim.player.body.cx;
    const tx = Math.max(
      this.arena.left + 60,
      Math.min(this.arena.right - 60, px + Math.sin(sim.frame * 0.02) * 90),
    );
    this.moveTo(tx, this.hoverY + Math.sin(sim.frame * 0.04) * 10, 70 * this.speedMult);
  }

  protected override onTeleStart(sim: SimApi, id: string): void {
    super.onTeleStart(sim, id);
    if (id === 'lash') {
      const n = this.phase >= 3 ? 5 : 3;
      const px = sim.player.body.cx;
      const floor = this.arena.floor;
      for (let i = 0; i < n; i++) {
        const tx = Math.max(
          this.arena.left + 8,
          Math.min(this.arena.right - 8, px + (i - (n - 1) / 2) * 56 + sim.rng.range(-10, 10)),
        );
        sim.spawn(new Lash(this.cx, this.cy, tx, floor, this.teleLen, 18, PHASE_COLORS[this.phase]));
      }
    } else if (id === 'swoop') {
      this.swoopDir = sim.player.body.cx < this.arenaMid ? -1 : 1;
      // Phase 1 always swoops high (stay on the ground). Later phases also swoop low (double jump over it);
      // the glow above or below the knot shows which.
      this.swoopLow = this.phase >= 2 && sim.rng.chance(0.5);
      this.swoopY = this.swoopLow ? this.arena.floor - this.h / 2 - 2 : this.arena.floor - 74;
    }
  }

  protected override onTele(sim: SimApi, id: string, t: number): void {
    if (id === 'swoop') {
      // Glide to the side the swoop starts from.
      const sx = this.swoopDir > 0 ? this.arena.left + 30 : this.arena.right - 30;
      this.moveTo(sx, this.swoopY, 260);
    } else this.moveTo(this.cx, this.hoverY, 30);
    if (t % 3 === 0)
      sim.particles.spawn({
        x: this.cx + sim.rng.range(-20, 20),
        y: this.cy + sim.rng.range(-20, 20),
        vx: sim.rng.range(-30, 30),
        vy: sim.rng.range(-30, 30),
        life: 18,
        color: PHASE_COLORS[this.phase] ?? '#ff8ad0',
      });
  }

  protected onAttackStart(sim: SimApi, id: string): void {
    if (id === 'spiral') {
      this.spiral = sim.rng.range(0, Math.PI * 2);
      sim.events.emit('sound', { name: 'unspool' });
    } else if (id === 'swoop') {
      sim.events.emit('sound', { name: 'dive' });
    } else if (id === 'knots') {
      const g = sim.rng.range(0.4, Math.PI - 0.4);
      sim.spawn(new Ring(this.cx, this.cy, 100 * this.speedMult, g, 0.5, 520, PHASE_COLORS[this.phase]));
      sim.events.emit('sound', { name: 'ring' });
    } else if (id === 'lash') {
      sim.camera.shake(3, 10);
      sim.events.emit('sound', { name: 'whip' });
    }
  }

  protected onAttack(sim: SimApi, id: string, t: number): boolean {
    if (id === 'spiral') {
      const n = this.phase >= 2 ? 12 : 8;
      if (t % 6 === 1 && t < 6 * 3) {
        for (let i = 0; i < n; i++) {
          const a = this.spiral + (i / n) * Math.PI * 2;
          sim.spawn(new Seed(this.cx, this.cy, Math.cos(a) * 105, Math.sin(a) * 105, 'knot'));
        }
        this.spiral += 0.22;
      }
      return t > 46;
    }
    if (id === 'swoop') {
      const b = this.body;
      b.x += this.swoopDir * 330 * this.speedMult * DT;
      this.x = b.x;
      if (sim.frame % 2 === 0)
        sim.particles.spawn({
          x: this.cx - this.swoopDir * 20,
          y: this.cy + sim.rng.range(-14, 14),
          vx: -this.swoopDir * 60,
          life: 16,
          color: PHASE_COLORS[this.phase] ?? '#ff8ad0',
        });
      const done = this.swoopDir > 0 ? b.x > this.arena.right - b.w - 20 : b.x < this.arena.left + 20;
      return done || t > 120;
    }
    if (id === 'knots') {
      if (this.phase >= 3 && t === 36)
        sim.spawn(
          new Ring(this.cx, this.cy, 110, sim.rng.range(0.4, Math.PI - 0.4), 0.5, 520, PHASE_COLORS[3]),
        );
      this.moveTo(this.cx, this.hoverY, 30);
      return t > 60;
    }
    this.moveTo(this.cx, this.hoverY, 30);
    return t > 24;
  }

  protected reward(sim: SimApi): void {
    sim.request({ kind: 'ending' });
  }

  protected draw(r: Renderer, sim: SimApi, shake: number): void {
    const flash = this.flash > 0;
    const col = flash ? '#ffffff' : (PHASE_COLORS[this.phase] ?? '#ff8ad0');
    const x = this.cx + shake;
    const y = this.cy;
    const f = sim.frame;
    // Frayed threads hanging down.
    for (let i = 0; i < 7; i++) {
      const sx = x - 18 + i * 6;
      const len = 14 + ((i * 5) % 9) + Math.sin(f * 0.05 + i) * 4;
      r.line(sx, y + 12, sx + Math.sin(f * 0.07 + i) * 5, y + 12 + len, col, 1, 0.6);
    }
    // Dark core.
    r.circle(x, y, 15, '#1a0e22');
    // Tangled loops.
    for (const l of this.loops) {
      const rot = f * l.s + l.o;
      const steps = 20;
      let px = 0;
      let py = 0;
      for (let k = 0; k <= steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const ex = Math.cos(a) * l.a;
        const ey = Math.sin(a) * l.b;
        const qx = x + ex * Math.cos(rot) - ey * Math.sin(rot);
        const qy = y + ex * Math.sin(rot) + ey * Math.cos(rot);
        if (k > 0) r.line(px, py, qx, qy, col, 1, 0.85);
        px = qx;
        py = qy;
      }
    }
    // Eye.
    const look = Math.atan2(sim.player.body.cy - y, sim.player.body.cx - x);
    r.circle(x, y, 5, '#f8e8f0');
    r.circle(x + Math.cos(look) * 2, y + Math.sin(look) * 2, 2, '#2a0a2a');
    const glow = this.teleGlow(sim);
    if (glow > 0) {
      r.circle(x, y, 26, '#ffffff', glow * 0.3);
      if (this.current?.id === 'swoop') r.circle(x, y + (this.swoopLow ? 22 : -22), 8, '#fff0fa', glow);
    }
  }

  override light() {
    return { x: this.cx, y: this.cy, r: 130 };
  }
}
