import { Direction, Cell, LabyrinthData, River, WormholeGroup } from './types.js';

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

function dirBetween(x1: number, y1: number, x2: number, y2: number): Direction {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 1 && dy === 0) return 'E';
  if (dx === -1 && dy === 0) return 'W';
  if (dx === 0 && dy === -1) return 'N';
  if (dx === 0 && dy === 1) return 'S';
  throw new Error(`Cells (${x1},${y1}) and (${x2},${y2}) are not adjacent`);
}

export class Labyrinth implements LabyrinthData {
  width: number;
  height: number;
  private cells: Cell[][];
  rivers: River[];
  wormholeGroups: WormholeGroup[];
  exitCell: { x: number; y: number; wallSide: Direction };
  treasurePos: { x: number; y: number };
  arsenalPos: { x: number; y: number };
  hospitalPos: { x: number; y: number };

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = [];
    for (let y = 0; y < height; y++) {
      this.cells.push([]);
      for (let x = 0; x < width; x++) {
        this.cells[y].push(makeCell(x, y));
      }
    }
    this.rivers = [];
    this.wormholeGroups = [];
    // Placeholders — filled by generator
    this.exitCell = { x: 0, y: 0, wallSide: 'N' };
    this.treasurePos = { x: 0, y: 0 };
    this.arsenalPos = { x: 0, y: 0 };
    this.hospitalPos = { x: 0, y: 0 };
  }

  static from(data: LabyrinthData): Labyrinth {
    const lab = Object.create(Labyrinth.prototype) as Labyrinth;
    Object.assign(lab, data);
    return lab;
  }

  getCell(x: number, y: number): Cell {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
      throw new Error(`Cell (${x},${y}) is out of bounds (${this.width}x${this.height})`);
    }
    return this.cells[y][x];
  }

  setWall(x1: number, y1: number, x2: number, y2: number, value: boolean): void {
    const dir = dirBetween(x1, y1, x2, y2);
    this.cells[y1][x1].walls[dir] = value;
    this.cells[y2][x2].walls[opposite(dir)] = value;
  }

  canMove(x: number, y: number, dir: Direction): boolean {
    const cell = this.cells[y][x];
    if (cell.walls[dir]) return false;
    const { dx, dy } = DELTA[dir];
    const nx = x + dx;
    const ny = y + dy;
    return nx >= 0 && nx < this.width && ny >= 0 && ny < this.height;
  }

  listCells(): Cell[] {
    const result: Cell[] = [];
    for (let y = 0; y < this.height; y++)
      for (let x = 0; x < this.width; x++)
        result.push(this.cells[y][x]);
    return result;
  }

  // Returns all geometrically adjacent in-bounds cells (ignores walls).
  // Use canMove() to check wall-passability before moving.
  neighbors(x: number, y: number): Array<{ x: number; y: number; dir: Direction }> {
    const dirs: Direction[] = ['N', 'S', 'E', 'W'];
    return dirs
      .map((dir) => {
        const { dx, dy } = DELTA[dir];
        return { x: x + dx, y: y + dy, dir };
      })
      .filter(({ x: nx, y: ny }) => nx >= 0 && nx < this.width && ny >= 0 && ny < this.height);
  }
}
