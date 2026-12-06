import type { Renderer } from '../../core/Renderer';
import type { EntityDef } from '../../world/RoomLoader';
import type { SimApi } from '../../world/SimApi';
import { Boss, type AttackDef } from './Boss';
import { Debris, RollingGear, TimedHazard } from './hazards';

/**
 * Foreman Gearjaw: a mining rig that never stopped drilling.
 * Drill charges (twice in phase 2), ceiling debris, rolling gears.
 * Rewards the Shear Weave and the second seal.
 */
export class Gearjaw extends Boss {
  readonly bossName = 'Foreman Gearjaw';
  private stun = 0;
  private runs = 0;
  private spin = 0;
  private tread = 0;

  constructor(def: EntityDef) {
    super(def, 44, 34, 55, 'gearjaw');
    this.contactDamage = 1;
  }

  attacks(): AttackDef[] {
    return [
      { id: 'drill', weight: 3, tele: 28 },
      { id: 'debris', weight: 2, tele: 24 },
      { id: 'breath', weight: 2, tele: 30 },
      { id: 'gear', weight: 1, tele: 22 },
    ];
  }

  protected override onIdle(sim: SimApi): void {
    this.faceToPlayer(sim);
    const dx = sim.player.body.cx - this.cx;
    this.body.vx = Math.abs(dx) > 80 ? this.facing * 30 : 0;
    this.tread += this.body.vx * 0.02;
    this.physics(sim);
  }

  protected override onTele(sim: SimApi, id: string, t: number): void {
    this.body.vx = 0;
    if (t === 1) this.faceToPlayer(sim);
    if (id === 'breath' && t % 2 === 0)
      sim.particles.spawn({
        x: this.cx + this.facing * 4,
        y: this.cy - 4,
        vx: sim.rng.range(-20, 20),
        vy: -30,
        life: 14,
        color: '#ff8a3a',
        shape: 'glow',
      });
    if (id === 'drill') {
      this.spin += 0.2 + t * 0.02;
      if (t % 3 === 0)
        sim.particles.spawn({
          x: this.cx + this.facing * 28,
          y: this.cy + 4,
          vx: this.facing * 80 + sim.rng.range(-30, 30),
          vy: sim.rng.range(-80, -10),
          life: 12,
          color: '#ffcf60',
          gravity: 400,
        });
    }
    this.physics(sim);
  }

  protected onAttackStart(sim: SimApi, id: string): void {
    if (id === 'drill') {
      this.runs = this.phase > 1 ? 2 : 1;
      this.startRun(sim);
    } else if (id === 'debris') {
      sim.camera.shake(4, 16);
      sim.events.emit('sound', { name: 'thud' });
      const n = this.phase > 1 ? 6 : 4;
      const xs = [sim.player.body.cx];
      for (let i = 1; i < n; i++) xs.push(sim.rng.range(this.arena.left + 16, this.arena.right - 16));
      xs.forEach((x, i) => sim.spawn(new Debris(x, this.arena.top + 2, this.arena.floor, 26 + i * 8)));
    } else if (id === 'breath') {
      // Furnace breath: a cone of heat in front, lighting the arena.
      const w = 120;
      const x = this.facing > 0 ? this.cx + 18 : this.cx - 18 - w;
      sim.spawn(new TimedHazard(x, this.arena.floor - 40, w, 40, 0, 32, 'drill'));
      sim.events.emit('sound', { name: 'burst' });
      sim.events.emit('flash', { frames: 4, color: '#3a1a08' });
    } else if (id === 'gear') {
      sim.spawn(
        new RollingGear(this.cx + this.facing * 24, this.arena.floor, this.facing * 170 * this.speedMult),
      );
      if (this.phase > 1)
        sim.spawn(new RollingGear(this.cx - this.facing * 24, this.arena.floor, -this.facing * 120));
      sim.events.emit('sound', { name: 'throw' });
    }
  }

  private startRun(sim: SimApi): void {
    this.stun = 0;
    this.body.vx = this.facing * 230 * this.speedMult;
    sim.events.emit('sound', { name: 'drill' });
  }

  protected onAttack(sim: SimApi, id: string, t: number): boolean {
    const b = this.body;
    if (id === 'drill') {
      this.spin += 0.6;
      if (this.stun > 0) {
        b.vx = 0;
        this.physics(sim);
        if (--this.stun <= 0) {
          this.runs--;
          if (this.runs <= 0) return true;
          this.facing = this.facing > 0 ? -1 : 1;
          this.startRun(sim);
        }
        return false;
      }
      this.tread += b.vx * 0.02;
      if (sim.frame % 2 === 0)
        sim.particles.spawn({
          x: this.cx + this.facing * 26,
          y: this.cy + 6,
          vx: -this.facing * 60,
          vy: -60,
          life: 10,
          color: '#ffd080',
          gravity: 400,
        });
      this.physics(sim);
      if (b.onWallLeft || b.onWallRight || t > 200) {
        b.vx = 0;
        this.stun = this.runs > 1 ? 18 : 40;
        sim.camera.shake(5, 16);
        sim.events.emit('sound', { name: 'thud' });
        sim.spawn(new Debris(this.cx + sim.rng.range(-60, 60), this.arena.top + 2, this.arena.floor, 24));
      }
      return false;
    }
    this.physics(sim);
    if (id === 'breath' && t % 2 === 0)
      sim.particles.spawn({
        x: this.cx + this.facing * 24,
        y: this.arena.floor - 20 + sim.rng.range(-14, 14),
        vx: this.facing * sim.rng.range(140, 260),
        vy: sim.rng.range(-30, 30),
        life: 22,
        color: '#ffb050',
        shape: 'glow',
      });
    return t > (id === 'debris' ? 70 : 36);
  }

  protected reward(sim: SimApi): void {
    this.grant(sim, 'shear');
  }

  protected draw(r: Renderer, sim: SimApi, shake: number): void {
    const flash = this.flash > 0;
    const c = (col: string): string => (flash ? '#ffffff' : col);
    const x = Math.round(this.cx + shake);
    const by = Math.round(this.y + this.h);
    const f = this.facing;
    const stunned = this.stun > 0;
    // Treads.
    r.rect(x - 22, by - 9, 44, 9, c('#2a2622'));
    for (let i = 0; i < 6; i++)
      r.rect(x - 20 + ((((i * 8 + Math.floor(this.tread)) % 40) + 40) % 40), by - 7, 3, 5, c('#4a443c'));
    // Body.
    r.rect(x - 18, by - 26, 30, 17, c('#7a4a2a'));
    r.rect(x - 18, by - 26, 30, 3, c('#9a6a3a'));
    for (let i = 0; i < 3; i++) r.rect(x - 15 + i * 9, by - 19, 2, 2, c('#c89a5a'));
    // Cab with eye.
    const cx = x - f * 8;
    r.rect(cx - 7, by - 34, 14, 9, c('#5a3a22'));
    r.rect(cx - 5 + f * 2, by - 31, 6, 3, stunned ? '#5a4a3a' : '#ffb040');
    // Smokestack.
    r.rect(cx - f * 6 - 2, by - 40, 4, 8, c('#3a3430'));
    if (sim.frame % 18 === 0)
      sim.particles.spawn({
        x: cx - f * 6,
        y: by - 42,
        vy: -20,
        vx: -f * 6,
        life: 40,
        color: '#6a6060',
        size: 3,
      });
    // Drill cone.
    const dx0 = x + f * 12;
    for (let i = 0; i < 12; i++) {
      const hgt = 12 - i;
      const stripe = Math.floor(this.spin + i * 0.7) % 2 === 0;
      r.rect(dx0 + f * i - (f < 0 ? 1 : 0), by - 18 - hgt / 2, 1, hgt, c(stripe ? '#b8b0a8' : '#807870'));
    }
    const glow = this.teleGlow(sim);
    if (glow > 0) r.rect(x - 24, by - 40, 48, 40, '#ffffff', glow * 0.45);
    if (stunned && sim.frame % 16 < 8) r.rect(cx - 1, by - 46, 2, 2, '#ffe9a0');
  }
}
