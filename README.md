# LOOMLIGHT

An original 2D action-platformer (metroidvania) that runs in the browser. You play Wren, a small
spindle-bearer, in a world of looms, gardens, mines, reservoirs and a spire, where every thread is
coming loose. Five Weaves (abilities) open the world up; five Guardians stand in the way.

All art is drawn procedurally at boot and all sound is synthesized with Web Audio. There are no
image or audio files.

- TypeScript (strict), Vite, Canvas 2D, Web Audio
- Vitest (unit + world validation), Playwright (end-to-end), ESLint + Prettier

## Running

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ on http://localhost:4173
```

The build uses relative asset paths (`base: './'`), so `dist/` works from any static host and from a
sub-path.

## Checks

```sh
npm run lint            # ESLint + Prettier check
npm test                # unit tests and world validation
npm run validate:world  # world validation only
npm run e2e             # Playwright smoke tests (builds and serves on port 4173)
npm run format          # Prettier --write
```

## Controls

Two keyboard presets (switch in Settings → Controls). They conflict on A/S, so only one is active at a
time. Every action can be rebound in Settings. Gamepads with the standard mapping work out of the box.

| Action                       | Arrows preset | WASD preset   | Gamepad  |
| ---------------------------- | ------------- | ------------- | -------- |
| Move / aim                   | Arrow keys    | W A S D       | D-pad    |
| Jump                         | Z, Space      | Space         | A        |
| Attack (hold Up/Down to aim) | X             | J             | X        |
| Dash (Skipstep)              | C, Shift      | K, Shift      | RB, B    |
| Heal (hold)                  | A             | L             | Y        |
| Weave (Thread Line)          | S             | I             | LB       |
| Map                          | Tab, M        | Tab, M        | Back     |
| Pause                        | Esc, P, Enter | Esc, P, Enter | Start    |
| Interact / rest / talk       | Up            | W             | D-pad up |

Other moves: drop through a thin ledge with Down + Jump; pogo by attacking down onto spikes or foes
in mid-air; Shear by holding Attack and releasing it; climb with Burr Grip by holding toward a wall
and jumping off it.

## The game

| Region                    | Rooms | Guardian          | Reward                    |
| ------------------------- | ----- | ----------------- | ------------------------- |
| Hollow Loom (hub)         | 8     | Bobbin Warden     | Skipstep (dash)           |
| Mossbriar (west)          | 8     | Thornmother       | Thread Line, first seal   |
| Spindle Mines (below)     | 8     | Foreman Gearjaw   | Shear, second seal        |
| Glasswater (east)         | 8     | Drowned Chorister | +1 max health, third seal |
| Weftspire (above, sealed) | 6     | The Unraveler     | the ending                |

Burr Grip (wall cling) and Updraft (double jump) come from shrines in Mossbriar and the Mines. A hidden
shrine in the Mines holds the Lantern Wick. There are 16 spool fragments (4 make a new health spool),
about 25 Glimmer caches, a merchant in the hub, and 9 fake walls.

Saves go to `localStorage` (`loomlight.save.0|1|2`, settings in `loomlight.settings`). Resting at a
spindle saves. Saves are versioned and migrated on load; a corrupt save is ignored, never fatal.

## Debug flags

Add these to the URL, e.g. `http://localhost:5173/?debug=1&room=moss_03&abilities=all`.

| Flag                                         | Effect                                                                                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `debug=1`                                    | Debug overlay (also toggled with F3 or the backtick key) and the `window.__game` test hooks                                         |
| `room=<id>`                                  | Start directly in a room (skips the title)                                                                                          |
| `x=<tile>&y=<tile>`                          | Start position in that room (feet tile)                                                                                             |
| `abilities=all` or `abilities=dash,wallGrip` | Grant abilities                                                                                                                     |
| `god=1`                                      | Take no damage                                                                                                                      |
| `boss=<id>`                                  | Start in a boss arena with the abilities expected at that point: `bobbinWarden`, `thornmother`, `gearjaw`, `chorister`, `unraveler` |
| `seed=<n>`                                   | Seed for the simulation RNG                                                                                                         |
| `play=1`                                     | Skip the title and start a fresh game in slot 1                                                                                     |

Practice rooms (not part of the world): `gym_move`, `gym_dash`, `gym_wall`, `gym_thread`,
`gym_double`, `gym_shear`, e.g. `?room=gym_thread&abilities=all`.

`window.__game` (only with `debug=1`) exposes `scene`, `scenes`, `room`, `player`, `save`, `rest()`
and `sim`.

## Project layout

```
src/
  config/      display size, all gameplay numbers (tuning.ts), key bindings
  core/        loop, input, renderer, camera, event bus, RNG, time (hitstop / slow-mo)
  physics/     tile map, bodies, collision
  entities/    player (state machine, attack, abilities), enemies, bosses, props
  combat/      hit resolution and damage
  world/       room loading, the world, the simulation (Sim), progression and reachability
  gfx/         procedural sprites, tiles, parallax, lighting, particles
  audio/       Web Audio engine, synthesized SFX recipes, music sequencer
  scenes/      boot, title, game, pause, map, inventory, settings, dialogue, shop, credits
  ui/          pixel font, HUD, menus, toasts
  content/     every player-visible string, dialogue, shop items, the world (rooms/*.json)
  save/        save data, migration, storage
tests/
  unit/        physics, input, player, damage, bosses, audio, save, RNG
  world/       room and world validation, including progression reachability
  e2e/         Playwright smoke tests
tools/
  room.py      print a room grid with coordinates
  worldgen.py  the script used to author the rooms (overwrites them; see its header)
```

Game logic (physics, player, enemies, bosses, the Sim) never touches the DOM, so it runs in Node
under Vitest. Rendering and audio live in separate modules.

## Adding a room

1. Create `src/content/world/rooms/<id>.json`:

   ```json
   {
     "id": "moss_09",
     "region": "mossbriar",
     "name": "Quiet Hollow",
     "music": "mossbriar",
     "dark": false,
     "background": "mossbriar",
     "notes": "What this room is for, in one line.",
     "tiles": ["##############################", "#............................#", "..."],
     "entities": [{ "id": "c0", "type": "crawler", "x": 8, "y": 14 }]
   }
   ```

   Rooms are multiples of one screen: 30 tiles wide and 17 tall (60×17, 30×34, and so on). Tile
   characters:

   | Char      | Tile                       | Char | Tile                                  |
   | --------- | -------------------------- | ---- | ------------------------------------- |
   | `.`       | empty                      | `~`  | water                                 |
   | `#`       | solid                      | `x`  | breakable wall (3 hits, 1 with Shear) |
   | `=`       | one-way ledge              | `X`  | thorns (Shear only)                   |
   | `^ v < >` | spikes (pointing that way) | `g`  | slick wall (cannot be gripped)        |
   | `D`       | dark tile (decoration)     |      |                                       |

   Entity `x`, `y` are tiles; most props sit on the tile above the floor. The types are listed in
   `src/entities/registry.ts`. Useful properties: `glimmerCache.amount`, `npc.dialogue/look/shop`,
   `sign.dialogue`, `lever.targetId` (a `gate` id in the same room), `gate.h/arena`,
   `breakableWall.w/h/secret/cover`, `abilityShrine.ability`, `bossArena.boss/w/h/bx/by`,
   `movingPlatform.path/w/speed`, `door.targetRoom/targetEntityId`, `lamp.style/radius`.

2. Place it in `src/content/world/world.json` with its world position in tiles (`wx`, `wy`). Rooms
   connect wherever their edges touch and both sides are open. Side doors are usually rows 12–14 of a
   screen. A hole between rooms stacked vertically should be a one-way ledge (`=`) on the upper room's
   bottom row, with a ladder of ledges every 2 rows below it in the lower room.

3. Run `npm run validate:world`. It reports problems with the room id, row and column. It checks
   edge alignment, overlaps, entity placement, spindles near bosses, and runs a reachability search
   with a simplified movement model (`src/world/reachability.ts`). The search proves every pickup is
   reachable and that no ability is needed before it can be obtained.

`python3 tools/room.py check src/content/world/rooms/<id>.json` prints a grid with coordinates.

## Tuning

Every gameplay number lives in `src/config/tuning.ts`: run speed, gravity, jump velocity, coyote
time and jump buffer, dash, wall jump, attack timing and reach, heal cost, enemy and boss settings,
and assist-mode multipliers. Change a value and the dev server reloads.

- The player tests (`tests/unit/player.test.ts`) pin the feel: jump height ≈ 50 px, a coyote jump
  works on frame 6 and fails on frame 7, dash distance 50–62 px, and so on. Update them when you
  re-tune on purpose.
- The reachability model (`MOVE` in `src/world/reachability.ts`) is calibrated to these numbers in
  tiles. If jumps get higher or longer, update `MOVE` so the world validator stays honest.

## Accessibility

Settings has: music and SFX volume, screen shake on/off, reduce flashing (no full-screen flashes),
assist mode (half damage taken, longer invulnerability after a hit), a high-contrast HUD, a speedrun
timer, and full key rebinding. All menus work with the keyboard alone or a gamepad alone.

## Credits

Design, code, procedural art and synthesized audio: made for this project. LOOMLIGHT is an original
work; it borrows no names, art, maps or music from any existing game.
