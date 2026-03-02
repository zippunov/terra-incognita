import { LabyrinthData, Direction, River, WormholeGroup, GeneratorConfig } from './model/types';
import { PRNG, makePRNG } from './prng';
import { Labyrinth, DELTA } from './model/labyrinth';

function manhattanDist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function placeSpecialCells(lab: LabyrinthData, rng: PRNG): void {
  const MIN_DIST = 3;
  const allCells = lab.listCells().filter(c => c.type === 'empty');
  const placed: Array<{ x: number; y: number }> = [];

  function pickCell(): { x: number; y: number } {
    const candidates = rng.shuffle([...allCells]);
    for (const cell of candidates) {
      if (placed.every(p => manhattanDist(p, cell) >= MIN_DIST)) {
        return cell;
      }
    }
    // Relax constraint: just pick any unused empty cell
    return candidates.find(c => !placed.some(p => p.x === c.x && p.y === c.y))!;
  }

  // Place arsenal
  const arsenal = pickCell();
  placed.push(arsenal);
  lab.getCell(arsenal.x, arsenal.y).type = 'arsenal';
  lab.arsenalPos = { x: arsenal.x, y: arsenal.y };

  // Place hospital
  const hospital = pickCell();
  placed.push(hospital);
  lab.getCell(hospital.x, hospital.y).type = 'hospital';
  lab.hospitalPos = { x: hospital.x, y: hospital.y };

  // Place treasure
  const treasure = pickCell();
  placed.push(treasure);
  lab.getCell(treasure.x, treasure.y).type = 'treasure';
  lab.treasurePos = { x: treasure.x, y: treasure.y };

  // Place exit: open one outer wall of a perimeter cell
  const perimeterCells = allCells.filter(c =>
    (c.x === 0 || c.x === lab.width - 1 || c.y === 0 || c.y === lab.height - 1) &&
    !placed.some(p => p.x === c.x && p.y === c.y)
  );
  const exitCandidate = rng.shuffle([...perimeterCells])[0];
  const exitDir: Direction =
    exitCandidate.y === 0 ? 'N' :
    exitCandidate.y === lab.height - 1 ? 'S' :
    exitCandidate.x === 0 ? 'W' : 'E';
  lab.getCell(exitCandidate.x, exitCandidate.y).walls[exitDir] = false;
  lab.getCell(exitCandidate.x, exitCandidate.y).type = 'exit';
  lab.exitCell = { x: exitCandidate.x, y: exitCandidate.y, wallSide: exitDir };
}

// Requires Labyrinth class (not just LabyrinthData) because it calls lab.canMove().
export function placeRivers(lab: Labyrinth, riverCount: number, rng: PRNG): void {
  const MIN_LEN = 2;
  const MAX_LEN = 6;
  const occupiedBySpecial = new Set([
    `${lab.arsenalPos.x},${lab.arsenalPos.y}`,
    `${lab.hospitalPos.x},${lab.hospitalPos.y}`,
    `${lab.treasurePos.x},${lab.treasurePos.y}`,
    `${lab.exitCell.x},${lab.exitCell.y}`,
  ]);

  const usedCells = new Set<string>(occupiedBySpecial);
  const dirs: Direction[] = ['N', 'S', 'E', 'W'];

  for (let i = 0; i < riverCount; i++) {
    const len = MIN_LEN + rng.nextInt(MAX_LEN - MIN_LEN + 1);
    const allEmpty = lab.listCells().filter(c => !usedCells.has(`${c.x},${c.y}`));
    if (allEmpty.length === 0) break;

    const start = rng.shuffle([...allEmpty])[0];
    const riverCells: Array<{ x: number; y: number }> = [{ x: start.x, y: start.y }];
    let cx = start.x;
    let cy = start.y;

    for (let step = 1; step < len; step++) {
      // Prefer to continue through open passages
      const openDirs = rng.shuffle([...dirs]).filter(d => {
        if (!lab.canMove(cx, cy, d)) return false;
        const { dx, dy } = DELTA[d];
        const nx = cx + dx;
        const ny = cy + dy;
        return !usedCells.has(`${nx},${ny}`);
      });
      if (openDirs.length === 0) break;
      const dir = openDirs[0];
      const { dx, dy } = DELTA[dir];
      cx += dx;
      cy += dy;
      riverCells.push({ x: cx, y: cy });
    }

    if (riverCells.length < MIN_LEN) continue;

    // Mark cells
    for (const pos of riverCells) {
      lab.getCell(pos.x, pos.y).type = 'river';
      usedCells.add(`${pos.x},${pos.y}`);
    }

    const river: River = {
      id: `river-${i}`,
      cells: riverCells,
    };
    lab.rivers.push(river);
  }
}

export function placeWormholes(
  lab: LabyrinthData,
  groupCount: number,
  perGroup: number,
  rng: PRNG
): void {
  const usedCells = new Set([
    `${lab.arsenalPos.x},${lab.arsenalPos.y}`,
    `${lab.hospitalPos.x},${lab.hospitalPos.y}`,
    `${lab.treasurePos.x},${lab.treasurePos.y}`,
    `${lab.exitCell.x},${lab.exitCell.y}`,
    ...lab.rivers.flatMap(r => r.cells.map(c => `${c.x},${c.y}`)),
  ]);

  for (let i = 0; i < groupCount; i++) {
    const available = rng.shuffle(
      lab.listCells().filter(c => c.type === 'empty' && !usedCells.has(`${c.x},${c.y}`))
    );
    if (available.length < perGroup) break;

    const groupCells = available.slice(0, perGroup).map(c => ({ x: c.x, y: c.y }));

    for (const pos of groupCells) {
      lab.getCell(pos.x, pos.y).type = 'wormhole';
      usedCells.add(`${pos.x},${pos.y}`);
    }

    const group: WormholeGroup = {
      id: `wormhole-group-${i}`,
      cells: groupCells,
    };
    lab.wormholeGroups.push(group);
  }
}

export function generateMaze(width: number, height: number, rng: PRNG): Labyrinth {
  const lab = new Labyrinth(width, height);
  const visited = new Set<string>();

  function dfs(x: number, y: number): void {
    visited.add(`${x},${y}`);
    const ns = rng.shuffle(lab.neighbors(x, y).filter(n => !visited.has(`${n.x},${n.y}`)));
    for (const n of ns) {
      if (!visited.has(`${n.x},${n.y}`)) {
        lab.setWall(x, y, n.x, n.y, false);
        dfs(n.x, n.y);
      }
    }
  }

  const startX = rng.nextInt(width);
  const startY = rng.nextInt(height);
  dfs(startX, startY);

  return lab;
}

export function generateLabyrinth(config: GeneratorConfig): Labyrinth {
  const { width, height, riverCount, wormholeGroupCount, wormholesPerGroup } = config;
  if (width < 4 || height < 4) throw new Error('Labyrinth must be at least 4x4');

  const seed = config.seed ?? Math.floor(Math.random() * 0xffffffff);
  const rng = makePRNG(seed);

  const lab = generateMaze(width, height, rng);
  placeSpecialCells(lab, rng);
  placeRivers(lab, riverCount, rng);
  placeWormholes(lab, wormholeGroupCount, wormholesPerGroup, rng);

  return lab;
}
