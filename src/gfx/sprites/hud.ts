import type { Atlas } from '../atlas';
import { makeCanvas, ctx2d } from '../canvas';
import { disc, outline, rect, poly } from '../draw';

export function buildHud(atlas: Atlas): void {
  for (const state of ['full', 'empty', 'flash'] as const) {
    const c = makeCanvas(11, 13);
    const g = ctx2d(c);
    const cap = state === 'empty' ? '#3a3028' : state === 'flash' ? '#ffffff' : '#e8d8b8';
    const core = state === 'empty' ? '#241c16' : state === 'flash' ? '#ffffff' : '#ffb347';
    rect(g, 1, 1, 9, 2, cap);
    rect(g, 1, 10, 9, 2, cap);
    rect(g, 3, 3, 5, 7, core);
    if (state === 'full') {
      rect(g, 3, 4, 5, 1, '#ffe0a0');
      rect(g, 3, 7, 5, 1, '#e8952a');
    }
    outline(c, '#0c0806');
    atlas.add(`hud.spool.${state}`, c, 0, 0);
  }
  for (const state of ['full', 'empty'] as const) {
    const c = makeCanvas(7, 7);
    const g = ctx2d(c);
    poly(
      g,
      [
        [3.5, 0],
        [7, 3.5],
        [3.5, 7],
        [0, 3.5],
      ],
      state === 'full' ? '#ffcf70' : '#2a2420',
    );
    if (state === 'full') disc(g, 3, 3, 1, '#fff4d0');
    atlas.add(`hud.pip.${state}`, c, 0, 0);
  }
  const gc = makeCanvas(9, 9);
  {
    const g = ctx2d(gc);
    disc(g, 4.5, 4.5, 3.5, '#e8a838');
    disc(g, 4, 4, 2.5, '#ffd86a');
    rect(g, 3, 3, 1, 1, '#ffffff');
  }
  outline(gc, '#0c0806');
  atlas.add('hud.glimmer', gc, 0, 0);
}
