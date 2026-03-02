# Labyrinth Class Design

## Goal

Replace the `Labyrinth` plain interface with a `class Labyrinth` that groups all labyrinth-related operations as methods, eliminating standalone functions that take labyrinth as their first parameter.

## Approach

**Option A — Class implements renamed interface.** Keep the interface shape in `types.ts` (renamed to `LabyrinthData`). Create `class Labyrinth implements LabyrinthData` in `labyrinth.ts`. `GameState.labyrinth` stays typed as `LabyrinthData` to avoid a circular import (`types.ts` → `labyrinth.ts` → `types.ts`).

## Changes

### `types.ts`

- Rename `Labyrinth` interface → `LabyrinthData`. Shape is unchanged.
- `GameState.labyrinth: LabyrinthData`

### `labyrinth.ts`

Add `class Labyrinth implements LabyrinthData`:

```ts
class Labyrinth implements LabyrinthData {
  width: number;
  height: number;
  cells: Cell[][];
  rivers: River[];
  wormholeGroups: WormholeGroup[];
  exitCell: { x: number; y: number; wallSide: Direction };
  treasurePos: { x: number; y: number };
  arsenalPos: { x: number; y: number };
  hospitalPos: { x: number; y: number };

  constructor(width: number, height: number)        // replaces makeEmptyLabyrinth
  static from(data: LabyrinthData): Labyrinth       // for deserialization

  getCell(x: number, y: number): Cell
  setWall(x1: number, y1: number, x2: number, y2: number, value: boolean): void
  canMove(x: number, y: number, dir: Direction): boolean
  neighbors(x: number, y: number): Array<{ x: number; y: number; dir: Direction }>
}
```

Remove standalone exported functions: `makeEmptyLabyrinth`, `getCell`, `setWall`, `canMove`, `neighbors`.

Keep module-level exports: `opposite`, `DELTA`.

### Call sites

| File | Change |
|---|---|
| `generator.ts` | `new Labyrinth(w, h)` + class methods; return type annotation `Labyrinth` |
| `game-engine.ts` | Cast `state.labyrinth as Labyrinth` where methods needed (`.canMove`, `.setWall`) |
| `effects.ts` | Accesses `.cells`, `.rivers`, `.wormholeGroups` only — no method calls, no change |
| `cli/renderer.ts` | Cast `state.labyrinth as Labyrinth` for `.canMove` |
| `game-state.ts` | `createGameState(lab: Labyrinth)` parameter type |
| `serialization.ts` | `fromJSON` calls `Labyrinth.from(parsed.labyrinth)` to reconstruct class instance |
| `labyrinth.test.ts` | Rewrite tests against class API |

### Runtime invariant

`state.labyrinth` is always a `Labyrinth` instance at runtime:
- Created via `createGameState(lab: Labyrinth)` — enforced by type
- Restored via `fromJSON` which calls `Labyrinth.from()` to reconstruct

The `as Labyrinth` casts in game-engine and renderer are therefore safe.

## What does NOT change

- `LabyrinthData` interface shape (fields, types, names)
- `GameState`, `Player`, `Cell`, `Direction`, and all other types in `types.ts`
- `effects.ts` (reads plain fields only)
- `DELTA` and `opposite` remain module-level exports
