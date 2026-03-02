# Labyrinth Class Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace standalone labyrinth functions with a `Labyrinth` class that holds all grid operations as methods.

**Architecture:** Rename `Labyrinth` interface → `LabyrinthData` in `types.ts`. Add `class Labyrinth implements LabyrinthData` in `labyrinth.ts` with `constructor(w, h)`, `static from(data)`, and methods `getCell`, `setWall`, `canMove`, `neighbors`. Update all callers. `GameState.labyrinth: LabyrinthData` (typed as interface to avoid circular import); callers with `state.labyrinth` cast to `Labyrinth` where methods are needed. `fromJSON` reconstructs a `Labyrinth` instance.

**Tech Stack:** TypeScript, Jest + ts-jest. Run tests with `npm test`. Build with `npm run build`.

---

### Task 1: Rename interface `Labyrinth` → `LabyrinthData` in `types.ts`

**Files:**
- Modify: `src/types.ts`

This rename is a prerequisite. Do it first so TypeScript surfaces all broken imports immediately.

**Step 1: Edit `src/types.ts`**

Change line 29 from `export interface Labyrinth {` to:

```typescript
export interface LabyrinthData {
```

Also update `GameState` field on line 61 from `labyrinth: Labyrinth;` to:

```typescript
  labyrinth: LabyrinthData;
```

**Step 2: Run build to see what breaks**

```bash
npm run build 2>&1 | head -60
```

Expected: TypeScript errors in `src/labyrinth.ts`, `src/generator.ts`, `src/game-state.ts` complaining that `Labyrinth` is not found. This is expected — we'll fix them task by task.

**Step 3: Commit**

```bash
git add src/types.ts
git commit -m "refactor: rename Labyrinth interface to LabyrinthData"
```

---

### Task 2: Rewrite `src/labyrinth.test.ts` to test the class API (failing tests)

**Files:**
- Modify: `src/labyrinth.test.ts`

These tests will fail until the class is implemented in Task 3. That's intentional — TDD.

**Step 1: Replace the file contents**

```typescript
import { Labyrinth, opposite } from './labyrinth';

describe('opposite', () => {
  it('returns opposite direction', () => {
    expect(opposite('N')).toBe('S');
    expect(opposite('S')).toBe('N');
    expect(opposite('E')).toBe('W');
    expect(opposite('W')).toBe('E');
  });
});

describe('Labyrinth constructor', () => {
  it('creates a grid of the right size with all walls present', () => {
    const lab = new Labyrinth(4, 5);
    expect(lab.width).toBe(4);
    expect(lab.height).toBe(5);
    expect(lab.cells.length).toBe(5);
    expect(lab.cells[0].length).toBe(4);
    expect(lab.cells[0][0].walls.N).toBe(true);
    expect(lab.cells[0][0].walls.E).toBe(true);
  });
});

describe('Labyrinth.from', () => {
  it('reconstructs a Labyrinth instance from plain data', () => {
    const lab = new Labyrinth(4, 4);
    const plain = JSON.parse(JSON.stringify(lab));
    const restored = Labyrinth.from(plain);
    expect(restored).toBeInstanceOf(Labyrinth);
    expect(restored.width).toBe(4);
    expect(restored.canMove(0, 0, 'S')).toBe(false);
  });
});

describe('Labyrinth#setWall', () => {
  it('removes the wall on both sides of an edge', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 2, 1, false);
    expect(lab.cells[1][1].walls.E).toBe(false);
    expect(lab.cells[1][2].walls.W).toBe(false);
  });

  it('adds the wall on both sides', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 2, 1, false);
    lab.setWall(1, 1, 2, 1, true);
    expect(lab.cells[1][1].walls.E).toBe(true);
    expect(lab.cells[1][2].walls.W).toBe(true);
  });

  it('throws for non-adjacent cells', () => {
    const lab = new Labyrinth(4, 4);
    expect(() => lab.setWall(0, 0, 2, 0, false)).toThrow();
  });
});

describe('Labyrinth#canMove', () => {
  it('returns false when wall is present', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.canMove(1, 1, 'N')).toBe(false);
  });

  it('returns true when wall is removed', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 1, 0, false);
    expect(lab.canMove(1, 1, 'N')).toBe(true);
  });

  it('returns false when moving out of bounds', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.canMove(0, 0, 'N')).toBe(false);
    expect(lab.canMove(0, 0, 'W')).toBe(false);
  });
});

describe('Labyrinth#getCell', () => {
  it('returns the correct cell', () => {
    const lab = new Labyrinth(4, 4);
    const cell = lab.getCell(2, 3);
    expect(cell.x).toBe(2);
    expect(cell.y).toBe(3);
  });
});

describe('Labyrinth#neighbors', () => {
  it('returns all four in-bounds neighbors with direction', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.neighbors(1, 1)).toHaveLength(4);
  });

  it('returns fewer neighbors at a corner', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.neighbors(0, 0)).toHaveLength(2);
  });
});
```

**Step 2: Run the tests to confirm they fail**

```bash
npm test -- --testPathPattern=labyrinth.test 2>&1 | tail -20
```

Expected: FAIL — `Labyrinth` is not exported from `./labyrinth`.

---

### Task 3: Implement `class Labyrinth` in `src/labyrinth.ts`

**Files:**
- Modify: `src/labyrinth.ts`

**Step 1: Replace the entire file**

```typescript
import { Direction, Cell, LabyrinthData, River, WormholeGroup } from './types';

export function opposite(dir: Direction): Direction {
  const map: Record<Direction, Direction> = { N: 'S', S: 'N', E: 'W', W: 'E' };
  return map[dir];
}

// (dx, dy) for each direction — note: y increases downward
export const DELTA: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  S: { dx: 0, dy: 1 },
  E: { dx: 1, dy: 0 },
  W: { dx: -1, dy: 0 },
};

function makeCell(x: number, y: number): Cell {
  return {
    x,
    y,
    type: 'empty',
    walls: { N: true, S: true, E: true, W: true },
  };
}

function dirBetween(x1: number, y1: number, x2: number, y2: number): Direction {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 1 && dy === 0) return 'E';
  if (dx === -1 && dy === 0) return 'W';
  if (dx === 0 && dy === -1) return 'N';
  if (dx === 0 && dy === 1) return 'S';
  throw new Error(`Cells (${x1},${y1}) and (${x2},${y2}) are not adjacent`);
}

export class Labyrinth implements LabyrinthData {
  width: number;
  height: number;
  cells: Cell[][];
  rivers: River[];
  wormholeGroups: WormholeGroup[];
  exitCell: { x: number; y: number; wallSide: Direction };
  treasurePos: { x: number; y: number };
  arsenalPos: { x: number; y: number };
  hospitalPos: { x: number; y: number };

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = [];
    for (let y = 0; y < height; y++) {
      this.cells.push([]);
      for (let x = 0; x < width; x++) {
        this.cells[y].push(makeCell(x, y));
      }
    }
    this.rivers = [];
    this.wormholeGroups = [];
    // Placeholders — filled by generator
    this.exitCell = { x: 0, y: 0, wallSide: 'N' };
    this.treasurePos = { x: 0, y: 0 };
    this.arsenalPos = { x: 0, y: 0 };
    this.hospitalPos = { x: 0, y: 0 };
  }

  static from(data: LabyrinthData): Labyrinth {
    const lab = Object.create(Labyrinth.prototype) as Labyrinth;
    Object.assign(lab, data);
    return lab;
  }

  getCell(x: number, y: number): Cell {
    return this.cells[y][x];
  }

  setWall(x1: number, y1: number, x2: number, y2: number, value: boolean): void {
    const dir = dirBetween(x1, y1, x2, y2);
    this.cells[y1][x1].walls[dir] = value;
    this.cells[y2][x2].walls[opposite(dir)] = value;
  }

  canMove(x: number, y: number, dir: Direction): boolean {
    const cell = this.cells[y][x];
    if (cell.walls[dir]) return false;
    const { dx, dy } = DELTA[dir];
    const nx = x + dx;
    const ny = y + dy;
    return nx >= 0 && nx < this.width && ny >= 0 && ny < this.height;
  }

  neighbors(x: number, y: number): Array<{ x: number; y: number; dir: Direction }> {
    const dirs: Direction[] = ['N', 'S', 'E', 'W'];
    return dirs
      .map((dir) => {
        const { dx, dy } = DELTA[dir];
        return { x: x + dx, y: y + dy, dir };
      })
      .filter(({ x: nx, y: ny }) => nx >= 0 && nx < this.width && ny >= 0 && ny < this.height);
  }
}
```

**Step 2: Run the labyrinth tests**

```bash
npm test -- --testPathPattern=labyrinth.test 2>&1 | tail -20
```

Expected: All PASS.

**Step 3: Commit**

```bash
git add src/labyrinth.ts src/labyrinth.test.ts
git commit -m "feat: add Labyrinth class with grid methods"
```

---

### Task 4: Update `src/generator.ts`

**Files:**
- Modify: `src/generator.ts`

**Step 1: Update the import line (line 1)**

Change:
```typescript
import { Labyrinth, Direction, River, WormholeGroup, GeneratorConfig } from './types';
```
To:
```typescript
import { LabyrinthData, Direction, River, WormholeGroup, GeneratorConfig } from './types';
```

**Step 2: Update the import from labyrinth.ts (line 3)**

Change:
```typescript
import { makeEmptyLabyrinth, setWall, neighbors, canMove, DELTA } from './labyrinth';
```
To:
```typescript
import { Labyrinth, DELTA } from './labyrinth';
```

**Step 3: Update all function signatures — replace `Labyrinth` type annotation with `LabyrinthData` where it's a parameter/return type, but keep `Labyrinth` (class) for local variables**

`placeSpecialCells` signature: change `lab: Labyrinth` → `lab: LabyrinthData`
`placeRivers` signature: change `lab: Labyrinth` → `lab: LabyrinthData`
`placeWormholes` signature: change `lab: Labyrinth` → `lab: LabyrinthData`
`generateMaze` return type and local: change `Labyrinth` → `Labyrinth` (class — keep as-is since it uses `new Labyrinth`)
`generateLabyrinth` return type: change `Labyrinth` → `LabyrinthData`

**Step 4: Update `generateMaze` to use `new Labyrinth(width, height)` and class methods**

Change line 150:
```typescript
  const lab = makeEmptyLabyrinth(width, height);
```
To:
```typescript
  const lab = new Labyrinth(width, height);
```

Change DFS usage of standalone functions to class methods:
```typescript
    const ns = rng.shuffle(neighbors(lab, x, y).filter(n => !visited.has(`${n.x},${n.y}`)));
```
→
```typescript
    const ns = rng.shuffle(lab.neighbors(x, y).filter(n => !visited.has(`${n.x},${n.y}`)));
```

```typescript
        setWall(lab, x, y, n.x, n.y, false);
```
→
```typescript
        lab.setWall(x, y, n.x, n.y, false);
```

**Step 5: Update `placeRivers` — replace `canMove(lab, ...)` with `lab.canMove(...)`**

```typescript
      const openDirs = rng.shuffle([...dirs]).filter(d => {
        if (!canMove(lab, cx, cy, d)) return false;
```
→
```typescript
      const openDirs = rng.shuffle([...dirs]).filter(d => {
        if (!lab.canMove(cx, cy, d)) return false;
```

**Step 6: Run build to verify**

```bash
npm run build 2>&1 | grep -E "error|warning" | head -20
```

Expected: No errors from `generator.ts`.

**Step 7: Run tests**

```bash
npm test 2>&1 | tail -20
```

Expected: All existing tests still pass.

**Step 8: Commit**

```bash
git add src/generator.ts
git commit -m "refactor: update generator to use Labyrinth class methods"
```

---

### Task 5: Update `src/game-state.ts`

**Files:**
- Modify: `src/game-state.ts`

**Step 1: Update import line (line 1)**

Change:
```typescript
import { GameState, Labyrinth, Player } from './types';
```
To:
```typescript
import { GameState, LabyrinthData, Player } from './types';
```

Also add import for the class:
```typescript
import { Labyrinth } from './labyrinth';
```

**Step 2: Update `createGameState` parameter type**

Change:
```typescript
export function createGameState(labyrinth: Labyrinth): GameState {
```
To:
```typescript
export function createGameState(labyrinth: Labyrinth): GameState {
```

(No change needed here — `Labyrinth` class satisfies `LabyrinthData` structurally, so `GameState.labyrinth: LabyrinthData` accepts it.)

**Step 3: Run build**

```bash
npm run build 2>&1 | grep "error" | head -20
```

Expected: No errors from `game-state.ts`.

**Step 4: Commit**

```bash
git add src/game-state.ts
git commit -m "refactor: update game-state imports for LabyrinthData rename"
```

---

### Task 6: Update `src/game-engine.ts`

**Files:**
- Modify: `src/game-engine.ts`

`game-engine.ts` calls `canMove(state.labyrinth, ...)` and `setWall(s.labyrinth, ...)`. Since `state.labyrinth` is typed as `LabyrinthData` but is always a `Labyrinth` instance at runtime, we cast it.

**Step 1: Replace the labyrinth import (line 2)**

Change:
```typescript
import { canMove, setWall, DELTA } from './labyrinth';
```
To:
```typescript
import { Labyrinth, DELTA } from './labyrinth';
```

**Step 2: Update `canMove` call in `validateAction` (around line 14)**

Change:
```typescript
      return canMove(state.labyrinth, player.pos.x, player.pos.y, action.direction);
```
To:
```typescript
      return (state.labyrinth as Labyrinth).canMove(player.pos.x, player.pos.y, action.direction);
```

**Step 3: Update `setWall` call in `detonate` case (around line 101)**

Change:
```typescript
        setWall(s.labyrinth, p.pos.x, p.pos.y, nx, ny, false);
```
To:
```typescript
        (s.labyrinth as Labyrinth).setWall(p.pos.x, p.pos.y, nx, ny, false);
```

**Step 4: Run build and tests**

```bash
npm run build 2>&1 | grep "error" | head -20
npm test 2>&1 | tail -20
```

Expected: Clean build, all tests pass.

**Step 5: Commit**

```bash
git add src/game-engine.ts
git commit -m "refactor: update game-engine to use Labyrinth class methods"
```

---

### Task 7: Update `cli/renderer.ts`

**Files:**
- Modify: `cli/renderer.ts`

**Step 1: Replace the import (line 2)**

Change:
```typescript
import { canMove } from '../src/labyrinth';
```
To:
```typescript
import { Labyrinth } from '../src/labyrinth';
```

**Step 2: Find and replace all `canMove(` calls in this file**

`canMove(lab, x, y, dir)` → `(lab as Labyrinth).canMove(x, y, dir)`

Note: the parameter type for `lab` in renderer functions is `Labyrinth` (from `types.ts`, now `LabyrinthData`). You'll also need to add `LabyrinthData` to the types import from `../src/types` if not already there. Apply the cast on any `canMove` call.

**Step 3: Run build**

```bash
npm run build 2>&1 | grep "error" | head -20
```

Expected: No errors.

**Step 4: Commit**

```bash
git add cli/renderer.ts
git commit -m "refactor: update renderer to use Labyrinth class canMove"
```

---

### Task 8: Update `src/serialization.ts` to reconstruct `Labyrinth` instances

**Files:**
- Modify: `src/serialization.ts`

`fromJSON` currently returns a plain cast. After this change, `state.labyrinth` will be a proper `Labyrinth` class instance, making `as Labyrinth` casts in game-engine/renderer valid even after a round-trip through JSON.

**Step 1: Add import**

Add to top of file:
```typescript
import { Labyrinth } from './labyrinth';
```

**Step 2: Update `fromJSON`**

After the existing validation check, reconstruct the labyrinth:

```typescript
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
  const state = parsed as GameState;
  state.labyrinth = Labyrinth.from(state.labyrinth);
  return state;
}
```

**Step 3: Run build and tests**

```bash
npm run build 2>&1 | grep "error" | head -20
npm test 2>&1 | tail -30
```

Expected: Clean build, all tests pass.

**Step 4: Commit**

```bash
git add src/serialization.ts
git commit -m "refactor: fromJSON reconstructs Labyrinth class instance"
```

---

### Task 9: Final verification

**Step 1: Run full test suite**

```bash
npm test 2>&1
```

Expected: All test suites pass, no errors.

**Step 2: Run build**

```bash
npm run build 2>&1
```

Expected: Clean compilation, output in `dist/`.

**Step 3: Smoke-test the CLI**

```bash
npm run visualize 2>&1 | head -5
```

Expected: Runs without errors, produces `labyrinth.svg`.

**Step 4: Final commit if anything was adjusted**

```bash
git add -A
git status
```

Only commit if there are outstanding changes. Otherwise the work is done.
