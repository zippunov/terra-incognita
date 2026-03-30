import { LabyrinthGenerator, generateLabyrinth } from './generator.js';
import { GeneratorConfig } from '../model/types.js';
import { Labyrinth } from '../model/labyrinth.js';

function bfsReachable(lab: Labyrinth, startX: number, startY: number): Set<string> {
  const visited = new Set<string>();
  const queue = [{ x: startX, y: startY }];
  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    const key = `${x},${y}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const cell = lab.getCell(x, y);
    if (!cell.walls.N && y > 0) queue.push({ x, y: y - 1 });
    if (!cell.walls.S && y < lab.height - 1) queue.push({ x, y: y + 1 });
    if (!cell.walls.E && x < lab.width - 1) queue.push({ x: x + 1, y });
    if (!cell.walls.W && x > 0) queue.push({ x: x - 1, y });
  }
  return visited;
}

describe('generateMaze', () => {
  it('creates a grid of the correct size', () => {
    const gen = new LabyrinthGenerator(1);
    const lab = gen.generateMaze(6, 5);
    expect(lab.width).toBe(6);
    expect(lab.height).toBe(5);
    expect(lab.height).toBe(5);
    expect(lab.width).toBe(6);
  });

  it('every cell is reachable from (0,0)', () => {
    const gen = new LabyrinthGenerator(1);
    const lab = gen.generateMaze(6, 5);
    const reachable = bfsReachable(lab, 0, 0);
    expect(reachable.size).toBe(6 * 5);
  });

  it('produces a spanning tree: exactly width*height-1 internal walls removed', () => {
    const width = 5;
    const height = 5;
    const gen = new LabyrinthGenerator(1);
    const lab = gen.generateMaze(width, height);
    let openWalls = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = lab.getCell(x, y);
        if (!cell.walls.E && x + 1 < width) openWalls++;
        if (!cell.walls.S && y + 1 < height) openWalls++;
      }
    }
    expect(openWalls).toBe(width * height - 1);
  });

  it('is reproducible with the same seed', () => {
    const gen1 = new LabyrinthGenerator(42);
    const gen2 = new LabyrinthGenerator(42);
    const lab1 = gen1.generateMaze(5, 5);
    const lab2 = gen2.generateMaze(5, 5);
    expect(JSON.stringify(lab1)).toBe(JSON.stringify(lab2));
  });
});

describe('placeSpecialCells', () => {
  it('sets arsenal, hospital, treasure positions', () => {
    const gen = new LabyrinthGenerator(10);
    const lab = gen.generateMaze(6, 6);
    gen.placeSpecialCells(lab);
    expect(lab.arsenalPos).toBeDefined();
    expect(lab.hospitalPos).toBeDefined();
    expect(lab.treasurePos).toBeDefined();
    expect(lab.exitCell).toBeDefined();
  });

  it('marks cells with correct types', () => {
    const gen = new LabyrinthGenerator(10);
    const lab = gen.generateMaze(6, 6);
    gen.placeSpecialCells(lab);
    const { arsenalPos, hospitalPos, treasurePos } = lab;
    expect(lab.getCell(arsenalPos.x, arsenalPos.y).type).toBe('arsenal');
    expect(lab.getCell(hospitalPos.x, hospitalPos.y).type).toBe('hospital');
    expect(lab.getCell(treasurePos.x, treasurePos.y).type).toBe('treasure');
  });

  it('exit cell is on the perimeter', () => {
    const gen = new LabyrinthGenerator(10);
    const lab = gen.generateMaze(6, 6);
    gen.placeSpecialCells(lab);
    const { x, y } = lab.exitCell;
    const onPerimeter =
      x === 0 || x === lab.width - 1 || y === 0 || y === lab.height - 1;
    expect(onPerimeter).toBe(true);
  });

  it('all special positions are unique', () => {
    const gen = new LabyrinthGenerator(10);
    const lab = gen.generateMaze(6, 6);
    gen.placeSpecialCells(lab);
    const positions = [lab.arsenalPos, lab.hospitalPos, lab.treasurePos, lab.exitCell]
      .map(p => `${p.x},${p.y}`);
    const unique = new Set(positions);
    expect(unique.size).toBe(4);
  });
});

describe('placeRivers', () => {
  function buildLabWithSpecials(seed: number): { lab: Labyrinth; gen: LabyrinthGenerator } {
    const gen = new LabyrinthGenerator(seed);
    const lab = gen.generateMaze(8, 8);
    gen.placeSpecialCells(lab);
    return { lab, gen };
  }

  it('creates the requested number of rivers', () => {
    const { lab, gen } = buildLabWithSpecials(20);
    gen.placeRivers(lab, 2);
    expect(lab.rivers.length).toBe(2);
  });

  it('each river has at least 2 cells', () => {
    const { lab, gen } = buildLabWithSpecials(20);
    gen.placeRivers(lab, 3);
    for (const river of lab.rivers) {
      expect(river.cells.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('consecutive river cells are adjacent (no diagonal)', () => {
    const { lab, gen } = buildLabWithSpecials(20);
    gen.placeRivers(lab, 3);
    for (const river of lab.rivers) {
      for (let i = 1; i < river.cells.length; i++) {
        const a = river.cells[i - 1];
        const b = river.cells[i];
        const dist = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        expect(dist).toBe(1);
      }
    }
  });

  it('marks river cells with type river', () => {
    const { lab, gen } = buildLabWithSpecials(20);
    gen.placeRivers(lab, 2);
    for (const river of lab.rivers) {
      for (const pos of river.cells) {
        expect(lab.getCell(pos.x, pos.y).type).toBe('river');
      }
    }
  });
});

describe('placeWormholes', () => {
  function buildLabWithRivers(seed: number): { lab: Labyrinth; gen: LabyrinthGenerator } {
    const gen = new LabyrinthGenerator(seed);
    const lab = gen.generateMaze(8, 8);
    gen.placeSpecialCells(lab);
    gen.placeRivers(lab, 2);
    return { lab, gen };
  }

  it('creates the requested number of groups', () => {
    const { lab, gen } = buildLabWithRivers(30);
    gen.placeWormholes(lab, 2, 3);
    expect(lab.wormholeGroups.length).toBe(2);
  });

  it('each group has the correct number of cells', () => {
    const { lab, gen } = buildLabWithRivers(30);
    gen.placeWormholes(lab, 2, 3);
    for (const group of lab.wormholeGroups) {
      expect(group.cells.length).toBe(3);
    }
  });

  it('marks wormhole cells with type wormhole', () => {
    const { lab, gen } = buildLabWithRivers(30);
    gen.placeWormholes(lab, 2, 3);
    for (const group of lab.wormholeGroups) {
      for (const pos of group.cells) {
        expect(lab.getCell(pos.x, pos.y).type).toBe('wormhole');
      }
    }
  });

  it('all wormhole cells are unique across groups', () => {
    const { lab, gen } = buildLabWithRivers(30);
    gen.placeWormholes(lab, 3, 2);
    const all = lab.wormholeGroups.flatMap(g => g.cells).map(p => `${p.x},${p.y}`);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('generateLabyrinth', () => {
  const config: GeneratorConfig = {
    width: 8,
    height: 8,
    riverCount: 2,
    wormholeGroupCount: 2,
    wormholesPerGroup: 3,
    seed: 42,
  };

  it('returns a fully populated Labyrinth', () => {
    const lab = generateLabyrinth(config);
    expect(lab.width).toBe(8);
    expect(lab.rivers.length).toBe(2);
    expect(lab.wormholeGroups.length).toBe(2);
    expect(lab.arsenalPos).toBeDefined();
    expect(lab.exitCell).toBeDefined();
  });

  it('all key cells are BFS-reachable from exit', () => {
    const lab = generateLabyrinth(config);
    const visited = new Set<string>();
    const queue = [{ x: lab.exitCell.x, y: lab.exitCell.y }];
    while (queue.length > 0) {
      const { x, y } = queue.shift()!;
      const key = `${x},${y}`;
      if (visited.has(key)) continue;
      visited.add(key);
      const cell = lab.getCell(x, y);
      if (!cell.walls.N && y > 0) queue.push({ x, y: y - 1 });
      if (!cell.walls.S && y < lab.height - 1) queue.push({ x, y: y + 1 });
      if (!cell.walls.E && x < lab.width - 1) queue.push({ x: x + 1, y });
      if (!cell.walls.W && x > 0) queue.push({ x: x - 1, y });
    }
    const { arsenalPos, hospitalPos, treasurePos } = lab;
    expect(visited.has(`${arsenalPos.x},${arsenalPos.y}`)).toBe(true);
    expect(visited.has(`${hospitalPos.x},${hospitalPos.y}`)).toBe(true);
    expect(visited.has(`${treasurePos.x},${treasurePos.y}`)).toBe(true);
  });

  it('is reproducible with the same seed', () => {
    const lab1 = generateLabyrinth(config);
    const lab2 = generateLabyrinth(config);
    expect(JSON.stringify(lab1)).toBe(JSON.stringify(lab2));
  });

  it('throws if width or height < 4', () => {
    expect(() => generateLabyrinth({ ...config, width: 3 })).toThrow();
    expect(() => generateLabyrinth({ ...config, height: 3 })).toThrow();
  });
});
