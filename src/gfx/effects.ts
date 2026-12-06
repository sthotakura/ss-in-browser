import { Rng } from '../core/Rng';
import { VIEW_H, VIEW_W } from '../config/display';
import type { Sim } from '../world/Sim';
import { paletteFor } from './palette';

/** Subscribe particle effects to gameplay events. Returns unsubscribe functions. */
export function attachEffects(sim: Sim): (() => void)[] {
  const ev = sim.events;
  const P = sim.particles;
  const rng = ambientRng;
  const dust = (x: number, y: number, n: number, speed = 40): void => {
    for (let i = 0; i < n; i++)
      P.spawn({
        x: x + rng.range(-4, 4),
        y: y - 1,
        vx: rng.range(-speed, speed),
        vy: rng.range(-speed * 0.6, -4),
        life: rng.range(14, 24),
        color: '#b8a890',
        drag: 4,
      });
  };
  return [
    ev.on('land', (e) => {
      if (e.vy > 200) dust(e.x, e.y, Math.min(10, Math.floor(e.vy / 60)), 50);
      if (e.vy > 480) sim.camera.shake(2, 6);
    }),
    ev.on('jump', (e) => {
      if (e.kind === 'double')
        P.burst(e.x, e.y, 10, '#fff2c8', 60, { life: 16, angle: Math.PI / 2, spread: 1.6, shape: 'glow' });
      else if (e.kind === 'wall') dust(e.x, e.y, 5, 40);
      else dust(e.x, e.y, 4, 30);
    }),
    ev.on('dash', (e) =>
      P.burst(e.x - e.dir * 6, e.y, 8, '#ffe8b8', 60, {
        life: 14,
        angle: e.dir > 0 ? Math.PI : 0,
        spread: 1,
        shape: 'line',
      }),
    ),
    ev.on('attack', (e) => {
      const a = e.dir === 'up' ? -Math.PI / 2 : e.dir === 'down' ? Math.PI / 2 : e.facing > 0 ? 0 : Math.PI;
      P.burst(e.x, e.y, 3, '#f4e6c8', 70, { life: 10, angle: a, spread: 1.2 });
    }),
    ev.on('attackHit', (e) => {
      if (e.kind === 'enemy') P.burst(e.x, e.y, 8, '#fff6e0', 150, { life: 10, shape: 'line' });
      else if (e.kind === 'blocked') P.burst(e.x, e.y, 6, '#ffe070', 120, { life: 10, shape: 'line' });
      else if (e.kind === 'wall') P.burst(e.x, e.y, 4, '#d8c8a8', 90, { life: 8, shape: 'line' });
      else if (e.kind === 'spike')
        P.burst(e.x, e.y, 5, '#ffffff', 80, { life: 8, angle: -Math.PI / 2, spread: 1.4 });
    }),
    ev.on('pogo', (e) =>
      P.burst(e.x, e.y + 4, 6, '#fff2c8', 70, { life: 12, angle: Math.PI / 2, spread: 2.2 }),
    ),
    ev.on('healStart', (e) => P.burst(e.x, e.y, 6, '#ffcf70', 30, { life: 30, shape: 'glow' })),
    ev.on('healComplete', (e) => {
      P.burst(e.x, e.y, 18, '#ffe7a0', 90, { life: 26, shape: 'glow' });
    }),
    ev.on('threadFire', (e) => {
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        P.spawn({ x: e.x + (e.tx - e.x) * t, y: e.y + (e.ty - e.y) * t, life: 12 + i, color: '#fff6d8' });
      }
    }),
    ev.on('shearCharged', (e) => P.burst(e.x, e.y, 14, '#ffb347', 60, { life: 18, shape: 'glow' })),
    ev.on('playerDamaged', (e) => {
      P.burst(e.x, e.y, 14, '#f4e6c8', 120, { life: 22, gravity: 200 });
      P.burst(e.x, e.y, 6, '#ffb347', 80, { life: 18, shape: 'line' });
      sim.flashFrames = Math.max(sim.flashFrames, 4);
      sim.flashColor = '#5a0a0a';
    }),
    ev.on('playerDied', (e) => P.burst(e.x, e.y, 30, '#f4e6c8', 90, { life: 50, gravity: -20, drag: 1 })),
  ];
}

/** Little puffs of dust behind a running player. Call once per frame. */
export function runDust(sim: Sim): void {
  const p = sim.player;
  const b = p.body;
  if (p.state !== 'Run' || !b.onGround || sim.frame % 9 !== 0 || b.groundKind === 'platform') return;
  sim.particles.spawn({
    x: b.cx - p.facing * 4,
    y: b.bottom - 1,
    vx: -p.facing * 14,
    vy: -10,
    life: 18,
    color: '#b8a890',
    gravity: 0,
    drag: 3,
  });
}

/** Visual-only randomness, kept apart from the simulation's seeded RNG. */
const ambientRng = new Rng(0xa11ce);

/** Region ambience: floating motes, drips, spores. Call once per frame. */
export function ambient(sim: Sim): void {
  if (sim.frame % 5 !== 0) return;
  const pal = paletteFor(sim.room.region);
  const cam = sim.camera;
  const rng = ambientRng;
  const x = cam.x + rng.range(0, VIEW_W);
  const y = cam.y + rng.range(0, VIEW_H);
  switch (sim.room.region) {
    case 'glasswater':
      if (rng.chance(0.5))
        sim.particles.spawn({ x, y: cam.y, vy: 120, life: 60, color: pal.mote, shape: 'line' });
      break;
    case 'spindleMines':
      sim.particles.spawn({
        x,
        y,
        vx: rng.range(-4, 4),
        vy: rng.range(-6, 6),
        life: 90,
        color: pal.mote,
        shape: 'glow',
      });
      break;
    case 'mossbriar':
      sim.particles.spawn({ x, y, vx: rng.range(6, 14), vy: rng.range(-4, 8), life: 120, color: pal.mote });
      break;
    case 'weftspire':
      sim.particles.spawn({ x, y, vx: rng.range(-3, 3), vy: rng.range(-14, -4), life: 100, color: pal.mote });
      break;
    default:
      sim.particles.spawn({ x, y, vx: rng.range(-3, 3), vy: rng.range(-8, -2), life: 100, color: pal.mote });
  }
}
