import type { Atlas } from '../atlas';
import { makeCanvas, ctx2d } from '../canvas';
import { disc, ellipse, line, outline, px, rect, poly, type G } from '../draw';

interface EP {
  main: string;
  shade: string;
  light: string;
  eye: string;
  accent: string;
  outline: string;
}

const NORMAL: Record<string, EP> = {
  crawler: {
    main: '#b8a890',
    shade: '#8a7a64',
    light: '#d8ccb4',
    eye: '#1a1008',
    accent: '#e86a4a',
    outline: '#140c08',
  },
  hopper: {
    main: '#8a7a3a',
    shade: '#5e5226',
    light: '#b0a058',
    eye: '#fff0c0',
    accent: '#d8c060',
    outline: '#120c04',
  },
  flier: {
    main: '#c8b8e0',
    shade: '#8878a8',
    light: '#ece4ff',
    eye: '#ffe060',
    accent: '#fff4a0',
    outline: '#140c1c',
  },
  spitter: {
    main: '#5a8a3a',
    shade: '#3a5e24',
    light: '#86b058',
    eye: '#ffd0e0',
    accent: '#d870a0',
    outline: '#0a1406',
  },
  shield: {
    main: '#8a6a4a',
    shade: '#5c4430',
    light: '#b08a62',
    eye: '#ffd080',
    accent: '#c8b090',
    outline: '#140c06',
  },
  burrower: {
    main: '#a07a6a',
    shade: '#6e5046',
    light: '#c8a090',
    eye: '#ffe0a0',
    accent: '#e8c0a8',
    outline: '#140a06',
  },
  charger: {
    main: '#4a7a80',
    shade: '#2e5258',
    light: '#78a8ae',
    eye: '#ffffff',
    accent: '#e8f0e0',
    outline: '#06100f',
  },
};

/** Variant palette: shift toward a violet "unravelled" tone. */
function variantOf(p: EP): EP {
  return { ...p, main: shift(p.main), shade: shift(p.shade), light: shift(p.light), accent: '#c7a0ff' };
}
function shift(c: string): string {
  const v = parseInt(c.slice(1), 16);
  const r = (v >> 16) & 255;
  const g = (v >> 8) & 255;
  const b = v & 255;
  const nr = Math.min(255, Math.round(r * 0.8 + 40));
  const ng = Math.round(g * 0.6);
  const nb = Math.min(255, Math.round(b * 0.8 + 70));
  return '#' + ((1 << 24) | (nr << 16) | (ng << 8) | nb).toString(16).slice(1);
}

type Drawer = (g: G, p: EP, f: number) => void;

function add(
  atlas: Atlas,
  key: string,
  w: number,
  h: number,
  p: EP,
  f: number,
  fn: Drawer,
  ax?: number,
  ay?: number,
): void {
  const c = makeCanvas(w, h);
  fn(ctx2d(c), p, f);
  outline(c, p.outline);
  atlas.add(key, c, ax ?? w / 2, ay ?? h);
}

// ---- Lintcrawler: a fuzzy lint-ball bug ----
const crawlerWalk: Drawer = (g, p, f) => {
  const bob = f % 2;
  // legs
  for (let i = 0; i < 3; i++) {
    const lx = 6 + i * 4 + ((f + i) % 2 ? 1 : -1);
    line(g, 7 + i * 4, 9 - bob, lx, 11, p.shade);
  }
  ellipse(g, 11, 7 - bob, 8, 4.5, p.shade);
  ellipse(g, 11, 6 - bob, 7, 3.6, p.main);
  // fuzz tufts
  for (let i = 0; i < 5; i++) px(g, 5 + i * 3, 2 - bob + (i % 2), p.light);
  px(g, 17, 5 - bob, p.eye);
  px(g, 15, 5 - bob, p.eye);
  px(g, 18, 7 - bob, p.accent);
};

// ---- Burrhop: a round burr ----
const hopperBody = (g: G, p: EP, sy: number, legs: number): void => {
  const cy = 12 - 6 * sy;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    line(g, 9, cy, 9 + Math.cos(a) * 8, cy + Math.sin(a) * 7 * sy, p.shade);
  }
  ellipse(g, 9, cy, 6, 6 * sy, p.main);
  ellipse(g, 10, cy - 1, 4, 4 * sy, p.light);
  px(g, 11, cy - 1, p.eye);
  px(g, 13, cy - 1, p.eye);
  if (legs) {
    line(g, 6, cy + 5 * sy, 5, 17, p.shade);
    line(g, 12, cy + 5 * sy, 13, 17, p.shade);
  }
};

// ---- Mothwisp ----
const flierDraw = (g: G, p: EP, wing: number, tele: boolean): void => {
  const wy = [0, -3, 2][wing] ?? 0;
  poly(
    g,
    [
      [9, 9],
      [1, 3 + wy],
      [2, 11 + wy * 0.3],
    ],
    p.shade,
  );
  poly(
    g,
    [
      [10, 9],
      [18, 3 + wy],
      [17, 11 + wy * 0.3],
    ],
    p.main,
  );
  ellipse(g, 10, 10, 2.5, 4, p.light);
  line(g, 10, 6, 8, 2, p.shade);
  line(g, 10, 6, 13, 2, p.shade);
  px(g, 8, 1, tele ? '#ffffff' : p.accent);
  px(g, 13, 1, tele ? '#ffffff' : p.accent);
  px(g, 11, 8, p.eye);
  if (tele) {
    disc(g, 10, 10, 1.5, '#ffffff');
  }
};

// ---- Seedspitter: a bulb plant ----
const spitterDraw = (g: G, p: EP, open: number): void => {
  poly(
    g,
    [
      [2, 16],
      [8, 10],
      [6, 16],
    ],
    p.shade,
  );
  poly(
    g,
    [
      [16, 16],
      [10, 10],
      [12, 16],
    ],
    p.shade,
  );
  ellipse(g, 9, 9, 6, 6 - open, p.main);
  ellipse(g, 10, 8, 4, 4 - open, p.light);
  // mouth
  rect(g, 13, 7 - open, 3, 2 + open * 2, '#2a0a14');
  px(g, 15, 7 - open, p.accent);
  px(g, 9, 6 - open, p.eye);
};

// ---- Bobbin Guard: spool-bodied soldier with a round shield ----
const shieldDraw = (g: G, p: EP, step: number, pose: 'walk' | 'tele' | 'bash'): void => {
  const lean = pose === 'tele' ? -2 : pose === 'bash' ? 2 : 0;
  // legs
  line(g, 9, 19, 8 + (step % 2 ? -1 : 1), 23, p.shade);
  line(g, 13, 19, 14 + (step % 2 ? 1 : -1), 23, p.shade);
  // spool body
  rect(g, 7 + lean, 4, 9, 2, p.light);
  rect(g, 8 + lean, 6, 7, 11, p.main);
  rect(g, 7 + lean, 17, 9, 2, p.light);
  for (let i = 0; i < 4; i++) rect(g, 8 + lean, 7 + i * 3, 7, 1, p.accent);
  // head
  disc(g, 11 + lean, 2.5, 2.5, p.shade);
  px(g, 12 + lean, 2, p.eye);
  // shield in front
  const sx = pose === 'bash' ? 19 : pose === 'tele' ? 15 : 17;
  ellipse(g, sx, 11, 3, 7, p.shade);
  ellipse(g, sx + 0.5, 11, 2, 6, p.light);
  px(g, sx + 1, 11, p.accent);
};

// ---- Shaleworm ----
const burrowerDraw = (g: G, p: EP, f: number): void => {
  for (let i = 0; i < 4; i++) {
    const wob = Math.round(Math.sin(f * 1.5 + i) * 1);
    ellipse(g, 9 + wob, 18 - i * 5, 5, 3, i % 2 ? p.shade : p.main);
  }
  ellipse(g, 9, 3, 5, 3, p.main);
  rect(g, 6, 1, 7, 2, '#2a0a06');
  px(g, 6, 0, p.accent);
  px(g, 12, 0, p.accent);
  px(g, 7, 4, p.eye);
  px(g, 11, 4, p.eye);
};

// ---- Tidehorn ----
const chargerDraw = (g: G, p: EP, step: number, pose: 'walk' | 'paw' | 'charge' | 'stun'): void => {
  const lower = pose === 'charge' ? 2 : pose === 'paw' ? 1 : 0;
  // legs
  const s = step % 2;
  line(g, 7, 13, 6 + (s ? 1 : -1), 17, p.shade);
  line(g, 11, 13, 11 + (s ? -1 : 1), 17, p.shade);
  line(g, 17, 13, 17 + (s ? 1 : -1), 17, p.shade);
  line(g, 21, 13, 21 + (s ? -1 : 1), 17, p.shade);
  if (pose === 'paw') line(g, 21, 13, 23, 14 - (step % 2) * 2, p.shade);
  // body
  ellipse(g, 14, 9, 10, 5, p.shade);
  ellipse(g, 14, 8, 9, 4, p.main);
  ellipse(g, 12, 6, 6, 2, p.light);
  // head + horn
  ellipse(g, 23, 9 + lower, 3.5, 3, p.main);
  line(g, 25, 8 + lower, 29, 5 + lower * 2, p.accent);
  line(g, 25, 9 + lower, 28, 7 + lower * 2, p.accent);
  if (pose === 'stun') {
    px(g, 23, 7, p.eye);
    px(g, 24, 8, p.eye);
    px(g, 22, 3, '#fff8a0');
    px(g, 25, 2, '#fff8a0');
  } else px(g, 24, 8 + lower, p.eye);
};

export function buildEnemies(atlas: Atlas): void {
  for (const variant of [false, true]) {
    const sfx = variant ? 'V' : '';
    const P = (k: string): EP => (variant ? variantOf(NORMAL[k] as EP) : (NORMAL[k] as EP));
    // crawler
    for (let f = 0; f < 4; f++) add(atlas, `crawler${sfx}.walk.${f}`, 22, 12, P('crawler'), f, crawlerWalk);
    // hopper
    for (let f = 0; f < 2; f++)
      add(atlas, `hopper${sfx}.idle.${f}`, 20, 18, P('hopper'), f, (g, p) =>
        hopperBody(g, p, f ? 0.95 : 1, 1),
      );
    for (let f = 0; f < 2; f++)
      add(atlas, `hopper${sfx}.crouch.${f}`, 20, 18, P('hopper'), f, (g, p) =>
        hopperBody(g, p, 0.7 + f * 0.05, 0),
      );
    add(atlas, `hopper${sfx}.jump.0`, 20, 18, P('hopper'), 0, (g, p) => hopperBody(g, p, 1.15, 1));
    add(atlas, `hopper${sfx}.jump.1`, 20, 18, P('hopper'), 0, (g, p) => hopperBody(g, p, 1.05, 1));
    // flier
    for (let f = 0; f < 3; f++)
      add(atlas, `flier${sfx}.fly.${f}`, 20, 16, P('flier'), f, (g, p) => flierDraw(g, p, f, false), 10, 14);
    for (let f = 0; f < 2; f++)
      add(
        atlas,
        `flier${sfx}.tele.${f}`,
        20,
        16,
        P('flier'),
        f,
        (g, p) => flierDraw(g, p, f * 2, true),
        10 + (f ? 1 : -1),
        14,
      );
    // spitter
    for (let f = 0; f < 2; f++)
      add(atlas, `spitter${sfx}.idle.${f}`, 18, 17, P('spitter'), f, (g, p) =>
        spitterDraw(g, p, f ? 0 : 0.5),
      );
    for (let f = 0; f < 2; f++)
      add(atlas, `spitter${sfx}.tele.${f}`, 18, 17, P('spitter'), f, (g, p) => spitterDraw(g, p, 1 + f));
    // shield
    for (let f = 0; f < 4; f++)
      add(atlas, `shield${sfx}.walk.${f}`, 24, 24, P('shield'), f, (g, p) => shieldDraw(g, p, f, 'walk'));
    for (let f = 0; f < 2; f++)
      add(
        atlas,
        `shield${sfx}.tele.${f}`,
        24,
        24,
        P('shield'),
        f,
        (g, p) => shieldDraw(g, p, 0, 'tele'),
        12 + f,
        24,
      );
    add(atlas, `shield${sfx}.bash.0`, 24, 24, P('shield'), 0, (g, p) => shieldDraw(g, p, 1, 'bash'));
    // burrower
    for (let f = 0; f < 2; f++)
      add(atlas, `burrower${sfx}.up.${f}`, 18, 22, P('burrower'), f, (g, p) => burrowerDraw(g, p, f));
    // charger
    for (let f = 0; f < 4; f++)
      add(atlas, `charger${sfx}.walk.${f}`, 32, 18, P('charger'), f, (g, p) => chargerDraw(g, p, f, 'walk'));
    for (let f = 0; f < 2; f++)
      add(atlas, `charger${sfx}.paw.${f}`, 32, 18, P('charger'), f, (g, p) => chargerDraw(g, p, f, 'paw'));
    for (let f = 0; f < 2; f++)
      add(atlas, `charger${sfx}.charge.${f}`, 32, 18, P('charger'), f, (g, p) =>
        chargerDraw(g, p, f, 'charge'),
      );
    for (let f = 0; f < 2; f++)
      add(atlas, `charger${sfx}.stun.${f}`, 32, 18, P('charger'), f, (g, p) => chargerDraw(g, p, f, 'stun'));
  }
}
