import { ALL_ABILITIES, type AbilityId } from '../core/events';

export interface DebugFlags {
  debug: boolean;
  room: string | null;
  abilities: AbilityId[] | null;
  god: boolean;
  seed: number | null;
  boss: string | null;
  x: number | null;
  y: number | null;
  /** Skip the title screen and start a fresh game immediately. */
  play: boolean;
}

export function parseFlags(search: string): DebugFlags {
  const q = new URLSearchParams(search);
  const num = (k: string): number | null => {
    const v = q.get(k);
    if (v === null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  let abilities: AbilityId[] | null = null;
  const ab = q.get('abilities');
  if (ab) {
    abilities =
      ab === 'all'
        ? [...ALL_ABILITIES]
        : (ab.split(',').filter((a) => (ALL_ABILITIES as readonly string[]).includes(a)) as AbilityId[]);
  }
  const truthy = (k: string): boolean => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
  return {
    debug: truthy('debug'),
    room: q.get('room'),
    abilities,
    god: truthy('god'),
    seed: num('seed'),
    boss: q.get('boss'),
    x: num('x'),
    y: num('y'),
    play: truthy('play') || q.has('room') || q.has('boss'),
  };
}
