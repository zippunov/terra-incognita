import { toJSON, fromJSON } from './serialization.js';
import { GameState } from './model/game-state.js';
import { generateLabyrinth } from './usecases/generator.js';
import { Labyrinth } from './model/labyrinth.js';

describe('serialization', () => {
  const lab = generateLabyrinth({
    width: 6, height: 6, riverCount: 1,
    wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 99
  });

  it('round-trips GameState through JSON', () => {
    let state = new GameState(lab);
    state = state.addPlayer('alice', { x: 1, y: 1 });
    const json = toJSON(state);
    const restored = fromJSON(json);
    expect(JSON.stringify(restored)).toBe(JSON.stringify(state));
  });

  it('toJSON returns a plain string', () => {
    const state = new GameState(lab);
    expect(typeof toJSON(state)).toBe('string');
  });

  it('fromJSON throws on invalid input', () => {
    expect(() => fromJSON('not json')).toThrow();
    expect(() => fromJSON('{}')).toThrow();
  });

  it('fromJSON restores a Labyrinth class instance with callable methods', () => {
    let state = new GameState(lab);
    state = state.addPlayer('alice', { x: 1, y: 1 });
    const json = toJSON(state);
    const restored = fromJSON(json);
    expect(restored.labyrinth).toBeInstanceOf(Labyrinth);
    expect(restored).toBeInstanceOf(GameState);
    expect(() => restored.validateAction('alice', { type: 'move', direction: 'N' })).not.toThrow();
  });
});
