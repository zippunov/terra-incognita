// cli/renderer.test.ts
import { renderGrid, renderText } from './renderer';
import { generateLabyrinth } from '../src/generator';
import { createGameState, addPlayer } from '../src/game-state';

function makeState() {
  const lab = generateLabyrinth({ width: 4, height: 4, riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 42 });
  let state = createGameState(lab);
  state = addPlayer(state, 'p1', { x: 0, y: 0 });
  state = { ...state, phase: 'playing' };
  return state;
}

describe('renderText', () => {
  it('includes player turn header', () => {
    const state = makeState();
    const out = renderText(state, 'p1');
    expect(out).toContain("p1's turn");
  });

  it('includes health and inventory', () => {
    const state = makeState();
    const out = renderText(state, 'p1');
    expect(out).toContain('healthy');
    expect(out).toContain('ammo×3');
    expect(out).toContain('daggers×3');
    expect(out).toContain('explosives×3');
  });

  it('mentions exits', () => {
    const state = makeState();
    const out = renderText(state, 'p1');
    expect(out).toMatch(/Exits:/);
  });
});

describe('renderGrid', () => {
  it('includes player turn header', () => {
    const state = makeState();
    const out = renderGrid(state, 'p1');
    expect(out).toContain("p1's turn");
  });

  it('contains box-drawing characters', () => {
    const state = makeState();
    const out = renderGrid(state, 'p1');
    expect(out).toMatch(/[┌┐└┘├┤┬┴┼─│]/);
  });

  it('contains player marker', () => {
    const state = makeState();
    const out = renderGrid(state, 'p1');
    expect(out).toContain('[P]');
  });

  it('does not contain other player markers', () => {
    const lab = generateLabyrinth({ width: 4, height: 4, riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 42 });
    let state = createGameState(lab);
    state = addPlayer(state, 'p1', { x: 0, y: 0 });
    state = addPlayer(state, 'p2', { x: 2, y: 2 });
    state = { ...state, phase: 'playing' };
    const out = renderGrid(state, 'p1');
    // Only [P] appears once (for current player), p2 is not shown
    expect(out.split('[P]').length - 1).toBe(1);
  });
});
