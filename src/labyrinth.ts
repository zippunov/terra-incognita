import { Direction, Cell, Labyrinth } from './types';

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

export function makeEmptyLabyrinth(width: number, height: number): Labyrinth {
  const cells: Cell[][] = [];
  for (let y = 0; y < height; y++) {
    cells.push([]);
    for (let x = 0; x < width; x++) {
      cells[y].push(makeCell(x, y));
    }
  }
  return {
    width,
    height,
    cells,
    rivers: [],
    wormholeGroups: [],
    // Placeholders — filled by generator
    exitCell: { x: 0, y: 0, wallSide: 'N' },
    treasurePos: { x: 0, y: 0 },
    arsenalPos: { x: 0, y: 0 },
    hospitalPos: { x: 0, y: 0 },
  };
}

export function getCell(lab: Labyrinth, x: number, y: number): Cell {
  return lab.cells[y][x];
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

export function setWall(
  lab: Labyrinth,
  x1: number, y1: number,
  x2: number, y2: number,
  value: boolean
): void {
  const dir = dirBetween(x1, y1, x2, y2);
  lab.cells[y1][x1].walls[dir] = value;
  lab.cells[y2][x2].walls[opposite(dir)] = value;
}

export function canMove(lab: Labyrinth, x: number, y: number, dir: Direction): boolean {
  const cell = lab.cells[y][x];
  if (cell.walls[dir]) return false;
  const { dx, dy } = DELTA[dir];
  const nx = x + dx;
  const ny = y + dy;
  return nx >= 0 && nx < lab.width && ny >= 0 && ny < lab.height;
}

export function neighbors(
  lab: Labyrinth,
  x: number,
  y: number
): Array<{ x: number; y: number; dir: Direction }> {
  const dirs: Direction[] = ['N', 'S', 'E', 'W'];
  return dirs
    .map((dir) => {
      const { dx, dy } = DELTA[dir];
      return { x: x + dx, y: y + dy, dir };
    })
    .filter(({ x: nx, y: ny }) => nx >= 0 && nx < lab.width && ny >= 0 && ny < lab.height);
}
