import { validateAction } from './game-engine';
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
