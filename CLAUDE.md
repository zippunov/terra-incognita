# CLAUDE.md — Coding Instructions for terra-incognita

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

- **Immutability.** `applyAction` deep-clones state via `JSON.parse(JSON.stringify(...))` and returns a new `GameState`. Never mutate the input state.
- **Wall symmetry.** Always use `labyrinth.setWall(x1, y1, x2, y2, value)` to add/remove walls — it updates both adjacent cells atomically. Never write to `cell.walls[dir]` directly.
- **Grid indexing.** Cells are stored `cells[y][x]`. Y increases downward. `DELTA = { N:{0,-1}, S:{0,1}, E:{1,0}, W:{-1,0} }`.
- **Min grid size.** `generateLabyrinth` throws if width or height < 4.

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
- Wall symmetry — always `setWall`, never direct `cell.walls[dir]` assignment
- `applyAction` immutability — must not mutate its receiver
- `GameState.from()` — deserialisation path used by tests and `fromJSON`
- `tsconfig.json` include — `["src/**/*", "cli/**/*"]`, rootDir `"."`
