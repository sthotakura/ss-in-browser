# LOOMLIGHT — Implementation Plan for a Browser Action-Platformer (Metroidvania)

> **Audience:** an autonomous coding agent that will build this game from an empty folder.
> **How to use this document:** Read it fully once. Then execute the milestones in §12 in order. Each milestone has tasks and acceptance criteria. Do not start a milestone until the previous milestone's acceptance criteria pass. When this document gives a number (speed, size, timing), use it as the starting value. Put every tuning number in `src/config/tuning.ts` so it can be changed later.

---

## 0. Scope and naming

- The request was for a game "called Silk Song". *Hollow Knight: Silksong* is an existing commercial game by Team Cherry, so this plan describes an **original** game in the same genre: a 2D hand-drawn-style action-platformer metroidvania with a thread/silk theme. Its name, characters, world, art, music and levels are all new.
- **Working title:** `Loomlight`. All names in this plan (title, characters, places, items) are placeholders the owner may rename. Keep every player-visible string in `src/content/strings.ts` so renaming is one edit.
- **Hard rule for the implementing agent:** do not copy or imitate names, characters, maps, sprites, music, sound effects or UI layouts from Hollow Knight, Silksong or any other existing game. Do not download third-party art or audio. All art is procedural or drawn in code (§8), and all audio is synthesized (§9).

---

## 1. Game summary

**Premise.** Wren is a small weaver-spirit made of lantern light and thread. She wakes in the **Hollow Loom**, a silent mill city whose great loom has stopped. Every region's light is fading because the **Unraveler** is pulling the world's threads apart. Wren travels through five regions, learns new movement "Weaves", defeats four guardians, and re-threads the loom.

**Genre:** 2D side-view action-platformer with an interconnected, non-linear world gated by movement abilities.

**Design pillars:**
1. **Tight, responsive movement.** Coyote time, jump buffering, variable jump height, instant turns. Movement must feel good before any content is built.
2. **Readable, fair combat.** Every enemy attack has a visible wind-up (telegraph). Hits have hitstop, knockback and a flash.
3. **Exploration is rewarded.** Secret walls, optional rooms, health upgrades, currency caches.
4. **Ability-gated world.** Each new ability opens paths in regions you already visited.

**Target length:** 1.5–3 hours for a first playthrough. About 40 rooms, 5 regions, 4 bosses, 7 basic enemy types plus variants.

**Platform:** desktop browsers (latest Chrome, Firefox, Safari, Edge). Keyboard and gamepad. Touch is not required (stretch goal in §14).

---

## 2. Technology stack (decided)

| Concern | Choice | Reason |
|---|---|---|
| Language | **TypeScript** (strict mode) | Type safety for a large codebase written by an agent. |
| Build/dev server | **Vite** (latest stable) | Fast hot reload, static build output. |
| Rendering | **HTML5 Canvas 2D**, no game engine | Full control over platformer physics. No engine API version mismatches. Zero runtime dependencies. |
| Audio | **Web Audio API**, synthesized | No asset files, no licensing questions. |
| Unit tests | **Vitest** | Same config as Vite. |
| End-to-end smoke tests | **Playwright** (Chromium only is fine) | Catches "blank screen" and console errors. |
| Lint/format | ESLint (typescript-eslint) + Prettier | Consistency. |
| Level data | Hand-written **JSON** files (ASCII tile grids) | An agent can write and edit them without a GUI editor. |
| Persistence | `localStorage` | Save slots. |
| Deployment | Static files from `vite build` (`dist/`) | Works on GitHub Pages, Netlify, any static host. |

**Runtime dependencies: none.** Dev dependencies only: `typescript`, `vite`, `vitest`, `@playwright/test`, `eslint`, `typescript-eslint`, `prettier`, `jsdom` (for some Vitest tests if needed).

`tsconfig.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`, `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "bundler"`.

npm scripts:
```json
{
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "test:watch": "vitest",
  "e2e": "playwright test",
  "lint": "eslint . && prettier --check .",
  "validate:world": "vitest run tests/world"
}
```

Set `base: './'` in `vite.config.ts` so the build works from any sub-path.

---

## 3. Directory layout

```
/
├─ index.html                  # single <canvas id="game">, loads src/main.ts
├─ PLAN.md                     # this file
├─ README.md                   # how to run, controls, debug flags
├─ package.json / tsconfig.json / vite.config.ts / vitest.config.ts / playwright.config.ts
├─ public/                     # favicon only
├─ src/
│  ├─ main.ts                  # boot: create Game, start loop
│  ├─ config/
│  │  ├─ tuning.ts             # ALL gameplay numbers (physics, combat, timings)
│  │  ├─ display.ts            # internal resolution, tile size, scaling
│  │  └─ keybinds.ts           # default bindings
│  ├─ core/
│  │  ├─ Game.ts               # owns scene stack, loop, services
│  │  ├─ Loop.ts               # fixed-timestep loop
│  │  ├─ Input.ts              # keyboard + gamepad → abstract actions, buffering
│  │  ├─ Renderer.ts           # low-res canvas, integer upscale, draw helpers
│  │  ├─ Camera.ts
│  │  ├─ Rng.ts                # seeded RNG (mulberry32)
│  │  ├─ EventBus.ts           # typed pub/sub
│  │  ├─ Time.ts               # hitstop, slow-mo, timers
│  │  └─ math.ts               # vec2, clamp, approach, lerp, AABB helpers
│  ├─ physics/
│  │  ├─ TileMap.ts            # grid, tile queries, tile types
│  │  ├─ collide.ts            # AABB-vs-tile sweep, one-way platforms, slopes (optional)
│  │  └─ Body.ts               # position, velocity, size, flags (onGround, onWall)
│  ├─ entities/
│  │  ├─ Entity.ts             # base class / interface
│  │  ├─ EntityManager.ts
│  │  ├─ player/
│  │  │  ├─ Player.ts
│  │  │  ├─ PlayerStates.ts    # state machine states
│  │  │  └─ PlayerAbilities.ts
│  │  ├─ enemies/              # one file per enemy type
│  │  ├─ bosses/               # one file per boss
│  │  ├─ props/                # door, lever, breakable wall, rest spindle, pickup, anchor node, hazard
│  │  └─ projectiles/
│  ├─ combat/
│  │  ├─ Hitbox.ts             # hitbox/hurtbox types, teams
│  │  ├─ Damage.ts             # damage resolution, knockback, i-frames
│  │  └─ CombatSystem.ts
│  ├─ world/
│  │  ├─ World.ts              # loads world.json, room index by world coords
│  │  ├─ Room.ts               # runtime room: tilemap + entities
│  │  ├─ RoomLoader.ts         # JSON → Room, validation
│  │  ├─ Transitions.ts        # room-to-room edge transitions
│  │  └─ progression.ts        # ability gate definitions, reachability (also used in tests)
│  ├─ scenes/
│  │  ├─ Scene.ts              # interface: enter, exit, update, render
│  │  ├─ BootScene.ts          # generate sprite atlas, init audio
│  │  ├─ TitleScene.ts
│  │  ├─ GameScene.ts          # the actual gameplay
│  │  ├─ PauseScene.ts         # overlay
│  │  ├─ MapScene.ts           # overlay
│  │  ├─ InventoryScene.ts     # overlay
│  │  ├─ SettingsScene.ts
│  │  ├─ DialogueScene.ts      # overlay
│  │  └─ CreditsScene.ts
│  ├─ ui/
│  │  ├─ Hud.ts
│  │  ├─ Menu.ts               # generic vertical menu widget
│  │  ├─ Text.ts               # bitmap-style pixel font renderer
│  │  └─ Toast.ts              # "Ability acquired" banners
│  ├─ gfx/
│  │  ├─ atlas.ts              # build all sprites into offscreen canvases at boot
│  │  ├─ sprites/              # one file per character/prop: draw functions per animation frame
│  │  ├─ palette.ts            # per-region palettes
│  │  ├─ particles.ts
│  │  ├─ parallax.ts           # procedural background layers per region
│  │  └─ lighting.ts           # vignette + light radius (for dark region)
│  ├─ audio/
│  │  ├─ AudioEngine.ts        # context, master/music/sfx buses, unlock on first input
│  │  ├─ sfx.ts                # synthesized sound definitions
│  │  └─ music.ts              # procedural sequencer, one theme per region + boss
│  ├─ save/
│  │  ├─ SaveData.ts           # type + version + migration
│  │  └─ SaveManager.ts        # 3 slots in localStorage
│  ├─ content/
│  │  ├─ strings.ts            # every player-visible string
│  │  ├─ dialogue.ts           # NPC lines
│  │  ├─ items.ts              # item/upgrade definitions
│  │  └─ world/
│  │     ├─ world.json         # room list + world positions
│  │     └─ rooms/*.json       # one file per room
│  └─ debug/
│     ├─ DebugOverlay.ts       # hitboxes, FPS, state names, room id
│     └─ flags.ts              # parse URL query flags
└─ tests/
   ├─ unit/                    # collide, input buffer, player FSM, damage, save
   ├─ world/                   # validate all rooms + progression reachability
   └─ e2e/                     # Playwright smoke tests
```

---

## 4. Core engine

### 4.1 Display

- **Internal resolution:** 480 × 270 pixels (16:9). Draw everything to an offscreen canvas of this size.
- **Upscale:** each frame, draw the offscreen canvas onto the visible canvas at the largest **integer** scale that fits the window. Center it and letterbox with black. Set `imageSmoothingEnabled = false` on both contexts. Set CSS `image-rendering: pixelated`.
- Handle `resize` and `devicePixelRatio`.
- **Tile size:** 16 × 16 px. One screen shows 30 × ~17 tiles.

### 4.2 Game loop (fixed timestep)

- Simulation runs at **exactly 60 Hz** (`DT = 1/60`). Rendering runs on `requestAnimationFrame`.
- Use an accumulator: add real elapsed time (clamp to 0.25 s max to avoid a spiral of death after tab switches), then run `update(DT)` while `accumulator >= DT`.
- Render with no interpolation at first (pixel art at 60 Hz is fine). Optional: interpolate the camera only.
- **Hitstop:** `Time.hitstop(seconds)` makes gameplay `update` skip simulation (but still render and still read input buffers) for that long.
- Pause the loop when `document.hidden` is true. Open the pause menu automatically on blur during gameplay.

### 4.3 Input

Abstract **actions**, never raw keys, in game code:

| Action | Keyboard default | Alt keyboard | Gamepad (standard mapping) |
|---|---|---|---|
| left / right / up / down | Arrow keys | A / D / W / S | D-pad, left stick (deadzone 0.35) |
| jump | Z | Space | A (button 0) |
| attack | X | J | X (button 2) |
| dash | C | K / Shift | RB (button 5) or B (button 1) |
| heal / focus | A | L | Y (button 3) |
| weave (thread line) | S | I | LB (button 4) |
| map | Tab | M | Back/Select (button 8) |
| pause | Escape | P / Enter | Start (button 9) |
| confirm / cancel (menus) | Z / X, Enter / Escape | | A / B |

Requirements:
- Per action, expose: `isDown`, `justPressed`, `justReleased`, `heldFrames`.
- **Input buffering:** `Input.buffer(action, frames)` → returns true if the action was pressed within the last N simulation frames and has not been consumed. `Input.consume(action)` clears it. Jump buffer = 7 frames (~120 ms). Attack buffer = 6 frames.
- Sample input once at the start of each fixed update, so `justPressed` is never lost or doubled when several updates run in one frame.
- Prevent default browser behavior for game keys (arrow scrolling, Tab focus, Space).
- Rebinding is stored in the save settings (§10) and editable in Settings (§11).
- Show gamepad prompts when the last input came from a gamepad, keyboard prompts otherwise.

### 4.4 Scene stack

`Game` holds a stack of scenes. Only the top scene gets `update`. All scenes from the topmost **opaque** scene upward are rendered (so the pause menu draws over the frozen game). Interface:

```ts
interface Scene {
  readonly opaque: boolean;
  enter(game: Game, params?: unknown): void;
  exit(): void;
  update(dt: number): void;
  render(r: Renderer): void;
}
```

Scene flow: `Boot → Title → (Slot select) → Game ⇄ Pause / Map / Inventory / Dialogue → Credits`.

### 4.5 Event bus

Typed events, e.g. `playerDamaged`, `enemyKilled`, `abilityAcquired`, `roomEntered`, `bossDefeated`, `itemPicked`, `saved`. Audio, HUD, particles and save logic subscribe. Gameplay code does not call audio or HUD directly.

### 4.6 Seeded RNG

`mulberry32(seed)`. All gameplay randomness (enemy decisions, particle variation) uses an `Rng` instance, so tests can be deterministic.

---

## 5. Physics and collision

### 5.1 Approach

- Do **not** use a general rigid-body engine. Use **kinematic AABB bodies against a tile grid**, the standard approach for precise platformers.
- Each body has `x, y` (top-left, float), `w, h`, `vx, vy`, and flags `onGround`, `onWallLeft`, `onWallRight`, `onCeiling`.
- Movement per frame: move on X, resolve against solid tiles, then move on Y, resolve. Sub-step if `|v| * dt > 8 px` (half a tile) to prevent tunneling.
- When resolving, snap to the tile edge and set velocity on that axis to 0.

### 5.2 Tile types

| Char in room JSON | Type | Behavior |
|---|---|---|
| `.` | empty | — |
| `#` | solid | blocks all sides |
| `=` | one-way platform | blocks only from above when `vy >= 0` and the body's previous bottom was ≤ the platform top. Holding **down + jump** drops through (ignore for 12 frames). |
| `^` `v` `<` `>` | spikes (pointing up/down/left/right) | hazard: 1 damage, then respawn the player at the last **safe ground** position (see §6.8) |
| `~` | water surface / water | slows movement (×0.6) and lowers gravity (×0.5). Water is shallow only: no swimming, no drowning |
| `x` | breakable wall | solid until hit by an attack (or by Shear for reinforced `X`) |
| `X` | reinforced thorn-veil | solid; only the **Shear** ability breaks it |
| `g` | grip-less wall (slick) | solid, but wall cling does not work on it |
| `D` | dark tile marker (no collision) | rendering hint only |

Entities (doors, enemies, anchors, pickups) are **not** in the tile grid; they are in the room's `entities` list (§7.3).

Slopes: **out of scope** for v1. Use stair-step geometry instead.

### 5.3 Body queries needed

- `isSolidAt(px, py)`, `rectHitsSolid(rect)`, `groundBelow(body, dist)`, `wallAt(body, dir)`.
- Raycast along a line against tiles (for the thread line and enemy line-of-sight).

---

## 6. Player character (Wren)

### 6.1 Body

- Hurtbox / collision box: **10 × 22 px**. Sprite is drawn ~24 × 28 px, anchored bottom-center.

### 6.2 Movement tuning (initial values, all in `tuning.ts`)

| Constant | Value | Notes |
|---|---|---|
| `GRAVITY` | 1800 px/s² | |
| `MAX_FALL_SPEED` | 540 px/s | |
| `RUN_SPEED` | 150 px/s | |
| `GROUND_ACCEL` | 2000 px/s² | reaches top speed in ~4.5 frames |
| `GROUND_DECEL` | 2600 px/s² | |
| `AIR_ACCEL` | 1400 px/s² | |
| `AIR_DECEL` | 900 px/s² | |
| `TURN_INSTANT` | true | reversing direction on ground sets vx to 0 first |
| `JUMP_VELOCITY` | 400 px/s (upward) | ~2.8 tiles high at full hold |
| `JUMP_CUT_MULT` | 0.45 | when jump is released while rising, `vy *= 0.45` (once) |
| `APEX_GRAVITY_MULT` | 0.6 | when `|vy| < 60` and jump held: softer apex |
| `COYOTE_TIME` | 6 frames (100 ms) | can still jump after leaving a ledge |
| `JUMP_BUFFER` | 7 frames | |
| `DASH_SPEED` | 320 px/s | |
| `DASH_DURATION` | 10 frames | ~53 px ≈ 3.3 tiles; gravity off during dash |
| `DASH_COOLDOWN` | 24 frames | one air dash per airtime; refills on ground, wall, or pogo |
| `WALL_SLIDE_MAX` | 80 px/s | when pressing toward wall while falling |
| `WALL_JUMP_VX` | 190 px/s | away from wall |
| `WALL_JUMP_VY` | 380 px/s | |
| `WALL_JUMP_LOCK` | 8 frames | horizontal input ignored after wall jump (prevents climbing one wall too easily) |
| `DOUBLE_JUMP_VELOCITY` | 350 px/s | |
| `THREAD_RANGE` | 112 px | max distance to anchor node |
| `THREAD_PULL_SPEED` | 380 px/s | |
| `KNOCKBACK_ON_HURT` | vx 160 away, vy -200 | |
| `HURT_IFRAMES` | 72 frames (1.2 s) | sprite flickers |
| `HURT_HITSTOP` | 0.08 s | |

### 6.3 Player state machine

Implement a finite-state machine with explicit states and transitions (one class or object per state with `enter`, `update`, `exit`). States:

- `Idle`, `Run`, `JumpRise`, `Fall`, `WallSlide`, `WallJump`, `Dash`, `Attack` (sub-type: side / up / down), `Heal`, `ThreadPull`, `Hurt`, `Dead`, `Cutscene` (input disabled, scripted), `Rest` (sitting at a spindle).

Rules:
- Attack can be started from Idle/Run/JumpRise/Fall/WallSlide. The player keeps air control while attacking in the air. On ground, attacking does not stop running (attack is an overlay, not a full-body lock) — implement attack as a **parallel layer** with its own timer, while the movement state continues. `Heal`, `Dash`, `ThreadPull`, `Hurt` cancel the attack layer.
- Dash cancels attack. Attack cannot cancel dash.
- Facing direction changes instantly with input, except during Dash, WallJump lock, and the attack active window.
- Every state change emits a debug name for the overlay.

### 6.4 Attack ("Needle-thread lash" → call it **Spindle Strike** in strings)

- Directions: **side** (default), **up** (holding up), **down** (holding down **while airborne** only).
- Timing: startup 2 frames, active 6 frames, recovery 8 frames. Cooldown between attacks: 18 frames total (attack buffered input fires as soon as allowed).
- Hitboxes (relative to the player box):
  - side: 30 × 20 px, in front, vertically centered.
  - up: 22 × 30 px, above.
  - down: 22 × 30 px, below.
- Damage: **1** base (upgradeable to 2 via the "Tempered Spindle" item).
- **Recoil:** hitting an enemy with a side attack pushes the player back 60 px/s (small).
- **Pogo:** a down attack that hits an enemy, a spike tile, or a "bounce" prop sets `vy = -360` and refills air dash and double jump.
- A single swing can hit each target only once (keep a `hitThisSwing` set).
- Hitting an enemy gives **1 Resonance** (§6.6).

### 6.5 Abilities (Weaves) — unlock order

| # | Name (placeholder) | Effect | Gate it opens | Where obtained |
|---|---|---|---|---|
| 0 | (start) | run, jump, attack, heal | — | start |
| 1 | **Skipstep** | Dash (§6.2) | wide gaps (4–6 tiles), dash-only corridors under falling hazards | after boss 1 (Hollow Loom guardian) |
| 2 | **Burr Grip** | Wall slide + wall jump | tall vertical shafts | Mossbriar Gardens shrine (no boss) |
| 3 | **Thread Line** | Press weave near an **anchor node** in range and line of sight: pulled toward it at `THREAD_PULL_SPEED`, released with momentum at arrival or on jump | long gaps over pits, high ledges with anchors | after boss 2 (Mossbriar) |
| 4 | **Updraft** | Double jump | ledges ~5 tiles high, recovery in air | Spindle Mines shrine |
| 5 | **Shear** | Hold attack 0.6 s, release: a strong lunge (3 dmg) that breaks reinforced thorn-veil `X` | thorn-veil barriers | after boss 3 (Mines) |
| key | **Lantern Wick** | Increases light radius in the dark Spindle Mines (playable without it, but very dark) | soft gate for comfort | Hollow Loom secret room |

Abilities are stored as a set of string IDs in save data: `"dash" | "wallGrip" | "threadLine" | "doubleJump" | "shear" | "lantern"`.

### 6.6 Health, Resonance, healing

- **Health:** shown as thread-spool icons. Start with **5**. Max 9. Four **Spool Fragments** make +1 max health (16 fragments hidden in the world → +4).
- **Resonance meter:** 9 pips max. **+1 per hit landed** on an enemy. Kills give no extra Resonance.
- **Heal:** hold heal on the ground for **50 frames** while standing still. Costs **3 pips**, restores **1 health**. Taking damage during the channel cancels it and the pips are lost. Releasing early cancels and refunds.
- Resting at a spindle (save point) restores all health; Resonance is kept.

### 6.7 Currency and death

- Currency: **Glimmer** (dropped by enemies, found in caches, 1/5/25 denominations).
- Spent at the merchant NPC in the Hollow Loom hub for: Spool Fragments (2 for sale), map-completeness pin, the Tempered Spindle (+1 damage), charm-like passives (optional, §14).
- On death: respawn at the last rest spindle with full health and 0 Resonance. All carried Glimmer drops as a **Lost Skein** entity at the death position (or the last safe ground position if death was in a pit/hazard). Touching it recovers the Glimmer. Dying again before recovery deletes the old skein (only one exists).

### 6.8 Hazard respawn

- Track `lastSafeGround`: updated whenever the player has been on solid (non-one-way, non-hazard-adjacent) ground for 10 consecutive frames.
- On hitting spikes or falling out of the room's bottom (where no room is below): take 1 damage, short fade (0.3 s), place player at `lastSafeGround`. If that damage kills, do normal death.

---

## 7. World and rooms

### 7.1 World model

- The world is a 2D grid measured in **tiles**. Each room has a world position `(wx, wy)` (top-left, in tiles) and a size `(w, h)` in tiles. Room sizes are any multiple of **the screen-size unit**: width multiples of 30 tiles, height multiples of 17 tiles (minimum 30 × 17). Rooms may not overlap.
- **Transitions are implicit:** when the player's center leaves a room's rectangle, the world looks up which other room contains that world point. If one exists, transition to it, keeping the player's world position (converted to the new room's local coordinates). If none exists, the edge is a wall (treat outside as solid on left/right/top; bottom = pit hazard).
- This removes the need for door-linking data. The validator test (§13) checks that every opening at a room edge lines up with an opening in the neighbor.
- **Doors** (props) are only for special cases: locked doors, boss arenas, and teleport-style entries (e.g., an elevator).

### 7.2 Transition behavior

- Fade to black over 10 frames, swap rooms, fade in over 10 frames. Freeze gameplay during the fade.
- Preserve player velocity when moving horizontally. When entering from below (jumping up into a room), give a small upward boost (`vy = -300`) so the player can reach the floor above the opening, and the room above must have a ledge within 3 tiles of the opening.
- Enemies reset when their room is re-entered (except killed bosses and one-time things). Breakable walls and collected pickups are persistent (stored in save data by `roomId:entityId`).

### 7.3 Room file format (`src/content/world/rooms/<id>.json`)

```json
{
  "id": "loom_03",
  "region": "hollowLoom",
  "name": "Spinner's Row",
  "music": "hollowLoom",
  "dark": false,
  "tiles": [
    "##############################",
    "#............................#",
    "#............................#",
    "#.........====...............#",
    "#............................#",
    "#..................#####.....#",
    "#............................#",
    "..........................#...",
    "..........................#...",
    "##########^^^^###########.#..#",
    "...the remaining rows ..."
  ],
  "entities": [
    { "id": "e1", "type": "crawler", "x": 12, "y": 8 },
    { "id": "p1", "type": "glimmerCache", "x": 27, "y": 3, "amount": 25 },
    { "id": "a1", "type": "anchor", "x": 15, "y": 4 },
    { "id": "s1", "type": "restSpindle", "x": 4, "y": 15 },
    { "id": "f1", "type": "spoolFragment", "x": 28, "y": 1 },
    { "id": "n1", "type": "npc", "x": 6, "y": 15, "dialogue": "merchant_intro" }
  ],
  "background": "loomMill",
  "notes": "Tutorial for attack; spike pit teaches pogo."
}
```

Rules:
- `tiles` has exactly `h` strings, each exactly `w` characters. `w`, `h` are inferred from `tiles` and must match `world.json`.
- Entity `x`, `y` are tile coordinates (entity is placed bottom-center on that tile unless the type says otherwise).
- Entity `id`s are unique per room. Persistent state keys are `"<roomId>:<entityId>"`.

### 7.4 `world.json`

```json
{
  "startRoom": "loom_01",
  "startPos": { "x": 5, "y": 14 },
  "rooms": [
    { "id": "loom_01", "wx": 0,  "wy": 0 },
    { "id": "loom_02", "wx": 30, "wy": 0 },
    { "id": "loom_03", "wx": 60, "wy": 0 }
  ]
}
```

Load all room JSON at build time with `import.meta.glob('./rooms/*.json', { eager: true })`.

### 7.5 Regions

| Region id | Name | Rooms | Theme / palette | Mechanics introduced | Boss |
|---|---|---|---|---|---|
| `hollowLoom` | Hollow Loom (hub) | 8 | warm amber lamps, dark wood, hanging cloth | movement, attack, pogo on spikes, healing, rest spindle, merchant | **The Bobbin Warden** (gives Skipstep) |
| `mossbriar` | Mossbriar Gardens | 8 | greens, dusty pinks, thorny vines | breakable walls, one-way platforms, wall grip shafts, hoppers/fliers | **Thornmother** (gives Thread Line) |
| `spindleMines` | Spindle Mines | 8 | deep blue-black, cyan crystal light | darkness + light radius, falling rocks, anchors over chasms | **Foreman Gearjaw** (gives Shear) |
| `glasswater` | Glasswater Reservoir | 8 | teal, white, glass refractions | shallow water, moving platforms, chargers, thread-line chains | **The Drowned Chorister** (gives +1 max health and the last guardian seal) |
| `weftspire` | The Weftspire | 6 | violet and gold, unraveling geometry | everything combined; vertical climb | **The Unraveler** (final) |

### 7.6 World layout (high level)

```
                 [weftspire] (top; needs doubleJump + shear + 3 guardian seals)
                      |
[mossbriar] ---- [hollowLoom hub] ---- [glasswater]
 (west)               |                  (east; needs threadLine to cross the gap, then wallGrip inside)
                [spindleMines]
                 (below; needs dash to cross collapsed bridge, wallGrip to climb back)
```

Progression path (intended; alternatives allowed if validator passes):
1. Hollow Loom → Bobbin Warden → **dash**.
2. Dash opens the west gap into Mossbriar → shrine gives **wall grip** → Thornmother → **thread line**.
3. Hub: shaft into Spindle Mines needs wall grip to return; mines chasm needs thread line → shrine **double jump** → Gearjaw → **shear**.
4. Glasswater (east) entrance needs thread line; inner areas need double jump; thorn-veil secrets need shear → Drowned Chorister.
5. Weftspire gate opens after 3 guardian seals (bosses 2, 3, 4) → climb → Unraveler → ending.

Backtracking rewards: each region contains at least **2 pickups** that require an ability obtained later.

Write the exact rooms in Milestone M6 (§12). Each room must have a one-line `notes` field saying what it teaches or hides.

### 7.7 Props (entity types)

| type | Behavior |
|---|---|
| `restSpindle` | Interact (press up) to sit: full heal, sets respawn, saves game, respawns enemies in the world. |
| `glimmerCache` | Breakable pot/bundle; drops `amount` Glimmer. Persistent. |
| `spoolFragment` | Pickup. Persistent. 4 → +1 max health. |
| `anchor` | Thread Line target. Glows when in range and the ability is owned. |
| `breakableWall` | Solid until hit 3 times (or once with Shear). Persistent. Optional `secret: true` makes it look identical to normal wall. |
| `lever` + `gate` | Hitting the lever opens the gate (linked by `targetId`). Persistent. Gates are used for one-way shortcuts back to the hub. |
| `movingPlatform` | Moves along `path` (list of tile points) at `speed`; carries the player (add platform delta to riders). |
| `fallingRock` | Shakes 30 frames when player is below, then falls; respawns after 3 s. |
| `crumblePlatform` | Breaks 25 frames after being stood on; respawns after 2.5 s. |
| `abilityShrine` | Grants an ability with a short cutscene + toast + tutorial prompt. |
| `bossArena` | Trigger volume; locks the room exits with gates, starts the boss and boss music. Unlocks after the boss dies. |
| `npc` | Interact (press up) to open dialogue; may open the shop. |
| `sign` / `lore` | Interact to show text. |
| `door` | Explicit transition to `targetRoom` + `targetEntityId` (used for elevators / boss doors). |
| `checkpointTrigger` | Updates hazard-respawn point only. |
| `darkZone` | Sets lighting radius for the room. |

### 7.8 Camera

- Follows the player with a **dead zone** of 40 × 30 px around the center.
- **Look-ahead:** offset toward facing direction by up to 48 px, eased (approach at 120 px/s).
- Vertical: when falling faster than 300 px/s, shift camera down up to 64 px so the player can see landings.
- Clamp to room bounds. If the room is exactly screen-sized, the camera is static.
- Hold up/down while idle for 30 frames to look up/down 72 px.
- **Screen shake:** `camera.shake(intensity px, frames)` with decay. Use small values: hit = 2 px / 6 frames, boss slam = 5 px / 18 frames. Provide a "reduce screen shake" setting.
- Round the camera position to whole pixels before rendering.

---

## 8. Graphics (all procedural, no external image files)

### 8.1 Art direction

- Silhouette-forward 2D: dark foreground shapes against softer, desaturated backgrounds; one warm accent color per region; Wren is the brightest thing on screen (a pale cream body with a glowing amber core).
- Original character designs. Wren: a rounded teardrop body, a small hood with two thread-tassels, a spindle-shaped weapon, and a glowing core. Do not give her horns, a mask-like face or a red cloak (to avoid resemblance to existing characters).

### 8.2 Sprite generation

- `gfx/atlas.ts` runs at boot. Each sprite file exports draw functions such as `drawWrenRun(ctx, frame)` that draw with canvas paths into a small offscreen canvas (e.g., 32 × 32). Cache every frame of every animation in a `Map<string, HTMLCanvasElement>` keyed like `wren.run.3`.
- Draw at native pixel size with integer coordinates and no anti-aliasing where possible (use `fillRect`-based pixel art helpers or draw paths then snap). A helper `pixelSprite(rows: string[], palette)` that converts ASCII pixel art into a canvas is very useful for small props and tiles.
- Flip horizontally at draw time (`ctx.scale(-1, 1)`), don't store flipped copies.

Animations needed (frame counts are suggestions):
- Wren: idle (4), run (6), jumpRise (2), fall (2), land (2), wallSlide (2), dash (3), attackSide (4), attackUp (4), attackDown (4), heal (loop 4 + glow), hurt (2), death (6), sit (2), threadPull (2), shear charge (3) + release (3).
- Each enemy: idle/move (2–4), telegraph (2), attack (2–4), hurt flash (use a white-tinted copy), death (3–4 or particle burst).
- Bosses: per-attack frames; large (48–96 px).

### 8.3 Tiles

- Each region has a tileset generated from its palette: solid tile with **autotiling** (choose edge/corner variants by checking the 4 neighbors → 16 variants via bitmask), one-way platform, spikes, breakable wall, thorn-veil.
- Add per-tile variation with a hash of `(x, y)` (moss tufts, cracks, bolts) so walls don't look repeated.
- Pre-render the full static tile layer of a room into one offscreen canvas when the room loads; blit once per frame.

### 8.4 Backgrounds and parallax

- 3 procedural layers per region (far silhouettes, mid structures, near foreground hanging elements), scrolling at 0.2, 0.5, and 1.2 of camera speed. Generate them with the seeded RNG per region so they are stable.
- A subtle gradient sky/backdrop per region.

### 8.5 Effects

- **Particles** (`gfx/particles.ts`): pooled (max 512). Types: dust on land/run, hit sparks, thread fibers on attack, Glimmer sparkle, heal glow motes, ambient region motes (spores, crystal dust, water drips, gold flecks).
- **Hit flash:** enemies render white for 4 frames when hit.
- **Lighting** (Spindle Mines): render a darkness overlay canvas filled near-black, then cut out radial gradients (`globalCompositeOperation = 'destination-out'`) around the player (radius 70, or 130 with Lantern Wick), crystals, and lanterns.
- **Vignette** in all regions (subtle).

### 8.6 Text

- Build a small pixel font (5 × 7 glyphs, A–Z a–z 0–9 punctuation) from ASCII definitions in `ui/Text.ts`. Do not depend on system fonts inside the canvas (they render blurry at low resolution).

---

## 9. Audio (synthesized)

### 9.1 Engine

- One `AudioContext`, created/resumed on the first user input (browser autoplay rules). Show "Press any key" on the title screen to guarantee this.
- Buses: `master → (music gain, sfx gain)`. Volumes from settings, applied with short ramps.
- Mute when the tab is hidden.

### 9.2 SFX

Write a small parameterized synth (`sfx.ts`): oscillator type, start/end frequency, envelope (attack/decay/sustain/release), optional noise source, optional low-pass filter sweep, optional pitch randomization ±5%. Define named sounds:

`jump, land, dash, wallJump, doubleJump, attackSwing, attackHit, pogo, hurt, heal(charge loop + complete), death, glimmer, spoolFragment, abilityGet, threadFire, threadAttach, breakWall, leverHit, gateOpen, enemyDie, bossRoar, bossSlam, menuMove, menuConfirm, menuBack, save`.

Limit simultaneous instances per sound (e.g., max 4) to avoid clipping.

### 9.3 Music

- A tiny step sequencer (`music.ts`): tempo, a scale, patterns for 3–4 voices (bass, pad, arpeggio/plucked "string" voice, soft percussion from filtered noise). Schedule notes ahead using `AudioContext.currentTime` with a lookahead timer (25 ms tick, 100 ms schedule-ahead).
- One original theme per region + boss theme + title theme. Crossfade 1.5 s on change. Silence (ambient drone only) in some rooms for contrast.
- A plucked-string timbre (Karplus-Strong via a short noise burst into a feedback delay, or a filtered sawtooth with fast decay) fits the thread theme.

---

## 10. Save system

```ts
interface SaveData {
  version: 1;
  slot: 0 | 1 | 2;
  createdAt: string;           // ISO
  playTimeSeconds: number;
  room: string;                // last rest spindle room
  spindleId: string;
  maxHealth: number;
  health: number;              // restored to max on load anyway
  glimmer: number;
  lostSkein: { room: string; x: number; y: number; amount: number } | null;
  abilities: string[];
  items: string[];             // e.g. "temperedSpindle"
  spoolFragments: number;      // 0–3 partial count
  collected: string[];         // "roomId:entityId" for persistent pickups/walls/levers
  bossesDefeated: string[];
  visitedRooms: string[];      // for the map
  flags: Record<string, boolean>; // dialogue/story flags
}

interface Settings {
  musicVolume: number;   // 0–1
  sfxVolume: number;
  screenShake: boolean;
  keybinds: Record<string, string[]>;
  showTimer: boolean;
}
```

- Keys: `loomlight.save.0|1|2` and `loomlight.settings`.
- Save only at rest spindles, on ability acquisition, and on boss defeat (plus play time on pause/quit).
- `SaveManager.load()` validates shape and runs `migrate()` by `version`. Corrupt data → treat the slot as empty and log a warning (never crash).
- Wrap `localStorage` calls in try/catch (Safari private mode, quota errors).

---

## 11. UI and menus

- **Title:** game title (drawn in pixel font, with animated thread particles), "Press any key", then menu: Continue / New Game / Settings / Credits. Slot select shows play time, region name, completion %.
- **HUD (top-left):** health spools, Resonance meter (a ring or bar with 9 pips), Glimmer count (top-right). Show a "+N" popup when Glimmer is picked up; fade the count when idle for 3 s.
- **Pause:** Resume / Map / Inventory / Settings / Quit to Title. Freezes gameplay.
- **Map:** draws visited rooms as rectangles at world coordinates (scaled), current room highlighted, player dot, rest spindle icons, boss icons when defeated. Unvisited-but-adjacent openings shown as small stubs. Pan with directions, zoom 2 levels.
- **Inventory:** abilities with descriptions and their controls, items, Spool Fragment progress (0–3 of 4), bosses defeated, completion %.
- **Settings:** music volume, SFX volume, screen shake on/off, key rebinding (press a key to bind; Escape cancels; detect conflicts), reset to defaults, show speedrun timer.
- **Dialogue:** box at bottom, typewriter text (40 chars/s, press confirm to complete/advance), speaker name.
- **Toasts:** "Skipstep acquired — press C to dash" style banners with the current input device's prompt.
- **Shop:** list of items with price; disabled when unaffordable or already owned.
- All menus fully usable with keyboard and gamepad. Menu sounds on move/confirm/back.

---

## 12. Milestones (execute in order)

Each milestone ends with: `npm run lint`, `npm test`, `npm run build` all passing, and a short entry added to `CHANGELOG.md` (create it in M0). Commit at the end of each milestone if git is initialized.

### M0 — Project scaffold
Tasks:
1. `npm init`, install dev dependencies (§2), create configs, `index.html` with a full-window canvas and black background.
2. `src/main.ts` draws a test pattern into the 480×270 buffer and upscales it.
3. Vitest runs a trivial test. Playwright config + one test that loads the page and asserts no console errors.
4. README with run instructions.

Acceptance: `npm run dev` shows a crisp, integer-scaled test pattern that stays crisp when the window resizes. All scripts pass.

### M1 — Loop, input, player movement in a test room
Tasks:
1. Fixed-timestep `Loop`, `Time` (hitstop), `Input` with buffering and gamepad support.
2. `TileMap` + `collide.ts` (AABB vs tiles, one-way platforms), with unit tests:
   - body falls and lands exactly on a floor tile top;
   - body moving fast (600 px/s) does not tunnel through a 1-tile wall;
   - one-way platform: lands from above, passes from below, drop-through works.
3. `Player` with states Idle, Run, JumpRise, Fall + coyote time, jump buffer, variable jump. Placeholder rectangle sprite.
4. `Camera` with dead zone, look-ahead, clamping.
5. Hard-coded test room (60 × 34 tiles) with platforms, gaps, one-way platforms, a tall wall.
6. `DebugOverlay` (toggle with F3 / backtick): FPS, player state, position, velocity, onGround, collision boxes.
7. URL flags: `?debug=1`, `?room=<id>`, `?abilities=all`, `?god=1`, `?seed=<n>`.

Acceptance: running, jumping and landing feel responsive; jump height varies with how long jump is held; you can jump within 6 frames after walking off a ledge; pressing jump just before landing still jumps. Collision unit tests pass.

### M2 — Combat foundation + first enemies
Tasks:
1. `Hitbox` system: teams (`player`, `enemy`, `neutral`), hitboxes with damage + knockback, hurtboxes, per-swing hit sets.
2. Player attack layer: side/up/down, pogo, recoil, Resonance gain.
3. Player hurt: damage, knockback, i-frames, flicker, hitstop, screen shake.
4. Enemy base class with health, hurt flash, knockback, death → drop Glimmer.
5. Enemies: **Crawler** and **Hopper** (§12.1).
6. Spikes and hazard respawn (§6.8).
7. Placeholder HUD (health + Resonance numbers).

Unit tests: damage application respects i-frames; a swing hits a target only once; pogo sets vy and refills dash.

Acceptance: you can kill both enemies, pogo off them and off spikes, get hurt and see i-frames.

### M3 — World, rooms, transitions
Tasks:
1. Room JSON loader + validation with clear error messages (room id, row, column).
2. `world.json` loader; room lookup by world point.
3. Implicit edge transitions with fade (§7.2); entering from below boost.
4. Persistent state map (`collected`) in memory.
5. Convert the test room into 4 connected rooms of different sizes (one 2-screens wide, one 2-screens tall).
6. World validator tests (§13.2), at first just: dimensions, unique ids, no overlaps, edge openings match neighbors.

Acceptance: walking/jumping/falling between all 4 rooms works in all directions without getting stuck or losing velocity; validator passes; a deliberately broken room file fails the validator with a readable message.

### M4 — Core loop systems: healing, rest, death, save
Tasks:
1. Heal (§6.6), Resonance meter.
2. Rest spindle prop + interact prompt ("▲ Rest").
3. Death → respawn at spindle; Lost Skein (§6.7).
4. Glimmer pickups with magnet effect (attract within 24 px).
5. `SaveManager` with 3 slots, settings, migrations; unit tests for round-trip, corrupt data, missing keys.
6. Title scene + slot select + continue/new game. Pause scene.

Acceptance: a full loop works: start new game → fight → die → respawn → recover skein → rest → reload page → Continue restores state.

### M5 — Abilities and gating
Tasks:
1. Dash, wall slide/jump, double jump, thread line (with anchor props + raycast), shear (charged attack + thorn-veil).
2. `abilityShrine` prop + acquisition cutscene (lock input 1.5 s, glow, toast).
3. `progression.ts`: describe for each gate which abilities are needed (see §13.2 for how).
4. Test gym rooms (`gym_*`, excluded from the real world via `world.json`) that exercise each ability; loadable with `?room=gym_dash`.

Acceptance: each ability works in its gym room; abilities refill correctly (dash and double jump on ground, wall, pogo); thread line can't attach through walls; shear breaks thorn-veil but normal attacks don't.

### M6 — Content: all regions and rooms
Tasks:
1. Write all ~38 rooms (8/8/8/8/6) per §7.5–7.6, each with a `notes` line. Place enemies, pickups (16 Spool Fragments, ~20 Glimmer caches), rest spindles (at least 2 per region, one near each boss), levers/gates for shortcuts back to the hub, secret breakable walls (≥ 2 per region).
2. Remaining enemy types (§12.1).
3. Region tilesets, parallax, ambient particles, Spindle Mines darkness.
4. NPCs: merchant (hub), a lore-keeper in each region (2–4 dialogue lines each), shop.
5. Expand world validator: progression reachability (§13.2) must pass.

Acceptance: a playthrough from the start can reach every region in the intended order using only abilities obtainable before each gate; validator proves every pickup is reachable with all abilities and that no ability is needed before it can be obtained.

### M7 — Bosses
Implement the four bosses (§12.2) with a shared `Boss` base: health bar at bottom of screen with name, phases by health %, attack pattern selection with weights and no immediate repeats, telegraphs ≥ 20 frames, death sequence (slow-mo 0.5× for 1 s, flash, particles, reward). Boss arenas lock and unlock. Defeated bosses are saved.

Acceptance: each boss is beatable without taking damage by a skilled player (every attack is avoidable with the abilities owned at that point) and is beatable by an average player within a few tries. Add a `?boss=<id>` debug flag that spawns the player in the arena with the expected abilities.

### M8 — Full UI
Map, inventory, settings with rebinding, dialogue polish, toasts with device-specific prompts, completion %, ending + credits scene, speedrun timer option.

Acceptance: every menu is fully navigable with keyboard only and with a gamepad only.

### M9 — Audio
All SFX in §9.2 wired through the event bus; music themes per region, boss and title; crossfades; volume settings.

Acceptance: no audio errors before first input; volume sliders take effect immediately; no clipping/distortion when many sounds play.

### M10 — Polish and accessibility
- Game feel pass: squash/stretch on jump/land, run dust, attack thread trail, hit sparks, Glimmer sparkle, landing shake only from high falls.
- Tune numbers in `tuning.ts` based on play.
- Accessibility: reduce screen shake toggle, reduce flashing toggle (disables full-screen flashes), optional "assist mode" (damage taken ×0.5, more i-frames), high-contrast HUD option.
- Performance pass (§15).
- Fix every `TODO`.

### M11 — Release
- `npm run build` produces `dist/` that runs from a static host and from a sub-path.
- Add a GitHub Actions workflow (optional, only if a repo is set up) that runs lint, tests, build, and deploys to GitHub Pages.
- Final README: controls, debug flags, how to add a room, how to tune.

### 12.1 Enemy roster

| id | Name | Region(s) | HP | Contact dmg | Behavior |
|---|---|---|---|---|---|
| `crawler` | Lintcrawler | all | 2 | 1 | Walks back and forth; turns at walls and ledges. |
| `hopper` | Burrhop | hollowLoom, mossbriar | 3 | 1 | Idles; when player is within 120 px, crouches 20 frames (telegraph) then jumps toward the player's position. |
| `flier` | Mothwisp | mossbriar, glasswater | 2 | 1 | Hovers in a sine pattern; when player in range and line of sight, telegraphs 24 frames then swoops in a straight line, then returns. |
| `spitter` | Seedspitter | mossbriar, spindleMines | 3 | 1 | Stationary (wall or floor mounted); telegraph 30 frames, fires a slow projectile (120 px/s) at the player; projectiles can be destroyed by attacks. |
| `shield` | Bobbin Guard | hollowLoom, weftspire | 5 | 1 | Walks toward player; front-facing shield blocks side attacks (clink + recoil); vulnerable from behind and from pogo. Periodic shield bash (telegraph 24 frames). |
| `burrower` | Shaleworm | spindleMines | 4 | 1 | Hidden in ground; surfaces under the player after a dirt-particle telegraph (30 frames), then submerges. |
| `charger` | Tidehorn | glasswater, weftspire | 6 | 2 | Paws ground (30 frames) then charges horizontally at 260 px/s until hitting a wall (stunned 60 frames, takes double damage). |

Variants for later regions: +50% HP, faster telegraph (−25%, but never below 16 frames), recolor via palette.

### 12.2 Bosses

**1. The Bobbin Warden** (Hollow Loom; HP 30; abilities expected: none)
- A tall armored spool-golem with a thread lance.
- Attacks: (a) lance thrust across half the arena (telegraph: pulls back 30 frames); (b) leap and ground slam with shockwaves that travel along the floor both ways (jump over them); (c) spins, throwing 3 bobbins in arcs.
- Phase 2 (≤ 50%): faster (−20% telegraphs), slam makes 2 shockwaves in sequence.
- Reward: **Skipstep (dash)**.

**2. Thornmother** (Mossbriar; HP 45; expected: dash, wall grip)
- A huge rose-vine creature anchored to the ceiling of a tall arena with walls you can climb.
- Attacks: (a) vine sweeps along the floor (jump or wall-cling to avoid); (b) seed volley that rains down at marked positions (shadows on the floor telegraph 36 frames); (c) a thorn wall emerging from the floor, crawling across the arena (climb a wall to dodge).
- Phase 2: the floor partially fills with thorns (hazard) leaving platforms; she moves between three ceiling positions.
- Reward: **Thread Line**.

**3. Foreman Gearjaw** (Spindle Mines; HP 55; expected: dash, wall grip, thread line, double jump)
- A mining automaton on rails in a dark arena with anchor nodes above.
- Attacks: (a) rail charge across the arena (thread-line up to an anchor to dodge); (b) drill arm slams that drop rocks from the ceiling; (c) furnace breath cone (telegraph: glowing chest 30 frames) that lights the arena briefly.
- Phase 2: the arena lights fail; only Gearjaw's eyes and furnace light the scene; rail charges come in pairs.
- Reward: **Shear**.

**4. The Drowned Chorister** (Glasswater; HP 65; expected: all but lantern)
- A floating, veiled singer above a shallow pool with moving platforms.
- Attacks: (a) sound rings expanding from her position (each ring has a gap to pass through; dash has no i-frames anywhere in the game, keep it consistent); (b) water pillars erupting at telegraphed ripples; (c) summons 2 Mothwisps.
- Phase 2: she teleports between 3 positions; ring + pillar combos.
- Reward: Guardian seal + max health +1.

**5. The Unraveler** (Weftspire; HP 90 total across 3 phases)
- Phase 1 (ground arena): a tall figure of loose threads; sweeping thread whips (high/low, telegraphed by which hand glows), thread spikes from floor.
- Phase 2 (vertical climb): the arena floor unravels; the player climbs upward with wall grip, double jump and anchors while dodging falling debris; boss hits from the side; attack the boss's exposed core when it lines up with ledges.
- Phase 3 (small platform arena): all previous attacks in faster combos; core exposed after each combo.
- On defeat: ending cutscene (simple scripted camera + text), credits, completion %, play time.

---

## 13. Testing strategy

### 13.1 Unit tests (Vitest, `tests/unit/`)
- `collide.test.ts`: landing, walls, ceilings, tunneling, one-way platforms, drop-through.
- `input.test.ts`: buffering, consume, justPressed once per press across multiple updates.
- `player.test.ts`: drive the Player with a **scripted input sequence** in a tiny tile map, simulate N frames, and assert positions/states: jump height within ±2 px of expected; coyote jump works at frame 6, fails at frame 7; jump buffer; wall jump direction; dash distance; refills.
- `damage.test.ts`: i-frames, knockback direction, death at 0 health, pogo refills.
- `save.test.ts`: round-trip, corrupt JSON, older version migration, missing fields filled with defaults.
- `rng.test.ts`: same seed → same sequence.

Design the code so these run **without a browser**: physics, player logic, combat and world logic must not touch `document`, `window`, or canvas. Rendering and audio live in separate modules.

### 13.2 World validation (`tests/world/`)
1. Every room in `world.json` has a file, and every room file (except `gym_*`) is in `world.json`.
2. Row lengths are consistent; only known tile characters are used; entity types are known; entity ids unique; entities are inside bounds and not embedded in solid tiles.
3. No two rooms overlap in world space.
4. **Edge alignment:** for each room edge, every non-solid tile on the boundary must have a matching non-solid tile across the boundary in a neighbor room — or be intentionally sealed (bottom pit edges are allowed only with `"pitEdges": true`).
5. **Progression reachability:** build a graph where nodes are "regions within rooms" (flood-fill connected empty space) and edges are labeled with required abilities. A simple, good-enough method:
   - Represent the player as a set of abilities. Flood-fill the walkable space with a simplified movement model per ability set: max jump height (tiles) = 2 without double jump, 5 with; max gap width = 4 without dash, 7 with dash; vertical shafts climbable only with wall grip; anchors reachable with thread line; `X` tiles passable only with shear; `x` always passable.
   - Starting from `startRoom` with no abilities, compute reachable areas; collect ability shrines/boss rewards reachable; add their abilities; repeat until nothing changes.
   - Assert: all 5 abilities are obtained, every boss is reached, every `spoolFragment` and `glimmerCache` is reachable with all abilities, and the final boss is reachable.
   - If the full movement simulation is too complex, an acceptable alternative is a **hand-written gate list**: each room lists `"gates": [{ "from": "west", "to": "east", "requires": ["dash"] }]` and pickups list `"requires": [...]`; the validator does the fixed-point search over that graph. Prefer this alternative if the automatic version becomes slow to write — but then also playtest each gate manually.
6. Every region has ≥ 2 rest spindles and every boss arena has a rest spindle within 2 rooms.

### 13.3 End-to-end (Playwright, `tests/e2e/`)
- Page loads, canvas exists, no console errors or uncaught exceptions for 5 s.
- Press a key on title → New Game → game scene appears (expose `window.__game` **only when `?debug=1`** for test hooks: current scene name, player position, room id).
- With `?debug=1&room=gym_dash&abilities=all`: hold right + press dash → player x increases by roughly the dash distance.
- Save/continue: start, rest at a spindle via test hook, reload, Continue → same room.

### 13.4 Manual playtest checklist (do at the end of M5, M6, M7, M10)
- Movement feels responsive at 60 Hz and also on a 120/144 Hz monitor (simulation must remain 60 Hz).
- No soft-locks: every room can be exited with the abilities you can have when you first enter it.
- Every boss attack is avoidable.
- Pausing, tab-switching and resizing at any moment (including during a transition and a boss fight) never breaks state.

---

## 14. Out of scope for v1 (stretch goals)

- Touch controls (on-screen buttons) for mobile.
- Charm/badge system with equip slots.
- Slopes.
- Hard mode / boss rush.
- Localization (strings are already centralized to make this easy).
- Steam-style achievements stored locally.

---

## 15. Performance budget and technical constraints

- 60 FPS steady on a mid-range laptop integrated GPU. Simulation + render under 8 ms per frame in Chrome.
- No per-frame allocations in hot loops: pool particles, projectiles and hit-test arrays; reuse vectors.
- Pre-render static tile layers and parallax layers per room on load.
- Only draw tiles and entities inside the camera view (+1 tile margin).
- Total build size under 1.5 MB gzipped (should be far less: no assets).
- Boot (atlas generation) under 1 s; show a simple loading bar if longer.

---

## 16. Coding conventions

- TypeScript strict; no `any` except at JSON-parsing boundaries (validate there and convert to typed objects).
- Game logic modules are pure TypeScript with no DOM access (testable in Node).
- One class/concern per file; files under ~400 lines — split when larger.
- All magic numbers in `config/tuning.ts`; all player-visible text in `content/strings.ts`.
- Frame-based timers (integers counted in simulation frames) for gameplay; seconds only for audio and UI animation.
- Coordinates: pixels for runtime positions; tiles only in room JSON and validation. Provide `tileToPx` / `pxToTile` helpers and use them consistently.
- Y axis points down. Upward velocity is negative.
- Prefer composition: entities have optional components (`body`, `hurtbox`, `hitboxes`, `sprite`, `ai`), but a full ECS is not required.
- Keep the debug overlay up to date as features are added — it is the main tool for diagnosing physics problems.

---

## 17. Definition of done (whole project)

1. `npm run lint && npm test && npm run e2e && npm run build` all pass.
2. A new player can start the game, reach the ending, and see credits without using debug flags.
3. World validator passes, including progression reachability.
4. Save/continue works across page reloads in Chrome, Firefox and Safari.
5. Keyboard-only and gamepad-only playthroughs are both possible, including all menus.
6. No console errors during a full playthrough.
7. README documents controls, debug flags, how to add a room, and how to tune movement.

---

## Appendix A — Suggested implementation order inside M1 (most important milestone)

1. `math.ts`, `Loop.ts`, `Renderer.ts` (draw rectangles only).
2. `Input.ts` keyboard only → then gamepad.
3. `TileMap.ts` + `collide.ts` + tests.
4. `Body.ts` with gravity; a falling box landing on tiles.
5. Player run (accel/decel) → jump → variable jump → coyote → buffer.
6. Camera.
7. Debug overlay.
8. Tweak tuning until it feels right; record the final values in `tuning.ts` comments.

## Appendix B — Example of a player-logic test

```ts
import { describe, it, expect } from 'vitest';
import { makeTestWorld, simulate } from '../helpers';

describe('coyote time', () => {
  it('allows a jump 6 frames after leaving a ledge', () => {
    const w = makeTestWorld([
      '..........',
      '..........',
      '..........',
      '####......',
    ]);
    w.player.placeAtTile(2, 2);
    simulate(w, { right: true }, untilFramesAfterLeavingGround(6));
    simulate(w, { right: true, jump: 'press' }, 1);
    expect(w.player.vy).toBeLessThan(0);
  });
});
```

(Implement `makeTestWorld` and `simulate` helpers in `tests/helpers.ts`; `simulate` feeds a fake input source frame by frame.)

## Appendix C — Glossary of placeholder names

| Placeholder | Meaning |
|---|---|
| Loomlight | Game title |
| Wren | Player character |
| Spindle Strike | Basic attack |
| Resonance | Meter filled by hitting enemies, spent to heal |
| Glimmer | Currency |
| Spool Fragment | Collectible, 4 = +1 max health |
| Rest Spindle | Save point / bench equivalent |
| Lost Skein | Dropped currency after death |
| Skipstep / Burr Grip / Thread Line / Updraft / Shear | Abilities |
| Hollow Loom, Mossbriar Gardens, Spindle Mines, Glasswater Reservoir, The Weftspire | Regions |
| Bobbin Warden, Thornmother, Foreman Gearjaw, Drowned Chorister, The Unraveler | Bosses |
