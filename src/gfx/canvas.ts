/** Canvas creation helpers. Nothing here runs at import time, so logic modules stay testable in Node. */
let readback = false;

/** While true, new 2D contexts are created with willReadFrequently (sprite generation reads pixels back). */
export function setReadbackMode(on: boolean): void {
  readback = on;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d', readback ? { willReadFrequently: true } : undefined);
  if (!g) throw new Error('2D canvas not supported');
  g.imageSmoothingEnabled = false;
  return g;
}
