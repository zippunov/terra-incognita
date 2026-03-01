import { makeEmptyLabyrinth, getCell, setWall, canMove, opposite, neighbors } from './labyrinth';

describe('opposite', () => {
  it('returns opposite direction', () => {
    expect(opposite('N')).toBe('S');
    expect(opposite('S')).toBe('N');
    expect(opposite('E')).toBe('W');
    expect(opposite('W')).toBe('E');
  });
});

describe('makeEmptyLabyrinth', () => {
  it('creates a grid of the right size with all walls present', () => {
    const lab = makeEmptyLabyrinth(4, 5);
    expect(lab.width).toBe(4);
    expect(lab.height).toBe(5);
    expect(lab.cells.length).toBe(5);
    expect(lab.cells[0].length).toBe(4);
    expect(lab.cells[0][0].walls.N).toBe(true);
    expect(lab.cells[0][0].walls.E).toBe(true);
  });
});

describe('setWall', () => {
  it('removes the wall on both sides of an edge', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    setWall(lab, 1, 1, 2, 1, false);
    expect(lab.cells[1][1].walls.E).toBe(false);
    expect(lab.cells[1][2].walls.W).toBe(false);
  });

  it('adds the wall on both sides', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    setWall(lab, 1, 1, 2, 1, false);
    setWall(lab, 1, 1, 2, 1, true);
    expect(lab.cells[1][1].walls.E).toBe(true);
    expect(lab.cells[1][2].walls.W).toBe(true);
  });

  it('throws for non-adjacent cells', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    expect(() => setWall(lab, 0, 0, 2, 0, false)).toThrow();
  });
});

describe('canMove', () => {
  it('returns false when wall is present', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    // all walls present by default
    expect(canMove(lab, 1, 1, 'N')).toBe(false);
  });

  it('returns true when wall is removed', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    setWall(lab, 1, 1, 1, 0, false); // cell (1,1) N → (1,0)
    expect(canMove(lab, 1, 1, 'N')).toBe(true);
  });

  it('returns false when moving out of bounds', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    expect(canMove(lab, 0, 0, 'N')).toBe(false);
    expect(canMove(lab, 0, 0, 'W')).toBe(false);
  });
});

describe('neighbors', () => {
  it('returns all four in-bounds neighbors with direction', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    const ns = neighbors(lab, 1, 1);
    expect(ns).toHaveLength(4);
  });

  it('returns fewer neighbors at a corner', () => {
    const lab = makeEmptyLabyrinth(4, 4);
    const ns = neighbors(lab, 0, 0);
    expect(ns).toHaveLength(2);
  });
});
