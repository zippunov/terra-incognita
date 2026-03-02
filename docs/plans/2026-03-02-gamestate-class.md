# GameState Class Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Consolidate `createGameState`, `addPlayer`, `validateAction`, and `applyAction` into an immutable `GameState` class in `src/model/game-state.ts`.

**Architecture:** Rename existing `GameState` interface → `GameStateData` (plain data shape, stays in `types.ts`). New `GameState` class lives in `src/model/game-state.ts`, imports effects from `../effects`, provides a `static from(data)` factory for internal cloning and deserialization. All methods return new `GameState` instances. Old `src/game-state.ts` and `src/game-engine.ts` are deleted.

**Tech Stack:** TypeScript, Jest/ts-jest, Node 20+.

---

### Task 1: Rename `GameState` interface → `GameStateData` in `src/model/types.ts` and update all import sites

This rename separates the plain data shape (interface) from the class we're about to create. Nothing breaks — only names change.

**Files:**
- Modify: `src/model/types.ts`
- Modify: `src/effects.ts`
- Modify: `src/effects.test.ts`
- Modify: `src/game-state.ts`
- Modify: `src/game-engine.ts`
- Modify: `src/serialization.ts`
- Modify: `src/game-engine.test.ts`
- Modify: `cli/game-loop.ts`
- Modify: `cli/ai.ts`

**Step 1: Rename the interface**

In `src/model/types.ts`, change line 64:
```ts
// Before
export interface GameState {

// After
export interface GameStateData {
```

**Step 2: Update `src/effects.ts`**

```ts
// Before
import { GameState, Player } from './model/types';
export function applyRiverDrift(state: GameState): GameState {
export function applyLandingEffects(state: GameState, player: Player): GameState {
function updatePlayer(state: GameState, updated: Player): GameState {

// After
import { GameStateData, Player } from './model/types';
export function applyRiverDrift(state: GameStateData): GameStateData {
export function applyLandingEffects(state: GameStateData, player: Player): GameStateData {
function updatePlayer(state: GameStateData, updated: Player): GameStateData {
```

**Step 3: Update `src/effects.test.ts`**

```ts
// Before
import { GameState, Player } from './model/types';
function makeState(overrides?: Partial<GameState>): GameState {

// After
import { GameStateData, Player } from './model/types';
function makeState(overrides?: Partial<GameStateData>): GameStateData {
```

Also update the explicit type annotation on line 95 in `makeRiverState`:
```ts
// Before
const state: GameState = {
// After
const state: GameStateData = {
```

**Step 4: Update `src/game-state.ts`**

```ts
// Before
import { GameState, Player } from './model/types';
export function createGameState(labyrinth: Labyrinth): GameState {
export function addPlayer(state: GameState, ...): GameState {

// After
import { GameStateData, Player } from './model/types';
export function createGameState(labyrinth: Labyrinth): GameStateData {
export function addPlayer(state: GameStateData, ...): GameStateData {
```

**Step 5: Update `src/game-engine.ts`**

```ts
// Before
import { Action, GameState } from './model/types';
export function validateAction(state: GameState, ...): boolean {
export function applyAction(state: GameState, ...): GameState {
  let s: GameState = JSON.parse(JSON.stringify(state));
  s = { ...s, labyrinth: Labyrinth.from(s.labyrinth) };

// After
import { Action, GameStateData } from './model/types';
export function validateAction(state: GameStateData, ...): boolean {
export function applyAction(state: GameStateData, ...): GameStateData {
  let s: GameStateData = JSON.parse(JSON.stringify(state));
  s = { ...s, labyrinth: Labyrinth.from(s.labyrinth) };
```

**Step 6: Update `src/serialization.ts`**

```ts
// Before
import { GameState } from './model/types';
export function toJSON(state: GameState): string {
export function fromJSON(json: string): GameState {
  const state = parsed as GameState;

// After
import { GameStateData } from './model/types';
export function toJSON(state: GameStateData): string {
export function fromJSON(json: string): GameStateData {
  const state = parsed as GameStateData;
```

**Step 7: Update `src/game-engine.test.ts`**

```ts
// Before (line 4)
import { GameState } from './model/types';
// Change uses of GameState type annotation to GameStateData
function baseState(): GameState {
// Line 146
const winState: GameState = {

// After
import { GameStateData } from './model/types';
function baseState(): GameStateData {
const winState: GameStateData = {
```

**Step 8: Update `cli/game-loop.ts`**

```ts
// Before
import { GameState, Action, Direction } from '../src/model/types';

// After
import { GameStateData, Action, Direction } from '../src/model/types';
// Replace all occurrences of GameState type annotation with GameStateData
// (function parameters: state: GameState → state: GameStateData)
```

Specifically: `promptAction` signature, `runGameLoop` signature, `let state` variable.

**Step 9: Update `cli/ai.ts`**

```ts
// Before
import { GameState, Action } from '../src/model/types';
export function pickAction(state: GameState, playerId: string): Action {

// After
import { GameStateData, Action } from '../src/model/types';
export function pickAction(state: GameStateData, playerId: string): Action {
```

**Step 10: Run tests**

```bash
npm test
```
Expected: all tests pass (behavior unchanged, only type names changed).

**Step 11: Commit**

```bash
git add src/model/types.ts src/effects.ts src/effects.test.ts src/game-state.ts src/game-engine.ts src/serialization.ts src/game-engine.test.ts cli/game-loop.ts cli/ai.ts
git commit -m "refactor: rename GameState interface to GameStateData"
```

---

### Task 2: Create the `GameState` class in `src/model/game-state.ts`

This is the core task. The class implements all four functions as methods.

**Files:**
- Create: `src/model/game-state.ts`

**Step 1: Write the file**

```ts
import { GameStateData, Player, Action, GamePhase } from './types';
import { Labyrinth, DELTA } from './labyrinth';
import { applyLandingEffects, applyRiverDrift } from '../effects';

export class GameState {
  readonly labyrinth: Labyrinth;
  readonly players: Player[];
  readonly treasurePos: { x: number; y: number } | null;
  readonly turn: number;
  readonly phase: GamePhase;
  readonly winner: string | null;

  constructor(labyrinth: Labyrinth) {
    this.labyrinth = labyrinth;
    this.players = [];
    this.treasurePos = { ...labyrinth.treasurePos };
    this.turn = 0;
    this.phase = 'setup';
    this.winner = null;
  }

  static from(data: GameStateData): GameState {
    return Object.assign(Object.create(GameState.prototype), {
      ...data,
      labyrinth: data.labyrinth instanceof Labyrinth
        ? data.labyrinth
        : Labyrinth.from(data.labyrinth),
    }) as GameState;
  }

  addPlayer(id: string, pos: { x: number; y: number }): GameState {
    const player: Player = {
      id,
      pos: { ...pos },
      health: 'healthy',
      inventory: { ammo: 3, daggers: 3, explosives: 3 },
      carryingTreasure: false,
      isAlive: true,
    };
    return GameState.from({ ...this, players: [...this.players, player] });
  }

  validateAction(playerId: string, action: Action): boolean {
    const player = this.players.find(p => p.id === playerId);
    if (!player || !player.isAlive) return false;

    switch (action.type) {
      case 'skip':
        return true;
      case 'move':
        return this.labyrinth.canMove(player.pos.x, player.pos.y, action.direction);
      case 'shoot':
        return player.health === 'healthy' && player.inventory.ammo > 0;
      case 'stab':
        return player.health === 'healthy' && player.inventory.daggers > 0;
      case 'detonate':
        return player.health === 'healthy' && player.inventory.explosives > 0;
      default:
        return false;
    }
  }

  applyAction(playerId: string, action: Action): GameState {
    if (!this.players.find(p => p.id === playerId)) {
      throw new Error(`Player ${playerId} not found`);
    }
    if (!this.validateAction(playerId, action)) {
      throw new Error(`Invalid action ${action.type} for player ${playerId}`);
    }

    // Deep clone via JSON round-trip, restore Labyrinth instance
    let s: GameStateData = JSON.parse(JSON.stringify(this));
    s = { ...s, labyrinth: Labyrinth.from(s.labyrinth) };
    let p = s.players.find(p => p.id === playerId)!;

    switch (action.type) {
      case 'skip':
        break;

      case 'move': {
        const { dx, dy } = DELTA[action.direction];
        p = { ...p, pos: { x: p.pos.x + dx, y: p.pos.y + dy } };
        s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
        s = applyLandingEffects(s, p);
        p = s.players.find(pl => pl.id === playerId)!;
        break;
      }

      case 'shoot': {
        p = { ...p, inventory: { ...p.inventory, ammo: p.inventory.ammo - 1 } };
        s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
        const { dx: sdx, dy: sdy } = DELTA[action.direction];
        let tx = p.pos.x + sdx;
        let ty = p.pos.y + sdy;
        while (tx >= 0 && tx < s.labyrinth.width && ty >= 0 && ty < s.labyrinth.height) {
          const target = s.players.find(pl => pl.id !== playerId && pl.isAlive && pl.pos.x === tx && pl.pos.y === ty);
          if (target) {
            let wounded = { ...target, health: 'wounded' as const };
            if (target.carryingTreasure) {
              wounded = { ...wounded, carryingTreasure: false };
              s = { ...s, treasurePos: { ...target.pos } };
            }
            s = { ...s, players: s.players.map(pl => pl.id === target.id ? wounded : pl) };
            break;
          }
          const cell = s.labyrinth.getCell(tx, ty);
          if (cell.walls[action.direction]) break;
          tx += sdx;
          ty += sdy;
        }
        break;
      }

      case 'stab': {
        p = { ...p, inventory: { ...p.inventory, daggers: p.inventory.daggers - 1 } };
        s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
        const targets = s.players.filter(pl => pl.id !== playerId && pl.isAlive && pl.pos.x === p.pos.x && pl.pos.y === p.pos.y);
        for (const target of targets) {
          let wounded = { ...target, health: 'wounded' as const };
          if (target.carryingTreasure) {
            wounded = { ...wounded, carryingTreasure: false };
            s = { ...s, treasurePos: { ...target.pos } };
          }
          s = { ...s, players: s.players.map(pl => pl.id === target.id ? wounded : pl) };
        }
        break;
      }

      case 'detonate': {
        p = { ...p, inventory: { ...p.inventory, explosives: p.inventory.explosives - 1 } };
        s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
        const { dx: ddx, dy: ddy } = DELTA[action.direction];
        const nx = p.pos.x + ddx;
        const ny = p.pos.y + ddy;
        if (nx >= 0 && nx < s.labyrinth.width && ny >= 0 && ny < s.labyrinth.height) {
          s.labyrinth.setWall(p.pos.x, p.pos.y, nx, ny, false);
        }
        break;
      }
    }

    // Apply river drift
    s = applyRiverDrift(s);

    // Check win condition
    const currentPlayer = s.players.find(pl => pl.id === playerId)!;
    const { exitCell } = s.labyrinth;
    if (
      currentPlayer.carryingTreasure &&
      currentPlayer.health === 'healthy' &&
      currentPlayer.pos.x === exitCell.x &&
      currentPlayer.pos.y === exitCell.y
    ) {
      s = { ...s, phase: 'finished', winner: playerId };
    }

    s = { ...s, turn: s.turn + 1 };
    return GameState.from(s);
  }
}
```

**Step 2: Verify it compiles**

```bash
npx tsc --noEmit
```
Expected: no errors.

**Step 3: Commit**

```bash
git add src/model/game-state.ts
git commit -m "feat: add GameState class with constructor, addPlayer, validateAction, applyAction"
```

---

### Task 3: Export `GameState` from `src/model/index.ts`

**Files:**
- Modify: `src/model/index.ts`

**Step 1: Add the export**

```ts
// Before
export * from './types';
export * from './labyrinth';

// After
export * from './types';
export * from './labyrinth';
export * from './game-state';
```

**Step 2: Verify**

```bash
npx tsc --noEmit
```
Expected: no errors.

**Step 3: Commit**

```bash
git add src/model/index.ts
git commit -m "refactor: export GameState class from model/index"
```

---

### Task 4: Rewrite `src/game-state.test.ts` to test the new class

The existing test file tests `createGameState` and `addPlayer` standalone functions. Rewrite it to test `new GameState()` and `state.addPlayer()`.

**Files:**
- Modify: `src/game-state.test.ts`

**Step 1: Rewrite the test file**

```ts
import { GameState } from './model/game-state';
import { generateLabyrinth } from './generator';

const lab = generateLabyrinth({
  width: 6, height: 6, riverCount: 1,
  wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 1
});

describe('new GameState(labyrinth)', () => {
  it('starts in setup phase with no players', () => {
    const state = new GameState(lab);
    expect(state.phase).toBe('setup');
    expect(state.players).toHaveLength(0);
    expect(state.turn).toBe(0);
    expect(state.winner).toBeNull();
  });

  it('sets treasurePos from labyrinth', () => {
    const state = new GameState(lab);
    expect(state.treasurePos).toEqual(lab.treasurePos);
  });
});

describe('addPlayer', () => {
  it('adds a player to the state', () => {
    const state = new GameState(lab);
    const s2 = state.addPlayer('alice', { x: 0, y: 0 });
    expect(s2.players).toHaveLength(1);
    expect(s2.players[0].id).toBe('alice');
  });

  it('player starts healthy with standard inventory', () => {
    const state = new GameState(lab);
    const s2 = state.addPlayer('alice', { x: 0, y: 0 });
    const p = s2.players[0];
    expect(p.health).toBe('healthy');
    expect(p.inventory).toEqual({ ammo: 3, daggers: 3, explosives: 3 });
    expect(p.carryingTreasure).toBe(false);
    expect(p.isAlive).toBe(true);
  });

  it('does not mutate the original state', () => {
    const state = new GameState(lab);
    state.addPlayer('alice', { x: 0, y: 0 });
    expect(state.players).toHaveLength(0);
  });
});
```

**Step 2: Run the test**

```bash
npx jest src/game-state.test.ts
```
Expected: all tests pass.

**Step 3: Commit**

```bash
git add src/game-state.test.ts
git commit -m "test: rewrite game-state tests for GameState class"
```

---

### Task 5: Rewrite `src/game-engine.test.ts` to use instance methods

The existing tests call `validateAction(state, ...)` and `applyAction(state, ...)`. Rewrite to call `state.validateAction(...)` and `state.applyAction(...)`. Places that spread state (`{ ...state, players: ... }`) must use `GameState.from({ ...state, ... })` to produce a class instance.

**Files:**
- Modify: `src/game-engine.test.ts`

**Step 1: Rewrite the test file**

```ts
import { GameState } from './model/game-state';
import { generateLabyrinth } from './generator';
import { Labyrinth } from './model/labyrinth';

const lab = generateLabyrinth({
  width: 6, height: 6, riverCount: 0,
  wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 200
});

function baseState(): GameState {
  let s = new GameState(lab);
  s = s.addPlayer('alice', { x: 2, y: 2 });
  return GameState.from({ ...s, phase: 'playing' });
}

describe('validateAction', () => {
  it('move is valid when no wall', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const openDir = dirs.find(d => !lab.getCell(2, 2).walls[d] && (d !== 'N' || 2 > 0));
    if (openDir) {
      expect(state.validateAction('alice', { type: 'move', direction: openDir })).toBe(true);
    }
  });

  it('move is invalid when wall present', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const blockedDir = dirs.find(d => lab.getCell(2, 2).walls[d]);
    if (blockedDir) {
      expect(state.validateAction('alice', { type: 'move', direction: blockedDir })).toBe(false);
    }
  });

  it('shoot requires ammo', () => {
    const state = baseState();
    const noAmmo = GameState.from({ ...state, players: state.players.map(p =>
      ({ ...p, inventory: { ...p.inventory, ammo: 0 } })) });
    expect(noAmmo.validateAction('alice', { type: 'shoot', direction: 'N' })).toBe(false);
  });

  it('shoot is valid with ammo and not wounded', () => {
    const state = baseState();
    expect(state.validateAction('alice', { type: 'shoot', direction: 'N' })).toBe(true);
  });

  it('wounded player cannot shoot', () => {
    const state = baseState();
    const wounded = GameState.from({ ...state, players: state.players.map(p =>
      ({ ...p, health: 'wounded' as const })) });
    expect(wounded.validateAction('alice', { type: 'shoot', direction: 'N' })).toBe(false);
  });

  it('detonate requires explosives', () => {
    const state = baseState();
    const noExp = GameState.from({ ...state, players: state.players.map(p =>
      ({ ...p, inventory: { ...p.inventory, explosives: 0 } })) });
    expect(noExp.validateAction('alice', { type: 'detonate', direction: 'N' })).toBe(false);
  });

  it('skip is always valid', () => {
    const state = baseState();
    expect(state.validateAction('alice', { type: 'skip' })).toBe(true);
  });

  it('stab requires daggers and not wounded', () => {
    const state = baseState();
    const noDagger = GameState.from({ ...state, players: state.players.map(p =>
      ({ ...p, inventory: { ...p.inventory, daggers: 0 } })) });
    expect(noDagger.validateAction('alice', { type: 'stab' })).toBe(false);
    expect(state.validateAction('alice', { type: 'stab' })).toBe(true);
  });
});

describe('applyAction', () => {
  it('throws for unknown player', () => {
    const state = baseState();
    expect(() => state.applyAction('nobody', { type: 'skip' })).toThrow();
  });

  it('skip returns new state with turn incremented', () => {
    const state = baseState();
    const s2 = state.applyAction('alice', { type: 'skip' });
    expect(s2.turn).toBe(state.turn + 1);
  });

  it('move updates player position', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const openDir = dirs.find(d => !lab.getCell(2, 2).walls[d]);
    if (openDir) {
      const s2 = state.applyAction('alice', { type: 'move', direction: openDir });
      const p2 = s2.players.find(p => p.id === 'alice')!;
      expect(p2.pos).not.toEqual({ x: 2, y: 2 });
    }
  });

  it('invalid move throws', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const blockedDir = dirs.find(d => lab.getCell(2, 2).walls[d]);
    if (blockedDir) {
      expect(() => state.applyAction('alice', { type: 'move', direction: blockedDir })).toThrow();
    }
  });

  it('shoot wounds a player in line of sight', () => {
    const state = baseState();
    let s = state.addPlayer('bob', { x: 2, y: 1 }); // north of alice
    s = GameState.from({ ...s, phase: 'playing' });
    // Force wall open between alice (2,2) and bob (2,1)
    const labClone = Labyrinth.from(JSON.parse(JSON.stringify(s.labyrinth)));
    labClone.setWall(2, 2, 2, 1, false);
    s = GameState.from({ ...s, labyrinth: labClone });
    const s2 = s.applyAction('alice', { type: 'shoot', direction: 'N' });
    const bob = s2.players.find(p => p.id === 'bob')!;
    expect(bob.health).toBe('wounded');
    const alice = s2.players.find(p => p.id === 'alice')!;
    expect(alice.inventory.ammo).toBe(2);
  });

  it('detonate removes wall between cells', () => {
    const state = baseState();
    const labClone = Labyrinth.from(JSON.parse(JSON.stringify(state.labyrinth)));
    labClone.setWall(2, 2, 2, 1, true);
    const wallState = GameState.from({ ...state, labyrinth: labClone });
    const s2 = wallState.applyAction('alice', { type: 'detonate', direction: 'N' });
    expect(s2.labyrinth.getCell(2, 2).walls.N).toBe(false);
    expect(s2.labyrinth.getCell(2, 1).walls.S).toBe(false);
    const alice = s2.players.find(p => p.id === 'alice')!;
    expect(alice.inventory.explosives).toBe(2);
  });

  it('does not mutate original state', () => {
    const state = baseState();
    const original = JSON.stringify(state);
    state.applyAction('alice', { type: 'skip' });
    expect(JSON.stringify(state)).toBe(original);
  });

  it('win condition: treasure carrier at exit finishes the game', () => {
    const state = baseState();
    const { exitCell } = state.labyrinth;
    const winState = GameState.from({
      ...state,
      treasurePos: null,
      players: [{ ...state.players[0], pos: { ...exitCell }, carryingTreasure: true }],
    });
    const s2 = winState.applyAction('alice', { type: 'skip' });
    expect(s2.phase).toBe('finished');
    expect(s2.winner).toBe('alice');
  });
});
```

**Step 2: Run the test**

```bash
npx jest src/game-engine.test.ts
```
Expected: all tests pass.

**Step 3: Commit**

```bash
git add src/game-engine.test.ts
git commit -m "test: rewrite game-engine tests for GameState class methods"
```

---

### Task 6: Update `src/serialization.ts` and `src/serialization.test.ts`

`fromJSON` currently mutates a cast object. Replace with `GameState.from()`. Tests update call sites.

**Files:**
- Modify: `src/serialization.ts`
- Modify: `src/serialization.test.ts`

**Step 1: Rewrite `src/serialization.ts`**

```ts
import { GameStateData } from './model/types';
import { GameState } from './model/game-state';

export function toJSON(state: GameStateData): string {
  return JSON.stringify(state);
}

export function fromJSON(json: string): GameState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || !('labyrinth' in parsed)) {
    throw new Error('Invalid GameState JSON: missing labyrinth');
  }
  return GameState.from(parsed as GameStateData);
}
```

**Step 2: Rewrite `src/serialization.test.ts`**

```ts
import { toJSON, fromJSON } from './serialization';
import { GameState } from './model/game-state';
import { generateLabyrinth } from './generator';
import { Labyrinth } from './model/labyrinth';

describe('serialization', () => {
  const lab = generateLabyrinth({
    width: 6, height: 6, riverCount: 1,
    wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 99
  });

  it('round-trips GameState through JSON', () => {
    let state = new GameState(lab);
    state = state.addPlayer('alice', { x: 1, y: 1 });
    const json = toJSON(state);
    const restored = fromJSON(json);
    expect(JSON.stringify(restored)).toBe(JSON.stringify(state));
  });

  it('toJSON returns a plain string', () => {
    const state = new GameState(lab);
    expect(typeof toJSON(state)).toBe('string');
  });

  it('fromJSON throws on invalid input', () => {
    expect(() => fromJSON('not json')).toThrow();
    expect(() => fromJSON('{}')).toThrow();
  });

  it('fromJSON restores a Labyrinth class instance with callable methods', () => {
    let state = new GameState(lab);
    state = state.addPlayer('alice', { x: 1, y: 1 });
    const json = toJSON(state);
    const restored = fromJSON(json);
    expect(restored.labyrinth).toBeInstanceOf(Labyrinth);
    expect(restored).toBeInstanceOf(GameState);
    expect(() => restored.validateAction('alice', { type: 'move', direction: 'N' })).not.toThrow();
  });
});
```

**Step 3: Run the tests**

```bash
npx jest src/serialization.test.ts
```
Expected: all tests pass.

**Step 4: Commit**

```bash
git add src/serialization.ts src/serialization.test.ts
git commit -m "refactor: serialization uses GameState.from(), update tests"
```

---

### Task 7: Update `src/index.ts`

Remove the old standalone function exports and export `GameState` class instead.

**Files:**
- Modify: `src/index.ts`

**Step 1: Rewrite `src/index.ts`**

```ts
export { generateLabyrinth } from './generator';
export { GameState } from './model/game-state';
export { toJSON, fromJSON } from './serialization';
export * from './model/types';
```

**Step 2: Verify compilation**

```bash
npx tsc --noEmit
```
Expected: no errors.

**Step 3: Commit**

```bash
git add src/index.ts
git commit -m "refactor: update src/index.ts to export GameState class, remove standalone functions"
```

---

### Task 8: Update CLI files

**Files:**
- Modify: `cli/game-loop.ts`
- Modify: `cli/index.ts`
- Modify: `cli/ai.ts`
- Modify: `cli/ai.test.ts`

**Step 1: Update `cli/game-loop.ts`**

Remove `applyAction` and `validateAction` imports from `game-engine`. Use `state.applyAction()` and `state.validateAction()` instead. Type annotation changes to `GameState` (class):

```ts
// Before
import { GameStateData, Action, Direction } from '../src/model/types';
import { applyAction, validateAction } from '../src/game-engine';

// After
import { Action, Direction } from '../src/model/types';
import { GameState } from '../src/model/game-state';
```

Update all `GameStateData` type annotations to `GameState`.

`promptAction` function: change `validateAction(state, playerId, result.action)` → `state.validateAction(playerId, result.action)`

`runGameLoop`:
- `state = applyAction(state, current.id, action)` → `state = state.applyAction(current.id, action)` (two occurrences)

**Step 2: Update `cli/index.ts`**

```ts
// Before
import { createGameState, addPlayer } from '../src/game-state';

// After
import { GameState } from '../src/model/game-state';
```

Change:
```ts
// Before
let state = createGameState(lab);
// ...
state = addPlayer(state, playerConfigs[i].id, startPositions[i % startPositions.length]);
state = { ...state, phase: 'playing' };

// After
let state = new GameState(lab);
// ...
state = state.addPlayer(playerConfigs[i].id, startPositions[i % startPositions.length]);
state = GameState.from({ ...state, phase: 'playing' });
```

**Step 3: Update `cli/ai.ts`**

```ts
// Before
import { GameState, Action } from '../src/model/types';
import { validateAction } from '../src/game-engine';
// ...
if (validateAction(state, playerId, action)) return action;

// After
import { Action } from '../src/model/types';
import { GameState } from '../src/model/game-state';
// ...
if (state.validateAction(playerId, action)) return action;
```

**Step 4: Update `cli/ai.test.ts`**

```ts
// Before
import { createGameState, addPlayer } from '../src/game-state';
import { validateAction } from '../src/game-engine';
// ...
let state = createGameState(lab);
state = addPlayer(state, 'ai', { x: 2, y: 2 });
return { ...state, phase: 'playing' as const };
// ...
expect(validateAction(state, 'ai', action)).toBe(true);

// After
import { GameState } from '../src/model/game-state';
// ...
let state = new GameState(lab);
state = state.addPlayer('ai', { x: 2, y: 2 });
return GameState.from({ ...state, phase: 'playing' as const });
// ...
expect(state.validateAction('ai', action)).toBe(true);
```

Also update the `dead` state construction:
```ts
// Before
const dead = { ...state, players: state.players.map(p => ({ ...p, isAlive: false })) };

// After
const dead = GameState.from({ ...state, players: state.players.map(p => ({ ...p, isAlive: false })) });
```

**Step 5: Run all tests**

```bash
npm test
```
Expected: all tests pass.

**Step 6: Commit**

```bash
git add cli/game-loop.ts cli/index.ts cli/ai.ts cli/ai.test.ts
git commit -m "refactor: update CLI to use GameState class methods"
```

---

### Task 9: Delete old files

The standalone-function modules are fully replaced by the class.

**Files:**
- Delete: `src/game-state.ts`
- Delete: `src/game-engine.ts`

**Step 1: Delete the files**

```bash
git rm src/game-state.ts src/game-engine.ts
```

**Step 2: Verify everything still compiles and tests pass**

```bash
npx tsc --noEmit && npm test
```
Expected: no compile errors, all tests pass.

**Step 3: Commit**

```bash
git commit -m "refactor: delete src/game-state.ts and src/game-engine.ts (absorbed into GameState class)"
```

---

### Task 10: Final verification

**Step 1: Run full test suite**

```bash
npm test
```
Expected: all tests pass, no skipped tests.

**Step 2: Run build**

```bash
npm run build
```
Expected: clean build, no errors.

**Step 3: Smoke-test the CLI**

```bash
npm run play
```
Expected: game launches, setup wizard appears, game is playable.
