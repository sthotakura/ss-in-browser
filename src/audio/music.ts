import { Rng } from '../core/Rng';
import type { AudioEngine } from './AudioEngine';

/**
 * Tiny procedural music sequencer. Each track is a chord loop with bass, arpeggio,
 * a seeded melody and a pad, scheduled ahead of time on the Web Audio clock.
 */
export interface TrackDef {
  bpm: number;
  /** MIDI root note. */
  root: number;
  scale: number[];
  /** Scale degree of each bar's chord. */
  chords: number[];
  lead: OscillatorType;
  pad: OscillatorType;
  arp: boolean;
  drums: 'none' | 'soft' | 'boss';
  seed: number;
  /** Probability of a melody note on each 8th. */
  density: number;
  vol: number;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

export const TRACKS: Record<string, TrackDef> = {
  title: {
    bpm: 70,
    root: 50,
    scale: DORIAN,
    chords: [0, 5, 3, 4],
    lead: 'triangle',
    pad: 'sine',
    arp: true,
    drums: 'none',
    seed: 11,
    density: 0.35,
    vol: 0.9,
  },
  hollowLoom: {
    bpm: 84,
    root: 48,
    scale: DORIAN,
    chords: [0, 3, 5, 4],
    lead: 'triangle',
    pad: 'triangle',
    arp: true,
    drums: 'soft',
    seed: 21,
    density: 0.4,
    vol: 0.8,
  },
  mossbriar: {
    bpm: 92,
    root: 53,
    scale: LYDIAN,
    chords: [0, 1, 4, 3],
    lead: 'sine',
    pad: 'triangle',
    arp: true,
    drums: 'soft',
    seed: 31,
    density: 0.45,
    vol: 0.8,
  },
  spindleMines: {
    bpm: 76,
    root: 45,
    scale: PHRYGIAN,
    chords: [0, 1, 0, 6],
    lead: 'square',
    pad: 'sawtooth',
    arp: false,
    drums: 'soft',
    seed: 41,
    density: 0.25,
    vol: 0.7,
  },
  glasswater: {
    bpm: 66,
    root: 52,
    scale: MINOR,
    chords: [0, 5, 2, 6],
    lead: 'sine',
    pad: 'sine',
    arp: true,
    drums: 'none',
    seed: 51,
    density: 0.3,
    vol: 0.9,
  },
  weftspire: {
    bpm: 88,
    root: 50,
    scale: MAJOR,
    chords: [0, 4, 5, 3],
    lead: 'triangle',
    pad: 'sawtooth',
    arp: true,
    drums: 'soft',
    seed: 61,
    density: 0.4,
    vol: 0.75,
  },
  boss: {
    bpm: 138,
    root: 45,
    scale: MINOR,
    chords: [0, 0, 5, 6],
    lead: 'square',
    pad: 'sawtooth',
    arp: true,
    drums: 'boss',
    seed: 71,
    density: 0.55,
    vol: 0.75,
  },
  ending: {
    bpm: 72,
    root: 53,
    scale: MAJOR,
    chords: [0, 3, 4, 0],
    lead: 'triangle',
    pad: 'sine',
    arp: true,
    drums: 'none',
    seed: 81,
    density: 0.4,
    vol: 0.9,
  },
};

/** Melody: one scale degree (or null for rest) per 8th note, 4 bars long. Deterministic per seed. */
export function makeMelody(def: TrackDef): (number | null)[] {
  const rng = new Rng(def.seed);
  const out: (number | null)[] = [];
  let deg = 4;
  for (let i = 0; i < 32; i++) {
    if (rng.next() < def.density || i % 8 === 0) {
      deg = Math.max(0, Math.min(9, deg + rng.int(-2, 2)));
      out.push(deg);
    } else out.push(null);
  }
  return out;
}

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

function degreeToMidi(def: TrackDef, deg: number): number {
  const s = def.scale;
  const oct = Math.floor(deg / s.length);
  const d = ((deg % s.length) + s.length) % s.length;
  return def.root + (s[d] ?? 0) + oct * 12;
}

class TrackVoice {
  readonly out: GainNode;
  private step = 0;
  private nextTime: number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly melody: (number | null)[];

  constructor(
    private readonly a: AudioEngine,
    private readonly def: TrackDef,
  ) {
    const c = a.ctx as AudioContext;
    this.out = c.createGain();
    this.out.gain.setValueAtTime(0.0001, c.currentTime);
    this.out.gain.exponentialRampToValueAtTime(def.vol * 0.5, c.currentTime + 1.2);
    this.out.connect(a.musicBus as GainNode);
    this.melody = makeMelody(def);
    this.nextTime = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stop(fade = 0.8): void {
    const c = this.a.ctx as AudioContext;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const g = this.out.gain;
    g.cancelScheduledValues(c.currentTime);
    g.setValueAtTime(Math.max(0.0001, g.value), c.currentTime);
    g.exponentialRampToValueAtTime(0.0001, c.currentTime + fade);
    setTimeout(() => this.out.disconnect(), (fade + 0.3) * 1000);
  }

  private schedule(): void {
    const c = this.a.ctx as AudioContext;
    const stepDur = 60 / this.def.bpm / 4;
    while (this.nextTime < c.currentTime + 0.15) {
      this.playStep(this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private note(t: number, midi: number, dur: number, type: OscillatorType, vol: number, attack = 0.01): void {
    const c = this.a.ctx as AudioContext;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = mtof(midi);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private hit(t: number, kind: 'kick' | 'snare' | 'hat', vol: number): void {
    const c = this.a.ctx as AudioContext;
    if (kind === 'kick') {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(this.out);
      o.start(t);
      o.stop(t + 0.25);
      return;
    }
    if (!this.a.noise) return;
    const src = c.createBufferSource();
    src.buffer = this.a.noise;
    const f = c.createBiquadFilter();
    f.type = kind === 'hat' ? 'highpass' : 'bandpass';
    f.frequency.value = kind === 'hat' ? 7000 : 1800;
    const g = c.createGain();
    const len = kind === 'hat' ? 0.04 : 0.14;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + len + 0.02);
  }

  private playStep(step: number, t: number, sd: number): void {
    const d = this.def;
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % d.chords.length;
    const chord = d.chords[bar] ?? 0;
    const triad = [chord, chord + 2, chord + 4];
    // Pad: whole-bar chord.
    if (s16 === 0)
      for (const deg of triad) this.note(t, degreeToMidi(d, deg) + 12, sd * 16, d.pad, 0.035, 0.4);
    // Bass: root on beats 1 and 3, a fifth on the "and" of 4.
    if (s16 === 0 || s16 === 8) this.note(t, degreeToMidi(d, chord) - 12, sd * 6, 'triangle', 0.16);
    if (s16 === 14) this.note(t, degreeToMidi(d, chord + 4) - 12, sd * 2, 'triangle', 0.1);
    // Arpeggio on 16ths (every 2 steps when slow).
    if (d.arp && s16 % 2 === 0) {
      const deg = triad[(s16 / 2) % 3] ?? chord;
      this.note(t, degreeToMidi(d, deg) + 12, sd * 1.6, 'sine', 0.04);
    }
    // Melody on 8ths.
    if (s16 % 2 === 0) {
      const i = ((Math.floor(step / 2) % 32) + 32) % 32;
      const m = this.melody[i];
      if (m !== null && m !== undefined)
        this.note(t, degreeToMidi(d, m) + 12, sd * 3, d.lead, d.lead === 'square' ? 0.035 : 0.07);
    }
    // Drums.
    if (d.drums === 'soft') {
      if (s16 === 0) this.hit(t, 'kick', 0.18);
      if (s16 % 4 === 2) this.hit(t, 'hat', 0.03);
    } else if (d.drums === 'boss') {
      if (s16 === 0 || s16 === 6 || s16 === 8) this.hit(t, 'kick', 0.3);
      if (s16 === 4 || s16 === 12) this.hit(t, 'snare', 0.12);
      if (s16 % 2 === 0) this.hit(t, 'hat', 0.03);
    }
  }
}

/** Plays one track at a time, crossfading on change. "none" (or an unknown name) fades to silence. */
export class MusicPlayer {
  private current: TrackVoice | null = null;
  private name = '';

  constructor(private readonly a: AudioEngine) {}

  play(track: string): void {
    if (track === this.name) return;
    this.name = track;
    this.current?.stop();
    this.current = null;
    const def = TRACKS[track];
    if (!def || !this.a.ctx || !this.a.musicBus) return;
    this.current = new TrackVoice(this.a, def);
  }
}
