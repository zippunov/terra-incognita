# README Design — 2026-03-02

## Audience
Library consumers (developers) who want to use `labyrinth-engine` as a dependency.

## Approach
Option B — narrative game guide first. Explain the game and its rules before presenting the API, so readers understand the domain before seeing the code.

## Structure

1. **Header** — title + one-line tagline
2. **The Game** — what Terra Incognita is; origin and play style
3. **Game Rules** — cell types table, actions table, health/combat, win condition
4. **This Library** — what `labyrinth-engine` provides and use cases
5. **Install** — `npm install labyrinth-engine`
6. **Quick Start** — ~20-line code example: generate → state → players → game loop
7. **API Reference** — all exported functions with signatures; key types block
8. **CLI** — `npm run play` and `npm run visualize`
9. **Development** — `npm test`, `npm run build`
