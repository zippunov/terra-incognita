# SVG Labyrinth Visualizer Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create `scripts/visualize.ts` that generates a labyrinth and writes a self-contained `labyrinth.svg` with colored cells and embedded Heroicons for special locations.

**Architecture:** Core SVG logic lives in `src/visualize.ts` (exported function, not on public API index) so it can be tested by the existing Jest setup. `scripts/visualize.ts` is a thin runner that generates a labyrinth and writes the file. No new runtime dependencies.

**Tech Stack:** TypeScript, ts-node (already in devDeps), Node.js `fs.writeFileSync`, Heroicons v2 MIT-licensed SVG paths embedded inline.

---

### Task 1: Verify ts-node can run a script that imports from `src/`

**Files:**
- Read: `package.json`, `tsconfig.json`

**Step 1: Verify ts-node is installed**

```bash
npx ts-node --version
```
Expected: prints version like `v10.x.x`

**Step 2: Confirm import works**

```bash
npx ts-node --transpile-only -e "import { generateLabyrinth } from './src'; console.log('ok');"
```
Expected: prints `ok`

> Use `--transpile-only` throughout — it skips `rootDir` checks and is fast enough for scripts.

**Step 3: Commit nothing** — this is just verification.

---

### Task 2: Write failing tests for `labyrinthToSVG`

**Files:**
- Create: `src/visualize.test.ts`

**Step 1: Write the failing tests**

```typescript
// src/visualize.test.ts
import { generateLabyrinth } from './index';
import { labyrinthToSVG } from './visualize';

const lab = generateLabyrinth({
  width: 6,
  height: 6,
  riverCount: 1,
  wormholeGroupCount: 1,
  wormholesPerGroup: 2,
  seed: 1,
});

describe('labyrinthToSVG', () => {
  let svg: string;

  beforeAll(() => {
    svg = labyrinthToSVG(lab);
  });

  it('returns a valid SVG string', () => {
    expect(svg).toMatch(/^<svg /);
    expect(svg).toMatch(/<\/svg>$/);
  });

  it('sets SVG dimensions from labyrinth size', () => {
    expect(svg).toContain('width="384"');  // 6 * 64
    expect(svg).toContain('height="384"');
  });

  it('defines icon symbols in <defs>', () => {
    expect(svg).toContain('<symbol id="icon-arsenal"');
    expect(svg).toContain('<symbol id="icon-hospital"');
    expect(svg).toContain('<symbol id="icon-treasure"');
    expect(svg).toContain('<symbol id="icon-exit"');
    expect(svg).toContain('<symbol id="icon-wormhole"');
  });

  it('renders a <rect> for every cell', () => {
    const rectCount = (svg.match(/<rect /g) ?? []).length;
    expect(rectCount).toBe(36); // 6*6
  });

  it('uses arsenal color for arsenal cell', () => {
    expect(svg).toContain('fill="#ffd9b3"');
  });

  it('places a <use> icon for the arsenal cell', () => {
    expect(svg).toContain('href="#icon-arsenal"');
  });

  it('places a <use> icon for the hospital cell', () => {
    expect(svg).toContain('href="#icon-hospital"');
  });

  it('places a <use> icon for the treasure cell', () => {
    expect(svg).toContain('href="#icon-treasure"');
  });

  it('places a <use> icon for the exit cell', () => {
    expect(svg).toContain('href="#icon-exit"');
  });

  it('places a <use> icon for the wormhole cell', () => {
    expect(svg).toContain('href="#icon-wormhole"');
  });

  it('renders wall lines', () => {
    expect(svg).toContain('<line ');
  });

  it('renders river flow arrows', () => {
    // River cells use blue tint
    expect(svg).toContain('fill="#b3d9f7"');
    // Flow arrows rendered as <polygon>
    expect(svg).toContain('<polygon ');
  });
});
```

**Step 2: Run tests to verify they fail**

```bash
npx jest src/visualize.test.ts --no-coverage
```
Expected: FAIL — `Cannot find module './visualize'`

**Step 3: Commit**

```bash
git add src/visualize.test.ts
git commit -m "test: failing tests for labyrinthToSVG"
```

---

### Task 3: Implement `src/visualize.ts` — icon symbols and cell colors

**Files:**
- Create: `src/visualize.ts`

**Step 1: Create the file with constants**

```typescript
// src/visualize.ts
import { Labyrinth, CellType, Direction } from './types';

const CELL_SIZE = 64;
const WALL_COLOR = '#2d1b0e';
const WALL_WIDTH = 3;

const CELL_COLORS: Record<CellType, string> = {
  empty:    '#f5f0e8',
  river:    '#b3d9f7',
  wormhole: '#d9b3f7',
  arsenal:  '#ffd9b3',
  hospital: '#b3f7c8',
  treasure: '#fff3b3',
  exit:     '#c8f7b3',
};

// Heroicons v2 solid — MIT License https://heroicons.com
const ICON_PATHS: Partial<Record<CellType, string>> = {
  arsenal: `<path d="M14.615 1.595a.75.75 0 01.359.852L12.982 9.75h7.268a.75.75 0 01.548 1.262l-10.5 11.25a.75.75 0 01-1.272-.71l1.992-7.302H3.268a.75.75 0 01-.548-1.262l10.5-11.25a.75.75 0 01.913-.143z"/>`,
  hospital: `<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 9a.75.75 0 00-1.5 0v2.25H9a.75.75 0 000 1.5h2.25V15a.75.75 0 001.5 0v-2.25H15a.75.75 0 000-1.5h-2.25V9z"/>`,
  treasure: `<path fill-rule="evenodd" clip-rule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.007 5.404.433c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.433 2.082-5.006z"/>`,
  exit: `<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm4.28 10.28a.75.75 0 000-1.06l-3-3a.75.75 0 10-1.06 1.06l1.72 1.72H8.25a.75.75 0 000 1.5h5.69l-1.72 1.72a.75.75 0 101.06 1.06l3-3z"/>`,
  wormhole: `<path fill-rule="evenodd" clip-rule="evenodd" d="M4.755 10.059a7.5 7.5 0 0112.548-3.364l1.903 1.903h-3.183a.75.75 0 100 1.5h4.992a.75.75 0 00.75-.75V4.356a.75.75 0 00-1.5 0v3.18l-1.9-1.9A9 9 0 003.306 9.67a.75.75 0 101.45.388zm15.408 3.352a.75.75 0 00-.919.53 7.5 7.5 0 01-12.548 3.364l-1.902-1.902h3.183a.75.75 0 000-1.5H2.984a.75.75 0 00-.75.75v4.992a.75.75 0 001.5 0v-3.18l1.9 1.9a9 9 0 0015.059-4.035.75.75 0 00-.53-.919z"/>`,
};

const ICON_FILL: Partial<Record<CellType, string>> = {
  arsenal:  '#c45000',
  hospital: '#1a7a3c',
  treasure: '#b8860b',
  exit:     '#2d6e1a',
  wormhole: '#6b21a8',
};
```

**Step 2: Add `renderDefs()`**

Append to `src/visualize.ts`:

```typescript
function renderDefs(): string {
  const symbols = (Object.keys(ICON_PATHS) as CellType[]).map(type => {
    const fill = ICON_FILL[type] ?? '#333';
    return `  <symbol id="icon-${type}" viewBox="0 0 24 24" fill="${fill}">\n    ${ICON_PATHS[type]}\n  </symbol>`;
  }).join('\n');
  return `<defs>\n${symbols}\n</defs>`;
}
```

**Step 3: Run just the defs-related tests**

```bash
npx jest src/visualize.test.ts -t "defines icon symbols" --no-coverage
```
Expected: FAIL — `Cannot find exported function labyrinthToSVG` (file exists but function not exported yet)

**Step 4: Commit**

```bash
git add src/visualize.ts
git commit -m "feat: visualize constants and icon symbol defs"
```

---

### Task 4: Implement cell backgrounds and icons

**Files:**
- Modify: `src/visualize.ts`

**Step 1: Add `renderCellBackground()` and `renderCellIcon()`**

Append to `src/visualize.ts`:

```typescript
function renderCellBackground(
  x: number, y: number, type: CellType
): string {
  const px = x * CELL_SIZE;
  const py = y * CELL_SIZE;
  return `<rect x="${px}" y="${py}" width="${CELL_SIZE}" height="${CELL_SIZE}" fill="${CELL_COLORS[type]}"/>`;
}

function renderCellIcon(x: number, y: number, type: CellType): string {
  if (!ICON_PATHS[type]) return '';
  const iconSize = 32;
  const px = x * CELL_SIZE + (CELL_SIZE - iconSize) / 2;
  const py = y * CELL_SIZE + (CELL_SIZE - iconSize) / 2;
  return `<use href="#icon-${type}" x="${px}" y="${py}" width="${iconSize}" height="${iconSize}"/>`;
}
```

**Step 2: Run cell-related tests**

```bash
npx jest src/visualize.test.ts -t "renders a <rect>" --no-coverage
```
Expected: still FAIL — `labyrinthToSVG` not exported yet

**Step 3: Commit**

```bash
git add src/visualize.ts
git commit -m "feat: cell background and icon rendering helpers"
```

---

### Task 5: Implement wall rendering

**Files:**
- Modify: `src/visualize.ts`

**Step 1: Add `renderWalls()`**

Append to `src/visualize.ts`:

```typescript
function renderWalls(
  x: number, y: number,
  walls: Record<Direction, boolean>
): string {
  const px = x * CELL_SIZE;
  const py = y * CELL_SIZE;
  const cs = CELL_SIZE;
  const style = `stroke="${WALL_COLOR}" stroke-width="${WALL_WIDTH}" stroke-linecap="square"`;
  const lines: string[] = [];

  if (walls.N) lines.push(`<line x1="${px}" y1="${py}" x2="${px + cs}" y2="${py}" ${style}/>`);
  if (walls.S) lines.push(`<line x1="${px}" y1="${py + cs}" x2="${px + cs}" y2="${py + cs}" ${style}/>`);
  if (walls.E) lines.push(`<line x1="${px + cs}" y1="${py}" x2="${px + cs}" y2="${py + cs}" ${style}/>`);
  if (walls.W) lines.push(`<line x1="${px}" y1="${py}" x2="${px}" y2="${py + cs}" ${style}/>`);

  return lines.join('\n');
}
```

**Step 2: Commit**

```bash
git add src/visualize.ts
git commit -m "feat: wall line rendering helper"
```

---

### Task 6: Implement river flow arrows

**Files:**
- Modify: `src/visualize.ts`

**Step 1: Add `renderRiverArrows()`**

A small filled triangle is drawn between each consecutive pair of cells in each river, pointing in the flow direction.

Append to `src/visualize.ts`:

```typescript
function renderRiverArrows(lab: Labyrinth): string {
  const arrows: string[] = [];
  const arrowColor = '#1a6fa8';
  const half = CELL_SIZE / 2;
  const tip = 7;
  const base = 5;

  for (const river of lab.rivers) {
    for (let i = 0; i < river.cells.length - 1; i++) {
      const a = river.cells[i];
      const b = river.cells[i + 1];
      // Center of the shared edge between a and b
      const cx = (a.x + b.x) / 2 * CELL_SIZE + half;
      const cy = (a.y + b.y) / 2 * CELL_SIZE + half;
      const dx = b.x - a.x;
      const dy = b.y - a.y;

      let points: string;
      if (dx === 1)       points = `${cx+tip},${cy} ${cx-base},${cy-base} ${cx-base},${cy+base}`;
      else if (dx === -1) points = `${cx-tip},${cy} ${cx+base},${cy-base} ${cx+base},${cy+base}`;
      else if (dy === 1)  points = `${cx},${cy+tip} ${cx-base},${cy-base} ${cx+base},${cy-base}`;
      else                points = `${cx},${cy-tip} ${cx-base},${cy+base} ${cx+base},${cy+base}`;

      arrows.push(`<polygon points="${points}" fill="${arrowColor}" opacity="0.7"/>`);
    }
  }
  return arrows.join('\n');
}
```

**Step 2: Commit**

```bash
git add src/visualize.ts
git commit -m "feat: river flow arrow rendering helper"
```

---

### Task 7: Assemble `labyrinthToSVG` and make all tests pass

**Files:**
- Modify: `src/visualize.ts`

**Step 1: Add the exported function**

Append to `src/visualize.ts`:

```typescript
export function labyrinthToSVG(lab: Labyrinth): string {
  const w = lab.width * CELL_SIZE;
  const h = lab.height * CELL_SIZE;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">`,
    renderDefs(),
  ];

  for (let y = 0; y < lab.height; y++) {
    for (let x = 0; x < lab.width; x++) {
      const cell = lab.cells[y][x];
      parts.push(renderCellBackground(x, y, cell.type));
      parts.push(renderCellIcon(x, y, cell.type));
      parts.push(renderWalls(x, y, cell.walls));
    }
  }

  parts.push(renderRiverArrows(lab));
  parts.push('</svg>');

  return parts.filter(Boolean).join('\n');
}
```

**Step 2: Run all tests**

```bash
npx jest src/visualize.test.ts --no-coverage
```
Expected: all tests PASS

**Step 3: Run full test suite to confirm no regressions**

```bash
npx jest --no-coverage
```
Expected: all tests PASS

**Step 4: Commit**

```bash
git add src/visualize.ts
git commit -m "feat: labyrinthToSVG — core SVG generation"
```

---

### Task 8: Create the runner script

**Files:**
- Create: `scripts/visualize.ts`

**Step 1: Create the script**

```typescript
// scripts/visualize.ts
import { writeFileSync } from 'fs';
import { generateLabyrinth } from '../src';
import { labyrinthToSVG } from '../src/visualize';

const CONFIG = {
  width: 12,
  height: 12,
  riverCount: 3,
  wormholeGroupCount: 2,
  wormholesPerGroup: 2,
  seed: 42,
};

const lab = generateLabyrinth(CONFIG);
const svg = labyrinthToSVG(lab);
const outPath = 'labyrinth.svg';
writeFileSync(outPath, svg, 'utf8');
console.log(`Written to ${outPath} (${lab.width}x${lab.height} labyrinth)`);
```

**Step 2: Run the script**

```bash
npx ts-node --transpile-only scripts/visualize.ts
```
Expected output:
```
Written to labyrinth.svg (12x12 labyrinth)
```

**Step 3: Verify the file exists and looks valid**

```bash
head -3 labyrinth.svg
```
Expected: starts with `<svg xmlns=...`

**Step 4: Open in browser to visually verify**

```bash
open labyrinth.svg
```
Check:
- Grid of cells visible
- Colored cells for arsenal (amber), hospital (mint), treasure (gold), exit (lime)
- Blue cells for river segments
- Lavender cells for wormholes
- Icons in special cells
- Walls drawn as dark lines
- River arrows visible

**Step 5: Add `labyrinth.svg` to `.gitignore`, commit the script**

```bash
echo "labyrinth.svg" >> .gitignore
git add scripts/visualize.ts .gitignore
git commit -m "feat: visualize script — writes labyrinth.svg"
```

---

### Task 9: Add npm script shortcut

**Files:**
- Modify: `package.json`

**Step 1: Add the script entry**

In `package.json`, add to `"scripts"`:
```json
"visualize": "ts-node --transpile-only scripts/visualize.ts"
```

**Step 2: Verify**

```bash
npm run visualize
```
Expected: `Written to labyrinth.svg (12x12 labyrinth)`

**Step 3: Commit**

```bash
git add package.json
git commit -m "chore: add visualize npm script"
```
