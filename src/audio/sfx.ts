import type { AudioEngine } from './AudioEngine';

export type SfxName = string;

interface Opts {
  pitch?: number;
  vol?: number;
}

interface ToneSpec {
  type?: OscillatorType;
  f0: number;
  f1?: number;
  dur: number;
  vol?: number;
  attack?: number;
  delay?: number;
  /** Exponential (default) or linear pitch glide. */
  linear?: boolean;
  vibrato?: number;
}

interface NoiseSpec {
  filter?: BiquadFilterType;
  f0: number;
  f1?: number;
  q?: number;
  dur: number;
  vol?: number;
  attack?: number;
  delay?: number;
}

type Voice = { t: 'tone'; s: ToneSpec } | { t: 'noise'; s: NoiseSpec };
const T = (s: ToneSpec): Voice => ({ t: 'tone', s });
const N = (s: NoiseSpec): Voice => ({ t: 'noise', s });

/** A small arpeggio of tones. */
const arp = (
  notes: number[],
  step: number,
  type: OscillatorType = 'triangle',
  vol = 0.25,
  dur = 0.12,
): Voice[] => notes.map((f, i) => T({ type, f0: f, dur, vol, delay: i * step }));

/** Every sound in the game, as a list of synth voices. All original. */
const RECIPES: Record<string, Voice[]> = {
  // Movement
  jump: [T({ type: 'square', f0: 220, f1: 440, dur: 0.09, vol: 0.12 })],
  wallJump: [
    T({ type: 'square', f0: 260, f1: 520, dur: 0.08, vol: 0.12 }),
    N({ filter: 'highpass', f0: 3000, dur: 0.05, vol: 0.12 }),
  ],
  doubleJump: [
    T({ type: 'triangle', f0: 400, f1: 900, dur: 0.12, vol: 0.18 }),
    T({ type: 'sine', f0: 800, f1: 1400, dur: 0.1, vol: 0.08, delay: 0.03 }),
  ],
  land: [N({ filter: 'lowpass', f0: 600, f1: 200, dur: 0.08, vol: 0.3 })],
  dash: [
    N({ filter: 'bandpass', f0: 1800, f1: 500, q: 1.5, dur: 0.16, vol: 0.4 }),
    T({ type: 'sine', f0: 180, f1: 90, dur: 0.12, vol: 0.12 }),
  ],
  hop: [T({ type: 'triangle', f0: 180, f1: 300, dur: 0.07, vol: 0.12 })],
  bounce: [T({ type: 'sine', f0: 200, f1: 700, dur: 0.15, vol: 0.25 })],
  door: [
    N({ filter: 'lowpass', f0: 500, dur: 0.25, vol: 0.25 }),
    T({ type: 'triangle', f0: 110, f1: 90, dur: 0.25, vol: 0.12 }),
  ],
  // Combat
  attackSwing: [N({ filter: 'bandpass', f0: 2600, f1: 1200, q: 2, dur: 0.09, vol: 0.3 })],
  attackHit: [
    N({ filter: 'bandpass', f0: 1400, q: 1, dur: 0.06, vol: 0.4 }),
    T({ type: 'square', f0: 160, f1: 70, dur: 0.08, vol: 0.18 }),
  ],
  clink: [
    T({ type: 'square', f0: 1800, f1: 1500, dur: 0.06, vol: 0.12 }),
    T({ type: 'sine', f0: 2700, dur: 0.12, vol: 0.08 }),
  ],
  wallTap: [N({ filter: 'lowpass', f0: 900, dur: 0.05, vol: 0.25 })],
  pogo: [
    T({ type: 'square', f0: 330, f1: 660, dur: 0.07, vol: 0.12 }),
    N({ filter: 'highpass', f0: 2000, dur: 0.04, vol: 0.15 }),
  ],
  hurt: [
    T({ type: 'sawtooth', f0: 420, f1: 110, dur: 0.22, vol: 0.2 }),
    N({ filter: 'lowpass', f0: 1200, f1: 300, dur: 0.18, vol: 0.3 }),
  ],
  death: [
    T({ type: 'triangle', f0: 440, f1: 55, dur: 1.1, vol: 0.25 }),
    N({ filter: 'lowpass', f0: 800, f1: 100, dur: 1.0, vol: 0.2 }),
  ],
  enemyHurt: [N({ filter: 'bandpass', f0: 900, q: 2, dur: 0.05, vol: 0.25 })],
  enemyDie: [
    N({ filter: 'bandpass', f0: 1200, f1: 300, q: 1, dur: 0.22, vol: 0.35 }),
    T({ type: 'square', f0: 300, f1: 60, dur: 0.18, vol: 0.12 }),
  ],
  bash: [
    N({ filter: 'lowpass', f0: 700, dur: 0.1, vol: 0.4 }),
    T({ type: 'square', f0: 120, f1: 60, dur: 0.1, vol: 0.15 }),
  ],
  // Weaves
  healCharge: [T({ type: 'sine', f0: 220, f1: 440, dur: 0.6, vol: 0.12, linear: true, vibrato: 6 })],
  heal: [...arp([523, 659, 784, 1046], 0.05, 'sine', 0.18, 0.25)],
  threadFire: [
    T({ type: 'sawtooth', f0: 900, f1: 1600, dur: 0.1, vol: 0.08 }),
    N({ filter: 'highpass', f0: 4000, dur: 0.08, vol: 0.1 }),
  ],
  threadAttach: [T({ type: 'triangle', f0: 600, f1: 300, dur: 0.12, vol: 0.18 })],
  threadMiss: [T({ type: 'triangle', f0: 500, f1: 250, dur: 0.1, vol: 0.08 })],
  shearCharged: [
    T({ type: 'square', f0: 880, dur: 0.05, vol: 0.08 }),
    T({ type: 'square', f0: 1320, dur: 0.07, vol: 0.08, delay: 0.05 }),
  ],
  shear: [
    N({ filter: 'bandpass', f0: 4000, f1: 900, q: 3, dur: 0.22, vol: 0.45 }),
    T({ type: 'sawtooth', f0: 600, f1: 150, dur: 0.2, vol: 0.12 }),
  ],
  // Pickups and world
  glimmer: [
    T({ type: 'sine', f0: 1320, dur: 0.06, vol: 0.12 }),
    T({ type: 'sine', f0: 1760, dur: 0.08, vol: 0.1, delay: 0.04 }),
  ],
  spoolFragment: [...arp([659, 784, 988, 1318], 0.07, 'triangle', 0.2, 0.3)],
  abilityGet: [
    ...arp([392, 523, 659, 784, 1046, 1318], 0.09, 'triangle', 0.22, 0.5),
    T({ type: 'sine', f0: 196, dur: 1.2, vol: 0.15 }),
  ],
  shrine: [
    T({ type: 'sine', f0: 262, f1: 524, dur: 1.4, vol: 0.12, vibrato: 4 }),
    T({ type: 'sine', f0: 392, f1: 786, dur: 1.4, vol: 0.08 }),
  ],
  save: [...arp([523, 784, 1046], 0.08, 'sine', 0.16, 0.4)],
  breakWall: [
    N({ filter: 'lowpass', f0: 1200, f1: 150, dur: 0.4, vol: 0.5 }),
    T({ type: 'square', f0: 90, f1: 40, dur: 0.3, vol: 0.2 }),
  ],
  rockBreak: [N({ filter: 'lowpass', f0: 900, f1: 200, dur: 0.25, vol: 0.4 })],
  rockLand: [N({ filter: 'lowpass', f0: 500, f1: 120, dur: 0.2, vol: 0.45 })],
  rumble: [N({ filter: 'lowpass', f0: 160, dur: 0.6, vol: 0.4, attack: 0.1 })],
  crumble: [N({ filter: 'bandpass', f0: 700, f1: 300, q: 0.8, dur: 0.3, vol: 0.3 })],
  cacheHit: [
    T({ type: 'square', f0: 700, dur: 0.05, vol: 0.12 }),
    N({ filter: 'bandpass', f0: 2000, dur: 0.05, vol: 0.2 }),
  ],
  cacheBreak: [
    ...arp([880, 1100, 1320], 0.03, 'square', 0.1, 0.08),
    N({ filter: 'highpass', f0: 2500, dur: 0.2, vol: 0.2 }),
  ],
  leverHit: [
    T({ type: 'square', f0: 300, dur: 0.05, vol: 0.15 }),
    T({ type: 'square', f0: 450, dur: 0.08, vol: 0.15, delay: 0.06 }),
  ],
  gateOpen: [
    N({ filter: 'lowpass', f0: 400, dur: 0.6, vol: 0.3, attack: 0.05 }),
    T({ type: 'triangle', f0: 80, f1: 120, dur: 0.6, vol: 0.15 }),
  ],
  gateClose: [
    N({ filter: 'lowpass', f0: 600, f1: 120, dur: 0.3, vol: 0.45 }),
    T({ type: 'square', f0: 70, dur: 0.2, vol: 0.2 }),
  ],
  burst: [N({ filter: 'bandpass', f0: 1500, f1: 400, q: 1, dur: 0.18, vol: 0.35 })],
  // Enemies and bosses
  spit: [
    T({ type: 'square', f0: 500, f1: 250, dur: 0.08, vol: 0.12 }),
    N({ filter: 'bandpass', f0: 1200, dur: 0.06, vol: 0.15 }),
  ],
  charge: [
    N({ filter: 'lowpass', f0: 300, f1: 600, dur: 0.3, vol: 0.3 }),
    T({ type: 'sawtooth', f0: 90, f1: 140, dur: 0.3, vol: 0.12 }),
  ],
  burrow: [N({ filter: 'lowpass', f0: 500, f1: 150, dur: 0.35, vol: 0.35 })],
  swoop: [N({ filter: 'bandpass', f0: 600, f1: 1800, q: 2, dur: 0.3, vol: 0.25 })],
  thud: [
    T({ type: 'sine', f0: 110, f1: 40, dur: 0.3, vol: 0.45 }),
    N({ filter: 'lowpass', f0: 400, f1: 80, dur: 0.25, vol: 0.4 }),
  ],
  whip: [N({ filter: 'bandpass', f0: 800, f1: 3500, q: 3, dur: 0.15, vol: 0.4 })],
  throw: [N({ filter: 'bandpass', f0: 900, f1: 1800, q: 2, dur: 0.12, vol: 0.25 })],
  drill: [
    T({ type: 'sawtooth', f0: 70, f1: 140, dur: 0.6, vol: 0.12, vibrato: 30 }),
    N({ filter: 'bandpass', f0: 2500, q: 2, dur: 0.6, vol: 0.15 }),
  ],
  ring: [
    T({ type: 'sine', f0: 660, dur: 0.6, vol: 0.15, vibrato: 5 }),
    T({ type: 'sine', f0: 990, dur: 0.5, vol: 0.08 }),
  ],
  sing: [T({ type: 'sine', f0: 523, f1: 784, dur: 0.4, vol: 0.12, vibrato: 6 })],
  dive: [T({ type: 'triangle', f0: 900, f1: 200, dur: 0.35, vol: 0.18 })],
  unspool: [...arp([1200, 1000, 800, 600], 0.04, 'sawtooth', 0.06, 0.06)],
  bossTell: [T({ type: 'triangle', f0: 180, f1: 260, dur: 0.18, vol: 0.14 })],
  bossRoar: [
    T({ type: 'sawtooth', f0: 90, f1: 60, dur: 0.8, vol: 0.2, vibrato: 12 }),
    N({ filter: 'lowpass', f0: 700, f1: 200, dur: 0.8, vol: 0.35 }),
  ],
  bossDie: [
    T({ type: 'sawtooth', f0: 220, f1: 40, dur: 1.6, vol: 0.2 }),
    N({ filter: 'lowpass', f0: 1500, f1: 80, dur: 1.6, vol: 0.4 }),
  ],
  // Menus
  menuMove: [T({ type: 'square', f0: 660, dur: 0.035, vol: 0.06 })],
  menuConfirm: [
    T({ type: 'square', f0: 660, dur: 0.05, vol: 0.08 }),
    T({ type: 'square', f0: 990, dur: 0.07, vol: 0.08, delay: 0.05 }),
  ],
  menuBack: [T({ type: 'square', f0: 520, f1: 330, dur: 0.08, vol: 0.07 })],
  buy: [...arp([784, 988, 1318], 0.05, 'square', 0.08, 0.1)],
};

export const SFX_NAMES = Object.keys(RECIPES);

function tone(a: AudioEngine, s: ToneSpec, o: Opts): void {
  const c = a.ctx as AudioContext;
  const t0 = c.currentTime + (s.delay ?? 0);
  const p = o.pitch ?? 1;
  const osc = c.createOscillator();
  osc.type = s.type ?? 'square';
  osc.frequency.setValueAtTime(s.f0 * p, t0);
  if (s.f1 !== undefined) {
    if (s.linear) osc.frequency.linearRampToValueAtTime(s.f1 * p, t0 + s.dur);
    else osc.frequency.exponentialRampToValueAtTime(Math.max(1, s.f1 * p), t0 + s.dur);
  }
  if (s.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = s.vibrato;
    lg.gain.value = s.f0 * p * 0.02;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + s.dur + 0.05);
  }
  const g = c.createGain();
  const vol = (s.vol ?? 0.2) * (o.vol ?? 1);
  const atk = s.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur);
  osc.connect(g).connect(a.sfxBus as GainNode);
  osc.start(t0);
  osc.stop(t0 + s.dur + 0.05);
}

function noise(a: AudioEngine, s: NoiseSpec, o: Opts): void {
  const c = a.ctx as AudioContext;
  if (!a.noise) return;
  const t0 = c.currentTime + (s.delay ?? 0);
  const p = o.pitch ?? 1;
  const src = c.createBufferSource();
  src.buffer = a.noise;
  // Start at a random point so repeats don't sound identical.
  const offset = Math.random() * 0.5;
  const f = c.createBiquadFilter();
  f.type = s.filter ?? 'lowpass';
  f.frequency.setValueAtTime(s.f0 * p, t0);
  if (s.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(20, s.f1 * p), t0 + s.dur);
  f.Q.value = s.q ?? 0.7;
  const g = c.createGain();
  const vol = (s.vol ?? 0.3) * (o.vol ?? 1);
  const atk = s.attack ?? 0.004;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur);
  src
    .connect(f)
    .connect(g)
    .connect(a.sfxBus as GainNode);
  src.start(t0, offset);
  src.stop(t0 + s.dur + 0.05);
}

/** Synthesize a named effect. Unknown names play a soft click so missing sounds are audible in testing. */
export function playSfx(a: AudioEngine, name: SfxName, o: Opts): void {
  if (!a.ctx || !a.sfxBus) return;
  const voices = RECIPES[name] ?? [T({ type: 'square', f0: 1000, dur: 0.02, vol: 0.03 })];
  for (const v of voices) {
    if (v.t === 'tone') tone(a, v.s, o);
    else noise(a, v.s, o);
  }
}
