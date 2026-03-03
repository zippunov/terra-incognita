# README and CLAUDE.md Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create README.md and CLAUDE.md at the project root — concise, accurate, and scannable.

**Architecture:** Two new files. README targets both library consumers and contributors. CLAUDE.md targets Claude AI working on this codebase. Both follow Option A (concise & scannable).

**Tech Stack:** Markdown only — no code changes.

---

## Task 1: Write README.md

**Files:**
- Create: `README.md`

**Step 1: Write README.md**

```markdown
# labyrinth-engine

TypeScript game engine for the classic Russian paper labyrinth game — a turn-based, multi-player dungeon crawler.

## Play (CLI)

```bash
npm run play
```

Follow the setup wizard to configure grid size, number of players (human or AI), display mode, and optional seed.

### Commands

| Command              | Effect                               |
|----------------------|--------------------------------------|
| `move <n\|s\|e\|w>`  | Move one cell in a direction         |
| `shoot <n\|s\|e\|w>` | Shoot in a direction (costs 1 ammo)  |
| `stab`               | Stab players in the same cell (costs 1 dagger) |
| `detonate <n\|s\|e\|w>` | Destroy adjacent wall (costs 1 explosive) |
| `skip`               | Do nothing this turn                 |
| `help`               | Show command list                    |
| `quit`               | Exit the game                        |

## Library Usage

```bash
npm install labyrinth-engine
```

```typescript
import { generateLabyrinth, GameState } from 'labyrinth-engine';

const lab = generateLabyrinth({ width: 7, height: 7, riverCount: 2,
  wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 42 });

let state = new GameState(lab);
state = state.addPlayer('alice', { x: 0, y: 0 });
state = state.addPlayer('bob',   { x: 6, y: 6 });
state = GameState.from({ ...state, phase: 'playing' });

const next = state.applyAction('alice', { type: 'move', direction: 'E' });
```

## Public API

### `generateLabyrinth(config: GeneratorConfig): Labyrinth`

Generates a fully connected maze with special cells, rivers, and wormholes.

| Config field         | Type     | Description                          |
|----------------------|----------|--------------------------------------|
| `width`, `height`    | `number` | Grid dimensions (min 4×4)            |
| `riverCount`         | `number` | Number of river paths                |
| `wormholeGroupCount` | `number` | Number of wormhole groups            |
| `wormholesPerGroup`  | `number` | Portals per group (cyclic)           |
| `seed`               | `number?`| Optional PRNG seed for reproducibility |

### `GameState`

| Method / Property                            | Description                                               |
|----------------------------------------------|-----------------------------------------------------------|
| `new GameState(lab)`                         | Create initial state (phase: `setup`)                     |
| `addPlayer(id, pos): GameState`              | Add a player at starting position                         |
| `GameState.from(data): GameState`            | Reconstruct from plain data (e.g. after JSON parse)       |
| `validateAction(playerId, action): boolean`  | Check if an action is legal                               |
| `applyAction(playerId, action): GameState`   | Execute action, returns new immutable state               |
| `turn`, `phase`, `winner`, `players`         | Read-only state fields                                    |

### `toJSON(state) / fromJSON(json)`

Serialize and restore game state.

### Key types

`Action`, `Direction`, `Player`, `GamePhase`, `GeneratorConfig`, `LabyrinthData`, `Cell`, `CellType`, `Health`, `Inventory` — all exported from the root index.

## Project Structure

```
src/
  index.ts          # Public API exports
  generator.ts      # generateLabyrinth() — 5-step maze generation
  serialization.ts  # toJSON(), fromJSON()
  visualize.ts      # labyrinthToSVG()
  prng.ts           # Seedable PRNG (mulberry32)
  model/
    types.ts        # All interfaces and type aliases
    game-state.ts   # GameState class (validateAction, applyAction, effects)
    labyrinth.ts    # Labyrinth class (canMove, setWall, neighbors, DELTA)

cli/                # Terminal CLI — not part of library exports
  index.ts          # start() — setup wizard
  game-loop.ts      # runGameLoop() — async turn loop
  renderer.ts       # renderGrid() + renderText() — fog-of-war display
  input.ts          # parseCommand() — text → Action
  ai.ts             # pickAction() — random valid action

scripts/
  play.ts           # Entry: calls cli/index.ts start()
  visualize.ts      # Writes labyrinth.svg

docs/plans/         # Design docs and implementation plans
```

## Dev Commands

```bash
npm test            # Run all tests (Jest + ts-jest)
npm run build       # Compile TypeScript → dist/
npm run play        # Start the CLI game
npm run visualize   # Generate labyrinth.svg
```

## Game Mechanics

### Cell types

| Cell        | Symbol | Effect on landing                                      |
|-------------|--------|--------------------------------------------------------|
| `arsenal`   | A      | Replenish inventory to 3 ammo / 3 daggers / 3 explosives |
| `hospital`  | H      | Heal wounded player                                    |
| `treasure`  | (hidden) | Healthy player picks it up                           |
| `exit`      | X      | Win condition (see below)                              |
| `river`     | ~~     | Drift 2 cells downstream after any action              |
| `wormhole`  | O      | Teleport to next portal in cyclic group                |

### Combat

- **Shoot** (`healthy` + ammo > 0): wounds first player in line of sight; stops at walls. Wounded carriers drop the treasure.
- **Stab** (`healthy` + daggers > 0): wounds all players in the same cell.
- **Detonate** (`healthy` + explosives > 0): removes the adjacent wall permanently.
- Wounded players cannot shoot, stab, or detonate.

### Win condition

A player wins by reaching the exit cell while **healthy** and **carrying the treasure**.
```

**Step 2: Verify the file looks correct**

Open `README.md` and scan for:
- No broken markdown tables
- Code blocks have correct language tags
- All section headers are present

**Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README.md"
```

---

## Task 2: Write CLAUDE.md

**Files:**
- Create: `CLAUDE.md`

**Step 1: Write CLAUDE.md**

```markdown
# CLAUDE.md — Instructions for Claude

This file provides guidance for Claude AI when working on this codebase.

## Architecture

```
src/model/          Core library — types, labyrinth, game state
src/                Generator, serialization, visualizer, PRNG
src/index.ts        Public API surface — only touch deliberately
cli/                Terminal CLI (play-only, NOT exported by the library)
scripts/            ts-node entry points (excluded from tsc)
```

`cli/` imports from `src/` but is never re-exported. Do not add `cli/` to `src/index.ts`.

## Key Invariants

**Immutability.** `applyAction` deep-clones state via `JSON.parse(JSON.stringify(...))` and returns a new `GameState`. Never mutate the input state.

**Wall symmetry.** Always use `labyrinth.setWall(x1, y1, x2, y2, value)` to add/remove walls — it updates both adjacent cells atomically. Never write to `cell.walls[dir]` directly.

**Grid indexing.** Cells are stored `cells[y][x]`. Y increases downward. `DELTA = { N:{0,-1}, S:{0,1}, E:{1,0}, W:{-1,0} }`.

**Min grid size.** `generateLabyrinth` throws if width or height < 4.

## Where Logic Lives

All game logic is on the `GameState` class (`src/model/game-state.ts`):

- `validateAction(playerId, action)` — legality check
- `applyAction(playerId, action)` — executes action, returns new state
- `applyRiverDrift()` — moves players on rivers 2 cells downstream
- `applyLandingEffects(player)` — handles arsenal/hospital/treasure/wormhole

There is no separate `effects.ts`. Do not create one.

## Test Patterns

```typescript
// Build a deterministic labyrinth for tests
const lab = generateLabyrinth({ width: 6, height: 6,
  riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 200 });

// Override state fields without re-running the generator
const wounded = GameState.from({
  ...state,
  players: state.players.map(p => ({ ...p, health: 'wounded' as const })),
});

// Force a wall open for combat tests
const labClone = Labyrinth.from(JSON.parse(JSON.stringify(state.labyrinth)));
labClone.setWall(x1, y1, x2, y2, false);
const s = GameState.from({ ...state, labyrinth: labClone });
```

Jest roots: `src/` and `cli/`. Run with `npm test`.

## What Not to Break

- `src/index.ts` — public exports (adding is fine; removing is a breaking change)
- Wall symmetry — always `setWall`, never direct assignment
- `applyAction` immutability — must not mutate its receiver
- `GameState.from()` — deserialisation path used by tests and `fromJSON`
- `tsconfig.json` include — `["src/**/*", "cli/**/*"]`, rootDir `"."`
```

**Step 2: Verify the file looks correct**

Scan for:
- Section headers all present
- Code blocks render correctly
- No stale references to deleted files (e.g. `effects.ts` as a source file)

**Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: add CLAUDE.md with coding instructions"
```

---

## Task 3: Update MEMORY.md (auto-memory)

The auto-memory at `.claude/projects/.../memory/MEMORY.md` has stale paths. Update:

- `src/types.ts` → `src/model/types.ts`
- `src/game-engine.ts` → removed (merged into `src/model/game-state.ts`)
- `src/effects.ts` → removed (merged into `src/model/game-state.ts`)
- `src/labyrinth.ts` → `src/model/labyrinth.ts`
- `src/game-state.ts` → `src/model/game-state.ts`
- Architecture note: `validateAction` and `applyAction` are now methods on `GameState`

**Step 1: Edit MEMORY.md**

Update the **Project Structure** and **Architecture Notes** sections to match actual file paths.

**Step 2: Verify**

Run `npm test` to confirm nothing was accidentally changed in source files.

```bash
npm test
```

Expected: all tests pass.

**Step 3: No commit needed** — MEMORY.md is outside the git repo.
