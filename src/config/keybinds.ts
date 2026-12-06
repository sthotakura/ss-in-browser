/** Abstract actions. Game code only ever reads these, never raw keys. */
export const ACTIONS = [
  'left',
  'right',
  'up',
  'down',
  'jump',
  'attack',
  'dash',
  'heal',
  'weave',
  'map',
  'pause',
  'confirm',
  'cancel',
] as const;

export type Action = (typeof ACTIONS)[number];

/** Actions the player may rebind in Settings (menu confirm/cancel stay fixed). */
export const REBINDABLE: readonly Action[] = [
  'left',
  'right',
  'up',
  'down',
  'jump',
  'attack',
  'dash',
  'heal',
  'weave',
  'map',
  'pause',
];

export type Keybinds = Record<Action, string[]>;

/** Default preset: arrows + Z/X/C/A/S. Values are KeyboardEvent.code strings. */
export const DEFAULT_KEYBINDS: Keybinds = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  jump: ['KeyZ', 'Space'],
  attack: ['KeyX'],
  dash: ['KeyC', 'ShiftLeft', 'ShiftRight'],
  heal: ['KeyA'],
  weave: ['KeyS'],
  map: ['Tab', 'KeyM'],
  pause: ['Escape', 'KeyP', 'Enter'],
  confirm: ['Enter', 'KeyZ', 'Space', 'NumpadEnter'],
  cancel: ['Escape', 'KeyX', 'Backspace'],
};

/** Alternate preset: WASD + Space/J/K/L/I (the two presets conflict on A/S, so only one is active). */
export const ALT_KEYBINDS: Keybinds = {
  left: ['KeyA'],
  right: ['KeyD'],
  up: ['KeyW'],
  down: ['KeyS'],
  jump: ['Space'],
  attack: ['KeyJ'],
  dash: ['KeyK', 'ShiftLeft', 'ShiftRight'],
  heal: ['KeyL'],
  weave: ['KeyI'],
  map: ['Tab', 'KeyM'],
  pause: ['Escape', 'KeyP', 'Enter'],
  confirm: ['Enter', 'Space', 'KeyJ', 'NumpadEnter'],
  cancel: ['Escape', 'Backspace', 'KeyK'],
};

export function cloneKeybinds(k: Keybinds): Keybinds {
  const out = {} as Keybinds;
  for (const a of ACTIONS) out[a] = [...(k[a] ?? [])];
  return out;
}

/** Standard-mapping gamepad buttons per action. */
export const GAMEPAD_BUTTONS: Record<Action, number[]> = {
  left: [14],
  right: [15],
  up: [12],
  down: [13],
  jump: [0],
  attack: [2],
  dash: [5, 1],
  heal: [3],
  weave: [4],
  map: [8],
  pause: [9],
  confirm: [0],
  cancel: [1],
};

export const GAMEPAD_DEADZONE = 0.35;

/** Short display names for key codes, for prompts. */
export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = {
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    Space: 'SPACE',
    ShiftLeft: 'SHIFT',
    ShiftRight: 'RSHIFT',
    Escape: 'ESC',
    Enter: 'ENTER',
    Tab: 'TAB',
    Backspace: 'BKSP',
    ControlLeft: 'CTRL',
    ControlRight: 'RCTRL',
    AltLeft: 'ALT',
    NumpadEnter: 'ENTER',
  };
  return map[code] ?? code.toUpperCase();
}

export const GAMEPAD_LABELS: Record<Action, string> = {
  left: 'D-PAD',
  right: 'D-PAD',
  up: 'UP',
  down: 'DOWN',
  jump: '(A)',
  attack: '(X)',
  dash: 'RB',
  heal: '(Y)',
  weave: 'LB',
  map: 'SELECT',
  pause: 'START',
  confirm: '(A)',
  cancel: '(B)',
};
