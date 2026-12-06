import type { AbilityId } from '../core/events';

/** Every player-visible string. Rename the game, characters or places here. */
export const STR = {
  title: 'LOOMLIGHT',
  subtitle: 'a thread through the dark',
  pressAnyKey: 'Press any key',
  version: 'v1.0',
  menu: {
    continue: 'Continue',
    newGame: 'New Game',
    settings: 'Settings',
    credits: 'Credits',
    resume: 'Resume',
    map: 'Map',
    inventory: 'Inventory',
    quitToTitle: 'Quit to Title',
    back: 'Back',
    yes: 'Yes',
    no: 'No',
    erase: 'Erase',
    empty: '- empty -',
    selectSlot: 'Choose a thread',
    eraseConfirm: 'Erase this save? This cannot be undone.',
    overwriteConfirm: 'Start over in this slot? The old save will be lost.',
    slot: (n: number) => `Slot ${n + 1}`,
  },
  settings: {
    title: 'Settings',
    music: 'Music volume',
    sfx: 'Sound volume',
    shake: 'Screen shake',
    flashing: 'Reduce flashing',
    assist: 'Assist mode',
    contrast: 'High-contrast HUD',
    timer: 'Speedrun timer',
    controls: 'Controls',
    preset: 'Control preset',
    presetDefault: 'Arrows + Z X C',
    presetAlt: 'WASD + J K L',
    resetDefaults: 'Reset to defaults',
    on: 'On',
    off: 'Off',
    pressKey: 'Press a key... (Esc to cancel)',
    movedFrom: (key: string, action: string) => `${key} was moved from ${action}`,
    gamepadNote: 'Gamepad buttons use the standard layout.',
  },
  actions: {
    left: 'Move left',
    right: 'Move right',
    up: 'Up / interact',
    down: 'Down',
    jump: 'Jump',
    attack: 'Attack',
    dash: 'Dash',
    heal: 'Heal',
    weave: 'Thread Line',
    map: 'Map',
    pause: 'Pause',
    confirm: 'Confirm',
    cancel: 'Cancel',
  } as Record<string, string>,
  hud: {
    glimmer: 'Glimmer',
  },
  prompts: {
    rest: 'Rest',
    talk: 'Listen',
    read: 'Read',
    enter: 'Enter',
    shop: 'Trade',
    touch: 'Touch',
  },
  regions: {
    hollowLoom: 'The Hollow Loom',
    mossbriar: 'Mossbriar Gardens',
    spindleMines: 'Spindle Mines',
    glasswater: 'Glasswater Reservoir',
    weftspire: 'The Weftspire',
    gym: 'Practice Loom',
  },
  abilities: {
    dash: { name: 'Skipstep', desc: 'A quick burst through the air. One per jump.', action: 'dash' },
    wallGrip: { name: 'Burr Grip', desc: 'Cling to walls and leap from them.', action: 'jump' },
    threadLine: {
      name: 'Thread Line',
      desc: 'Cast a thread to a glowing anchor and be pulled to it.',
      action: 'weave',
    },
    doubleJump: { name: 'Updraft', desc: 'Jump again in mid-air.', action: 'jump' },
    shear: {
      name: 'Shear',
      desc: 'Hold attack, then release: a lunge that cuts thorn-veil.',
      action: 'attack',
    },
    lantern: { name: 'Lantern Wick', desc: 'Your light reaches further in the dark.', action: '' },
  } as Record<AbilityId, { name: string; desc: string; action: string }>,
  abilityHint: {
    dash: 'Press DASH to Skipstep',
    wallGrip: 'Hold toward a wall to cling. JUMP to leap off.',
    threadLine: 'Press WEAVE near a glowing anchor',
    doubleJump: 'Press JUMP again in mid-air',
    shear: 'Hold ATTACK, then release',
    lantern: 'The mines will seem less dark',
  } as Record<AbilityId, string>,
  abilityAcquired: (name: string) => `${name} learned`,
  maxHealthUp: 'A full spool! Max health +1',
  chorister: {
    rewardTitle: 'The Last Note',
    rewardText: "The Chorister's song settles into you. Max health +1. The third seal glows.",
  },
  fragmentProgress: (n: number) => `Spool Fragment ${n}/4`,
  glimmerCache: 'Glimmer',
  lostSkein: 'Lost Skein recovered',
  saved: 'Thread tied. Progress saved.',
  inventory: {
    title: 'Inventory',
    abilities: 'Weaves',
    items: 'Items',
    fragments: 'Spool Fragments',
    bosses: 'Guardians mended',
    completion: 'Completion',
    none: 'nothing yet',
    seals: 'Guardian seals',
    playTime: 'Play time',
  },
  map: {
    title: 'Map',
    legend: 'Rest spindle    Guardian    You',
    hint: 'Move: pan   Jump: zoom   Back: close',
    notVisited: 'Unexplored',
  },
  shop: {
    title: "Fennick's Notions",
    owned: 'owned',
    soldOut: 'sold out',
    cantAfford: 'Not enough Glimmer',
    bought: (name: string) => `Bought ${name}`,
    leave: 'Leave',
  },
  boss: {
    bobbinWarden: 'The Bobbin Warden',
    thornmother: 'Thornmother',
    gearjaw: 'Foreman Gearjaw',
    chorister: 'The Drowned Chorister',
    unraveler: 'The Unraveler',
  } as Record<string, string>,
  sealGate: (n: number) => `The great door is sealed. Guardian seals: ${n}/3`,
  sealGateOpen: 'The three seals glow. The door unwinds.',
  ending: [
    'The last loose thread is caught.',
    'Wren pulls it through the eye of the great loom,',
    'and the loom begins, slowly, to turn.',
    'Light runs down every thread, into every hollow.',
    'The world is woven back together.',
  ],
  credits: {
    title: 'Credits',
    lines: [
      'LOOMLIGHT',
      '',
      'Design, code, art and music',
      'generated in code - no external assets',
      '',
      'Built with TypeScript, Canvas 2D and Web Audio',
      '',
      'Thank you for playing.',
    ],
    stats: (pct: number, time: string) => `Completion ${pct}%   Time ${time}`,
  },
  gameOver: 'Unravelled',
  paused: 'Paused',
  loading: 'Spinning threads...',
};

export function abilityName(a: AbilityId): string {
  return STR.abilities[a]?.name ?? a;
}

export function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}
