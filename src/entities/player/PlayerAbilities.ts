import { PLAYER } from '../../config/tuning';
import type { TileMap } from '../../physics/TileMap';

export interface AnchorPoint {
  x: number;
  y: number;
}

/** Nearest anchor within thread range and line of sight from (px, py), preferring ones in front. */
export function findAnchor(
  px: number,
  py: number,
  facing: number,
  anchors: readonly AnchorPoint[],
  map: TileMap,
): AnchorPoint | null {
  let best: AnchorPoint | null = null;
  let bestScore = Infinity;
  for (const a of anchors) {
    const dx = a.x - px;
    const dy = a.y - py;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > PLAYER.THREAD_RANGE || d < 6) continue;
    if (map.raycastBlocked(px, py, a.x, a.y)) continue;
    const score = d + (Math.sign(dx) === -facing && Math.abs(dx) > 8 ? 40 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

export function anchorInRange(px: number, py: number, a: AnchorPoint, map: TileMap): boolean {
  const dx = a.x - px;
  const dy = a.y - py;
  return (
    dx * dx + dy * dy <= PLAYER.THREAD_RANGE * PLAYER.THREAD_RANGE && !map.raycastBlocked(px, py, a.x, a.y)
  );
}
