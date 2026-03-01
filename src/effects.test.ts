import { applyLandingEffects } from './effects';
import { GameState, Player } from './types';
import { generateLabyrinth } from './generator';

function makeState(overrides?: Partial<GameState>): GameState {
  const lab = generateLabyrinth({
    width: 6, height: 6, riverCount: 0,
    wormholeGroupCount: 0, wormholesPerGroup: 0, seed: 5
  });
  return {
    labyrinth: lab,
    players: [],
    treasurePos: { ...lab.treasurePos },
    turn: 0,
    phase: 'playing',
    winner: null,
    ...overrides,
  };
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
    const s2 = applyLandingEffects({ ...state, players: [player] }, player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.inventory).toEqual({ ammo: 3, daggers: 3, explosives: 3 });
  });

  it('heals wounded player on hospital', () => {
    const state = makeState();
    const { hospitalPos } = state.labyrinth;
    const player = makePlayer({ pos: hospitalPos, health: 'wounded' });
    const s2 = applyLandingEffects({ ...state, players: [player] }, player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.health).toBe('healthy');
  });

  it('healthy player picks up treasure', () => {
    const state = makeState();
    const { treasurePos } = state.labyrinth;
    const player = makePlayer({ pos: treasurePos });
    const s2 = applyLandingEffects({ ...state, players: [player] }, player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.carryingTreasure).toBe(true);
    expect(s2.treasurePos).toBeNull();
  });

  it('wounded player cannot pick up treasure', () => {
    const state = makeState();
    const { treasurePos } = state.labyrinth;
    const player = makePlayer({ pos: treasurePos, health: 'wounded' });
    const s2 = applyLandingEffects({ ...state, players: [player] }, player);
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
    const s2 = applyLandingEffects({ ...state, labyrinth: lab, players: [player] }, player);
    const p2 = s2.players.find(p => p.id === 'p1')!;
    expect(p2.pos).toEqual(group.cells[1]);
  });
});
