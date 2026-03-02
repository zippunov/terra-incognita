# Design: Move Effects Functions to GameState Methods

**Date:** 2026-03-02

## Goal

Move `applyRiverDrift` and `applyLandingEffects` from standalone functions in `src/effects.ts` into the `GameState` class, and add their signatures to the `GameStateData` interface. Delete `src/effects.ts`.

## Motivation

The effect functions operate entirely on `GameStateData` and return new state — they are behavioural, not utility helpers. Moving them onto the class co-locates all game-state mutation logic in one place and removes a cross-file import dependency.

## Changes

### `src/model/types.ts` — `GameStateData` interface

Add two method signatures:

```ts
applyRiverDrift(): GameStateData;
applyLandingEffects(player: Player): GameStateData;
```

### `src/model/game-state.ts` — `GameState` class

- Add private method `updatePlayer(updated: Player): GameState` (body moved from `effects.ts`).
- Add method `applyRiverDrift(): GameState` — body is the current standalone function, operating on `this`.
- Add method `applyLandingEffects(player: Player): GameState` — body is the current standalone function, operating on `this`.
- In `applyAction`: replace calls to the imported functions with calls on a `GameState` instance:
  - `applyLandingEffects(s, p)` → `GameState.from(s).applyLandingEffects(p)`
  - `applyRiverDrift(s)` → `GameState.from(s).applyRiverDrift()`
- Remove the `import { applyLandingEffects, applyRiverDrift } from '../effects'` line.

### `src/effects.ts` — deleted

### `src/effects.test.ts` — rewritten

- `makeState()` returns `GameState.from({...})` instead of a plain object.
- `applyLandingEffects(state, player)` → `state.applyLandingEffects(player)`.
- `applyRiverDrift(state)` → `state.applyRiverDrift()`.
- All assertions remain identical.

## Return Types

The `GameStateData` interface declares `GameStateData` return types. The `GameState` class returns `GameState` (a subtype), which satisfies the interface contract via TypeScript's structural subtyping.

## Out of Scope

- No logic changes — only moving code.
- No other callers of `effects.ts` exist outside tests and `game-state.ts`.
