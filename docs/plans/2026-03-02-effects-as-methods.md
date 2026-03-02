# Effects as GameState Methods Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Move `applyRiverDrift` and `applyLandingEffects` from `src/effects.ts` into `GameState` as class methods, add signatures to `GameStateData`, and delete `src/effects.ts`.

**Architecture:** Add method signatures to the `GameStateData` interface in `types.ts`, then move implementations into `GameState` (with the private helper `updatePlayer`). Update `applyAction` to call the new instance methods. Rewrite `effects.test.ts` to test via `GameState` instances. Delete `effects.ts`.

**Tech Stack:** TypeScript, Jest + ts-jest, Node.js.

---

### Task 1: Add method signatures to `GameStateData`

**Files:**
- Modify: `src/model/types.ts`

**Step 1: Add method signatures to the interface**

In `src/model/types.ts`, add the two method signatures to the `GameStateData` interface (after the `winner` field):

```ts
export interface GameStateData {
  labyrinth: LabyrinthData;
  players: Player[];
  treasurePos: { x: number; y: number } | null;
  turn: number;
  phase: GamePhase;
  winner: string | null;
  applyRiverDrift(): GameStateData;
  applyLandingEffects(player: Player): GameStateData;
}
```

**Step 2: Verify TypeScript reports GameState as non-conforming**

Run: `npm run build 2>&1 | head -20`
Expected: errors saying `GameState` does not implement `applyRiverDrift` and `applyLandingEffects`.

**Step 3: Commit**

```bash
git add src/model/types.ts
git commit -m "feat: add applyRiverDrift and applyLandingEffects signatures to GameStateData"
```

---

### Task 2: Rewrite effects.test.ts to use GameState methods

**Files:**
- Modify: `src/effects.test.ts`

**Step 1: Replace the test file contents**

Replace `src/effects.test.ts` entirely with the following:

```ts
import { GameState } from './model/game-state';
import { GameStateData, Player } from './model/types';
import { generateLabyrinth } from './generator';

function makeState(overrides?: Partial<GameStateData>): GameState {
  const lab = generateLabyrinth({
    width: 6, height: 6, riverCount: 0,
    wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 5
  });
  return GameState.from({
    labyrinth: lab,
    players: [],
    treasurePos: { ...lab.treasurePos },
    turn: 0,
    phase: 'playing',
    winner: null,
    ...overrides,
  });
}

function makePlayer(overrides?: Partial<Player>): Player {
  return {
    id: 'p1',
    pos: { x: 0, y: 0 },
    health: 'healthy',
    inventory: { ammo: 0, daggers: 0, explosives: 0 },
    carryingTreasure: false,
    isAlive: true,
    ...overrides,
  };
}

describe('applyLandingEffects', () => {
  it('refills inventory when landing on arsenal', () => {
    const state = makeState();
    const { arsenalPos } = state.labyrinth;
    const player = makePlayer({ pos: arsenalPos });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.inventory).toEqual({ ammo: 3, daggers: 3, explosives: 3 });
  });

  it('heals wounded player on hospital', () => {
    const state = makeState();
    const { hospitalPos } = state.labyrinth;
    const player = makePlayer({ pos: hospitalPos, health: 'wounded' });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.health).toBe('healthy');
  });

  it('healthy player picks up treasure', () => {
    const state = makeState();
    const { treasurePos } = state.labyrinth;
    const player = makePlayer({ pos: treasurePos });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.carryingTreasure).toBe(true);
    expect(s2.treasurePos).toBeNull();
  });

  it('wounded player cannot pick up treasure', () => {
    const state = makeState();
    const { treasurePos } = state.labyrinth;
    const player = makePlayer({ pos: treasurePos, health: 'wounded' });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.carryingTreasure).toBe(false);
    expect(s2.treasurePos).not.toBeNull();
  });

  it('wormhole teleports player to next cell in group', () => {
    const state = makeState();
    const lab = generateLabyrinth({
      width: 6, height: 6, riverCount: 0,
      wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 77
    });
    const group = lab.wormholeGroups[0];
    const player = makePlayer({ pos: group.cells[0] });
    const s2 = GameState.from({ ...state, labyrinth: lab, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.pos).toEqual(group.cells[1]);
  });
});

describe('applyRiverDrift', () => {
  function makeRiverState(): { state: GameState; player: Player } {
    const lab = generateLabyrinth({
      width: 8, height: 8, riverCount: 1,
      wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 100
    });
    const river = lab.rivers[0];
    if (river.cells.length < 3) throw new Error('River too short for test');
    const player = makePlayer({ pos: { ...river.cells[0] } });
    const state = GameState.from({
      labyrinth: lab, players: [player],
      treasurePos: { ...lab.treasurePos }, turn: 1,
      phase: 'playing', winner: null,
    });
    return { state, player };
  }

  it('moves player 2 cells downstream when on a river', () => {
    const { state } = makeRiverState();
    const river = state.labyrinth.rivers[0];
    const s2 = state.applyRiverDrift();
    const p2 = s2.players[0];
    const expectedPos = river.cells[Math.min(2, river.cells.length - 1)];
    expect(p2.pos).toEqual(expectedPos);
  });

  it('player not on river is unaffected', () => {
    const { state, player } = makeRiverState();
    const p = { ...player, pos: { x: 0, y: 0 } };
    const s = GameState.from({ ...state, players: [p] });
    const s2 = s.applyRiverDrift();
    const p2 = s2.players[0];
    expect(p2.isAlive).toBe(true);
  });

  it('wounded player carrying treasure drops it on river drift', () => {
    const { state } = makeRiverState();
    const river = state.labyrinth.rivers[0];
    const woundedPlayer: Player = {
      ...state.players[0],
      health: 'wounded',
      carryingTreasure: true,
    };
    const s = GameState.from({ ...state, players: [woundedPlayer], treasurePos: null });
    const s2 = s.applyRiverDrift();
    const p2 = s2.players[0];
    expect(p2.carryingTreasure).toBe(false);
    const mouth = river.cells[river.cells.length - 1];
    expect(s2.treasurePos).toEqual(mouth);
  });
});
```

**Step 2: Run the new tests to verify they fail**

Run: `npm test -- --testPathPattern=effects 2>&1 | tail -20`
Expected: FAIL — methods `applyRiverDrift` / `applyLandingEffects` do not exist on `GameState` yet. TypeScript compilation errors or runtime "not a function" errors.

**Step 3: Commit**

```bash
git add src/effects.test.ts
git commit -m "test: rewrite effects tests to use GameState instance methods"
```

---

### Task 3: Add implementations to GameState

**Files:**
- Modify: `src/model/game-state.ts`

**Step 1: Add three new methods to the GameState class**

Inside the `GameState` class in `src/model/game-state.ts`, after the `applyAction` method, add:

```ts
private updatePlayer(updated: Player): GameState {
  return GameState.from({
    ...this,
    players: this.players.map(p => p.id === updated.id ? updated : p),
  });
}

applyRiverDrift(): GameState {
  let s: GameStateData = { ...this, players: [...this.players] };

  for (const player of s.players) {
    if (!player.isAlive) continue;

    const river = s.labyrinth.rivers.find(r =>
      r.cells.some(c => c.x === player.pos.x && c.y === player.pos.y)
    );
    if (!river) continue;

    const idx = river.cells.findIndex(c => c.x === player.pos.x && c.y === player.pos.y);
    if (idx === -1) continue;

    const newIdx = Math.min(idx + 2, river.cells.length - 1);
    const newPos = river.cells[newIdx];

    let updatedPlayer = { ...player, pos: { ...newPos } };

    // Wounded carrier drops treasure; it drifts to mouth
    if (player.health === 'wounded' && player.carryingTreasure) {
      updatedPlayer = { ...updatedPlayer, carryingTreasure: false };
      const mouth = river.cells[river.cells.length - 1];
      s = { ...s, treasurePos: { ...mouth } };
    }

    s = { ...s, players: s.players.map(p => p.id === player.id ? updatedPlayer : p) };
  }

  return GameState.from(s);
}

applyLandingEffects(player: Player): GameState {
  const { x, y } = player.pos;
  const cell = this.labyrinth.getCell(x, y);

  let s: GameState = this;
  let p = { ...player };

  if (cell.type === 'arsenal') {
    p = { ...p, inventory: { ammo: 3, daggers: 3, explosives: 3 } };
    s = s.updatePlayer(p);
  }

  if (cell.type === 'hospital') {
    p = { ...p, health: 'healthy' };
    s = s.updatePlayer(p);
  }

  if (cell.type === 'treasure' && s.treasurePos !== null && p.health === 'healthy') {
    p = { ...p, carryingTreasure: true };
    s = GameState.from({ ...s, treasurePos: null });
    s = s.updatePlayer(p);
  }

  if (cell.type === 'wormhole') {
    const group = s.labyrinth.wormholeGroups.find(g =>
      g.cells.some(c => c.x === x && c.y === y)
    );
    if (group) {
      const idx = group.cells.findIndex(c => c.x === x && c.y === y);
      const dest = group.cells[(idx + 1) % group.cells.length];
      p = { ...p, pos: { ...dest } };
      s = s.updatePlayer(p);
      // Recurse to apply effects at destination (non-wormhole cells only to avoid loops)
      const destCell = s.labyrinth.getCell(dest.x, dest.y);
      if (destCell.type !== 'wormhole') {
        s = s.applyLandingEffects(p);
      }
    }
  }

  return s;
}
```

Note: `GameStateData` is already imported at the top of `game-state.ts`. No new imports needed.

**Step 2: Run the effects tests to verify they pass**

Run: `npm test -- --testPathPattern=effects 2>&1 | tail -20`
Expected: all 8 tests PASS.

**Step 3: Commit**

```bash
git add src/model/game-state.ts
git commit -m "feat: move applyRiverDrift and applyLandingEffects into GameState class"
```

---

### Task 4: Update applyAction to use instance methods

**Files:**
- Modify: `src/model/game-state.ts`

**Step 1: Replace the two calls in applyAction**

In the `move` case (currently around line 84), replace:
```ts
s = applyLandingEffects(s, p);
```
with:
```ts
s = GameState.from(s).applyLandingEffects(p);
```

Near the bottom of `applyAction` (currently around line 143), replace:
```ts
s = applyRiverDrift(s);
```
with:
```ts
s = GameState.from(s).applyRiverDrift();
```

**Step 2: Remove the import of effects**

Remove this line from the top of `src/model/game-state.ts`:
```ts
import { applyLandingEffects, applyRiverDrift } from '../effects';
```

**Step 3: Run the full test suite**

Run: `npm test 2>&1 | tail -30`
Expected: all tests PASS, no compilation errors.

**Step 4: Commit**

```bash
git add src/model/game-state.ts
git commit -m "refactor: use GameState instance methods in applyAction, remove effects import"
```

---

### Task 5: Delete effects.ts

**Files:**
- Delete: `src/effects.ts`

**Step 1: Delete the file**

Run: `rm src/effects.ts`

**Step 2: Run the full test suite**

Run: `npm test 2>&1 | tail -30`
Expected: all tests PASS.

**Step 3: Verify build is clean**

Run: `npm run build 2>&1 | tail -10`
Expected: no errors.

**Step 4: Commit**

```bash
git add -A
git commit -m "refactor: delete effects.ts, logic now lives on GameState"
```
