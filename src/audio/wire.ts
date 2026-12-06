import type { Events } from '../core/events';
import type { AudioEngine } from './AudioEngine';

/** Map gameplay events to sound effects and music. */
export function wireAudio(ev: Events, a: AudioEngine): (() => void)[] {
  return [
    ev.on('jump', (e) =>
      a.play(e.kind === 'wall' ? 'wallJump' : e.kind === 'double' ? 'doubleJump' : 'jump'),
    ),
    ev.on('land', (e) => {
      if (e.vy > 150) a.play('land', { vol: Math.min(1, e.vy / 500) });
    }),
    ev.on('dash', () => a.play('dash')),
    ev.on('attack', () => a.play('attackSwing')),
    ev.on('attackHit', (e) => {
      if (e.kind === 'enemy') a.play('attackHit');
      else if (e.kind === 'blocked') a.play('clink');
      else if (e.kind === 'wall') a.play('wallTap');
    }),
    ev.on('pogo', () => a.play('pogo')),
    ev.on('playerDamaged', () => a.play('hurt')),
    ev.on('playerDied', () => a.play('death')),
    ev.on('healStart', () => a.play('healCharge')),
    ev.on('healComplete', () => a.play('heal')),
    ev.on('threadFire', () => a.play('threadFire')),
    ev.on('threadAttach', () => a.play('threadAttach')),
    ev.on('shearCharged', () => a.play('shearCharged')),
    ev.on('shearRelease', () => a.play('shear')),
    ev.on('enemyKilled', () => a.play('enemyDie')),
    ev.on('glimmerPicked', () => a.play('glimmer')),
    ev.on('itemPicked', (e) => a.play(e.kind === 'spoolFragment' ? 'spoolFragment' : 'glimmer')),
    ev.on('abilityAcquired', () => a.play('abilityGet')),
    ev.on('wallBroken', () => a.play('breakWall')),
    ev.on('leverHit', () => a.play('leverHit')),
    ev.on('gateOpen', () => a.play('gateOpen')),
    ev.on('rested', () => a.play('save')),
    ev.on('bossStarted', () => a.play('bossRoar')),
    ev.on('bossDefeated', () => a.play('bossDie')),
    ev.on('sound', (e) => a.play(e.name)),
    ev.on('musicChange', (e) => a.playMusic(e.track)),
  ];
}
