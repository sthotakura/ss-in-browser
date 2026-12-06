import type { Renderer } from '../../core/Renderer';
import type { EntityDef } from '../../world/RoomLoader';
import type { SimApi } from '../../world/SimApi';
import { Seed } from '../projectiles/Seed';
import { Boss, type AttackDef } from './Boss';
import { TimedHazard } from './hazards';

/**
 * The Bobbin Warden: a mill guardian with a bobbin for a head and a needle lance.
 * Charges into walls (and is stunned), leaps with shockwaves, and in phase 2 throws bobbins.
 * Teaches reading telegraphs; rewards the Dash Weave.
 */
export class BobbinWarden extends Boss {
  readonly bossName = 'Bobbin Warden';
  private stun = 0;
  private landed = -1;
  private walk = 0;
  private startX = 0;

  constructor(def: EntityDef) {
    super(def, 28, 40, 30, 'bobbinWarden');
    this.contactDamage = 1;
  }

  attacks(): AttackDef[] {
    return [
      { id: 'charge', weight: 3, tele: 30 },
      { id: 'leap', weight: 2, tele: 26 },
      { id: 'bobbins', weight: 2, tele: 24 },
    ];
  }

  protected override onIdle(sim: SimApi): void {
    this.faceToPlayer(sim);
    const dx = sim.player.body.cx - this.cx;
    this.body.vx = Math.abs(dx) > 60 ? this.facing * 40 * this.speedMult : 0;
    if (this.body.vx !== 0) this.walk++;
    this.physics(sim);
  }

  protected override onTele(sim: SimApi, id: string, t: number): void {
    this.body.vx = 0;
    if (t === 1) this.faceToPlayer(sim);
    if (id === 'charge' && t % 4 === 0)
      sim.particles.spawn({
        x: this.cx - this.facing * 12,
        y: this.body.bottom,
        vx: -this.facing * 50,
        vy: -30,
        life: 16,
        color: '#b8a080',
        gravity: 300,
      });
    this.physics(sim);
  }

  protected onAttackStart(sim: SimApi, id: string): void {
    const b = this.body;
    if (id === 'charge') {
      this.stun = 0;
      this.startX = this.cx;
      b.vx = this.facing * 250 * this.speedMult;
      sim.events.emit('sound', { name: 'charge' });
    } else if (id === 'leap') {
      const tx = Math.max(this.arena.left + 24, Math.min(this.arena.right - 24, sim.player.body.cx));
      const air = (2 * 520) / 1500;
      b.vy = -520;
      b.vx = (tx - this.cx) / air;
      this.landed = -1;
      sim.events.emit('sound', { name: 'jump' });
    } else if (id === 'bobbins') {
      const dir = this.facing;
      for (const vx of [90, 150, 215])
        sim.spawn(new Seed(this.cx, this.y + 10, dir * vx * this.speedMult, -320, 'bobbin', 700));
      sim.events.emit('sound', { name: 'throw' });
    }
  }

  protected onAttack(sim: SimApi, id: string, t: number): boolean {
    const b = this.body;
    if (id === 'charge') {
      if (this.stun > 0) {
        b.vx = 0;
        this.physics(sim);
        return --this.stun <= 0;
      }
      if (sim.frame % 3 === 0)
        sim.particles.spawn({
          x: this.cx - this.facing * 10,
          y: b.bottom,
          vx: -this.facing * 60,
          vy: -40,
          life: 14,
          color: '#c8b090',
          gravity: 300,
        });
      this.physics(sim);
      // A lance thrust covers half the arena; hitting a wall stuns the Warden for longer.
      const far = Math.abs(this.cx - this.startX) >= (this.arena.right - this.arena.left) / 2;
      if (far && !(b.onWallLeft || b.onWallRight)) {
        b.vx = 0;
        this.stun = 16;
        return false;
      }
      if (b.onWallLeft || b.onWallRight || t > 150) {
        b.vx = 0;
        this.stun = this.phase > 1 ? 30 : 42;
        sim.camera.shake(4, 14);
        sim.events.emit('sound', { name: 'thud' });
        sim.particles.burst(this.facing > 0 ? b.x + b.w : b.x, this.cy, 14, '#d8c8a8', 120, { life: 20 });
      }
      return false;
    }
    if (id === 'leap') {
      this.physics(sim);
      if (this.landed < 0 && t > 6 && b.onGround) {
        this.landed = t;
        b.vx = 0;
        sim.camera.shake(4, 12);
        sim.events.emit('sound', { name: 'thud' });
        const fy = this.arena.floor - 10;
        sim.spawn(new TimedHazard(this.cx - 6, fy, 12, 10, 0, 120, 'shock', -190 * this.speedMult));
        sim.spawn(new TimedHazard(this.cx - 6, fy, 12, 10, 0, 120, 'shock', 190 * this.speedMult));
      }
      // Phase 2: a second pair of shockwaves follows the first.
      if (this.phase > 1 && this.landed >= 0 && t - this.landed === 22) {
        const fy = this.arena.floor - 10;
        sim.spawn(new TimedHazard(this.cx - 6, fy, 12, 10, 0, 120, 'shock', -190 * this.speedMult));
        sim.spawn(new TimedHazard(this.cx - 6, fy, 12, 10, 0, 120, 'shock', 190 * this.speedMult));
        sim.camera.shake(3, 8);
      }
      return this.landed >= 0 && t - this.landed > (this.phase > 1 ? 40 : 24);
    }
    // bobbins
    this.physics(sim);
    return t > 40;
  }

  protected reward(sim: SimApi): void {
    this.grant(sim, 'dash');
  }

  protected draw(r: Renderer, sim: SimApi, shake: number): void {
    const x = Math.round(this.cx + shake);
    const by = Math.round(this.y + this.h);
    const f = this.facing;
    const crouch = this.telegraphing && this.current?.id === 'charge' ? 3 : 0;
    const stunned = this.stun > 0;
    const step = Math.sin(this.walk * 0.25) * 2;
    const glow = this.teleGlow(sim);
    const flash = this.flash > 0;
    const c = (col: string): string => (flash ? '#ffffff' : col);
    // Legs.
    r.rect(x - 9, by - 12, 6, 12 + Math.round(step), c('#3a3446'));
    r.rect(x + 3, by - 12, 6, 12 - Math.round(step), c('#3a3446'));
    // Cloak + armour.
    const ty = by - 30 + crouch;
    r.rect(x - 12, ty, 24, 20, c('#4a4458'));
    r.rect(x - 10, ty + 2, 20, 4, c('#6a6278'));
    r.rect(x - 13, ty + 14, 26, 6, c('#2e2a38'));
    // Lance.
    const lx = x + f * 10;
    const tipX = lx + f * (this.bstate === 'act' && this.current?.id === 'charge' ? 26 : 16);
    r.line(lx, ty + 10, tipX, ty + 10 - (stunned ? -8 : 2), c('#c8c0b0'), 2);
    r.rect(lx - 2, ty + 7, 4, 6, c('#8a5a34'));
    // Bobbin head.
    const hy = ty - 14 + (stunned ? 2 : 0);
    r.rect(x - 9, hy, 18, 3, c('#8a5a34'));
    r.rect(x - 7, hy + 3, 14, 8, c('#b8423a'));
    for (let i = 0; i < 4; i++) r.rect(x - 7, hy + 4 + i * 2, 14, 1, c('#d0604a'));
    r.rect(x - 9, hy + 11, 18, 3, c('#8a5a34'));
    // Eye slit.
    const eye = stunned ? '#6a5a4a' : '#ffd27a';
    r.rect(x + f * 2 - 3, hy + 6, 6, 2, eye);
    if (glow > 0) r.rect(x - 14, ty - 16, 28, 46, '#ffffff', glow * 0.5);
    if (stunned && sim.frame % 20 < 10)
      for (let i = 0; i < 3; i++) r.rect(x - 8 + i * 7, hy - 6 - (i % 2) * 2, 2, 2, '#ffe9a0');
  }
}
