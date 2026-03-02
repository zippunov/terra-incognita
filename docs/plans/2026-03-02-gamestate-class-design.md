# GameState Class Design

**Date:** 2026-03-02

## Goal

Consolidate `createGameState`, `addPlayer`, `validateAction`, and `applyAction` into a `GameState` class, replacing the current split between `src/game-state.ts` (factory functions) and `src/game-engine.ts` (pure functions).

## Approach

`GameState` becomes a class in **`src/model/game-state.ts`**, co-located with `Labyrinth`. The class is **immutable** — all mutating methods return new `GameState` instances, preserving the existing functional design.

## Rename: `GameState` interface → `GameStateData`

The existing `GameState` interface in `src/model/types.ts` is renamed to `GameStateData`. It continues to represent the serializable plain-object data shape. The new `GameState` class is the domain object that wraps this data and provides behavior.

## Class API

```ts
// src/model/game-state.ts
export class GameState {
  readonly labyrinth: Labyrinth;
  readonly players: Player[];
  readonly treasurePos: { x: number; y: number } | null;
  readonly turn: number;
  readonly phase: GamePhase;
  readonly winner: string | null;

  // Replaces createGameState(labyrinth)
  constructor(labyrinth: Labyrinth);

  // Static factory — used by fromJSON and internal deep-clone restoration
  static from(data: GameStateData): GameState;

  // Replaces addPlayer(state, id, pos)
  addPlayer(id: string, pos: { x: number; y: number }): GameState;

  // Replaces validateAction(state, playerId, action)
  validateAction(playerId: string, action: Action): boolean;

  // Replaces applyAction(state, playerId, action)
  applyAction(playerId: string, action: Action): GameState;
}
```

`static from()` checks whether `data.labyrinth` is already a `Labyrinth` instance and skips `Labyrinth.from()` if so, avoiding double-wrapping.

## Dependency Graph (no circular imports)

```
src/model/game-state.ts  →  ../effects       (applyLandingEffects, applyRiverDrift)
src/effects.ts           →  ./model/types    (GameStateData — renamed interface)
src/model/game-state.ts  →  ./types          (GameStateData, Player, Action, GamePhase)
src/model/game-state.ts  →  ./labyrinth      (Labyrinth, DELTA)
```

`effects.ts` continues to import from `./model/types` (now `GameStateData`). No back-edge to `game-state.ts`.

## Internal Clone Pattern

`applyAction` preserves the existing deep-clone approach:

```ts
applyAction(playerId: string, action: Action): GameState {
  const raw = JSON.parse(JSON.stringify(this)) as GameStateData;
  let s = GameState.from(raw); // restores Labyrinth class instance
  // ... switch logic unchanged, effects called as before ...
  return s;
}
```

## Files Changed

| File | Change |
|------|--------|
| `src/model/types.ts` | Rename `GameState` → `GameStateData` |
| `src/model/game-state.ts` | NEW — `GameState` class |
| `src/model/index.ts` | Export `GameState` |
| `src/effects.ts` | Import `GameStateData` instead of `GameState` |
| `src/serialization.ts` | Use `GameState.from()` in `fromJSON`; update type annotations |
| `src/index.ts` | Remove old function exports; export `GameState` |
| `src/game-state.ts` | DELETED |
| `src/game-engine.ts` | DELETED |
| `src/game-state.test.ts` | Updated call sites |
| `src/game-engine.test.ts` | Updated call sites |
| `src/serialization.test.ts` | Updated call sites |
| `src/effects.test.ts` | Updated call sites |
| `cli/game-loop.ts` | Updated call sites |
| `cli/index.ts` | Updated call sites |
| `cli/ai.ts` | Updated call sites |
| `cli/ai.test.ts` | Updated call sites |
| `cli/renderer.test.ts` | Updated call sites |

## Call Site Migration

```ts
// Before
let s = createGameState(lab);
s = addPlayer(s, 'alice', { x: 1, y: 1 });
const ok = validateAction(s, 'alice', { type: 'skip' });
const s2 = applyAction(s, 'alice', { type: 'skip' });

// After
let s = new GameState(lab);
s = s.addPlayer('alice', { x: 1, y: 1 });
const ok = s.validateAction('alice', { type: 'skip' });
const s2 = s.applyAction('alice', { type: 'skip' });
```

## Serialization

`toJSON` — `JSON.stringify(state)` works unchanged; class instances serialize their enumerable fields.

`fromJSON` — replaces the mutation pattern with `GameState.from(parsed)`:

```ts
export function fromJSON(json: string): GameState {
  const parsed = JSON.parse(json);
  // validation ...
  return GameState.from(parsed as GameStateData);
}
```
