import type { Renderer } from '../core/Renderer';
import type { Rng } from '../core/Rng';

export interface ParticleSpec {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life?: number;
  color?: string;
  size?: number;
  gravity?: number;
  drag?: number;
  /** 'square' (default), 'line' (streak along velocity), 'glow' (soft additive dot). */
  shape?: 'square' | 'line' | 'glow';
  shrink?: boolean;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
  shape: 0 | 1 | 2;
  shrink: boolean;
  alive: boolean;
}

const MAX = 512;

/** Pooled particles (no per-frame allocation). Pure logic + a render method. */
export class Particles {
  private pool: P[] = [];
  private next = 0;
  constructor(private readonly rng: Rng) {
    for (let i = 0; i < MAX; i++)
      this.pool.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        max: 1,
        color: '#fff',
        size: 1,
        gravity: 0,
        drag: 0,
        shape: 0,
        shrink: false,
        alive: false,
      });
  }

  spawn(s: ParticleSpec): void {
    const p = this.pool[this.next] as P;
    this.next = (this.next + 1) % MAX;
    p.x = s.x;
    p.y = s.y;
    p.vx = s.vx ?? 0;
    p.vy = s.vy ?? 0;
    p.life = p.max = s.life ?? 30;
    p.color = s.color ?? '#ffffff';
    p.size = s.size ?? 1;
    p.gravity = s.gravity ?? 0;
    p.drag = s.drag ?? 0;
    p.shape = s.shape === 'line' ? 1 : s.shape === 'glow' ? 2 : 0;
    p.shrink = s.shrink ?? false;
    p.alive = true;
  }

  /** Burst of n particles with random directions. */
  burst(
    x: number,
    y: number,
    n: number,
    color: string,
    speed = 80,
    o: Partial<ParticleSpec> & { spread?: number; angle?: number } = {},
  ): void {
    const spread = o.spread ?? Math.PI * 2;
    const base = o.angle ?? 0;
    for (let i = 0; i < n; i++) {
      const a = base - spread / 2 + this.rng.next() * spread;
      const s = speed * (0.4 + this.rng.next() * 0.8);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: (o.life ?? 24) * (0.6 + this.rng.next() * 0.6),
        color,
        size: o.size ?? 1,
        gravity: o.gravity ?? 0,
        drag: o.drag ?? 2,
        shape: o.shape,
        shrink: o.shrink,
      });
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life--;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  clear(): void {
    for (const p of this.pool) p.alive = false;
  }

  get count(): number {
    let n = 0;
    for (const p of this.pool) if (p.alive) n++;
    return n;
  }

  render(r: Renderer): void {
    const g = r.ctx;
    for (const p of this.pool) {
      if (!p.alive) continue;
      const t = p.life / p.max;
      const size = p.shrink ? Math.max(1, Math.round(p.size * t)) : p.size;
      g.globalAlpha = Math.min(1, t * 2);
      if (p.shape === 1) {
        r.line(p.x, p.y, p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.color, 1, Math.min(1, t * 2));
      } else if (p.shape === 2) {
        g.globalAlpha = Math.min(1, t * 1.5) * 0.5;
        g.fillStyle = p.color;
        g.fillRect(Math.round(p.x) - size, Math.round(p.y) - size, size * 2 + 1, size * 2 + 1);
        g.globalAlpha = Math.min(1, t * 2);
        g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      } else {
        g.fillStyle = p.color;
        g.fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
      }
    }
    g.globalAlpha = 1;
  }
}
