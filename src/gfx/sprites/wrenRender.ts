import { ATTACK } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import type { Player } from '../../entities/player/Player';

/** Pick Wren's animation frame from her state and draw her (feet at body bottom). */
export function wrenFrameKey(p: Player): string {
  const t = p.animTime;
  const a = p.attack;
  if (a.active && p.state !== 'Dash') {
    const f =
      a.frame < ATTACK.STARTUP
        ? 0
        : a.frame < ATTACK.STARTUP + 3
          ? 1
          : a.frame < ATTACK.STARTUP + ATTACK.ACTIVE
            ? 2
            : 3;
    const name = a.dir === 'up' ? 'attackUp' : a.dir === 'down' ? 'attackDown' : 'attackSide';
    return `wren.${name}.${f}`;
  }
  if (p.shearCharge > 10 && p.canAct && p.state !== 'Shear')
    return `wren.shearCharge.${p.shearCharged ? 2 : Math.min(1, Math.floor(p.shearCharge / 18))}`;
  switch (p.state) {
    case 'Run':
      return `wren.run.${Math.floor(t / 5) % 6}`;
    case 'JumpRise':
      return `wren.jumpRise.${p.body.vy < -200 ? 0 : 1}`;
    case 'Fall':
    case 'WallJump':
      return p.state === 'WallJump' ? 'wren.jumpRise.0' : `wren.fall.${Math.floor(t / 6) % 2}`;
    case 'WallSlide':
      return `wren.wallSlide.${Math.floor(t / 8) % 2}`;
    case 'Dash':
      return `wren.dash.${Math.min(2, p.stateFrames >> 2)}`;
    case 'Heal':
      return `wren.heal.${Math.floor(t / 8) % 4}`;
    case 'ThreadPull':
      return `wren.threadPull.${Math.floor(t / 4) % 2}`;
    case 'Shear':
      return `wren.shearRelease.${Math.min(2, p.stateFrames >> 2)}`;
    case 'Hurt':
      return `wren.hurt.${p.stateFrames < 6 ? 0 : 1}`;
    case 'Dead':
      return `wren.death.${Math.min(5, Math.floor(p.stateFrames / 7))}`;
    case 'Rest':
      return `wren.sit.${Math.floor(t / 30) % 2}`;
    default:
      if (p.landFrames < 8 && p.landImpact > 250) return `wren.land.${p.landFrames < 4 ? 0 : 1}`;
      return `wren.idle.${Math.floor(t / 14) % 4}`;
  }
}

export function renderWren(r: Renderer, p: Player, alpha = 1): void {
  if (p.iframes > 0 && p.state !== 'Dead' && Math.floor(p.iframes / 4) % 2 === 1) return;
  const b = p.body;
  const flip = p.facing < 0;
  // Squash on hard landings, stretch while rising fast or falling fast.
  let sx = 1;
  let sy = 1;
  if (b.onGround && p.landFrames < 6 && p.landImpact > 250) {
    const k = (1 - p.landFrames / 6) * Math.min(1, p.landImpact / 600);
    sx = 1 + 0.18 * k;
    sy = 1 - 0.16 * k;
  } else if (!b.onGround && p.state !== 'Dash') {
    const k = Math.min(1, Math.abs(b.vy) / 450) * 0.1;
    sx = 1 - k;
    sy = 1 + k;
  }
  if (sx === 1 && sy === 1) r.sprite(wrenFrameKey(p), b.cx, b.bottom + 1, { flip, alpha });
  else r.sprite(wrenFrameKey(p), b.cx, b.bottom + 1, { flip, alpha, scaleX: sx, scaleY: sy });
}

/** The thread-slash arc drawn during the attack's active window. */
export function renderSlash(r: Renderer, p: Player): void {
  const a = p.attack;
  const b = p.body;
  const g = r.ctx;
  if (p.state === 'Shear') {
    const k = p.stateFrames / ATTACK.SHEAR_LUNGE_FRAMES;
    g.globalAlpha = 1 - k * 0.7;
    const x0 = p.facing > 0 ? b.x + b.w : b.x - 34;
    for (let i = 0; i < 34; i += 1) {
      const yy = b.cy + Math.sin((i / 34) * Math.PI) * -6;
      g.fillStyle = i % 3 ? '#fff4d8' : '#ffb347';
      g.fillRect(Math.round(x0 + i), Math.round(yy), 1, 2);
      g.fillRect(Math.round(x0 + i), Math.round(yy + 8 - Math.sin((i / 34) * Math.PI) * 4), 1, 1);
    }
    g.globalAlpha = 1;
    return;
  }
  if (!a.active || a.frame < ATTACK.STARTUP || a.frame >= ATTACK.STARTUP + ATTACK.ACTIVE + 2) return;
  const k = (a.frame - ATTACK.STARTUP) / (ATTACK.ACTIVE + 2);
  // Arc centre angle and sweep direction (the thread sweeps top-to-bottom in front).
  const base = a.dir === 'up' ? -Math.PI / 2 : a.dir === 'down' ? Math.PI / 2 : p.facing > 0 ? 0 : Math.PI;
  const spin = a.dir === 'side' ? p.facing : -p.facing;
  const cx = b.cx;
  const cy = a.dir === 'side' ? b.cy : b.cy + (a.dir === 'up' ? -4 : 4);
  const sweep = 2.2;
  const rr = a.dir === 'side' ? 20 : 22;
  const squash = a.dir === 'side' ? 0.8 : 1;
  const n = 26;
  const head = Math.min(n, Math.floor(k * 2.2 * n));
  for (let i = 0; i <= head; i++) {
    const fade = 1 - ((head - i) / n) * 1.2 - k * 0.4;
    if (fade <= 0) continue;
    const ang = base + spin * (-sweep / 2 + (i / n) * sweep);
    g.globalAlpha = Math.min(1, fade);
    g.fillStyle = '#fff4d8';
    g.fillRect(Math.round(cx + Math.cos(ang) * rr), Math.round(cy + Math.sin(ang) * rr * squash), 2, 2);
    g.fillStyle = '#ffb347';
    g.fillRect(
      Math.round(cx + Math.cos(ang) * (rr - 3)),
      Math.round(cy + Math.sin(ang) * (rr - 3) * squash),
      1,
      1,
    );
  }
  g.globalAlpha = 1;
}
