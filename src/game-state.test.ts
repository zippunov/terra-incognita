import { createGameState, addPlayer } from './game-state';
import { generateLabyrinth } from './generator';

const lab = generateLabyrinth({
  width: 6, height: 6, riverCount: 1,
  wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 1
});

describe('createGameState', () => {
  it('starts in setup phase with no players', () => {
    const state = createGameState(lab);
    expect(state.phase).toBe('setup');
    expect(state.players).toHaveLength(0);
    expect(state.turn).toBe(0);
    expect(state.winner).toBeNull();
  });

  it('sets treasurePos from labyrinth', () => {
    const state = createGameState(lab);
    expect(state.treasurePos).toEqual(lab.treasurePos);
  });
});

describe('addPlayer', () => {
  it('adds a player to the state', () => {
    const state = createGameState(lab);
    const s2 = addPlayer(state, 'alice', { x: 0, y: 0 });
    expect(s2.players).toHaveLength(1);
    expect(s2.players[0].id).toBe('alice');
  });

  it('player starts healthy with standard inventory', () => {
    const state = createGameState(lab);
    const s2 = addPlayer(state, 'alice', { x: 0, y: 0 });
    const p = s2.players[0];
    expect(p.health).toBe('healthy');
    expect(p.inventory).toEqual({ ammo: 3, daggers: 3, explosives: 3 });
    expect(p.carryingTreasure).toBe(false);
    expect(p.isAlive).toBe(true);
  });

  it('does not mutate the original state', () => {
    const state = createGameState(lab);
    addPlayer(state, 'alice', { x: 0, y: 0 });
    expect(state.players).toHaveLength(0);
  });
});
