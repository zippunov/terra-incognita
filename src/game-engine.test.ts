import { validateAction, applyAction } from './game-engine';
import { createGameState, addPlayer } from './game-state';
import { generateLabyrinth } from './generator';
import { GameState } from './types';

const lab = generateLabyrinth({
  width: 6, height: 6, riverCount: 0,
  wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 200
});

function baseState(): GameState {
  let s = createGameState(lab);
  s = addPlayer(s, 'alice', { x: 2, y: 2 });
  return { ...s, phase: 'playing' };
}

describe('validateAction', () => {
  it('move is valid when no wall', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const openDir = dirs.find(d => !lab.cells[2][2].walls[d] && (d !== 'N' || 2 > 0));
    if (openDir) {
      expect(validateAction(state, 'alice', { type: 'move', direction: openDir })).toBe(true);
    }
  });

  it('move is invalid when wall present', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const blockedDir = dirs.find(d => lab.cells[2][2].walls[d]);
    if (blockedDir) {
      expect(validateAction(state, 'alice', { type: 'move', direction: blockedDir })).toBe(false);
    }
  });

  it('shoot requires ammo', () => {
    const state = baseState();
    const noAmmo = { ...state, players: state.players.map(p =>
      ({ ...p, inventory: { ...p.inventory, ammo: 0 } })) };
    expect(validateAction(noAmmo, 'alice', { type: 'shoot', direction: 'N' })).toBe(false);
  });

  it('shoot is valid with ammo and not wounded', () => {
    const state = baseState();
    expect(validateAction(state, 'alice', { type: 'shoot', direction: 'N' })).toBe(true);
  });

  it('wounded player cannot shoot', () => {
    const state = baseState();
    const wounded = { ...state, players: state.players.map(p => ({ ...p, health: 'wounded' as const })) };
    expect(validateAction(wounded, 'alice', { type: 'shoot', direction: 'N' })).toBe(false);
  });

  it('detonate requires explosives', () => {
    const state = baseState();
    const noExp = { ...state, players: state.players.map(p =>
      ({ ...p, inventory: { ...p.inventory, explosives: 0 } })) };
    expect(validateAction(noExp, 'alice', { type: 'detonate', direction: 'N' })).toBe(false);
  });

  it('skip is always valid', () => {
    const state = baseState();
    expect(validateAction(state, 'alice', { type: 'skip' })).toBe(true);
  });

  it('stab requires daggers and not wounded', () => {
    const state = baseState();
    const noDagger = { ...state, players: state.players.map(p =>
      ({ ...p, inventory: { ...p.inventory, daggers: 0 } })) };
    expect(validateAction(noDagger, 'alice', { type: 'stab' })).toBe(false);
    expect(validateAction(state, 'alice', { type: 'stab' })).toBe(true);
  });
});

describe('applyAction', () => {
  it('throws for unknown player', () => {
    const state = baseState();
    expect(() => applyAction(state, 'nobody', { type: 'skip' })).toThrow();
  });

  it('skip returns new state with turn incremented', () => {
    const state = baseState();
    const s2 = applyAction(state, 'alice', { type: 'skip' });
    expect(s2.turn).toBe(state.turn + 1);
  });

  it('move updates player position', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const openDir = dirs.find(d => !lab.cells[2][2].walls[d]);
    if (openDir) {
      const s2 = applyAction(state, 'alice', { type: 'move', direction: openDir });
      const p2 = s2.players.find(p => p.id === 'alice')!;
      expect(p2.pos).not.toEqual({ x: 2, y: 2 });
    }
  });

  it('invalid move throws', () => {
    const state = baseState();
    const dirs = (['N', 'S', 'E', 'W'] as const);
    const blockedDir = dirs.find(d => lab.cells[2][2].walls[d]);
    if (blockedDir) {
      expect(() => applyAction(state, 'alice', { type: 'move', direction: blockedDir })).toThrow();
    }
  });

  it('shoot wounds a player in line of sight', () => {
    const state = baseState();
    let s = addPlayer(state, 'bob', { x: 2, y: 1 }); // north of alice
    s = { ...s, phase: 'playing' };
    // Force wall open between alice (2,2) and bob (2,1)
    s = {
      ...s,
      labyrinth: {
        ...s.labyrinth,
        cells: s.labyrinth.cells.map((row, y) =>
          row.map((cell, x) => {
            if (x === 2 && y === 2) return { ...cell, walls: { ...cell.walls, N: false } };
            if (x === 2 && y === 1) return { ...cell, walls: { ...cell.walls, S: false } };
            return cell;
          })
        )
      }
    };
    const s2 = applyAction(s, 'alice', { type: 'shoot', direction: 'N' });
    const bob = s2.players.find(p => p.id === 'bob')!;
    expect(bob.health).toBe('wounded');
    const alice = s2.players.find(p => p.id === 'alice')!;
    expect(alice.inventory.ammo).toBe(2);
  });

  it('detonate removes wall between cells', () => {
    const state = baseState();
    // Force wall to be present N of alice (2,2)
    const wallState = {
      ...state,
      labyrinth: {
        ...state.labyrinth,
        cells: state.labyrinth.cells.map((row, y) =>
          row.map((cell, x) => {
            if (x === 2 && y === 2) return { ...cell, walls: { ...cell.walls, N: true } };
            if (x === 2 && y === 1) return { ...cell, walls: { ...cell.walls, S: true } };
            return cell;
          })
        )
      }
    };
    const s2 = applyAction(wallState, 'alice', { type: 'detonate', direction: 'N' });
    expect(s2.labyrinth.cells[2][2].walls.N).toBe(false);
    expect(s2.labyrinth.cells[1][2].walls.S).toBe(false);
    const alice = s2.players.find(p => p.id === 'alice')!;
    expect(alice.inventory.explosives).toBe(2);
  });

  it('does not mutate original state', () => {
    const state = baseState();
    const original = JSON.stringify(state);
    applyAction(state, 'alice', { type: 'skip' });
    expect(JSON.stringify(state)).toBe(original);
  });

  it('win condition: treasure carrier at exit finishes the game', () => {
    const state = baseState();
    const { exitCell } = state.labyrinth;
    const winState: GameState = {
      ...state,
      treasurePos: null,
      players: [{ ...state.players[0], pos: { ...exitCell }, carryingTreasure: true }],
    };
    const s2 = applyAction(winState, 'alice', { type: 'skip' });
    expect(s2.phase).toBe('finished');
    expect(s2.winner).toBe('alice');
  });
});
