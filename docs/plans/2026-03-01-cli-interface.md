# CLI Interface Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a playable terminal CLI for Terra Incognita supporting hot-seat multiplayer, AI opponents, and solo play.

**Architecture:** A `cli/` directory houses five modules (renderer, input parser, AI, game loop, setup wizard) that wrap the existing `src/` game engine. A new `scripts/play.ts` entry point wires everything together. No new runtime dependencies — Node.js `readline` built-in only.

**Tech Stack:** TypeScript 5, Node.js `readline`, ts-node (already installed), Jest (already configured).

---

## Prep: Update Jest config to include `cli/` tests

**Files:**
- Modify: `jest.config.ts`

**Step 1: Update roots**

```typescript
// jest.config.ts
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/*.test.ts'],
  roots: ['<rootDir>/src', '<rootDir>/cli'],
};

export default config;
```

**Step 2: Verify tests still pass**

```bash
npm test
```
Expected: All existing tests PASS.

**Step 3: Commit**

```bash
git add jest.config.ts
git commit -m "chore: add cli/ to jest roots"
```

---

## Task 1: `cli/input.ts` — command parser

**Files:**
- Create: `cli/input.ts`
- Create: `cli/input.test.ts`

### What it does

Parses a raw user string like `"move north"` into an `Action` object, or returns an error string.

```typescript
import { Action } from '../src/types';

export type ParseResult =
  | { ok: true; action: Action }
  | { ok: false; error: string };

export function parseCommand(raw: string): ParseResult
```

Direction aliases: `n`→`N`, `s`→`S`, `e`→`E`, `w`→`W`, `north`→`N`, `south`→`S`, `east`→`E`, `west`→`W`.

Commands:
- `move <dir>` → `{ type: 'move', direction: Direction }`
- `shoot <dir>` → `{ type: 'shoot', direction: Direction }`
- `detonate <dir>` → `{ type: 'detonate', direction: Direction }`
- `stab` → `{ type: 'stab' }`
- `skip` → `{ type: 'skip' }`
- Anything else → `{ ok: false, error: 'Unknown command. Type help for list.' }`

**Step 1: Write the failing tests**

```typescript
// cli/input.test.ts
import { parseCommand } from './input';

describe('parseCommand', () => {
  it('parses move with full direction word', () => {
    const r = parseCommand('move north');
    expect(r).toEqual({ ok: true, action: { type: 'move', direction: 'N' } });
  });

  it('parses move with single letter direction', () => {
    const r = parseCommand('move e');
    expect(r).toEqual({ ok: true, action: { type: 'move', direction: 'E' } });
  });

  it('parses shoot west', () => {
    const r = parseCommand('shoot w');
    expect(r).toEqual({ ok: true, action: { type: 'shoot', direction: 'W' } });
  });

  it('parses detonate south', () => {
    const r = parseCommand('detonate south');
    expect(r).toEqual({ ok: true, action: { type: 'detonate', direction: 'S' } });
  });

  it('parses stab', () => {
    expect(parseCommand('stab')).toEqual({ ok: true, action: { type: 'stab' } });
  });

  it('parses skip', () => {
    expect(parseCommand('skip')).toEqual({ ok: true, action: { type: 'skip' } });
  });

  it('is case-insensitive', () => {
    const r = parseCommand('MOVE NORTH');
    expect(r).toEqual({ ok: true, action: { type: 'move', direction: 'N' } });
  });

  it('trims whitespace', () => {
    const r = parseCommand('  skip  ');
    expect(r).toEqual({ ok: true, action: { type: 'skip' } });
  });

  it('returns error for unknown command', () => {
    const r = parseCommand('fly');
    expect(r.ok).toBe(false);
  });

  it('returns error for move without direction', () => {
    const r = parseCommand('move');
    expect(r.ok).toBe(false);
  });

  it('returns error for move with invalid direction', () => {
    const r = parseCommand('move up');
    expect(r.ok).toBe(false);
  });
});
```

**Step 2: Run to confirm failure**

```bash
npm test -- --testPathPattern=cli/input
```
Expected: FAIL — `cli/input` not found.

**Step 3: Implement `cli/input.ts`**

```typescript
// cli/input.ts
import { Action, Direction } from '../src/types';

export type ParseResult =
  | { ok: true; action: Action }
  | { ok: false; error: string };

const DIR_MAP: Record<string, Direction> = {
  n: 'N', north: 'N',
  s: 'S', south: 'S',
  e: 'E', east: 'E',
  w: 'W', west: 'W',
};

export function parseCommand(raw: string): ParseResult {
  const parts = raw.trim().toLowerCase().split(/\s+/);
  const cmd = parts[0];

  switch (cmd) {
    case 'skip':
      return { ok: true, action: { type: 'skip' } };

    case 'stab':
      return { ok: true, action: { type: 'stab' } };

    case 'move':
    case 'shoot':
    case 'detonate': {
      const dirStr = parts[1];
      const direction = dirStr ? DIR_MAP[dirStr] : undefined;
      if (!direction) {
        return { ok: false, error: `'${cmd}' requires a direction: n, s, e, w (or north, south, east, west).` };
      }
      if (cmd === 'move') return { ok: true, action: { type: 'move', direction } };
      if (cmd === 'shoot') return { ok: true, action: { type: 'shoot', direction } };
      return { ok: true, action: { type: 'detonate', direction } };
    }

    default:
      return { ok: false, error: `Unknown command '${cmd}'. Type 'help' for the list of commands.` };
  }
}

export const HELP_TEXT = `
Commands:
  move <n|s|e|w>       Move in a direction
  shoot <n|s|e|w>      Shoot (costs 1 ammo)
  stab                 Stab players in same cell (costs 1 dagger)
  detonate <n|s|e|w>   Destroy adjacent wall (costs 1 explosive)
  skip                 Do nothing this turn
  help                 Show this list
  quit                 Exit the game
`.trim();
```

**Step 4: Run tests to confirm pass**

```bash
npm test -- --testPathPattern=cli/input
```
Expected: All 11 tests PASS.

**Step 5: Commit**

```bash
git add cli/input.ts cli/input.test.ts
git commit -m "feat: cli input parser"
```

---

## Task 2: `cli/renderer.ts` — ASCII grid + text renderers

**Files:**
- Create: `cli/renderer.ts`
- Create: `cli/renderer.test.ts`

### What it does

Two exported functions:

```typescript
import { GameState } from '../src/types';

// Returns multi-line string: status bar + full grid with Unicode box-drawing
export function renderGrid(state: GameState, currentPlayerId: string): string

// Returns multi-line string: status bar + text description of current cell
export function renderText(state: GameState, currentPlayerId: string): string
```

#### renderGrid details

The grid uses Unicode box-drawing characters. Cell content is 4 chars wide. Only the current player's position is shown (`[P] `, padded to 4 chars). Cell types are shown with 4-char labels:

| Cell type  | Label  |
|------------|--------|
| empty      | `    ` |
| arsenal    | ` A  ` |
| hospital   | ` H  ` |
| river      | ` ~~ ` |
| wormhole   | ` ◎  ` |
| exit       | `    ` (exit shown as arrow on border) |

If the current player is on this cell, show `[P] ` (overrides cell type label).

Grid rendering algorithm:
- For each row `y` from 0 to `height - 1`:
  - Top wall row: for each column `x`, emit `junctionChar(jx=x, jy=y)` + `hSeg(x, y)` (4-char horizontal segment or spaces)
  - After last column: `junctionChar(jx=width, jy=y)` + newline
  - Content row: for each column `x`, emit `vSeg(x, y)` (left wall `│` or ` `) + `cellContent(x, y)`
  - After last column: `vSeg(width, y)` + newline
- Final bottom row: for each column, `junctionChar(jx=x, jy=height)` + `hSeg(x, height)`; then `junctionChar(width, height)`

Helper functions (unexported):

```typescript
// Is there a horizontal wall (─) between row jy-1 and row jy at column x?
function hWallAt(cells: Cell[][], width: number, height: number, x: number, jy: number): boolean {
  if (jy === 0) return cells[0][x].walls.N;
  if (jy === height) return cells[height - 1][x].walls.S;
  return cells[jy][x].walls.N;
}

// Is there a vertical wall (│) between col jx-1 and col jx at row y?
function vWallAt(cells: Cell[][], width: number, height: number, jx: number, y: number): boolean {
  if (jx === 0) return cells[y][0].walls.W;
  if (jx === width) return cells[y][width - 1].walls.E;
  return cells[y][jx].walls.W;
}

// Returns ─ ─ ─ ─ or spaces for a horizontal wall segment at (x, jy)
function hSeg(cells, width, height, x, jy): string {
  return hWallAt(cells, width, height, x, jy) ? '────' : '    ';
}

// Returns │ or space for a vertical wall at (jx, y)
function vSeg(cells, width, height, jx, y): string {
  return vWallAt(cells, width, height, jx, y) ? '│' : ' ';
}
```

Junction character — at junction `(jx, jy)`, determine which arms are present:

```typescript
function junctionChar(cells, width, height, jx, jy): string {
  const N = jy > 0 && vWallAt(cells, width, height, jx, jy - 1);
  const S = jy < height && vWallAt(cells, width, height, jx, jy);
  const W = jx > 0 && hWallAt(cells, width, height, jx - 1, jy);
  const E = jx < width && hWallAt(cells, width, height, jx, jy);

  const key = `${N?1:0}${S?1:0}${E?1:0}${W?1:0}`; // NSEW
  const map: Record<string, string> = {
    '1111': '┼', '1110': '├', '1101': '┤', '1011': '┴', '0111': '┬',
    '1100': '│', '0011': '─', '1010': '└', '1001': '┘', '0110': '┌',
    '0101': '┐', '1000': '╵', '0100': '╷', '0010': '╶', '0001': '╴',
    '0000': ' ',
  };
  return map[key] ?? ' ';
}
```

Status bar (first 2 lines of output, shared by both render modes):

```
Turn 3 — Player 1's turn
healthy | ammo×3  daggers×2  explosives×1
```

Exit indicator: after the grid, scan the exit cell's `wallSide`. Show a label like `↑ EXIT` on the appropriate side (after the last row for a south exit, etc.).

#### renderText details

```
Turn 3 — Player 1's turn
healthy | ammo×3  daggers×2  explosives×1
You are on an empty cell.
Exits: North, East
```

Open exits are all directions where `canMove(labyrinth, x, y, dir)` returns true.

**Step 1: Write the failing tests**

```typescript
// cli/renderer.test.ts
import { renderGrid, renderText } from './renderer';
import { generateLabyrinth } from '../src/generator';
import { createGameState, addPlayer } from '../src/game-state';

function makeState() {
  const lab = generateLabyrinth({ width: 3, height: 3, riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 42 });
  let state = createGameState(lab);
  state = addPlayer(state, 'p1', { x: 0, y: 0 });
  state = { ...state, phase: 'playing' };
  return state;
}

describe('renderText', () => {
  it('includes player turn header', () => {
    const state = makeState();
    const out = renderText(state, 'p1');
    expect(out).toContain("p1's turn");
  });

  it('includes health and inventory', () => {
    const state = makeState();
    const out = renderText(state, 'p1');
    expect(out).toContain('healthy');
    expect(out).toContain('ammo×3');
    expect(out).toContain('daggers×3');
    expect(out).toContain('explosives×3');
  });

  it('mentions exits', () => {
    const state = makeState();
    const out = renderText(state, 'p1');
    expect(out).toMatch(/Exits:/);
  });
});

describe('renderGrid', () => {
  it('includes player turn header', () => {
    const state = makeState();
    const out = renderGrid(state, 'p1');
    expect(out).toContain("p1's turn");
  });

  it('contains box-drawing characters', () => {
    const state = makeState();
    const out = renderGrid(state, 'p1');
    expect(out).toMatch(/[┌┐└┘├┤┬┴┼─│]/);
  });

  it('contains player marker', () => {
    const state = makeState();
    const out = renderGrid(state, 'p1');
    expect(out).toContain('[P]');
  });

  it('does not contain other player markers', () => {
    const lab = generateLabyrinth({ width: 3, height: 3, riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 42 });
    let state = createGameState(lab);
    state = addPlayer(state, 'p1', { x: 0, y: 0 });
    state = addPlayer(state, 'p2', { x: 2, y: 2 });
    state = { ...state, phase: 'playing' };
    const out = renderGrid(state, 'p1');
    // Only [P] appears once (for current player), p2 is not shown
    expect(out.split('[P]').length - 1).toBe(1);
  });
});
```

**Step 2: Run to confirm failure**

```bash
npm test -- --testPathPattern=cli/renderer
```
Expected: FAIL — `cli/renderer` not found.

**Step 3: Implement `cli/renderer.ts`**

Implement the functions described above. Key pointers:
- Import `canMove` from `'../src/labyrinth'`
- Import `Cell`, `GameState`, `Direction` from `'../src/types'`
- Status bar: `Turn ${state.turn} — ${player.id}'s turn`
- Health: `player.health`
- Inventory: `ammo×${inv.ammo}  daggers×${inv.daggers}  explosives×${inv.explosives}`
- Cell type label in renderText: map `cell.type` to a human-readable string (`'arsenal'` → `'an Arsenal cell'`, `'hospital'` → `'a Hospital cell'`, etc.)
- Exits in renderText: loop `['N','S','E','W']`, filter by `canMove`, map to full words (`N`→`North`), join with `, `
- Exit indicator in renderGrid: after the bottom border, check `lab.exitCell.wallSide` and append e.g. `  ↑ EXIT` aligned under the exit column, or `→ EXIT` to the right of the exit row
- Legend line at end of grid: `Legend: A=Arsenal  H=Hospital  ~~=River  ◎=Wormhole`

**Step 4: Run tests to confirm pass**

```bash
npm test -- --testPathPattern=cli/renderer
```
Expected: All tests PASS.

**Step 5: Commit**

```bash
git add cli/renderer.ts cli/renderer.test.ts
git commit -m "feat: cli grid and text renderers"
```

---

## Task 3: `cli/ai.ts` — random AI

**Files:**
- Create: `cli/ai.ts`
- Create: `cli/ai.test.ts`

### What it does

```typescript
import { GameState, Action } from '../src/types';

export function pickAction(state: GameState, playerId: string): Action
```

Tries all possible actions in random order. Checks each with `validateAction`. Returns the first valid one. Falls back to `{ type: 'skip' }` if none are valid.

All possible actions to try:
```typescript
const candidates: Action[] = [
  { type: 'move', direction: 'N' },
  { type: 'move', direction: 'S' },
  { type: 'move', direction: 'E' },
  { type: 'move', direction: 'W' },
  { type: 'shoot', direction: 'N' },
  { type: 'shoot', direction: 'S' },
  { type: 'shoot', direction: 'E' },
  { type: 'shoot', direction: 'W' },
  { type: 'stab' },
  { type: 'detonate', direction: 'N' },
  { type: 'detonate', direction: 'S' },
  { type: 'detonate', direction: 'E' },
  { type: 'detonate', direction: 'W' },
  { type: 'skip' },
];
```

Shuffle with Fisher-Yates using `Math.random()`.

**Step 1: Write the failing tests**

```typescript
// cli/ai.test.ts
import { pickAction } from './ai';
import { generateLabyrinth } from '../src/generator';
import { createGameState, addPlayer } from '../src/game-state';
import { validateAction } from '../src/game-engine';

function makeState(seed = 1) {
  const lab = generateLabyrinth({ width: 5, height: 5, riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed });
  let state = createGameState(lab);
  state = addPlayer(state, 'ai', { x: 2, y: 2 });
  return { ...state, phase: 'playing' as const };
}

describe('pickAction', () => {
  it('returns a valid action', () => {
    const state = makeState();
    const action = pickAction(state, 'ai');
    expect(validateAction(state, 'ai', action)).toBe(true);
  });

  it('returns skip for a dead player', () => {
    const state = makeState();
    const dead = {
      ...state,
      players: state.players.map(p => ({ ...p, isAlive: false })),
    };
    const action = pickAction(dead, 'ai');
    expect(action).toEqual({ type: 'skip' });
  });

  it('returns different actions across multiple calls (random)', () => {
    const state = makeState();
    const actions = new Set<string>();
    for (let i = 0; i < 50; i++) {
      actions.add(JSON.stringify(pickAction(state, 'ai')));
    }
    expect(actions.size).toBeGreaterThan(1);
  });
});
```

**Step 2: Run to confirm failure**

```bash
npm test -- --testPathPattern=cli/ai
```
Expected: FAIL.

**Step 3: Implement `cli/ai.ts`**

```typescript
// cli/ai.ts
import { GameState, Action } from '../src/types';
import { validateAction } from '../src/game-engine';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ALL_ACTIONS: Action[] = [
  { type: 'move', direction: 'N' },
  { type: 'move', direction: 'S' },
  { type: 'move', direction: 'E' },
  { type: 'move', direction: 'W' },
  { type: 'shoot', direction: 'N' },
  { type: 'shoot', direction: 'S' },
  { type: 'shoot', direction: 'E' },
  { type: 'shoot', direction: 'W' },
  { type: 'stab' },
  { type: 'detonate', direction: 'N' },
  { type: 'detonate', direction: 'S' },
  { type: 'detonate', direction: 'E' },
  { type: 'detonate', direction: 'W' },
  { type: 'skip' },
];

export function pickAction(state: GameState, playerId: string): Action {
  for (const action of shuffle(ALL_ACTIONS)) {
    if (validateAction(state, playerId, action)) return action;
  }
  return { type: 'skip' };
}
```

**Step 4: Run tests to confirm pass**

```bash
npm test -- --testPathPattern=cli/ai
```
Expected: All tests PASS.

**Step 5: Commit**

```bash
git add cli/ai.ts cli/ai.test.ts
git commit -m "feat: cli AI player"
```

---

## Task 4: `cli/game-loop.ts` — main game loop

**Files:**
- Create: `cli/game-loop.ts`

No unit tests for this module — it orchestrates I/O and is covered by manual testing.

### What it does

```typescript
import * as readline from 'readline';
import { GameState } from '../src/types';

export interface PlayerConfig {
  id: string;
  isAI: boolean;
}

export async function runGameLoop(
  initialState: GameState,
  players: PlayerConfig[],
  displayMode: 'grid' | 'text',
  rl: readline.Interface
): Promise<void>
```

**Algorithm:**

```typescript
export async function runGameLoop(initialState, players, displayMode, rl) {
  let state = initialState;

  while (state.phase !== 'finished') {
    // Find next alive player (wrap around)
    const livingPlayers = players.filter(p =>
      state.players.find(sp => sp.id === p.id)?.isAlive
    );
    if (livingPlayers.length === 0) {
      console.log('\nEveryone died. Game over.');
      break;
    }

    const turnIndex = state.turn % livingPlayers.length;
    const current = livingPlayers[turnIndex];
    const currentPlayer = state.players.find(p => p.id === current.id)!;

    // Render
    console.clear();
    const view = displayMode === 'grid'
      ? renderGrid(state, current.id)
      : renderText(state, current.id);
    console.log(view);

    if (current.isAI) {
      // AI turn
      const action = pickAction(state, current.id);
      console.log(`\n${current.id} (AI) plays: ${formatAction(action)}`);
      await sleep(1000);
      state = applyAction(state, current.id, action);
    } else {
      // Human turn
      const action = await promptAction(state, current.id, rl);
      if (action === null) {
        // 'quit' was entered
        console.log('Goodbye!');
        rl.close();
        return;
      }
      state = applyAction(state, current.id, action);
    }

    // Print events (just re-render on next loop; optionally print a brief summary here)
  }

  if (state.winner) {
    console.clear();
    console.log(`\n🏆 ${state.winner} wins! Congratulations!\n`);
  }

  rl.close();
}
```

Helper — `promptAction`: prompts the human player in a loop until a valid action is entered or `quit` is typed.

```typescript
async function promptAction(
  state: GameState,
  playerId: string,
  rl: readline.Interface
): Promise<Action | null> {
  while (true) {
    const raw = await question(rl, '\nYour move: ');
    const trimmed = raw.trim().toLowerCase();

    if (trimmed === 'quit') return null;

    if (trimmed === 'help') {
      console.log('\n' + HELP_TEXT);
      continue;
    }

    const result = parseCommand(raw);
    if (!result.ok) {
      console.log(`Error: ${result.error}`);
      continue;
    }

    if (!validateAction(state, playerId, result.action)) {
      console.log(`Can't do that right now.`);
      continue;
    }

    return result.action;
  }
}
```

Helper — `question`: wraps `rl.question` in a Promise.

```typescript
function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise(resolve => rl.question(prompt, resolve));
}
```

Helper — `formatAction`: returns human-readable description of an action.

```typescript
function formatAction(action: Action): string {
  switch (action.type) {
    case 'move': return `moves ${dirName(action.direction)}`;
    case 'shoot': return `shoots ${dirName(action.direction)}`;
    case 'stab': return 'stabs';
    case 'detonate': return `detonates wall to the ${dirName(action.direction)}`;
    case 'skip': return 'skips';
  }
}

function dirName(d: Direction): string {
  return { N: 'North', S: 'South', E: 'East', W: 'West' }[d];
}
```

Helper — `sleep`:

```typescript
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

**Step 1: Implement `cli/game-loop.ts`** using all the helpers above.

Imports needed:
```typescript
import * as readline from 'readline';
import { GameState, Action, Direction } from '../src/types';
import { applyAction, validateAction } from '../src/game-engine';
import { renderGrid, renderText } from './renderer';
import { parseCommand, HELP_TEXT } from './input';
import { pickAction } from './ai';
```

**Step 2: Commit**

```bash
git add cli/game-loop.ts
git commit -m "feat: cli game loop"
```

---

## Task 5: `cli/index.ts` — setup wizard

**Files:**
- Create: `cli/index.ts`

### What it does

Prompts the user for configuration, then starts the game loop.

```typescript
export async function start(): Promise<void>
```

Setup flow (all with defaults on empty Enter):

```typescript
export async function start() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log('\nTerra Incognita\n───────────────');

  const widthStr = await question(rl, 'Grid size (default 7): ');
  const size = parseInt(widthStr) || 7;

  const numPlayersStr = await question(rl, 'Number of players (1-4, default 2): ');
  const numPlayers = Math.min(4, Math.max(1, parseInt(numPlayersStr) || 2));

  const playerConfigs: PlayerConfig[] = [];
  for (let i = 0; i < numPlayers; i++) {
    const defaultName = `Player ${i + 1}`;
    const name = (await question(rl, `Player ${i + 1} name (default "${defaultName}"): `)).trim() || defaultName;
    const typeStr = (await question(rl, `Player ${i + 1} type (human/ai, default human): `)).trim().toLowerCase();
    const isAI = typeStr === 'ai';
    playerConfigs.push({ id: name, isAI });
  }

  const displayStr = (await question(rl, 'Display mode (grid/text, default grid): ')).trim().toLowerCase();
  const displayMode: 'grid' | 'text' = displayStr === 'text' ? 'text' : 'grid';

  const seedStr = (await question(rl, 'Seed (optional, press Enter to skip): ')).trim();
  const seed = seedStr ? parseInt(seedStr) : undefined;

  // Build game state
  const lab = generateLabyrinth({
    width: size,
    height: size,
    riverCount: Math.floor(size / 3),
    wormholeGroupCount: Math.floor(size / 4),
    wormholesPerGroup: 2,
    seed,
  });

  let state = createGameState(lab);

  // Scatter players at distinct positions (corners and edges)
  const startPositions = [
    { x: 0, y: 0 },
    { x: size - 1, y: size - 1 },
    { x: size - 1, y: 0 },
    { x: 0, y: size - 1 },
  ];
  for (let i = 0; i < playerConfigs.length; i++) {
    state = addPlayer(state, playerConfigs[i].id, startPositions[i % startPositions.length]);
  }
  state = { ...state, phase: 'playing' };

  await runGameLoop(state, playerConfigs, displayMode, rl);
}
```

Imports:
```typescript
import * as readline from 'readline';
import { generateLabyrinth } from '../src/generator';
import { createGameState, addPlayer } from '../src/game-state';
import { runGameLoop, PlayerConfig } from './game-loop';
```

**Step 1: Implement `cli/index.ts`**

**Step 2: Commit**

```bash
git add cli/index.ts
git commit -m "feat: cli setup wizard"
```

---

## Task 6: Entry point + npm script

**Files:**
- Create: `scripts/play.ts`
- Modify: `package.json`

**Step 1: Create `scripts/play.ts`**

```typescript
// scripts/play.ts
import { start } from '../cli/index';
start().catch(console.error);
```

**Step 2: Add `play` script to `package.json`**

```json
"scripts": {
  "build": "tsc",
  "test": "jest",
  "test:watch": "jest --watch",
  "visualize": "ts-node --transpile-only scripts/visualize.ts",
  "play": "ts-node --transpile-only scripts/play.ts"
}
```

**Step 3: Run all tests to confirm nothing is broken**

```bash
npm test
```
Expected: All tests PASS.

**Step 4: Manual smoke test**

```bash
npm run play
```
Enter defaults (press Enter for everything). Verify:
- Grid or text renders without crash
- Can type `move n` and the player moves
- Can type `help` and see the command list
- `quit` exits cleanly
- AI players automatically take their turn with a 1-second pause

**Step 5: Commit**

```bash
git add scripts/play.ts package.json
git commit -m "feat: play entry point and npm script"
```
