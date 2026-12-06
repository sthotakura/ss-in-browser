/**
 * Web Audio engine: one context (created on first input), master → music / sfx buses.
 * Full synth + sequencer live in sfx.ts / music.ts.
 */
import { playSfx, type SfxName } from './sfx';
import { MusicPlayer } from './music';

export class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicBus: GainNode | null = null;
  sfxBus: GainNode | null = null;
  private musicVol = 0.6;
  private sfxVol = 0.8;
  private muted = false;
  private music: MusicPlayer | null = null;
  private pendingTrack: string | null = null;
  private playing = new Map<string, number>();
  noise: AudioBuffer | null = null;

  /** Must be called from a user gesture (keydown / button). Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = (window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) as
      typeof AudioContext | undefined;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    this.musicBus = c.createGain();
    this.sfxBus = c.createGain();
    this.musicBus.gain.value = this.musicVol * 0.5;
    this.sfxBus.gain.value = this.sfxVol;
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    // Shared white-noise buffer.
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    this.music = new MusicPlayer(this);
    if (this.pendingTrack) this.music.play(this.pendingTrack);
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (!this.ctx || !this.musicBus || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(music * 0.5, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(sfx, t, 0.03);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  /** Play a named sound effect (limits simultaneous instances per sound). */
  play(name: SfxName | string, opts: { pitch?: number; vol?: number } = {}): void {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const key = name;
    const until = this.playing.get(key) ?? 0;
    // At most ~4 overlapping instances: drop if the last few started within 15 ms.
    if (until > now + 0.06) return;
    this.playing.set(key, Math.max(until, now) + 0.015);
    try {
      playSfx(this, name as SfxName, opts);
    } catch (e) {
      console.warn('[audio] sfx failed', name, e);
    }
  }

  playMusic(track: string): void {
    this.pendingTrack = track;
    this.music?.play(track);
  }

  stopMusic(): void {
    this.pendingTrack = null;
    this.music?.play('none');
  }
}
