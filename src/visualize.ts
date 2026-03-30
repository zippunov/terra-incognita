// src/visualize.ts
import { CellType, Direction } from './model/types.js';
import { Labyrinth } from './model/labyrinth.js';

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

function renderDefs(): string {
  const symbols = (Object.keys(ICON_PATHS) as CellType[]).map(type => {
    const fill = ICON_FILL[type] ?? '#333';
    return `  <symbol id="icon-${type}" viewBox="0 0 24 24" fill="${fill}">\n    ${ICON_PATHS[type]}\n  </symbol>`;
  }).join('\n');
  return `<defs>\n${symbols}\n</defs>`;
}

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

      // River cells are always orthogonally adjacent (dx,dy is one of ±1,0 / 0,±1)
      let points: string;
      if (dx === 1)        points = `${cx+tip},${cy} ${cx-base},${cy-base} ${cx-base},${cy+base}`;
      else if (dx === -1)  points = `${cx-tip},${cy} ${cx+base},${cy-base} ${cx+base},${cy+base}`;
      else if (dy === 1)   points = `${cx},${cy+tip} ${cx-base},${cy-base} ${cx+base},${cy-base}`;
      else /* dy === -1 */ points = `${cx},${cy-tip} ${cx-base},${cy+base} ${cx+base},${cy+base}`;

      arrows.push(`<polygon points="${points}" fill="${arrowColor}" opacity="0.7"/>`);
    }
  }
  return arrows.join('\n');
}

export function labyrinthToSVG(lab: Labyrinth): string {
  const w = lab.width * CELL_SIZE;
  const h = lab.height * CELL_SIZE;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">`,
    renderDefs(),
  ];

  for (let y = 0; y < lab.height; y++) {
    for (let x = 0; x < lab.width; x++) {
      const cell = lab.getCell(x, y);
      parts.push(renderCellBackground(x, y, cell.type));
      parts.push(renderCellIcon(x, y, cell.type));
      parts.push(renderWalls(x, y, cell.walls));
    }
  }

  parts.push(renderRiverArrows(lab));
  parts.push('</svg>');

  return parts.filter(Boolean).join('\n');
}
