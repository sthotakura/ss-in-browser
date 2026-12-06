import type { ActionInput } from '../core/Input';
import type { Renderer } from '../core/Renderer';

export interface MenuItem {
  label: string | (() => string);
  /** Called on confirm. */
  onSelect?: () => void;
  /** Left/right adjust (sliders, toggles). */
  onAdjust?: (dir: -1 | 1) => void;
  disabled?: boolean | (() => boolean);
  /** Right-aligned value text. */
  value?: () => string;
}

export interface MenuStyle {
  color: string;
  selected: string;
  disabled: string;
  lineH: number;
  width: number;
}

const DEFAULT_STYLE: MenuStyle = {
  color: '#c8b89a',
  selected: '#ffe2a8',
  disabled: '#5a5048',
  lineH: 14,
  width: 200,
};

/** Generic vertical menu: up/down to move, confirm to select, left/right to adjust. */
export class Menu {
  index = 0;
  style: MenuStyle;
  private blink = 0;
  constructor(
    public items: MenuItem[],
    style: Partial<MenuStyle> = {},
    private readonly sound: (name: string) => void = () => {},
  ) {
    this.style = { ...DEFAULT_STYLE, ...style };
    this.skipDisabled(1);
  }

  private isDisabled(i: number): boolean {
    const it = this.items[i];
    if (!it) return true;
    return typeof it.disabled === 'function' ? it.disabled() : !!it.disabled;
  }

  private skipDisabled(dir: 1 | -1): void {
    for (let n = 0; n < this.items.length && this.isDisabled(this.index); n++) {
      this.index = (this.index + dir + this.items.length) % this.items.length;
    }
  }

  /** Returns 'back' if cancel was pressed. */
  update(input: ActionInput): 'back' | null {
    this.blink++;
    const n = this.items.length;
    if (input.repeat('down')) {
      this.index = (this.index + 1) % n;
      this.skipDisabled(1);
      this.sound('menuMove');
    } else if (input.repeat('up')) {
      this.index = (this.index - 1 + n) % n;
      this.skipDisabled(-1);
      this.sound('menuMove');
    }
    const it = this.items[this.index];
    if (it && !this.isDisabled(this.index)) {
      if (it.onAdjust && input.repeat('left')) {
        it.onAdjust(-1);
        this.sound('menuMove');
      } else if (it.onAdjust && input.repeat('right')) {
        it.onAdjust(1);
        this.sound('menuMove');
      }
      if (input.justPressed('confirm') || input.justPressed('jump')) {
        if (it.onSelect) {
          this.sound('menuConfirm');
          it.onSelect();
          return null;
        } else if (it.onAdjust) {
          it.onAdjust(1);
          this.sound('menuMove');
        }
      }
    }
    if (input.justPressed('cancel')) {
      this.sound('menuBack');
      return 'back';
    }
    return null;
  }

  render(r: Renderer, x: number, y: number, align: 'left' | 'center' = 'center'): void {
    const s = this.style;
    this.items.forEach((it, i) => {
      const label = typeof it.label === 'function' ? it.label() : it.label;
      const sel = i === this.index;
      const dis = this.isDisabled(i);
      const color = dis ? s.disabled : sel ? s.selected : s.color;
      const yy = y + i * s.lineH;
      if (it.value) {
        const lx = align === 'center' ? x - s.width / 2 : x;
        r.text(label, lx + 10, yy, { color });
        r.text(it.value(), lx + s.width, yy, { color, align: 'right' });
        if (sel) r.text('>', lx, yy, { color: s.selected });
      } else {
        r.text(label, x + (align === 'left' ? 10 : 0), yy, { color, align });
        if (sel) {
          const w = r.measure(label);
          const lx = align === 'center' ? x - w / 2 - 10 : x;
          const bob = Math.floor(this.blink / 15) % 2;
          r.text('>', lx - bob, yy, { color: s.selected });
          if (align === 'center') r.text('<', x + w / 2 + 6 + bob, yy, { color: s.selected });
        }
      }
    });
  }
}
