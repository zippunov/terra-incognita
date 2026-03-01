# Labyrinth Game Engine — Design Document

**Date:** 2026-03-01
**Game:** Labyrinth (бумажный лабиринт) — paper grid labyrinth game
**Reference:** https://cyclowiki.org/wiki/Лабиринт_(игра_на_бумаге)

---

## Overview

A TypeScript/Node.js game engine library for the classic Russian paper labyrinth game. Scope: core engine only (no UI). Exposes a public API for generating labyrinths and processing game turns.

---

## Data Model

### Cell-centric flat model (Approach A)

Each cell stores its own four walls. Wall duplication managed by a `setWall` helper that updates both sides atomically.

```typescript
type Direction = 'N' | 'S' | 'E' | 'W';

type CellType =
  | 'empty'
  | 'arsenal'    // replenishes ammo/daggers/explosives (3 each)
  | 'hospital'   // restores health
  | 'treasure'   // treasure spawn location
  | 'exit'       // exit passage in outer wall
  | 'river'      // part of a river (source, segment, or mouth)
  | 'wormhole';  // part of a wormhole group

interface Cell {
  x: number;
  y: number;
  type: CellType;
  walls: Record<Direction, boolean>;  // true = wall present
}

interface River {
  id: string;
  cells: [x: number, y: number][];  // ordered source→mouth
}

interface WormholeGroup {
  id: string;
  cells: [x: number, y: number][];  // ordered; cells[i] → cells[(i+1) % n]
}

interface Labyrinth {
  width: number;
  height: number;
  cells: Cell[][];                          // [y][x] grid
  rivers: River[];
  wormholeGroups: WormholeGroup[];
  exitCell: { x: number; y: number; wallSide: Direction };
  treasurePos: { x: number; y: number };
  arsenalPos: { x: number; y: number };
  hospitalPos: { x: number; y: number };
}
```

### Player & GameState

```typescript
interface Player {
  id: string;
  pos: { x: number; y: number };
  health: 'healthy' | 'wounded';
  inventory: { ammo: number; daggers: number; explosives: number };
  carryingTreasure: boolean;
  isAlive: boolean;
}

interface GameState {
  labyrinth: Labyrinth;
  players: Player[];
  treasurePos: { x: number; y: number } | null;  // null if carried
  turn: number;
  phase: 'setup' | 'playing' | 'finished';
  winner: string | null;
}
```

---

## Generation Algorithm

### Config

```typescript
interface GeneratorConfig {
  width: number;              // min 4
  height: number;             // min 4
  riverCount: number;
  wormholeGroupCount: number;
  wormholesPerGroup: number;  // cells per wormhole group
  seed?: number;              // optional seed for reproducible generation
}
```

### Steps

**Step 1 — Maze skeleton (Recursive Backtracker / DFS)**
1. Start with all internal walls present, all cells unvisited.
2. Pick random start cell, push to stack, mark visited.
3. While stack non-empty: pick random unvisited orthogonal neighbor → carve wall between them (setWall both sides = false) → push neighbor → mark visited.
4. Result: perfect maze — spanning tree, every cell reachable, no loops.
5. Pick a random perimeter cell and open one outer wall → this is the exit.

**Step 2 — Place special cells**
Place `arsenal`, `hospital`, `treasure` in random empty cells. Enforce minimum Manhattan distance ≥ 3 between each pair and from the exit. Re-roll on conflict (max attempts before relaxing constraint).

**Step 3 — Place rivers**
For each river (up to `riverCount`):
1. Pick random source cell not used by specials or existing rivers.
2. Random-walk downstream for 3–6 cells through existing passages (wall check), collecting cells.
3. Mark all traversed cells `river` type; record ordered `River.cells[]`.
4. Last cell is the mouth.

**Step 4 — Place wormhole groups**
For each group, pick `wormholesPerGroup` random empty cells (not rivers/specials). Mark as `wormhole`. Add to `WormholeGroup`.

**Step 5 — Validation (BFS)**
Run BFS from exit cell. Assert that `arsenal`, `hospital`, `treasure` are all reachable. If not, re-generate (rare with perfect maze + river-follows-passages rule).

---

## Game Mechanics Engine

### Player Actions

```typescript
type Action =
  | { type: 'move'; direction: Direction }
  | { type: 'skip' }
  | { type: 'shoot'; direction: Direction }
  | { type: 'stab' }
  | { type: 'detonate'; direction: Direction }  // removes adjacent wall, costs 1 explosive
```

### Turn Resolution Order

1. **Validate action** — wall present for move, ammo available for shoot, etc.
2. **Apply action** — update player position, wound targets, remove walls.
3. **Apply landing effects:**
   - `arsenal`: refill inventory to 3 each
   - `hospital`: set health to `'healthy'`
   - `wormhole`: teleport to `cells[(i+1) % n]` in the group (re-apply landing effects at destination)
   - `treasure`: if player is `healthy`, pick up treasure (set `carryingTreasure = true`, `treasurePos = null`)
   - `exit`: if player carries treasure and is healthy → player wins
4. **Apply river drift:** players on river cells drift 2 cells downstream. If wounded while carrying treasure on a river, treasure drops at current cell and drifts to mouth independently.
5. **Check win condition.**

### Wound Rules

- Wounded players cannot use weapons (`shoot`, `stab`, `detonate`) or pick up/carry treasure.
- If a wounded player was carrying treasure, treasure drops at their current position.

---

## Module Structure

```
src/
  types.ts            — all shared interfaces & enums (Direction, CellType, Cell, Labyrinth, Player, GameState, Action, GeneratorConfig)
  labyrinth.ts        — Labyrinth helpers: getCell, setWall, canMove, neighbors
  generator.ts        — generateLabyrinth(config: GeneratorConfig) → Labyrinth
  game-state.ts       — createGameState(labyrinth), addPlayer, GameState helpers
  game-engine.ts      — applyAction(state, playerId, action) → GameState
  effects.ts          — landing effects: arsenal, hospital, wormhole teleport, river drift
  serialization.ts    — toJSON(state) / fromJSON(json) for save/load
  index.ts            — public API exports
```

### Public API

```typescript
// index.ts
export { generateLabyrinth } from './generator';
export { createGameState, addPlayer } from './game-state';
export { applyAction } from './game-engine';
export * from './types';
```

---

## Key Design Invariants

- Walls are always set via `setWall(lab, x1, y1, x2, y2, value)` which updates both adjacent cells atomically.
- Rivers follow existing passages (cells connected without walls between them).
- Wormhole teleport is applied before river drift in the same turn.
- `GameState` is treated as immutable — `applyAction` returns a new state (or deep clone).
- All randomness goes through a seedable PRNG (e.g. `mulberry32`) for reproducibility.
