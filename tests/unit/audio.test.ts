import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeMelody, TRACKS } from '../../src/audio/music';
import { SFX_NAMES } from '../../src/audio/sfx';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('audio', () => {
  it('every sound effect the game asks for has a recipe', () => {
    const used = new Set<string>();
    for (const f of sources(join(__dirname, '../../src'))) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/emit\('sound', \{ name: '([a-zA-Z]+)'/g)) used.add(m[1] as string);
      for (const m of s.matchAll(/\b(?:a\.play|sfx)\('([a-zA-Z]+)'/g)) used.add(m[1] as string);
      for (const m of s.matchAll(/'([a-zA-Z]+)' : '([a-zA-Z]+)'/g))
        if (f.endsWith('wire.ts')) used.add(m[1] as string).add(m[2] as string);
    }
    const missing = [...used].filter((n) => !SFX_NAMES.includes(n));
    expect(missing).toEqual([]);
    expect(used.size).toBeGreaterThan(30);
  });

  it('every region and the boss have a music track', () => {
    for (const t of [
      'title',
      'hollowLoom',
      'mossbriar',
      'spindleMines',
      'glasswater',
      'weftspire',
      'boss',
      'ending',
    ])
      expect(TRACKS[t], t).toBeDefined();
  });

  it('melodies are deterministic and in range', () => {
    for (const def of Object.values(TRACKS)) {
      const a = makeMelody(def);
      expect(a).toEqual(makeMelody(def));
      expect(a.length).toBe(32);
      for (const n of a) if (n !== null) expect(n).toBeGreaterThanOrEqual(0);
    }
  });
});
