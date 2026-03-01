import { Labyrinth } from './types';
import { PRNG } from './prng';
import { makeEmptyLabyrinth, setWall, neighbors } from './labyrinth';

export function generateMaze(width: number, height: number, rng: PRNG): Labyrinth {
  const lab = makeEmptyLabyrinth(width, height);
  const visited = new Set<string>();

  function dfs(x: number, y: number): void {
    visited.add(`${x},${y}`);
    const ns = rng.shuffle(neighbors(lab, x, y).filter(n => !visited.has(`${n.x},${n.y}`)));
    for (const n of ns) {
      if (!visited.has(`${n.x},${n.y}`)) {
        setWall(lab, x, y, n.x, n.y, false);
        dfs(n.x, n.y);
      }
    }
  }

  const startX = rng.nextInt(width);
  const startY = rng.nextInt(height);
  dfs(startX, startY);

  return lab;
}
