# labyrinth-engine

A TypeScript game engine library for a turn-based, multi-player dungeon crawler inspired by the Russian paper labyrinth game.

---

## Play (CLI)

```bash
npm run play
```

Launches an interactive setup wizard. You choose the grid size, number of players (human or AI), display mode, and an optional random seed. Each human player then enters commands on their turn.

### Commands

| Command              | Description                                      |
|----------------------|--------------------------------------------------|
| `move <n|s|e|w>`     | Move one cell in the given direction             |
| `shoot <n|s|e|w>`    | Fire in a direction (requires ammo)              |
| `stab`               | Wound all players in the same cell (daggers)     |
| `detonate <n|s|e|w>` | Destroy an adjacent wall (explosives)            |
| `skip`               | Pass your turn                                   |
| `help`               | Show command reference                           |
| `quit`               | Exit the game                                    |

---

## Library Usage

```bash
npm install labyrinth-engine
```

```typescript
import { generateLabyrinth, GameState, toJSON, fromJSON } from 'labyrinth-engine';

// Generate a labyrinth
const lab = generateLabyrinth({
  width: 10,
  height: 10,
  riverCount: 2,
  wormholeGroupCount: 1,
  wormholesPerGroup: 2,
  seed: 42,  // omit for a random maze
});

// Create a game and add players
const state = new GameState(lab);
state.addPlayer('alice', { x: 0, y: 0 });
state.addPlayer('bob',   { x: 9, y: 9 });

// Validate and apply a move
const action = { type: 'move', direction: 'north' } as const;
const error = state.validateAction('alice', action);
if (!error) {
  const next = state.applyAction('alice', action);
}

// Serialize / deserialize
const saved = toJSON(state);
const restored = fromJSON(saved);
```

---

## Public API

### `generateLabyrinth(config)`

| Field                | Type      | Description                               |
|----------------------|-----------|-------------------------------------------|
| `width`              | `number`  | Grid width in cells (min 4)               |
| `height`             | `number`  | Grid height in cells (min 4)              |
| `riverCount`         | `number`  | Number of river segments (2–6 cells each) |
| `wormholeGroupCount` | `number`  | Number of wormhole groups                 |
| `wormholesPerGroup`  | `number`  | Wormholes per group (cyclic teleport)     |
| `seed?`              | `number`  | Optional seed for reproducible generation |

Returns a `Labyrinth` instance.

---

### `GameState`

| Method / Constructor                              | Description                                                      |
|---------------------------------------------------|------------------------------------------------------------------|
| `new GameState(lab: Labyrinth)`                   | Create a new game in `setup` phase                               |
| `addPlayer(id: string, pos: Position)`            | Add a player at a starting position                              |
| `GameState.from(data)`                            | Restore a GameState from a plain-object snapshot                 |
| `validateAction(playerId, action): string \| null` | Returns an error string, or `null` if the action is valid        |
| `applyAction(playerId, action): GameState`        | Returns a new GameState with the action applied (pure function)  |

---

### `toJSON` / `fromJSON`

```typescript
const data = toJSON(state);     // GameState → plain JSON-serialisable object
const state = fromJSON(data);   // plain object → GameState
```

---

### Key Types

| Type        | Description                                                                               |
|-------------|-------------------------------------------------------------------------------------------|
| `Labyrinth` | The maze grid with walls, special cells, exit, and treasure                               |
| `GameState` | Full game state: players, phase, turn, labyrinth                                          |
| `Player`    | `id`, `position`, `health`, inventory (`ammo`, `daggers`, `explosives`), `carryingTreasure` |
| `Action`    | `{ type, direction? }` — one of move / shoot / stab / detonate / skip                    |
| `Direction` | `'north' \| 'south' \| 'east' \| 'west'`                                                 |
| `Cell`      | Grid cell with `type` and wall flags                                                      |
| `Position`  | `{ x: number; y: number }`                                                                |
| `GamePhase` | `'setup' \| 'playing' \| 'finished'`                                                      |

---

## Project Structure

```
src/                     # Library source (public API via src/index.ts)
  index.ts               # Exports: generateLabyrinth, GameState, toJSON, fromJSON, all types
  generator.ts           # generateLabyrinth() — 5-step maze generation
  serialization.ts       # toJSON(), fromJSON()
  visualize.ts           # labyrinthToSVG()
  prng.ts                # Seedable PRNG (mulberry32)
  model/
    types.ts             # All interfaces and type aliases
    game-state.ts        # GameState class (validateAction, applyAction, effects)
    labyrinth.ts         # Labyrinth class (canMove, setWall, neighbors, DELTA)

cli/                     # Terminal CLI — NOT part of the library exports
  index.ts               # start() — setup wizard
  game-loop.ts           # runGameLoop() — async readline loop
  renderer.ts            # renderGrid() + renderText() — fog-of-war display
  input.ts               # parseCommand() — text to Action
  ai.ts                  # pickAction() — random valid action

scripts/
  play.ts                # Entry point: calls cli/index.ts start()
  visualize.ts           # Writes labyrinth.svg to disk

docs/plans/              # Design docs and implementation plans
```

---

## Dev Commands

| Command              | Description                       |
|----------------------|-----------------------------------|
| `npm test`           | Run all tests (Jest + ts-jest)    |
| `npm run build`      | Compile TypeScript to `dist/`     |
| `npm run play`       | Launch the CLI game               |
| `npm run visualize`  | Generate `labyrinth.svg`          |

---

## Game Mechanics

### Cell Types

| Symbol   | Type        | Effect                                                      |
|----------|-------------|-------------------------------------------------------------|
| (blank)  | `empty`     | No effect                                                   |
| `A`      | `arsenal`   | Refills inventory (3 ammo, 3 daggers, 3 explosives)         |
| `H`      | `hospital`  | Heals a wounded player to healthy                           |
| `~~`     | `river`     | Drifts the player 2 cells downstream on entry               |
| `O`      | `wormhole`  | Teleports player to the next wormhole in the group (cyclic) |
| `X`      | `exit`      | Win condition cell (shown on map)                           |
| (hidden) | `treasure`  | Picked up automatically when healthy; location not revealed |

### Combat

- **Shoot** (`shoot <dir>`) — requires ammo. Wounds the first player in line of sight in that direction; blocked by walls. Wounded carriers drop the treasure.
- **Stab** (`stab`) — requires daggers. Wounds all other players in the same cell.
- **Detonate** (`detonate <dir>`) — requires explosives. Permanently removes the wall between the current cell and the adjacent cell in that direction.

Wounded players cannot shoot, stab, or detonate. A wounded player is healed by reaching a hospital cell.

### Win Condition

A player wins by reaching the **exit cell** while **healthy** and **carrying the treasure**.
