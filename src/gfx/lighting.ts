import { VIEW_H, VIEW_W } from '../config/display';
import type { Renderer } from '../core/Renderer';
import { makeCanvas, ctx2d } from './canvas';

export interface LightSource {
  x: number;
  y: number;
  r: number;
}

let dark: HTMLCanvasElement | null = null;
let vignette: HTMLCanvasElement | null = null;
let vignetteColor = '';

/** Darkness overlay with radial cut-outs around each light (screen coordinates). */
export function drawDarkness(
  r: Renderer,
  lights: readonly LightSource[],
  darkness: number,
  flicker: number,
): void {
  if (darkness <= 0) return;
  if (!dark) dark = makeCanvas(VIEW_W, VIEW_H);
  const g = ctx2d(dark);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  g.fillStyle = `rgba(2,3,8,${darkness})`;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const rr = l.r * (1 + flicker * 0.04);
    if (l.x < -rr || l.y < -rr || l.x > VIEW_W + rr || l.y > VIEW_H + rr) continue;
    const grad = g.createRadialGradient(l.x, l.y, rr * 0.15, l.x, l.y, rr);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.75)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(l.x - rr, l.y - rr, rr * 2, rr * 2);
  }
  g.globalCompositeOperation = 'source-over';
  r.ctx.drawImage(dark, 0, 0);
}

/** Subtle vignette in every region. */
export function drawVignette(r: Renderer, color: string, strength = 0.55): void {
  if (!vignette || vignetteColor !== color) {
    vignette = makeCanvas(VIEW_W, VIEW_H);
    vignetteColor = color;
    const g = ctx2d(vignette);
    const grad = g.createRadialGradient(
      VIEW_W / 2,
      VIEW_H / 2,
      VIEW_H * 0.45,
      VIEW_W / 2,
      VIEW_H / 2,
      VIEW_W * 0.62,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  r.ctx.globalAlpha = strength;
  r.ctx.drawImage(vignette, 0, 0);
  r.ctx.globalAlpha = 1;
}
