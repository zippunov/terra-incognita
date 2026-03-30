import { GameState } from './game-state.js';
import { GameStateData, Player } from './types.js';
import { generateLabyrinth } from '../usecases/generator.js';

function makeState(overrides?: Partial<GameStateData>): GameState {
  const lab = generateLabyrinth({
    width: 6, height: 6, riverCount: 0,
    wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 5
  });
  return GameState.from({
    labyrinth: lab,
    players: [],
    treasurePos: { ...lab.treasurePos },
    turn: 0,
    phase: 'playing',
    winner: null,
    ...overrides,
  });
}

function makePlayer(overrides?: Partial<Player>): Player {
  return {
    id: 'p1',
    pos: { x: 0, y: 0 },
    health: 'healthy',
    inventory: { ammo: 0, daggers: 0, explosives: 0 },
    carryingTreasure: false,
    isAlive: true,
    ...overrides,
  };
}

describe('applyLandingEffects', () => {
  it('refills inventory when landing on arsenal', () => {
    const state = makeState();
    const { arsenalPos } = state.labyrinth;
    const player = makePlayer({ pos: arsenalPos });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.inventory).toEqual({ ammo: 3, daggers: 3, explosives: 3 });
  });

  it('heals wounded player on hospital', () => {
    const state = makeState();
    const { hospitalPos } = state.labyrinth;
    const player = makePlayer({ pos: hospitalPos, health: 'wounded' });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.health).toBe('healthy');
  });

  it('healthy player picks up treasure', () => {
    const state = makeState();
    const { treasurePos } = state.labyrinth;
    const player = makePlayer({ pos: treasurePos });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.carryingTreasure).toBe(true);
    expect(s2.treasurePos).toBeNull();
  });

  it('wounded player cannot pick up treasure', () => {
    const state = makeState();
    const { treasurePos } = state.labyrinth;
    const player = makePlayer({ pos: treasurePos, health: 'wounded' });
    const s2 = GameState.from({ ...state, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.carryingTreasure).toBe(false);
    expect(s2.treasurePos).not.toBeNull();
  });

  it('wormhole teleports player to next cell in group', () => {
    const state = makeState();
    const lab = generateLabyrinth({
      width: 6, height: 6, riverCount: 0,
      wormholeGroupCount: 1, wormholesPerGroup: 2, seed: 77
    });
    const group = lab.wormholeGroups[0];
    const player = makePlayer({ pos: group.cells[0] });
    const s2 = GameState.from({ ...state, labyrinth: lab, players: [player] }).applyLandingEffects(player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.pos).toEqual(group.cells[1]);
  });
});

describe('applyRiverDrift', () => {
  function makeRiverState(): { state: GameState; player: Player } {
    const lab = generateLabyrinth({
      width: 8, height: 8, riverCount: 1,
      wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 100
    });
    const river = lab.rivers[0];
    if (river.cells.length < 3) throw new Error('River too short for test');
    const player = makePlayer({ pos: { ...river.cells[0] } });
    const state = GameState.from({
      labyrinth: lab, players: [player],
      treasurePos: { ...lab.treasurePos }, turn: 1,
      phase: 'playing', winner: null,
    });
    return { state, player };
  }

  it('moves player 2 cells downstream when on a river', () => {
    const { state } = makeRiverState();
    const river = state.labyrinth.rivers[0];
    const s2 = state.applyRiverDrift();
    const p2 = s2.players[0];
    const expectedPos = river.cells[Math.min(2, river.cells.length - 1)];
    expect(p2.pos).toEqual(expectedPos);
  });

  it('player not on river is unaffected', () => {
    const { state, player } = makeRiverState();
    const p = { ...player, pos: { x: 0, y: 0 } };
    const s = GameState.from({ ...state, players: [p] });
    const s2 = s.applyRiverDrift();
    const p2 = s2.players[0];
    expect(p2.isAlive).toBe(true);
  });

  it('wounded player carrying treasure drops it on river drift', () => {
    const { state } = makeRiverState();
    const river = state.labyrinth.rivers[0];
    const woundedPlayer: Player = {
      ...state.players[0],
      health: 'wounded',
      carryingTreasure: true,
    };
    const s = GameState.from({ ...state, players: [woundedPlayer], treasurePos: null });
    const s2 = s.applyRiverDrift();
    const p2 = s2.players[0];
    expect(p2.carryingTreasure).toBe(false);
    const mouth = river.cells[river.cells.length - 1];
    expect(s2.treasurePos).toEqual(mouth);
  });
});
