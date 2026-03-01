import { generateMaze } from './generator';
import { Labyrinth } from './types';
import { makePRNG } from './prng';

function bfsReachable(lab: Labyrinth, startX: number, startY: number): Set<string> {
  const visited = new Set<string>();
  const queue = [{ x: startX, y: startY }];
  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    const key = `${x},${y}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const cell = lab.cells[y][x];
    if (!cell.walls.N && y > 0) queue.push({ x, y: y - 1 });
    if (!cell.walls.S && y < lab.height - 1) queue.push({ x, y: y + 1 });
    if (!cell.walls.E && x < lab.width - 1) queue.push({ x: x + 1, y });
    if (!cell.walls.W && x > 0) queue.push({ x: x - 1, y });
  }
  return visited;
}

describe('generateMaze', () => {
  it('creates a grid of the correct size', () => {
    const lab = generateMaze(6, 5, makePRNG(1));
    expect(lab.width).toBe(6);
    expect(lab.height).toBe(5);
    expect(lab.cells.length).toBe(5);
    expect(lab.cells[0].length).toBe(6);
  });

  it('every cell is reachable from (0,0)', () => {
    const lab = generateMaze(6, 5, makePRNG(1));
    const reachable = bfsReachable(lab, 0, 0);
    expect(reachable.size).toBe(6 * 5);
  });

  it('produces a spanning tree: exactly width*height-1 internal walls removed', () => {
    const width = 5;
    const height = 5;
    const lab = generateMaze(width, height, makePRNG(1));
    let openWalls = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = lab.cells[y][x];
        if (!cell.walls.E && x + 1 < width) openWalls++;
        if (!cell.walls.S && y + 1 < height) openWalls++;
      }
    }
    expect(openWalls).toBe(width * height - 1);
  });

  it('is reproducible with the same seed', () => {
    const lab1 = generateMaze(5, 5, makePRNG(42));
    const lab2 = generateMaze(5, 5, makePRNG(42));
    expect(JSON.stringify(lab1.cells)).toBe(JSON.stringify(lab2.cells));
  });
});
