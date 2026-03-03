# README.md and CLAUDE.md Design

**Date:** 2026-03-03
**Goal:** Create README.md and CLAUDE.md at the project root.
**Approach:** Option A — concise & scannable (~150 lines README, ~80 lines CLAUDE.md).

---

## README.md

**Audience:** Both library consumers and contributors.

**Sections (in order):**

1. **Title + one-liner** — project name, one-sentence description
2. **Quick start (CLI)** — `npm run play`, commands table
3. **Library usage** — install, import, minimal code example
4. **Public API** — exported symbols table, key `GameState` methods
5. **Project structure** — annotated directory tree
6. **Dev commands** — test, build, visualize
7. **Game mechanics** — cell types, combat, win condition

---

## CLAUDE.md

**Audience:** Claude AI when editing this codebase.

**Sections (in order):**

1. **Architecture** — `src/model/` = core library; `cli/` = play-only; `src/index.ts` = public API
2. **Key invariants** — immutability (JSON deep-clone in applyAction), wall symmetry (setWall both sides), grid indexing (cells[y][x], y-down)
3. **Where logic lives** — GameState class owns all game methods; no separate effects module
4. **Test patterns** — `GameState.from({...state, overrides})`, seed=200 for deterministic labyrinth
5. **What not to break** — wall symmetry, pure applyAction, public exports in src/index.ts, min grid 4×4
