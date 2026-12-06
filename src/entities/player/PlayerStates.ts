import { ATTACK, PLAYER, RESONANCE } from '../../config/tuning';
import { approach, sign } from '../../core/math';
import { standingOnOneWay } from '../../physics/collide';
import type { Player } from './Player';
import type { AnchorPoint } from './PlayerAbilities';

export type PlayerStateName =
  | 'Idle'
  | 'Run'
  | 'JumpRise'
  | 'Fall'
  | 'WallSlide'
  | 'WallJump'
  | 'Dash'
  | 'Heal'
  | 'ThreadPull'
  | 'Shear'
  | 'Hurt'
  | 'Dead'
  | 'Cutscene'
  | 'Rest';

export interface PlayerState {
  enter?(p: Player, arg?: unknown): void;
  update(p: Player): void;
  exit?(p: Player, next: PlayerStateName): void;
}

function groundUpdate(p: Player): void {
  const b = p.body;
  const i = p.env.input;
  if (!b.onGround) {
    p.coyote = PLAYER.COYOTE_FRAMES;
    p.setState('Fall');
    STATES.Fall.update(p);
    return;
  }
  p.airDash = true;
  p.doubleJump = true;
  if (i.buffer('jump', PLAYER.JUMP_BUFFER_FRAMES)) {
    if (i.isDown('down') && standingOnOneWay(b, p.env.col.map)) {
      i.consume('jump');
      b.dropFrames = PLAYER.DROP_THROUGH_FRAMES;
      b.onGround = false;
      p.coyote = 0;
      p.jumpedThisFrame = true;
      p.setState('Fall');
      return;
    }
    p.doJump();
    return;
  }
  if (p.tryDash() || p.tryThread() || p.tryHeal()) return;
  p.updateFacing();
  p.horizontal();
  b.vy = 0;
  // Look up / down when standing still.
  const ix = p.inputX;
  if (ix === 0 && Math.abs(b.vx) < 1 && (i.isDown('up') || i.isDown('down')) && !p.attack.active) {
    p.lookFrames++;
    if (p.lookFrames >= PLAYER.LOOK_HOLD_FRAMES) p.lookDir = i.isDown('up') ? -1 : 1;
  } else {
    p.lookFrames = 0;
    p.lookDir = 0;
  }
  const moving = ix !== 0 || Math.abs(b.vx) > 1;
  if (moving && p.state === 'Idle') p.setState('Run');
  else if (!moving && p.state === 'Run') p.setState('Idle');
}

function clearLook(p: Player): void {
  p.lookFrames = 0;
  p.lookDir = 0;
}

export const STATES: Record<PlayerStateName, PlayerState> = {
  Idle: { update: groundUpdate },
  Run: { update: groundUpdate, enter: clearLook },

  JumpRise: {
    enter: clearLook,
    update(p) {
      const b = p.body;
      if (!p.jumpCut && !p.env.input.isDown('jump') && b.vy < 0) {
        b.vy *= PLAYER.JUMP_CUT_MULT;
        p.jumpCut = true;
      }
      if (p.airActions()) return;
      p.updateFacing();
      p.horizontal();
      p.gravity();
      if (b.vy >= 0) p.setState('Fall');
    },
  },

  Fall: {
    enter: clearLook,
    update(p) {
      const b = p.body;
      if (p.airActions()) return;
      p.updateFacing();
      p.horizontal();
      p.gravity();
      const ix = p.inputX;
      if (p.has('wallGrip') && b.vy > 0 && ((b.gripLeft && ix < 0) || (b.gripRight && ix > 0))) {
        p.setState('WallSlide');
      }
    },
  },

  WallSlide: {
    enter(p) {
      p.wallDir = p.body.gripLeft ? -1 : 1;
      p.wallStick = 0;
      p.refill();
      p.attack.cancel();
    },
    update(p) {
      const b = p.body;
      const i = p.env.input;
      if (b.onGround) return p.setState('Idle');
      if (!(p.wallDir < 0 ? b.gripLeft : b.gripRight)) return p.setState('Fall');
      p.refill();
      p.facing = p.wallDir < 0 ? 1 : -1;
      if (i.buffer('jump', PLAYER.JUMP_BUFFER_FRAMES)) return p.doWallJump();
      if (p.tryDash() || p.tryThread()) return;
      const ix = p.inputX;
      // A short grace period before letting go so a quick tap away doesn't drop you.
      if (ix !== p.wallDir) {
        p.wallStick++;
        if (p.wallStick > 6 || ix === -p.wallDir) {
          b.vx = -p.wallDir * 30;
          return p.setState('Fall');
        }
      } else p.wallStick = 0;
      b.vx = p.wallDir * 10;
      p.gravity();
      if (b.vy > PLAYER.WALL_SLIDE_MAX) b.vy = PLAYER.WALL_SLIDE_MAX;
    },
  },

  WallJump: {
    update(p) {
      const b = p.body;
      if (!p.jumpCut && !p.env.input.isDown('jump') && b.vy < 0) {
        b.vy *= PLAYER.JUMP_CUT_MULT;
        p.jumpCut = true;
      }
      if (p.wallJumpLock > 0) {
        const i = p.env.input;
        // Chain wall jumps in a shaft: allowed once we have moved off the original wall.
        if (i.buffer('jump', PLAYER.JUMP_BUFFER_FRAMES) && p.canWallJump() && p.stateFrames > 2)
          return p.doWallJump();
        if (p.tryDash() || p.tryThread()) return;
        p.gravity();
        return;
      }
      p.setState(b.vy < 0 ? 'JumpRise' : 'Fall');
      STATES[p.state].update(p);
    },
  },

  Dash: {
    enter(p) {
      const ix = p.inputX;
      p.dashDir = ix !== 0 ? (ix > 0 ? 1 : -1) : p.facing;
      // Dashing off a wall slide goes away from the wall.
      if (p.wallDir !== 0 && (p.body.gripLeft || p.body.gripRight) && !p.body.onGround) {
        p.dashDir = p.body.gripLeft ? 1 : -1;
      }
      p.facing = p.dashDir;
      p.dashFrames = PLAYER.DASH_FRAMES;
      p.dashCooldown = PLAYER.DASH_COOLDOWN_FRAMES;
      p.attack.cancel();
      p.body.vy = 0;
      p.body.vx = p.dashDir * PLAYER.DASH_SPEED;
      p.env.events.emit('dash', { x: p.body.cx, y: p.body.cy, dir: p.dashDir });
    },
    update(p) {
      const b = p.body;
      b.vx = p.dashDir * PLAYER.DASH_SPEED;
      b.vy = 0;
      p.dashFrames--;
      // Jump out of a grounded dash keeps the dash speed (it bleeds off in the air).
      if (b.onGround && p.env.input.buffer('jump', PLAYER.JUMP_BUFFER_FRAMES)) return p.doJump();
      const blocked = p.dashDir < 0 ? b.onWallLeft : b.onWallRight;
      if (p.dashFrames <= 0 || blocked) {
        b.vx = p.dashDir * PLAYER.RUN_SPEED * (p.inputX === p.dashDir ? 1 : 0.5);
        p.setState(b.onGround ? 'Idle' : 'Fall');
      }
    },
  },

  Heal: {
    enter(p) {
      p.resonance -= RESONANCE.HEAL_COST;
      p.healFrames = 0;
      p.attack.cancel();
      p.env.events.emit('healStart', { x: p.body.cx, y: p.body.cy });
    },
    update(p) {
      const b = p.body;
      const i = p.env.input;
      b.vx = approach(b.vx, 0, PLAYER.GROUND_DECEL / 60);
      b.vy = 0;
      const interrupted = !b.onGround || i.justPressed('jump') || i.justPressed('dash') || p.inputX !== 0;
      if (!i.isDown('heal') || interrupted) {
        // Released early: refund.
        p.resonance += RESONANCE.HEAL_COST;
        p.env.events.emit('healCancel', {});
        return p.setState(b.onGround ? 'Idle' : 'Fall');
      }
      p.healFrames++;
      if (p.healFrames >= RESONANCE.HEAL_FRAMES) {
        p.health = Math.min(p.maxHealth, p.health + RESONANCE.HEAL_AMOUNT);
        p.env.events.emit('healComplete', { health: p.health, x: b.cx, y: b.cy });
        if (p.resonance >= RESONANCE.HEAL_COST && p.health < p.maxHealth) {
          p.resonance -= RESONANCE.HEAL_COST;
          p.healFrames = 0;
          p.env.events.emit('healStart', { x: b.cx, y: b.cy });
        } else {
          p.setState('Idle');
        }
      }
    },
  },

  ThreadPull: {
    enter(p, arg) {
      p.threadTarget = arg as AnchorPoint;
      p.threadFrames = 0;
      p.attack.cancel();
      p.refill();
      p.env.events.emit('threadAttach', { x: p.threadTarget.x, y: p.threadTarget.y });
    },
    update(p) {
      const b = p.body;
      const t = p.threadTarget;
      if (!t) return p.setState('Fall');
      p.threadFrames++;
      const dx = t.x - b.cx;
      const dy = t.y - b.cy;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      if (p.env.input.buffer('jump', PLAYER.JUMP_BUFFER_FRAMES)) {
        p.env.input.consume('jump');
        b.vx = nx * PLAYER.THREAD_PULL_SPEED * 0.6;
        b.vy = -p.jumpVelocity(PLAYER.JUMP_VELOCITY) * 0.9;
        p.jumpCut = false;
        p.jumpedThisFrame = true;
        p.threadTarget = null;
        p.env.events.emit('jump', { kind: 'ground', x: b.cx, y: b.bottom });
        return p.setState('JumpRise');
      }
      const step = PLAYER.THREAD_PULL_SPEED / 60;
      const blocked =
        (nx < -0.3 && b.onWallLeft) || (nx > 0.3 && b.onWallRight) || (ny < -0.3 && b.onCeiling);
      if (d <= step + 2 || p.threadFrames > PLAYER.THREAD_MAX_FRAMES || (blocked && p.threadFrames > 2)) {
        // Release with momentum, plus a small hop so ledges beside the anchor are reachable.
        b.vx = nx * PLAYER.THREAD_PULL_SPEED * 0.6;
        b.vy = Math.min(ny * PLAYER.THREAD_PULL_SPEED * 0.5, -PLAYER.THREAD_RELEASE_UP);
        if (d <= step + 2) {
          b.x += dx;
          b.y += dy;
        }
        p.threadTarget = null;
        p.jumpCut = true;
        if (nx !== 0) p.facing = nx > 0 ? 1 : -1;
        return p.setState('JumpRise');
      }
      b.vx = nx * PLAYER.THREAD_PULL_SPEED;
      b.vy = ny * PLAYER.THREAD_PULL_SPEED;
      if (Math.abs(nx) > 0.2) p.facing = nx > 0 ? 1 : -1;
    },
    exit(p) {
      p.threadTarget = null;
    },
  },

  Shear: {
    enter(p) {
      p.shearFrames = ATTACK.SHEAR_LUNGE_FRAMES;
      p.shearSwing++;
      p.shearHits.clear();
      p.attack.cancel();
      p.env.events.emit('shearRelease', { x: p.body.cx, y: p.body.cy, dir: p.facing });
    },
    update(p) {
      const b = p.body;
      b.vx = p.facing * ATTACK.SHEAR_LUNGE_SPEED;
      b.vy = 0;
      p.shearFrames--;
      if (p.shearFrames <= 0) {
        b.vx = p.facing * PLAYER.RUN_SPEED * 0.5;
        p.setState(b.onGround ? 'Idle' : 'Fall');
      }
    },
  },

  Hurt: {
    enter(p, arg) {
      const b = p.body;
      const fromX = typeof arg === 'number' ? arg : b.cx - p.facing;
      const away = sign(b.cx - fromX) || -p.facing;
      b.vx = away * PLAYER.KNOCKBACK_VX;
      b.vy = PLAYER.KNOCKBACK_VY;
      p.hurtFrames = PLAYER.HURT_STUN_FRAMES;
      p.attack.cancel();
      p.threadTarget = null;
    },
    update(p) {
      const b = p.body;
      p.gravity();
      b.vx = approach(b.vx, 0, PLAYER.AIR_DECEL / 60);
      p.hurtFrames--;
      if (p.hurtFrames <= 0) p.setState(b.onGround ? 'Idle' : 'Fall');
    },
  },

  Dead: {
    enter(p) {
      p.attack.cancel();
      p.body.vy = Math.min(p.body.vy, -120);
    },
    update(p) {
      const b = p.body;
      p.gravity();
      b.vx = approach(b.vx, 0, PLAYER.GROUND_DECEL / 60);
    },
  },

  Cutscene: {
    enter(p) {
      p.attack.cancel();
      p.cutsceneVx = 0;
    },
    update(p) {
      const b = p.body;
      b.vx = p.cutsceneVx;
      if (p.cutsceneVx !== 0) p.facing = p.cutsceneVx > 0 ? 1 : -1;
      if (b.onGround) b.vy = 0;
      else p.gravity();
    },
  },

  Rest: {
    enter(p) {
      p.body.vx = 0;
      p.attack.cancel();
    },
    update(p) {
      const i = p.env.input;
      p.body.vx = 0;
      if (!p.body.onGround) p.gravity();
      if (
        p.stateFrames > 20 &&
        (p.inputX !== 0 || i.justPressed('jump') || i.justPressed('down') || i.justPressed('attack'))
      ) {
        i.consume('jump');
        i.consume('attack');
        p.setState('Idle');
      }
    },
  },
};
