import type { Atlas } from '../atlas';
import { makeCanvas, ctx2d } from '../canvas';
import { disc, ellipse, line, outline, px, rect, type G } from '../draw';
import { WREN } from '../palette';
import { hash2 } from '../../core/Rng';

/** Parametric pose for Wren, facing right, in a 32×32 cell anchored bottom-center. */
interface Pose {
  by?: number;
  sx?: number;
  sy?: number;
  lean?: number;
  legs?: [number, number, number, number];
  tassel?: number;
  eyes?: 'open' | 'closed' | 'hurt' | 'wide';
  core?: number;
  arm?: { ang: number; len: number } | null;
  /** 0..1: fraction of pixels unravelled away (death). */
  unravel?: number;
  sit?: boolean;
}

const W = 32;
const H = 32;

function drawWren(g: G, p: Pose): void {
  const by = p.by ?? 0;
  const sx = p.sx ?? 1;
  const sy = p.sy ?? 1;
  const lean = p.lean ?? 0;
  const [l1x, l1y, l2x, l2y] = p.legs ?? [0, 0, 0, 0];
  const tassel = p.tassel ?? 0;

  // Legs.
  if (!p.sit) {
    line(g, 14, 26 + by, 13 + l1x, 31 + l1y, WREN.leg);
    line(g, 18, 26 + by, 19 + l2x, 31 + l2y, WREN.leg);
    px(g, 12 + l1x, 31 + l1y, WREN.leg);
    px(g, 20 + l2x, 31 + l2y, WREN.leg);
  } else {
    line(g, 15, 29, 21, 30, WREN.leg);
    line(g, 15, 30, 22, 31, WREN.leg);
  }

  // Tassels from the back of the hood (behind the body).
  const hx = 16 + lean;
  const hy = 14 + by + Math.round((1 - sy) * 6);
  for (let i = 0; i < 2; i++) {
    // tassel: +1 hangs straight down, 0 down-and-back, -1 streams out behind.
    const a = Math.PI * 0.7 + (tassel < 0 ? -tassel * 1.24 : -tassel * 0.43) - i * 0.18;
    const len = 6 + i;
    const x0 = hx - 3;
    const y0 = hy - 2 + i;
    const x1 = Math.round(x0 + Math.cos(a) * len);
    const y1 = Math.round(y0 + Math.sin(a) * len);
    line(g, x0, y0, x1, y1, WREN.tassel);
    px(g, x1, y1 + (Math.sin(a) > 0.3 ? 1 : 0), WREN.bead);
  }

  // Body (cloak) with a soft shade on the lower-back side.
  const bcy = 22 + by + Math.round((1 - sy) * 3);
  ellipse(g, 16, bcy, 5.5 * sx, 6 * sy, WREN.bodyShade);
  ellipse(g, 16.6, bcy - 0.6, 4.8 * sx, 5.4 * sy, WREN.body);
  ellipse(g, 16, bcy + 3.5 * sy, 6.2 * sx, 2.6 * sy, WREN.bodyShade);
  ellipse(g, 16.5, bcy + 3 * sy, 5.4 * sx, 2 * sy, WREN.body);

  // Needle arm (drawn before outline so it gets one).
  if (p.arm) {
    const ax = 18;
    const ay = bcy - 1;
    const ex = ax + Math.cos(p.arm.ang) * p.arm.len;
    const ey = ay + Math.sin(p.arm.ang) * p.arm.len;
    line(g, ax, ay, ex, ey, WREN.needle);
  }

  // Hood + face.
  disc(g, hx, hy, 5.2, WREN.hoodShade);
  disc(g, hx + 0.4, hy - 0.4, 4.6, WREN.hood);
  // Hood point at the back-top.
  px(g, hx - 3, hy - 5, WREN.hood);
  px(g, hx - 4, hy - 5, WREN.hoodShade);
  ellipse(g, hx + 2, hy + 1, 2.8, 2.4, WREN.body);
  const ex = hx + 2;
  const ey = hy + 1;
  switch (p.eyes ?? 'open') {
    case 'open':
      px(g, ex - 1, ey, WREN.eye);
      px(g, ex + 1, ey, WREN.eye);
      break;
    case 'wide':
      rect(g, ex - 1, ey - 1, 1, 2, WREN.eye);
      rect(g, ex + 1, ey - 1, 1, 2, WREN.eye);
      break;
    case 'closed':
      rect(g, ex - 2, ey, 2, 1, WREN.eye);
      rect(g, ex + 1, ey, 2, 1, WREN.eye);
      break;
    case 'hurt':
      px(g, ex - 1, ey - 1, WREN.eye);
      px(g, ex - 1, ey + 1, WREN.eye);
      px(g, ex + 1, ey - 1, WREN.eye);
      px(g, ex + 1, ey + 1, WREN.eye);
      break;
  }
}

function finish(c: HTMLCanvasElement, p: Pose): void {
  outline(c, WREN.outline);
  const g = ctx2d(c);
  const by = p.by ?? 0;
  const sy = p.sy ?? 1;
  const bcy = 22 + by + Math.round((1 - sy) * 3);
  const core = p.core ?? 0.4;
  // Glowing core.
  g.globalAlpha = 0.35 + core * 0.4;
  rect(g, 15, bcy - 1, 4, 4, WREN.core);
  g.globalAlpha = 1;
  rect(g, 16, bcy, 2, 2, core > 0.7 ? WREN.coreHot : WREN.core);
  if (p.unravel) {
    const img = g.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const h = (hash2(x, y, 7) % 1000) / 1000;
        // Unravel from the top down.
        const k = p.unravel * 1.6 - (y / H) * 0.6;
        if (h < k) d[(y * W + x) * 4 + 3] = 0;
      }
    g.putImageData(img, 0, 0);
  }
}

function frame(atlas: Atlas, key: string, p: Pose): void {
  const c = makeCanvas(W, H);
  drawWren(ctx2d(c), p);
  finish(c, p);
  atlas.add(key, c, 16, 32);
}

/** Build every Wren animation frame into the atlas. */
export function buildWren(atlas: Atlas): void {
  // idle (4)
  [0, 0, 1, 1].forEach((b, i) =>
    frame(atlas, `wren.idle.${i}`, {
      by: b,
      sy: b ? 0.95 : 1,
      tassel: Math.sin(i * 1.6) * 0.3,
      core: 0.4 + b * 0.1,
    }),
  );
  // run (6)
  const run: [number, number, number, number][] = [
    [3, 0, -2, -1],
    [2, -1, -1, 0],
    [0, -1, 1, 0],
    [-2, -1, 3, 0],
    [-1, 0, 2, -1],
    [1, 0, 0, -1],
  ];
  run.forEach((legs, i) =>
    frame(atlas, `wren.run.${i}`, { legs, by: i % 3 === 0 ? 1 : 0, lean: 1, tassel: -0.6 - (i % 2) * 0.2 }),
  );
  // jumpRise (2), fall (2)
  frame(atlas, 'wren.jumpRise.0', { sy: 1.08, sx: 0.92, legs: [1, -2, 0, -1], tassel: 0.6 });
  frame(atlas, 'wren.jumpRise.1', { sy: 1.04, legs: [1, -2, 0, -2], tassel: 0.4 });
  frame(atlas, 'wren.fall.0', { legs: [-1, 0, 1, -1], tassel: -0.9, eyes: 'wide' });
  frame(atlas, 'wren.fall.1', { legs: [0, -1, 1, 0], tassel: -1, eyes: 'wide' });
  // land (2)
  frame(atlas, 'wren.land.0', { sy: 0.8, sx: 1.15, by: 2, legs: [-2, 0, 2, 0], tassel: 0.8 });
  frame(atlas, 'wren.land.1', { sy: 0.9, sx: 1.06, by: 1, legs: [-1, 0, 1, 0], tassel: 0.5 });
  // wallSlide (2)
  frame(atlas, 'wren.wallSlide.0', { legs: [-2, -2, -1, 0], tassel: -0.8, lean: -1 });
  frame(atlas, 'wren.wallSlide.1', { legs: [-2, -1, -1, -1], tassel: -0.7, lean: -1 });
  // dash (3)
  frame(atlas, 'wren.dash.0', {
    sx: 1.25,
    sy: 0.85,
    by: 1,
    lean: 2,
    legs: [-3, -2, -2, -2],
    tassel: -1.3,
    eyes: 'closed',
  });
  frame(atlas, 'wren.dash.1', {
    sx: 1.3,
    sy: 0.8,
    by: 2,
    lean: 2,
    legs: [-3, -2, -2, -3],
    tassel: -1.4,
    eyes: 'closed',
  });
  frame(atlas, 'wren.dash.2', { sx: 1.1, sy: 0.92, by: 1, lean: 1, legs: [-2, -1, -1, -1], tassel: -1.1 });
  // attacks (4 each): windup, strike, follow, recover
  const side = [Math.PI * 0.85, 0, 0.15, 0.5];
  side.forEach((a, i) =>
    frame(atlas, `wren.attackSide.${i}`, {
      arm: { ang: a, len: i === 1 ? 10 : 7 },
      lean: i === 1 ? 2 : 0,
      legs: [-1, 0, 2, 0],
    }),
  );
  const up = [Math.PI * 0.4, -Math.PI / 2, -Math.PI * 0.45, -Math.PI * 0.2];
  up.forEach((a, i) =>
    frame(atlas, `wren.attackUp.${i}`, {
      arm: { ang: a, len: i === 1 ? 10 : 7 },
      sy: i === 1 ? 1.06 : 1,
      tassel: 0.4,
    }),
  );
  const down = [-Math.PI * 0.3, Math.PI / 2, Math.PI * 0.45, Math.PI * 0.2];
  down.forEach((a, i) =>
    frame(atlas, `wren.attackDown.${i}`, {
      arm: { ang: a, len: i === 1 ? 11 : 7 },
      legs: [1, -2, -1, -2],
      tassel: -0.8,
    }),
  );
  // heal (4)
  [0.6, 0.8, 1, 0.8].forEach((c, i) =>
    frame(atlas, `wren.heal.${i}`, { eyes: 'closed', core: c, by: i % 2, tassel: 0.9 }),
  );
  // hurt (2)
  frame(atlas, 'wren.hurt.0', { eyes: 'hurt', lean: -2, sx: 0.9, tassel: -1, legs: [-2, -1, 1, -2] });
  frame(atlas, 'wren.hurt.1', { eyes: 'hurt', lean: -1, tassel: -0.6 });
  // death (6)
  for (let i = 0; i < 6; i++)
    frame(atlas, `wren.death.${i}`, {
      eyes: 'closed',
      sy: 1 - i * 0.05,
      by: i,
      unravel: i / 5,
      core: 1 - i * 0.15,
    });
  // sit (2)
  frame(atlas, 'wren.sit.0', { sit: true, by: 4, sy: 0.85, eyes: 'closed', tassel: 1, core: 0.8 });
  frame(atlas, 'wren.sit.1', { sit: true, by: 4, sy: 0.83, eyes: 'closed', tassel: 0.9, core: 0.9 });
  // threadPull (2)
  frame(atlas, 'wren.threadPull.0', {
    arm: { ang: -Math.PI * 0.3, len: 9 },
    legs: [-2, -2, -1, -1],
    tassel: -1.2,
    sx: 0.95,
    sy: 1.05,
  });
  frame(atlas, 'wren.threadPull.1', {
    arm: { ang: -Math.PI * 0.3, len: 10 },
    legs: [-2, -1, -1, -2],
    tassel: -1.3,
    sx: 0.95,
    sy: 1.05,
  });
  // shear charge (3) + release (3)
  [0, 1, 2].forEach((i) =>
    frame(atlas, `wren.shearCharge.${i}`, {
      arm: { ang: Math.PI * 0.9, len: 9 },
      by: 1,
      lean: -1,
      core: 0.6 + i * 0.2,
      legs: [-2, 0, 2, 0],
    }),
  );
  [0, 1, 2].forEach((i) =>
    frame(atlas, `wren.shearRelease.${i}`, {
      arm: { ang: 0, len: 12 - i },
      lean: 3 - i,
      sx: 1.15,
      sy: 0.9,
      legs: [-3, 0, 2, 0],
      tassel: -1.2,
      core: 1,
    }),
  );
}
