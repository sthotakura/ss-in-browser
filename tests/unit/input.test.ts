import { describe, expect, it } from 'vitest';
import type { Action } from '../../src/config/keybinds';
import { InputState } from '../../src/core/Input';

const S = (...a: Action[]): Set<Action> => new Set(a);

describe('InputState', () => {
  it('justPressed is true for exactly one update per press', () => {
    const i = new InputState();
    i.update(S('jump'));
    expect(i.justPressed('jump')).toBe(true);
    i.update(S('jump'));
    expect(i.justPressed('jump')).toBe(false);
    expect(i.isDown('jump')).toBe(true);
    expect(i.heldFrames('jump')).toBe(2);
    i.update(S());
    expect(i.justReleased('jump')).toBe(true);
    expect(i.isDown('jump')).toBe(false);
  });

  it('buffers a press for N frames until consumed', () => {
    const i = new InputState();
    i.update(S('jump'));
    for (let f = 0; f < 6; f++) i.update(S());
    expect(i.buffer('jump', 7)).toBe(true);
    i.update(S());
    expect(i.buffer('jump', 7)).toBe(false);
  });

  it('consume clears the buffer', () => {
    const i = new InputState();
    i.update(S('attack'));
    expect(i.buffer('attack', 6)).toBe(true);
    i.consume('attack');
    expect(i.buffer('attack', 6)).toBe(false);
  });

  it('holding does not re-buffer', () => {
    const i = new InputState();
    i.update(S('jump'));
    i.consume('jump');
    i.update(S('jump'));
    i.update(S('jump'));
    expect(i.buffer('jump', 7)).toBe(false);
  });

  it('disabled input reads as released', () => {
    const i = new InputState();
    i.enabled = false;
    i.update(S('jump'));
    expect(i.isDown('jump')).toBe(false);
  });
});
