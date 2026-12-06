import { DT } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import type { SimApi } from '../../world/SimApi';
import { Entity, type DamageBox } from '../Entity';

let n = 0;
const def = (): { id: string; type: string; x: number; y: number } => ({
  id: `hz${n++}`,
  type: 'bossHazard',
  x: 0,
  y: 0,
});

export type HazardStyle = 'thorn' | 'shock' | 'beam' | 'drill';

/**
 * A rectangle that warns for `tele` frames, then hurts for `active` frames.
 * Optional `vx` makes it travel (stopping at walls), e.g. a ground shockwave.
 */
export class TimedHazard extends Entity {
  private t = 0;
  constructor(
    x: number,
    y: number,
    w: number,
    h: number,
    readonly tele: number,
    readonly active: number,
    readonly style: HazardStyle,
    public vx = 0,
    readonly damage = 1,
  ) {
    super(def());
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.layer = 26;
  }
  get live(): boolean {
    return this.t >= this.tele;
  }
  override update(sim: SimApi): void {
    this.t++;
    if (this.live && this.vx !== 0) {
      this.x += this.vx * DT;
      const ahead = this.vx > 0 ? this.x + this.w : this.x;
      if (sim.map.isSolidAt(ahead, this.y + this.h - 2)) this.alive = false;
      if (sim.frame % 3 === 0)
        sim.particles.spawn({
          x: this.cx,
          y: this.y + this.h,
          vx: -this.vx * 0.1,
          vy: -60,
          life: 14,
          color: '#ffd9a0',
          gravity: 300,
        });
    }
    if (this.t >= this.tele + this.active) this.alive = false;
  }
  override damageBoxes(): readonly DamageBox[] {
    if (!this.live) return [];
    // Thorns rise over 4 frames before they reach full height.
    const k = this.style === 'thorn' ? Math.min(1, (this.t - this.tele + 1) / 4) : 1;
    const h = this.h * k;
    return [{ rect: { x: this.x + 2, y: this.y + this.h - h, w: this.w - 4, h }, damage: this.damage }];
  }
  override render(r: Renderer, sim: SimApi): void {
    if (!this.live) {
      const blink = 0.35 + 0.35 * Math.sin(sim.frame * 0.7);
      if (this.style === 'thorn' || this.style === 'shock') {
        r.rect(this.x, this.y + this.h - 2, this.w, 2, '#ff6a4a', blink + 0.2);
        if (this.style === 'thorn')
          for (let i = 0; i < 3; i++)
            r.rect(
              this.x + 2 + ((i * 5 + sim.frame) % (this.w - 4)),
              this.y + this.h - 5,
              1,
              3,
              '#a8d070',
              blink,
            );
      } else r.strokeRect(this.x, this.y, this.w, this.h, '#ff6a4a', blink);
      return;
    }
    const b = this.damageBoxes()[0];
    if (!b) return;
    const { x, y, w, h } = b.rect;
    switch (this.style) {
      case 'thorn':
        for (let i = 0; i < w; i += 4) {
          const hh = h * (0.7 + (0.3 * ((i * 7) % 5)) / 5);
          r.rect(x + i + 1, y + h - hh, 2, hh, '#3f6a2a');
          r.rect(x + i + 1, y + h - hh, 1, 3, '#cfe8a0');
        }
        break;
      case 'shock':
        r.rect(x, y, w, h, '#ffd9a0', 0.8);
        r.rect(x + 2, y + 2, w - 4, h - 4, '#fff6e0');
        break;
      case 'beam':
        r.rect(x, y, w, h, '#e8f6ff', 0.55);
        r.rect(x + w / 2 - 1, y, 2, h, '#ffffff');
        break;
      case 'drill':
        r.rect(x, y, w, h, '#ffb060', 0.6);
        break;
    }
  }
}

/** An expanding ring with one gap; hurts along its band. */
export class Ring extends Entity {
  r = 6;
  constructor(
    readonly ox: number,
    readonly oy: number,
    readonly speed: number,
    readonly gapAngle: number,
    readonly gapHalf = 0.42,
    readonly maxR = 420,
    readonly color = '#9ad8ff',
  ) {
    super(def());
    this.x = ox;
    this.y = oy;
    this.w = 1;
    this.h = 1;
    this.layer = 27;
  }
  override update(): void {
    this.r += this.speed * DT;
    if (this.r > this.maxR) this.alive = false;
  }
  private inGap(a: number): boolean {
    let d = a - this.gapAngle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) < this.gapHalf;
  }
  override damageBoxes(): readonly DamageBox[] {
    const out: DamageBox[] = [];
    const steps = Math.max(16, Math.round((this.r * Math.PI * 2) / 10));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      if (this.inGap(a)) continue;
      const x = this.ox + Math.cos(a) * this.r;
      const y = this.oy + Math.sin(a) * this.r;
      out.push({ rect: { x: x - 4, y: y - 4, w: 8, h: 8 }, damage: 1, fromX: this.ox });
    }
    return out;
  }
  override render(r: Renderer): void {
    const steps = Math.max(24, Math.round((this.r * Math.PI * 2) / 4));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      if (this.inGap(a)) continue;
      const x = this.ox + Math.cos(a) * this.r;
      const y = this.oy + Math.sin(a) * this.r;
      r.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, this.color, 0.85);
    }
  }
}

/** A thread lash between two points: faint while warning, then a damaging line. */
export class Lash extends Entity {
  private t = 0;
  constructor(
    readonly x1: number,
    readonly y1: number,
    readonly x2: number,
    readonly y2: number,
    readonly tele: number,
    readonly active = 18,
    readonly color = '#ff8ad0',
  ) {
    super(def());
    this.x = Math.min(x1, x2);
    this.y = Math.min(y1, y2);
    this.layer = 27;
  }
  override update(): void {
    if (++this.t >= this.tele + this.active) this.alive = false;
  }
  override damageBoxes(): readonly DamageBox[] {
    if (this.t < this.tele) return [];
    const len = Math.hypot(this.x2 - this.x1, this.y2 - this.y1);
    const steps = Math.ceil(len / 8);
    const out: DamageBox[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = this.x1 + ((this.x2 - this.x1) * i) / steps;
      const y = this.y1 + ((this.y2 - this.y1) * i) / steps;
      out.push({ rect: { x: x - 3, y: y - 3, w: 6, h: 6 }, damage: 1, fromX: this.x1 });
    }
    return out;
  }
  override render(r: Renderer, sim: SimApi): void {
    if (this.t < this.tele) {
      const k = this.t / this.tele;
      r.line(
        this.x1,
        this.y1,
        this.x2,
        this.y2,
        this.color,
        1,
        0.15 + 0.35 * k * (0.6 + 0.4 * Math.sin(sim.frame * 0.8)),
      );
    } else {
      r.line(this.x1, this.y1, this.x2, this.y2, this.color, 4, 0.5);
      r.line(this.x1, this.y1, this.x2, this.y2, '#fff0fa', 2, 1);
    }
  }
}

/** Ceiling debris: dust and a floor shadow for `tele` frames, then it drops. */
export class Debris extends Entity {
  private t = 0;
  private vy = 0;
  constructor(
    x: number,
    readonly top: number,
    readonly floor: number,
    readonly tele = 26,
    readonly sprite = 'rock.0',
  ) {
    super(def());
    this.w = 12;
    this.h = 12;
    this.x = x - 6;
    this.y = top;
    this.layer = 27;
  }
  override update(sim: SimApi): void {
    this.t++;
    if (this.t < this.tele) {
      if (this.t % 4 === 0)
        sim.particles.spawn({
          x: this.cx + sim.rng.range(-5, 5),
          y: this.top + 2,
          vy: 40,
          life: 20,
          color: '#8a7a6a',
          gravity: 200,
        });
      return;
    }
    this.vy = Math.min(this.vy + 1100 * DT, 520);
    this.y += this.vy * DT;
    if (this.y + this.h >= this.floor) {
      this.alive = false;
      sim.particles.burst(this.cx, this.floor - 2, 8, '#9a8a78', 90, { life: 18, gravity: 300 });
      sim.events.emit('sound', { name: this.sprite.startsWith('rock') ? 'rockLand' : 'burst' });
    }
  }
  override damageBoxes(): readonly DamageBox[] {
    return this.t >= this.tele
      ? [{ rect: { x: this.x + 1, y: this.y + 1, w: this.w - 2, h: this.h - 2 }, damage: 1 }]
      : [];
  }
  override render(r: Renderer, sim: SimApi): void {
    // Shadow grows as the rock nears the floor.
    const k =
      this.t < this.tele
        ? (this.t / this.tele) * 0.5
        : 0.5 + 0.5 * Math.min(1, (this.y - this.top) / Math.max(1, this.floor - this.top));
    r.rect(this.cx - 2 - 6 * k, this.floor - 2, 4 + 12 * k, 2, '#000000', 0.25 + 0.35 * k);
    if (this.t < this.tele)
      r.rect(this.cx - 1, this.floor - 4, 2, 2, '#ff6a4a', 0.4 + 0.4 * Math.sin(sim.frame * 0.7));
    if (this.t >= this.tele || this.sprite.startsWith('rock'))
      r.sprite(this.sprite, this.cx, this.y + this.h + 2);
  }
}

/** A gear rolling along the floor; bounces off the first wall it meets. */
export class RollingGear extends Entity {
  private bounced = false;
  private life = 260;
  private spin = 0;
  constructor(
    x: number,
    floor: number,
    public vx: number,
  ) {
    super(def());
    this.w = 16;
    this.h = 16;
    this.x = x - 8;
    this.y = floor - 16;
    this.layer = 27;
  }
  override update(sim: SimApi): void {
    this.x += this.vx * DT;
    this.spin += this.vx * DT * 0.12;
    const ahead = this.vx > 0 ? this.x + this.w : this.x;
    if (sim.map.isSolidAt(ahead, this.cy)) {
      if (this.bounced) this.alive = false;
      else {
        this.bounced = true;
        this.vx = -this.vx;
        sim.events.emit('sound', { name: 'clink' });
      }
    }
    if (sim.frame % 4 === 0)
      sim.particles.spawn({
        x: this.cx,
        y: this.y + this.h,
        vx: -this.vx * 0.2,
        vy: -50,
        life: 10,
        color: '#ffcf80',
        gravity: 300,
      });
    if (--this.life <= 0) this.alive = false;
  }
  override damageBoxes(): readonly DamageBox[] {
    return [{ rect: { x: this.x + 2, y: this.y + 2, w: this.w - 4, h: this.h - 4 }, damage: 1 }];
  }
  override render(r: Renderer): void {
    r.circle(this.cx, this.cy, 7, '#6a6a72');
    for (let i = 0; i < 6; i++) {
      const a = this.spin + (i * Math.PI) / 3;
      r.rect(
        Math.round(this.cx + Math.cos(a) * 7) - 1,
        Math.round(this.cy + Math.sin(a) * 7) - 1,
        3,
        3,
        '#8a8a94',
      );
    }
    r.circle(this.cx, this.cy, 3, '#2a2a30');
    r.circle(this.cx, this.cy, 1, '#c0c0c8');
  }
}
