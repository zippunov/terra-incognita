import { Labyrinth, opposite } from './model/labyrinth';

describe('opposite', () => {
  it('returns opposite direction', () => {
    expect(opposite('N')).toBe('S');
    expect(opposite('S')).toBe('N');
    expect(opposite('E')).toBe('W');
    expect(opposite('W')).toBe('E');
  });
});

describe('Labyrinth constructor', () => {
  it('creates a grid of the right size with all walls present', () => {
    const lab = new Labyrinth(4, 5);
    expect(lab.width).toBe(4);
    expect(lab.height).toBe(5);
    expect(lab.height).toBe(5);
    expect(lab.width).toBe(4);
    expect(lab.getCell(0, 0).walls.N).toBe(true);
    expect(lab.getCell(0, 0).walls.E).toBe(true);
  });
});

describe('Labyrinth.from', () => {
  it('reconstructs a Labyrinth instance from plain data', () => {
    const lab = new Labyrinth(4, 4);
    const plain = JSON.parse(JSON.stringify(lab));
    const restored = Labyrinth.from(plain);
    expect(restored).toBeInstanceOf(Labyrinth);
    expect(restored.width).toBe(4);
    expect(restored.canMove(0, 0, 'S')).toBe(false);
  });
});

describe('Labyrinth#setWall', () => {
  it('removes the wall on both sides of an edge', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 2, 1, false);
    expect(lab.getCell(1, 1).walls.E).toBe(false);
    expect(lab.getCell(2, 1).walls.W).toBe(false);
  });

  it('adds the wall on both sides', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 2, 1, false);
    lab.setWall(1, 1, 2, 1, true);
    expect(lab.getCell(1, 1).walls.E).toBe(true);
    expect(lab.getCell(2, 1).walls.W).toBe(true);
  });

  it('throws for non-adjacent cells', () => {
    const lab = new Labyrinth(4, 4);
    expect(() => lab.setWall(0, 0, 2, 0, false)).toThrow();
  });

  it('removes the wall on both sides of a vertical edge', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 1, 2, false);
    expect(lab.getCell(1, 1).walls.S).toBe(false);
    expect(lab.getCell(1, 2).walls.N).toBe(false);
  });
});

describe('Labyrinth#canMove', () => {
  it('returns false when wall is present', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.canMove(1, 1, 'N')).toBe(false);
  });

  it('returns true when wall is removed', () => {
    const lab = new Labyrinth(4, 4);
    lab.setWall(1, 1, 1, 0, false);
    expect(lab.canMove(1, 1, 'N')).toBe(true);
  });

  it('returns false when moving out of bounds', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.canMove(0, 0, 'N')).toBe(false);
    expect(lab.canMove(0, 0, 'W')).toBe(false);
  });

  it('returns false when moving out of bounds from the far edge', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.canMove(3, 3, 'S')).toBe(false);
    expect(lab.canMove(3, 3, 'E')).toBe(false);
  });
});

describe('Labyrinth#getCell', () => {
  it('returns the correct cell', () => {
    const lab = new Labyrinth(4, 4);
    const cell = lab.getCell(2, 3);
    expect(cell.x).toBe(2);
    expect(cell.y).toBe(3);
  });
});

describe('Labyrinth#neighbors', () => {
  it('returns all four in-bounds neighbors with direction', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.neighbors(1, 1)).toHaveLength(4);
  });

  it('returns fewer neighbors at a corner', () => {
    const lab = new Labyrinth(4, 4);
    expect(lab.neighbors(0, 0)).toHaveLength(2);
  });
});
