/** NPC lines and readable signs. Keys are referenced from room entity `dialogue` fields. */
export interface DialogueDef {
  speaker: string;
  lines: string[];
}

export const DIALOGUE: Record<string, DialogueDef> = {
  missing: { speaker: '', lines: ['(The words have faded.)'] },

  // ---- Hollow Loom ----
  sign_wake: {
    speaker: 'Carved sign',
    lines: ['LEFT / RIGHT to walk. JUMP to leap - hold it to leap higher.'],
  },
  sign_attack: {
    speaker: 'Carved sign',
    lines: ['ATTACK to strike with your spindle. Hold UP or DOWN to strike above or below.'],
  },
  sign_pogo: {
    speaker: 'Carved sign',
    lines: ['In the air, strike DOWN at spikes or foes to bounce from them.'],
  },
  sign_heal: {
    speaker: 'Carved sign',
    lines: [
      'Each strike that lands fills your Resonance.',
      'Stand still and hold HEAL to spend three pips and mend one spool.',
    ],
  },
  sign_rest: {
    speaker: 'Carved sign',
    lines: ['Press UP at a rest spindle to sit. You will heal, and the loom will remember you.'],
  },
  sign_drop: { speaker: 'Carved sign', lines: ['Hold DOWN and press JUMP to drop through a thin ledge.'] },
  sign_warden: {
    speaker: 'Warning, scratched deep',
    lines: ['THE WARDEN STILL WALKS HIS ROUNDS. TURN BACK.'],
  },
  sign_hub: {
    speaker: 'Mill directory',
    lines: [
      'WEST: the Gardens.   EAST: the Reservoir.',
      'BELOW: the Mines.   ABOVE: the Spire (sealed by order of the Guardians).',
    ],
  },
  merchant_intro: {
    speaker: 'Fennick',
    lines: [
      'Oh! A little light. I thought the whole mill had gone out.',
      "Name's Fennick. I trade notions - pins, needles, a spool or two.",
      'Bring me Glimmer and I will see what I can spare.',
    ],
  },
  lore_loom: {
    speaker: 'Old Teasel',
    lines: [
      'The great loom stopped when the Unraveler came. Every thread it touches comes loose.',
      'Four Guardians were set to keep the world stitched. One went mad. The rest are failing.',
      'Bring their seals back and the Spire door will open for you.',
    ],
  },
  lore_lantern: {
    speaker: 'Faded tablet',
    lines: ['A miner hid her lantern wick here, so her light would outlast her. Take it.'],
  },

  // ---- Mossbriar ----
  lore_moss: {
    speaker: 'Sister Bramble',
    lines: [
      'The gardens grew wild when the loom fell silent. Even the walls bloom now.',
      'Thornmother was our gardener. Now she only knows how to grow thorns.',
      'There is a shrine deep in the briars. It taught our climbers to cling to stone.',
    ],
  },
  sign_moss: {
    speaker: 'Garden marker',
    lines: ['Some walls here are only bark. Strike what looks cracked.'],
  },
  sign_grip: {
    speaker: 'Garden marker',
    lines: ['Climbers: hold toward the wall to slow your fall, then JUMP away from it.'],
  },

  // ---- Spindle Mines ----
  lore_mines: {
    speaker: "Foreman's log",
    lines: [
      'Shift 4,012. The crystal seams still glow, but the lamps are failing one by one.',
      'Gearjaw will not stop drilling. He no longer answers the whistle.',
      'Whoever reads this: the shafts below the shrine are the only way down.',
    ],
  },
  lore_miner: {
    speaker: 'Grit',
    lines: [
      "Careful, sprite. Rocks fall when you walk under 'em - you'll see 'em shake first.",
      'Anchors in the ceiling? Throw a thread and let it pull you across.',
    ],
  },

  // ---- Glasswater ----
  lore_glass: {
    speaker: 'Mere',
    lines: [
      'The reservoir used to sing. A choir of pipes, all in tune.',
      'Now only one voice is left, and it is drowning in its own song.',
      'If you hear the rings coming, look for the gap.',
    ],
  },
  sign_glass: {
    speaker: 'Brass plate',
    lines: ['Pump station 3. The tidehorns charge blindly - let them hit the wall.'],
  },

  // ---- Weftspire ----
  lore_spire: {
    speaker: 'The Last Weaver',
    lines: [
      'You came all this way, little light. Up there, the threads are coming apart.',
      'It is not a monster, you know. It is every knot that ever gave way.',
      'Climb. And do not let go.',
    ],
  },
  lore_archive: {
    speaker: 'Archive tablet',
    lines: [
      'Every thread in the world passes through the great loom once. That is how the world is kept.',
      'When a thread frays, a Guardian mends it. When a Guardian frays, who mends them?',
    ],
  },
  sign_spire: { speaker: 'Gold inscription', lines: ["ONLY THE GUARDIANS' SEALS MAY OPEN THIS DOOR."] },

  // ---- Gym ----
  gym_info: {
    speaker: 'Practice loom',
    lines: ['A quiet place to practise. Use ?room=gym_<name> to visit each practice room.'],
  },
};
