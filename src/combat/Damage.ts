/** Anything with health and invulnerability frames. */
export interface Damageable {
  health: number;
  iframes: number;
}

/** Apply damage unless invulnerable. Returns true if damage was dealt. */
export function applyDamage(t: Damageable, amount: number, iframes: number): boolean {
  if (amount <= 0 || t.iframes > 0 || t.health <= 0) return false;
  t.health = Math.max(0, t.health - amount);
  t.iframes = iframes;
  return true;
}

/** Direction (-1/1) to push a target at targetX away from a source at sourceX. */
export function knockbackDir(targetX: number, sourceX: number, fallback: -1 | 1 = 1): -1 | 1 {
  if (targetX > sourceX) return 1;
  if (targetX < sourceX) return -1;
  return fallback;
}

/** Scale incoming damage for assist mode (never below 1 so hits still matter). */
export function scaledDamage(amount: number, assist: boolean, mult: number): number {
  if (!assist) return amount;
  return Math.max(1, Math.round(amount * mult));
}
