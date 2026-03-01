# SVG Labyrinth Visualizer — Design

**Date:** 2026-03-01

## Goal

A dev script (`scripts/visualize.ts`) that generates a `Labyrinth` using the existing engine and writes a self-contained `labyrinth.svg` file to the project root. No runtime dependencies added to the library.

## Invocation

```
npx ts-node scripts/visualize.ts
# → writes labyrinth.svg
```

Config (width, height, riverCount, wormholeGroupCount, wormholesPerGroup, seed) is hardcoded at the top of the script for easy tweaking.

## Layout

- Each cell: **64 × 64 px**
- Total SVG size: `width * 64` × `height * 64`
- Walls rendered as lines on cell edges; wall present → line drawn, absent → no line
- Exit opening rendered by omitting the wall on the exit side

## SVG Structure

```xml
<svg xmlns="..." width="..." height="...">
  <defs>
    <symbol id="icon-arsenal">  ...path...</symbol>
    <symbol id="icon-hospital"> ...path...</symbol>
    <symbol id="icon-treasure"> ...path...</symbol>
    <symbol id="icon-exit">     ...path...</symbol>
    <symbol id="icon-wormhole"> ...path...</symbol>
    <symbol id="icon-river">    ...path...</symbol>
  </defs>

  <!-- per cell -->
  <rect x y width height fill />         <!-- background -->
  <use href="#icon-X" x y width height/> <!-- icon if special -->
  <line x1 y1 x2 y2 />                  <!-- N wall (if present) -->
  <line x1 y1 x2 y2 />                  <!-- S wall -->
  <line x1 y1 x2 y2 />                  <!-- E wall -->
  <line x1 y1 x2 y2 />                  <!-- W wall -->

  <!-- river flow arrows (thin, along river direction per segment) -->
</svg>
```

## Cell Colors

| Type       | Background  | Notes               |
|------------|-------------|---------------------|
| `empty`    | `#f5f0e8`   | Parchment           |
| `river`    | `#b3d9f7`   | Light blue          |
| `wormhole` | `#d9b3f7`   | Lavender            |
| `arsenal`  | `#ffd9b3`   | Amber               |
| `hospital` | `#b3f7c8`   | Mint                |
| `treasure` | `#fff3b3`   | Gold                |
| `exit`     | `#c8f7b3`   | Lime                |

## Wall Style

- Color: `#2d1b0e` (dark brown)
- Stroke width: `3`
- Cap: `square`

## Icons

Source: **Heroicons v2** (MIT License — https://heroicons.com)

Icons are embedded as inline `<symbol>` `<path>` elements (viewBox `0 0 24 24`). Each icon is rendered via `<use>` scaled to 32×32 centered in the 64×64 cell.

| Cell type  | Heroicon name     | Style   |
|------------|-------------------|---------|
| `arsenal`  | `bolt`            | solid   |
| `hospital` | `plus-circle`     | solid   |
| `treasure` | `star`            | solid   |
| `exit`     | `arrow-right-circle` | solid |
| `wormhole` | `arrow-path`      | solid   |
| `river`    | Small arrow along river segment direction |

## River Flow Arrows

For each consecutive pair of cells in a river, draw a small triangle arrow centered between them pointing in the flow direction. Color: `#1a6fa8` (dark blue), size ~10px.

## Out of Scope

- Player positions (GameState)
- Interactive features
- Multiple output formats
- Export as library function
