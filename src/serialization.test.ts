import { toJSON, fromJSON } from './serialization';
import { createGameState, addPlayer } from './game-state';
import { generateLabyrinth } from './generator';
import { Labyrinth } from './model/labyrinth';
import { validateAction } from './game-engine';

describe('serialization', () => {
  const lab = generateLabyrinth({
    width: 6, height: 6, riverCount: 1,
    wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 99
  });

  it('round-trips GameState through JSON', () => {
    let state = createGameState(lab);
    state = addPlayer(state, 'alice', { x: 1, y: 1 });
    const json = toJSON(state);
    const restored = fromJSON(json);
    expect(JSON.stringify(restored)).toBe(JSON.stringify(state));
  });

  it('toJSON returns a plain string', () => {
    const state = createGameState(lab);
    expect(typeof toJSON(state)).toBe('string');
  });

  it('fromJSON throws on invalid input', () => {
    expect(() => fromJSON('not json')).toThrow();
    expect(() => fromJSON('{}')).toThrow();
  });

  it('fromJSON restores a Labyrinth class instance with callable methods', () => {
    let state = createGameState(lab);
    state = addPlayer(state, 'alice', { x: 1, y: 1 });
    const json = toJSON(state);
    const restored = fromJSON(json);
    expect(restored.labyrinth).toBeInstanceOf(Labyrinth);
    expect(() => validateAction(restored, 'alice', { type: 'move', direction: 'N' })).not.toThrow();
  });
});
