import { GAMEPAD_LABELS, keyLabel, type Action } from '../config/keybinds';
import type { Game } from '../core/Game';

/** Label for an action on the current input device ("C", "RB", ...). */
export function actionLabel(game: Game, a: Action): string {
  if (game.input.lastDevice === 'gamepad') return GAMEPAD_LABELS[a];
  const code = game.settings.keybinds[a]?.[0];
  return code ? keyLabel(code) : '?';
}

/** Replace ACTION words (JUMP, DASH, ...) in a hint with the current device's button names. */
export function withPrompts(game: Game, text: string): string {
  return text.replace(/\b(JUMP|ATTACK|DASH|HEAL|WEAVE|UP|DOWN|LEFT|RIGHT|MAP|PAUSE)\b/g, (m) =>
    actionLabel(game, m.toLowerCase() as Action),
  );
}
