import type { EventBus } from './EventBus';

export type AbilityId = 'dash' | 'wallGrip' | 'threadLine' | 'doubleJump' | 'shear' | 'lantern';
export const ALL_ABILITIES: readonly AbilityId[] = [
  'dash',
  'wallGrip',
  'threadLine',
  'doubleJump',
  'shear',
  'lantern',
];

export type AttackDir = 'side' | 'up' | 'down';

/** All gameplay events. Audio, HUD, particles and save logic subscribe; gameplay only emits. */
export interface GameEvents {
  jump: { kind: 'ground' | 'wall' | 'double'; x: number; y: number };
  land: { vy: number; x: number; y: number };
  dash: { x: number; y: number; dir: number };
  attack: { dir: AttackDir; x: number; y: number; facing: number };
  attackHit: { x: number; y: number; kind: 'enemy' | 'wall' | 'spike' | 'blocked' | 'prop' };
  pogo: { x: number; y: number };
  playerDamaged: { amount: number; health: number; x: number; y: number };
  playerDied: { x: number; y: number };
  healStart: { x: number; y: number };
  healComplete: { health: number; x: number; y: number };
  healCancel: Record<string, never>;
  threadFire: { x: number; y: number; tx: number; ty: number };
  threadAttach: { x: number; y: number };
  shearCharged: { x: number; y: number };
  shearRelease: { x: number; y: number; dir: number };
  enemyHurt: { x: number; y: number };
  enemyKilled: { type: string; x: number; y: number };
  glimmerPicked: { amount: number; total: number };
  itemPicked: { kind: string; name: string };
  abilityAcquired: { id: AbilityId };
  roomEntered: { roomId: string; region: string };
  bossStarted: { id: string };
  bossPhase: { id: string; phase: number };
  bossDefeated: { id: string };
  saved: Record<string, never>;
  rested: { roomId: string };
  wallBroken: { x: number; y: number };
  leverHit: { x: number; y: number };
  gateOpen: { x: number; y: number };
  /** Any other named sound effect. */
  sound: { name: string };
  shake: { intensity: number; frames: number };
  flash: { frames: number; color: string };
  toast: { text: string; sub?: string };
  musicChange: { track: string };
}

export type Events = EventBus<GameEvents>;
