# CLI Interface Design

**Date:** 2026-03-01
**Status:** Approved

## Overview

A terminal CLI for playing Terra Incognita, layered on top of the existing game engine library. Supports hot-seat multiplayer, AI opponents, and solo play. Zero new runtime dependencies — Node.js built-ins only.

## File Structure

```
cli/
  renderer.ts     — ASCII grid renderer + text-only renderer
  input.ts        — parse text commands into Action objects
  ai.ts           — random-valid-action AI
  game-loop.ts    — main loop: render → prompt → apply → check win
  index.ts        — setup wizard, wires everything together

scripts/play.ts   — thin entry point, invokes cli/index.ts start()
```

Invoked via `npm run play` using ts-node, same pattern as `scripts/visualize.ts`.

## Setup Wizard

Interactive prompts before the game starts. All fields optional; pressing Enter accepts defaults.

```
Terra Incognita
───────────────
Grid size (default 7): _
Number of players (1-4, default 2): _

Player 1 name (default "Player 1"): _
Player 1 type: [human / ai]

Player 2 name (default "Player 2"): _
Player 2 type: [human / ai]

Display mode: [grid / text]
Seed (optional, for reproducible maps): _
```

## Display Modes

### Grid mode (full grid, fog of war on other players/items)

Shows the complete labyrinth using Unicode box-drawing characters. Only the current player's position is shown — no other player positions, no treasure location.

```
Turn 3 — Player 1's turn
You are healthy | ammo×3  daggers×2  explosives×1

┌────┬────┬────┬────┬────┐
│    │    │ A  │    │    │
├────┘    └────┼────┤    │
│    │    │    │    │    │
│    ├────┤    └────┼────┤
│    │    │ H  │    │    │
├────┤    ├────┤    └────┤
│[P1]│    │    │ ~~ │    │
└────┴────┴────┴────┴────┘
                        ↑ EXIT

You are on an empty cell.
Exits: North, East
Legend: A=Arsenal  H=Hospital  ~~=River  ◎=Wormhole
```

### Text mode

No grid drawing. Describes current cell and open exits.

```
Turn 3 — Player 1's turn
You are healthy | ammo×3  daggers×2  explosives×1
You are on an empty cell.
Exits: North, East
```

Both modes show:
- Current player name, health, inventory
- Cell type and any events (healed, refilled, drifted, picked up treasure)
- Open exits from current cell

Neither mode reveals: other player positions, treasure location, or coordinates.

## Commands

```
move <n|s|e|w>          — move north/south/east/west
shoot <n|s|e|w>         — shoot in direction (costs 1 ammo)
stab                    — stab players in same cell (costs 1 dagger)
detonate <n|s|e|w>      — destroy adjacent wall (costs 1 explosive)
skip                    — do nothing this turn
help                    — show command list
quit                    — exit game
```

Direction aliases: `n/s/e/w` and `north/south/east/west` both accepted.

Invalid or impossible commands (no ammo, wall blocks, etc.) print an error and re-prompt. No turn is consumed on invalid input.

## AI

Picks a random valid action each turn. Iterates actions in random order, checks each with `validateAction`. Falls back to `skip` if nothing is valid. AI turn prints the chosen action and pauses 1 second before continuing.

## Game Loop

Per turn:

1. Clear screen
2. Print turn header and current player status
3. Render grid or text view
4. Human: prompt and re-prompt until valid input
   AI: compute action, announce it, pause 1s
5. Apply action via `applyAction()`
6. Print result events (wounded, healed, picked up treasure, river drift, teleported)
7. Check `gameState.winner` — if set, announce winner and exit
8. Skip dead players, advance to next, repeat

If all players die: print "Everyone died" and exit.
