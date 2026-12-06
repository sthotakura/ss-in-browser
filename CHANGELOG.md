# Changelog

All notable changes, one entry per milestone of PLAN.md.

## 0.1.0 — M11 Release

- README: controls, debug flags, project layout, how to add a room, how to tune.
- `npm run build` produces a relative-path `dist/` (about 270 KB, 78 KB gzipped) that runs from any
  static host or sub-path.
- Playwright smoke tests (`tests/e2e/smoke.spec.ts`): loads without console errors, title → new
  game, dash distance in `gym_dash`, rest → reload → continue in the same room.
- No GitHub Actions workflow: the project is not in a repository yet.

## M10 — Polish and accessibility

- Squash on hard landings and stretch in fast jumps and falls; run dust; region ambience (motes,
  drips, spores, embers).
- Fake-wall pockets are covered (drawn as wall, lights inside hidden) until the wall breaks.
- Visual-only effects use their own RNG, so the simulation stays deterministic for a given seed.
- Accessibility options: screen shake toggle, reduce flashing, assist mode (half damage, longer
  invulnerability), high-contrast HUD, speedrun timer.

## M9 — Audio

- About 60 synthesized sound effects (oscillator and filtered-noise recipes) wired through the event
  bus, with per-sound instance limiting and a master compressor.
- Procedural music sequencer: a track per region plus title, boss and ending (pads, bass, arpeggio,
  seeded melody, optional drums), scheduled on the audio clock and crossfaded on change.
- No audio context until the first key or click; music and SFX volume apply immediately.
- Test: every sound the code asks for has a recipe; melodies are deterministic.

## M8 — Full UI

- Map (visited rooms, zoom and pan; the map pin shows everything), inventory (Weaves with their
  controls, items, fragments, seals, completion %), settings with rebinding and two presets,
  dialogue with typewriter text, shop, toasts with device-specific prompts, ending and credits with
  stats, optional speedrun timer. Every menu is driven by the action layer, so it works with the keyboard alone or a gamepad alone (gamepad navigation has not been tested on real hardware yet).

## M7 — Bosses

- Shared `Boss` base: intro, phases by health, weighted attack choice that never repeats the last
  attack, telegraphs of at least 20 frames (shorter in later phases but never below), boss bar,
  death sequence (0.5× slow motion for 1 s, flash, particles), rewards, arena gates.
- Bobbin Warden (30 HP): lance thrust over half the arena (stunned if it reaches a wall), leap with
  floor shockwaves (two pairs in phase 2), bobbin arcs. Grants Skipstep.
- Thornmother (45 HP): seed volleys on marked spots, a vine sweeping the floor, a crawling thorn
  wall, seed fans, and burrowing to the far side. Grants Thread Line and the first seal.
- Foreman Gearjaw (55 HP): drill charges (in pairs in phase 2), ceiling debris, furnace breath,
  rolling gears. Grants Shear and the second seal.
- Drowned Chorister (65 HP): rings of sound with a gap, water pillars, summoned Mothwisps, dives
  and notes; in phase 2 she blinks between three perches and combines rings with pillars. Grants +1
  max health and the third seal.
- The Unraveler (90 HP, 3 phases): thread lashes, knot spirals, high swoops (and low ones from
  phase 2, shown by where it glows), rings. Defeat starts the ending.
- Simplified from the plan: the Unraveler fights in one arena instead of a vertical climb phase,
  and Thornmother's arena is a single screen with climbable walls.
- `?boss=<id>` starts in the arena with the abilities expected at that point.
- Tests: weighted choice, telegraph minimums in every phase, and a scripted fight per boss (spawns,
  uses several attacks, changes phase, dies, gives its reward).

## M6 — Content

- 38 rooms: Hollow Loom 8, Mossbriar 8, Spindle Mines 8, Glasswater 8, Weftspire 6, each with a
  notes line. 16 spool fragments, 24 Glimmer caches, 10 rest spindles (2 per region, one beside every
  boss), 9 fake walls (at least 2 per region outside the Spire), a lever shortcut from the Mines to
  the Spool Store, ladder loops back to each region's entrance.
- NPCs: Fennick the merchant and Old Teasel in the hub, Sister Bramble, Grit, Mere and the Last
  Weaver, plus signs and lore tablets.
- Gym rooms: `gym_dash`, `gym_wall`, `gym_thread`, `gym_double`, `gym_shear`.
- World validator (`tests/world`): file and id checks, readable errors (room, row, column), entity
  placement, overlaps, edge alignment, spindles per region and near bosses.
- Progression reachability (`src/world/reachability.ts`): a breadth-first search over a simplified
  movement model (jump, dash, wall grip, double jump, thread anchors, thorns, levers, seals) runs to a
  fixed point. It proves the intended order (Warden → Burr Grip → Thornmother → Updraft → Gearjaw →
  Chorister → Unraveler), that every pickup, shrine, NPC and room is reachable, and that with no
  abilities you cannot leave the Hollow Loom.
- `tools/worldgen.py`: the script used to author the rooms.

## M5 — Abilities and gating

- Skipstep (dash), Burr Grip (wall cling and jump), Thread Line (anchors), Updraft (double jump),
  Shear (charged slash that cuts thorns and breaks walls in one hit), Lantern Wick (more light in the
  dark). Ability shrines with a short cutscene and an explanation.

## M4 — Core loop systems

- Healing with Resonance, rest spindles (heal, set respawn, save), death drops a Lost Skein holding
  your Glimmer, hazard respawn after spikes, versioned saves in three slots with migration, title
  screen with slot select, pause on blur.

## M3 — World, rooms, transitions

- Room JSON format and loader with validation, world placement, seamless transitions by world
  position (a short fade), neighbour tiles beyond the room edge, persistent per-room state.

## M2 — Combat foundation

- Spindle Strike in three directions, pogo, hitstop, knockback, i-frames; Lintcrawler and Burrhop,
  then the rest of the roster (Mothwisp, Seedspitter, Bobbin Guard, Shaleworm, Tidehorn) with
  variants.

## M1 — Loop, input, movement

- Fixed 60 Hz simulation, 480×270 buffer with integer scaling, keyboard and gamepad input with
  buffering, kinematic tile collision with one-way ledges and drop-through, Wren's state machine with
  coyote time, jump buffer, variable jump height and apex hang.

## M0 — Scaffold

- Vite + TypeScript (strict), ESLint, Prettier, Vitest, Playwright.
