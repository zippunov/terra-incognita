// cli/ai.test.ts
import { pickAction } from './ai.js';
import { generateLabyrinth } from '../src/usecases/generator.js';
import { GameState } from '../src/model/game-state.js';

function makeState(seed = 1) {
  const lab = generateLabyrinth({ width: 5, height: 5, riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0, seed });
  let state = new GameState(lab);
  state = state.addPlayer('ai', { x: 2, y: 2 });
  return GameState.from({ ...state, phase: 'playing' as const });
}

describe('pickAction', () => {
  it('returns a valid action', () => {
    const state = makeState();
    const action = pickAction(state, 'ai');
    expect(state.validateAction('ai', action)).toBe(true);
  });

  it('returns skip for a dead player', () => {
    const state = makeState();
    const dead = GameState.from({
      ...state,
      players: state.players.map(p => ({ ...p, isAlive: false })),
    });
    const action = pickAction(dead, 'ai');
    expect(action).toEqual({ type: 'skip' });
  });

  it('returns different actions across multiple calls (random)', () => {
    const state = makeState();
    const actions = new Set<string>();
    for (let i = 0; i < 50; i++) {
      actions.add(JSON.stringify(pickAction(state, 'ai')));
    }
    expect(actions.size).toBeGreaterThan(1);
  });
});
