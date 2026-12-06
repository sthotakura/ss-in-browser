import { VIEW_H, VIEW_W } from '../config/display';
import { RESONANCE } from '../config/tuning';
import type { Renderer } from '../core/Renderer';
import { formatTime } from '../content/strings';

export interface HudState {
  health: number;
  maxHealth: number;
  resonance: number;
  glimmer: number;
  healing: boolean;
  frame: number;
  boss: { name: string; hp: number; maxHp: number } | null;
  timer: number | null;
  highContrast: boolean;
}

/** Health spools, Resonance pips, Glimmer counter, boss bar. */
export class Hud {
  private shownGlimmer = 0;
  private gainPopup = 0;
  private gainAmount = 0;
  private idleFrames = 999;
  private lastHealth = -1;
  private healthFlash = 0;
  private bossShown = 0;

  onGlimmer(amount: number): void {
    this.gainAmount = this.gainPopup > 0 ? this.gainAmount + amount : amount;
    this.gainPopup = 60;
    this.idleFrames = 0;
  }

  update(s: HudState): void {
    if (this.shownGlimmer < s.glimmer)
      this.shownGlimmer = Math.min(
        s.glimmer,
        this.shownGlimmer + Math.max(1, Math.ceil((s.glimmer - this.shownGlimmer) / 10)),
      );
    else if (this.shownGlimmer > s.glimmer) this.shownGlimmer = s.glimmer;
    if (this.gainPopup > 0) this.gainPopup--;
    this.idleFrames++;
    if (this.lastHealth !== s.health) {
      if (this.lastHealth >= 0) this.healthFlash = 12;
      this.lastHealth = s.health;
    }
    if (this.healthFlash > 0) this.healthFlash--;
    if (s.boss) this.bossShown = Math.min(1, this.bossShown + 0.05);
    else this.bossShown = Math.max(0, this.bossShown - 0.05);
  }

  render(r: Renderer, s: HudState): void {
    const hc = s.highContrast;
    if (hc) r.rect(4, 4, 12 * s.maxHealth + 10, 26, '#000000', 0.7);
    // Health spools.
    for (let i = 0; i < s.maxHealth; i++) {
      const full = i < s.health;
      const key = full
        ? this.healthFlash > 0 && i === s.health - 1
          ? 'hud.spool.flash'
          : 'hud.spool.full'
        : 'hud.spool.empty';
      r.sprite(key, 8 + i * 12, 7);
    }
    // Resonance pips, grouped by heal cost.
    for (let i = 0; i < RESONANCE.MAX; i++) {
      const full = i < s.resonance;
      const x = 9 + i * 8 + Math.floor(i / RESONANCE.HEAL_COST) * 3;
      const pulse = full && s.resonance >= RESONANCE.HEAL_COST && Math.floor(s.frame / 20) % 2 === 0;
      r.sprite(full ? 'hud.pip.full' : 'hud.pip.empty', x, 22 - (pulse ? 1 : 0));
    }
    // Glimmer (fades out when idle for 3 s).
    const a = this.idleFrames < 180 ? 1 : Math.max(hc ? 1 : 0.35, 1 - (this.idleFrames - 180) / 40);
    const txt = String(this.shownGlimmer);
    if (hc) r.rect(VIEW_W - 26 - r.measure(txt), 5, r.measure(txt) + 22, 14, '#000000', 0.7);
    r.sprite('hud.glimmer', VIEW_W - 16, 7, { alpha: a });
    r.text(txt, VIEW_W - 20, 8, { color: '#ffe2a0', align: 'right', alpha: a });
    if (this.gainPopup > 0)
      r.text(`+${this.gainAmount}`, VIEW_W - 20, 19 - (60 - this.gainPopup) / 12, {
        color: '#fff0c0',
        align: 'right',
        alpha: Math.min(1, this.gainPopup / 20),
      });
    if (s.timer !== null)
      r.text(formatTime(s.timer), VIEW_W - 8, VIEW_H - 14, { color: '#c8c0b0', align: 'right' });
    // Boss bar.
    if (this.bossShown > 0 && s.boss) {
      const w = 220;
      const x = VIEW_W / 2 - w / 2;
      const y = VIEW_H - 22 + (1 - this.bossShown) * 20;
      r.text(s.boss.name, VIEW_W / 2, y - 11, { color: '#f0d8b0', align: 'center', alpha: this.bossShown });
      r.rect(x - 1, y - 1, w + 2, 6, '#000000', 0.85 * this.bossShown);
      r.rect(x, y, Math.max(0, (w * s.boss.hp) / s.boss.maxHp), 4, '#c84a3a', this.bossShown);
      r.rect(x, y, Math.max(0, (w * s.boss.hp) / s.boss.maxHp), 1, '#ff8a6a', this.bossShown);
    }
  }
}
