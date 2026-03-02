# Terra Incognita

> A TypeScript engine for the Russian paper labyrinth game.

## The Game

Terra Incognita is a classic Russian paper-and-pencil game played on grid paper. One player acts as the **game master** who draws a secret maze and tracks all pieces. The other players navigate the labyrinth blind — each player knows only their current position, what they bump into, and what the game master reveals on each move.

The goal: find the **treasure**, pick it up, and escape through the **exit** while in good health. Along the way, players encounter rivers that sweep them downstream, wormholes that teleport them across the map, and each other — with weapons.

## Game Rules

### Cell Types

| Cell | Effect on landing |
|------|-------------------|
| **Empty** | Nothing happens |
| **Arsenal** | Replenish ammo, daggers, and explosives |
| **Hospital** | Heal from wounded → healthy |
| **Treasure** | Pick up the treasure (if not already carried) |
| **Exit** | Escape with treasure while healthy → win |
| **River** | Drift 2 cells downstream on each turn |
| **Wormhole** | Teleport cyclically to the next wormhole in the group |

### Actions

Each turn a player may take one action:

| Action | Description |
|--------|-------------|
| `move N/S/E/W` | Move one cell in a cardinal direction (blocked by walls) |
| `skip` | Pass the turn |
| `shoot N/S/E/W` | Fire in a direction — wounds the first player in line of sight (costs ammo, requires healthy) |
| `stab` | Wound all players in the same cell (costs a dagger, requires healthy) |
| `detonate N/S/E/W` | Destroy the wall between the current cell and the adjacent cell (costs an explosive, requires healthy) |

### Health & Combat

Players start **healthy** with 3 ammo, 3 daggers, and 3 explosives.

- Being shot or stabbed reduces health to **wounded**
- Wounded players cannot attack
- Landing on a hospital restores health to **healthy**
- A wounded player carrying the treasure drops it on the spot when hit

### Win Condition

A player wins by reaching the exit cell while **healthy** and **carrying the treasure**.

---

## This Library

`labyrinth-engine` is a TypeScript game engine that models Terra Incognita as pure functions. It handles:

- **Maze generation** — randomised DFS maze with configurable size, rivers, and wormholes
- **Game state management** — immutable state transitions via `applyAction`
- **Action validation** — check legality before applying
- **Serialisation** — save and restore game state as JSON

Use it to build interactive UIs, networked multiplayer, AI bots, or game simulations on top of.

---

## Install

```bash
npm install labyrinth-engine
```

---

## Quick Start

```typescript
import {
  generateLabyrinth,
  createGameState,
  addPlayer,
  validateAction,
  applyAction,
} from 'labyrinth-engine';

// Generate a 10×10 maze
const labyrinth = generateLabyrinth({
  width: 10,
  height: 10,
  riverCount: 3,
  wormholeGroupCount: 2,
  wormholesPerGroup: 2,
  seed: 42,        // omit for a random maze
});

// Set up the game
let state = createGameState(labyrinth);
state = addPlayer(state, 'alice', { x: 0, y: 0 });
state = addPlayer(state, 'bob',   { x: 9, y: 9 });
state = { ...state, phase: 'playing' };

// Game loop
while (state.phase !== 'finished') {
  const action = { type: 'move', direction: 'N' } as const;
  if (validateAction(state, 'alice', action)) {
    state = applyAction(state, 'alice', action);
  }
  // ... handle other players
}

console.log(`Winner: ${state.winner}`);
```

---

## API Reference

### Functions

#### `generateLabyrinth(config: GeneratorConfig): Labyrinth`

Generates a new labyrinth. Throws if `width` or `height` is less than 4.

```typescript
interface GeneratorConfig {
  width: number;
  height: number;
  riverCount: number;
  wormholeGroupCount: number;
  wormholesPerGroup: number;
  seed?: number;    // deterministic generation; random if omitted
}
```

#### `createGameState(labyrinth: Labyrinth): GameState`

Creates a `GameState` in `'setup'` phase with no players.

#### `addPlayer(state: GameState, id: string, pos: { x: number; y: number }): GameState`

Adds a player at the given grid position. Players start healthy with 3 ammo, 3 daggers, and 3 explosives.

#### `validateAction(state: GameState, playerId: string, action: Action): boolean`

Returns `true` if the action is legal for the player in the current state.

#### `applyAction(state: GameState, playerId: string, action: Action): GameState`

Applies the action and returns the new game state. Throws if the action is invalid. **Pure function** — the original state is not mutated.

#### `toJSON(state: GameState): string`

Serialises a `GameState` to a JSON string.

#### `fromJSON(json: string): GameState`

Deserialises a `GameState` from a JSON string.

---

### Key Types

```typescript
type Direction = 'N' | 'S' | 'E' | 'W';

type CellType =
  | 'empty' | 'arsenal' | 'hospital' | 'treasure'
  | 'exit'  | 'river'   | 'wormhole';

type Action =
  | { type: 'move';     direction: Direction }
  | { type: 'skip' }
  | { type: 'shoot';    direction: Direction }
  | { type: 'stab' }
  | { type: 'detonate'; direction: Direction };

type GamePhase = 'setup' | 'playing' | 'finished';

interface GameState {
  labyrinth: Labyrinth;
  players: Player[];
  treasurePos: { x: number; y: number } | null;
  turn: number;
  phase: GamePhase;
  winner: string | null;
}

interface Player {
  id: string;
  pos: { x: number; y: number };
  health: 'healthy' | 'wounded';
  inventory: { ammo: number; daggers: number; explosives: number };
  carryingTreasure: boolean;
  isAlive: boolean;
}
```

---

## CLI

Play an interactive game in the terminal:

```bash
npm run play
```

The setup wizard prompts for grid size, number of players (human or AI), display mode, and an optional seed.

Generate an SVG visualisation of the labyrinth:

```bash
npm run visualize
# outputs: labyrinth.svg
```

---

## Development

```bash
npm test          # run all tests
npm run build     # compile TypeScript → dist/
```
