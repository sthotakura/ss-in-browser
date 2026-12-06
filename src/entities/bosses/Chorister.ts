import { DT } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import { STR } from '../../content/strings';
import type { EntityDef } from '../../world/RoomLoader';
import type { SimApi } from '../../world/SimApi';
import { Seed } from '../projectiles/Seed';
import { Boss, type AttackDef } from './Boss';
import { Ring, TimedHazard } from './hazards';
import { Flier } from '../enemies/Flier';

/**
 * The Drowned Chorister: the last voice of the reservoir's pipe choir.
 * Rings of sound with a gap, dives, and sprays of notes.
 * Rewards +1 maximum health and the third seal.
 */
export class Chorister extends Boss {
  readonly bossName = 'Drowned Chorister';
  private hoverY: number;
  private diveVX = 0;
  private diveVY = 0;
  private rings = 0;

  constructor(def: EntityDef) {
    super(def, 32, 38, 65, 'chorister');
    this.contactDamage = 1;
    this.gravityOn = false;
    this.hoverY = this.arena.top + 40;
  }

  attacks(): AttackDef[] {
    return [
      { id: 'rings', weight: 3, tele: 30 },
      { id: 'pillars', weight: 2, tele: 30 },
      { id: 'summon', weight: 1, tele: 26 },
      { id: 'dive', weight: 2, tele: 26 },
      { id: 'notes', weight: 1, tele: 22 },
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
    this.clampToArena();
  }

  private clampToArena(): void {
    const b = this.body;
    b.x = Math.max(this.arena.left + 4, Math.min(this.arena.right - 4 - b.w, b.x));
    b.y = Math.max(this.arena.top + 4, Math.min(this.arena.floor - b.h, b.y));
    this.x = b.x;
    this.y = b.y;
  }

  protected override onIntro(_sim: SimApi, t: number): void {
    this.body.y -= Math.max(0, 1.2 - t * 0.02);
    this.clampToArena();
  }

  protected override onIdle(sim: SimApi): void {
    this.faceToPlayer(sim);
    const tx = Math.max(
      this.arena.left + 40,
      Math.min(this.arena.right - 40, sim.player.body.cx + (this.cx < sim.player.body.cx ? -70 : 70)),
    );
    this.moveTo(tx, this.hoverY + Math.sin(sim.frame * 0.05) * 8, 60 * this.speedMult);
  }

  protected override onTeleStart(sim: SimApi, id: string): void {
    super.onTeleStart(sim, id);
    // Phase 2: vanish and reappear at one of three perches before each attack.
    if (this.phase > 1 && id !== 'dive') {
      const spots = [this.arena.left + 60, this.arenaMid, this.arena.right - 60];
      const x = spots[sim.rng.int(0, 2)] ?? this.arenaMid;
      sim.particles.burst(this.cx, this.cy, 14, '#bfe8ff', 80, { life: 20, shape: 'glow' });
      this.body.x = x - this.w / 2;
      this.body.y = this.hoverY - this.h / 2;
      this.clampToArena();
      sim.particles.burst(this.cx, this.cy, 14, '#bfe8ff', 80, { life: 20, shape: 'glow' });
    }
    if (id === 'pillars' || (id === 'rings' && this.phase > 1))
      this.spawnPillars(sim, this.teleLen + (id === 'rings' ? 30 : 0));
  }

  /** Water pillars erupt where ripples warn. */
  private spawnPillars(sim: SimApi, tele: number): void {
    const px = sim.player.body.cx;
    const offs = this.phase > 1 ? [-110, -55, 0, 55, 110] : [-70, 0, 70];
    const h = this.arena.floor - this.arena.top;
    for (const o of offs) {
      const x = Math.max(this.arena.left + 4, Math.min(this.arena.right - 22, px + o - 9));
      sim.spawn(new TimedHazard(x, this.arena.top, 18, h, tele, 22, 'beam'));
    }
  }

  protected override onTele(sim: SimApi, id: string, t: number): void {
    if (id === 'dive') this.moveTo(this.cx, this.hoverY - 10, 40);
    if (t % 4 === 0)
      sim.particles.spawn({
        x: this.cx + sim.rng.range(-12, 12),
        y: this.cy + sim.rng.range(-12, 12),
        vy: -20,
        life: 20,
        color: '#bfe8ff',
        shape: 'glow',
      });
  }

  private emitRing(sim: SimApi): void {
    // Gap somewhere below the singer so it crosses the floor.
    const gap = sim.rng.range(0.35, Math.PI - 0.35);
    sim.spawn(new Ring(this.cx, this.cy, 95 * this.speedMult, gap, 0.45));
    sim.events.emit('sound', { name: 'ring' });
  }

  protected onAttackStart(sim: SimApi, id: string): void {
    if (id === 'rings') {
      this.rings = this.phase > 1 ? 2 : 1;
      this.emitRing(sim);
      this.rings--;
    } else if (id === 'pillars') {
      sim.events.emit('sound', { name: 'burst' });
    } else if (id === 'summon') {
      const alive = sim.entitiesOfType('flier').filter((e) => e.alive).length;
      for (let i = alive; i < 2; i++) {
        const x = Math.round((this.cx + (i === 0 ? -40 : 40)) / 16);
        sim.spawn(
          new Flier({
            id: `wisp${sim.frame}_${i}`,
            type: 'flier',
            x,
            y: Math.round(this.cy / 16),
            summoned: true,
          }),
        );
      }
      sim.events.emit('sound', { name: 'sing' });
    } else if (id === 'dive') {
      const p = sim.player.body;
      const dx = p.cx - this.cx;
      const dy = p.cy - this.cy;
      const d = Math.max(1, Math.hypot(dx, dy));
      this.diveVX = (dx / d) * 300 * this.speedMult;
      this.diveVY = (dy / d) * 300 * this.speedMult;
      sim.events.emit('sound', { name: 'dive' });
    } else if (id === 'notes') {
      const n = this.phase > 1 ? 5 : 3;
      const p = sim.player.body;
      const base = Math.atan2(p.cy - this.cy, p.cx - this.cx);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.3;
        sim.spawn(new Seed(this.cx, this.cy, Math.cos(a) * 120, Math.sin(a) * 120, 'note'));
      }
      sim.events.emit('sound', { name: 'sing' });
    }
  }

  protected onAttack(sim: SimApi, id: string, t: number): boolean {
    if (id === 'rings') {
      if (this.rings > 0 && t === 40) {
        this.emitRing(sim);
        this.rings--;
      }
      this.moveTo(this.cx, this.hoverY, 30);
      return t > 70;
    }
    if (id === 'dive') {
      if (this.diveVX !== 0 || this.diveVY !== 0) {
        const b = this.body;
        b.x += this.diveVX * DT;
        b.y += this.diveVY * DT;
        const hitFloor = b.y + b.h >= this.arena.floor - 1;
        const hitSide = b.x <= this.arena.left + 4 || b.x + b.w >= this.arena.right - 4;
        this.clampToArena();
        if (hitFloor || hitSide || t >= 50) {
          this.diveVX = this.diveVY = 0;
          if (hitFloor) {
            sim.camera.shake(3, 10);
            sim.particles.burst(this.cx, this.arena.floor - 2, 14, '#9ad8ff', 100, { life: 20 });
          }
        }
        return false;
      }
      this.moveTo(this.cx, this.hoverY, 90);
      return Math.abs(this.cy - this.hoverY) < 4 || t > 140;
    }
    this.moveTo(this.cx, this.hoverY, 30);
    return t > 30;
  }

  protected reward(sim: SimApi): void {
    sim.raiseMaxHealth();
    sim.request({ kind: 'text', speaker: STR.chorister.rewardTitle, lines: [STR.chorister.rewardText] });
  }

  protected draw(r: Renderer, sim: SimApi, shake: number): void {
    const flash = this.flash > 0;
    const c = (col: string): string => (flash ? '#ffffff' : col);
    const x = Math.round(this.cx + shake);
    const top = Math.round(this.y);
    const bot = top + this.h;
    // Halo ring.
    const glow = this.teleGlow(sim);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + sim.frame * 0.03;
      r.rect(
        Math.round(x + Math.cos(a) * 14),
        Math.round(top + 4 + Math.sin(a) * 4),
        2,
        1,
        '#bfe8ff',
        0.6 + glow,
      );
    }
    // Robe: tapering rows with a wavy hem.
    for (let yy = 0; yy < this.h - 8; yy++) {
      const w = 8 + yy * 0.55;
      const wave = Math.sin(sim.frame * 0.1 + yy * 0.3) * (yy / this.h) * 3;
      r.rect(
        Math.round(x - w / 2 + wave),
        top + 8 + yy,
        Math.round(w),
        1,
        c(yy % 6 < 3 ? '#9ab8dc' : '#b4d0ec'),
        0.95,
      );
    }
    for (let i = 0; i < 5; i++)
      r.rect(
        x - 12 + i * 6,
        bot - 2 + (i % 2) * 2 + Math.round(Math.sin(sim.frame * 0.12 + i) * 2),
        3,
        3,
        c('#9ab8dc'),
        0.8,
      );
    // Hood and face.
    r.circle(x, top + 8, 7, c('#7a9cc8'));
    r.circle(x, top + 9, 4, '#0e1a2a');
    const sing = this.bstate === 'act' ? 2 : 1;
    r.rect(x - 1, top + 10, 2, sing + 1, '#bfe8ff');
    r.rect(x - 3, top + 7, 1, 1, '#e0f6ff');
    r.rect(x + 2, top + 7, 1, 1, '#e0f6ff');
    if (glow > 0) r.circle(x, top + this.h / 2, 22, '#ffffff', glow * 0.35);
  }

  override light() {
    return { x: this.cx, y: this.cy, r: 110 };
  }
}
