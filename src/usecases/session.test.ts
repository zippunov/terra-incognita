import { GameSession } from './session.js';
import { SessionRepository } from './session-repository.js';
import { SessionData, PlayerMeta, SessionPhase } from '../model/session.js';
import { GeneratorConfig } from '../model/types.js';

// In-memory test double
class InMemorySessionRepository implements SessionRepository {
  private store = new Map<string, SessionData>();

  async save(session: SessionData): Promise<void> {
    this.store.set(session.sessionId, JSON.parse(JSON.stringify(session)));
  }
  async load(sessionId: string): Promise<SessionData | null> {
    const data = this.store.get(sessionId);
    return data ? JSON.parse(JSON.stringify(data)) : null;
  }
  async list() {
    return [...this.store.values()].map(s => ({
      sessionId: s.sessionId,
      createdAt: s.createdAt,
      phase: s.phase,
      playerNames: s.players.map(p => p.name),
    }));
  }
  async delete(sessionId: string): Promise<void> {
    this.store.delete(sessionId);
  }
}

const config: GeneratorConfig = {
  width: 6,
  height: 6,
  riverCount: 0,
  wormholeGroupCount: 0,
  wormholesPerGroup: 0,
  seed: 99,
};

const players: PlayerMeta[] = [
  { id: 'Alice', name: 'Alice', type: 'human', startPos: { x: 0, y: 0 } },
  { id: 'Bob', name: 'Bob', type: 'ai', startPos: { x: 5, y: 5 } },
];

describe('GameSession.create', () => {
  it('creates a session with correct metadata', () => {
    const session = GameSession.create({ generatorConfig: config, players });

    expect(session.sessionId).toBeDefined();
    expect(session.phase).toBe('playing');
    expect(session.players).toEqual(players);
    expect(session.actionHistory).toEqual([]);
    expect(session.sessionData.seed).toBe(99);
    expect(session.sessionData.generatorConfig).toEqual({ ...config, seed: 99 });
    expect(session.sessionData.displayMode).toBe('grid');
  });

  it('creates a session with custom display mode', () => {
    const session = GameSession.create({ generatorConfig: config, players, displayMode: 'text' });
    expect(session.sessionData.displayMode).toBe('text');
  });

  it('resolves a random seed when none provided', () => {
    const noSeedConfig = { ...config, seed: undefined };
    const session = GameSession.create({ generatorConfig: noSeedConfig, players });
    expect(session.sessionData.seed).toEqual(expect.any(Number));
  });

  it('initializes game state with players in playing phase', () => {
    const session = GameSession.create({ generatorConfig: config, players });
    const state = session.gameState;

    expect(state.phase).toBe('playing');
    expect(state.players).toHaveLength(2);
    expect(state.players[0].id).toBe('Alice');
    expect(state.players[0].pos).toEqual({ x: 0, y: 0 });
    expect(state.players[1].id).toBe('Bob');
    expect(state.players[1].pos).toEqual({ x: 5, y: 5 });
  });
});

describe('GameSession.applyAction', () => {
  it('applies action and records it in history', () => {
    const session = GameSession.create({ generatorConfig: config, players });
    const action = { type: 'skip' as const };

    const newState = session.applyAction('Alice', action);

    expect(newState.turn).toBe(1);
    expect(session.actionHistory).toHaveLength(1);
    expect(session.actionHistory[0].playerId).toBe('Alice');
    expect(session.actionHistory[0].action).toEqual(action);
    expect(session.actionHistory[0].turn).toBe(0);
    expect(session.actionHistory[0].timestamp).toEqual(expect.any(Number));
  });

  it('accumulates multiple actions in history', () => {
    const session = GameSession.create({ generatorConfig: config, players });

    session.applyAction('Alice', { type: 'skip' });
    session.applyAction('Bob', { type: 'skip' });
    session.applyAction('Alice', { type: 'skip' });

    expect(session.actionHistory).toHaveLength(3);
    expect(session.actionHistory[0].playerId).toBe('Alice');
    expect(session.actionHistory[1].playerId).toBe('Bob');
    expect(session.actionHistory[2].playerId).toBe('Alice');
  });

  it('updates gameState after each action', () => {
    const session = GameSession.create({ generatorConfig: config, players });

    session.applyAction('Alice', { type: 'skip' });
    expect(session.gameState.turn).toBe(1);

    session.applyAction('Bob', { type: 'skip' });
    expect(session.gameState.turn).toBe(2);
  });
});

describe('GameSession.abandon', () => {
  it('sets phase to abandoned', () => {
    const session = GameSession.create({ generatorConfig: config, players });
    session.abandon();
    expect(session.phase).toBe('abandoned');
  });
});

describe('GameSession.save and resume', () => {
  it('save persists session to repository', async () => {
    const repo = new InMemorySessionRepository();
    const session = GameSession.create({ generatorConfig: config, players, repository: repo });

    session.applyAction('Alice', { type: 'skip' });
    await session.save();

    const loaded = await repo.load(session.sessionId);
    expect(loaded).not.toBeNull();
    expect(loaded!.sessionId).toBe(session.sessionId);
    expect(loaded!.actionHistory).toHaveLength(1);
  });

  it('resume reconstructs game state by replaying actions', async () => {
    const repo = new InMemorySessionRepository();
    const session = GameSession.create({ generatorConfig: config, players, repository: repo });

    session.applyAction('Alice', { type: 'skip' });
    session.applyAction('Bob', { type: 'skip' });
    session.applyAction('Alice', { type: 'skip' });
    await session.save();

    const resumed = await GameSession.resume(session.sessionId, repo);

    expect(resumed).not.toBeNull();
    expect(resumed!.gameState.turn).toBe(3);
    expect(resumed!.actionHistory).toHaveLength(3);
    expect(resumed!.phase).toBe('playing');
    // Game state should be identical
    expect(JSON.stringify(resumed!.gameState)).toBe(JSON.stringify(session.gameState));
  });

  it('resume returns null for unknown session', async () => {
    const repo = new InMemorySessionRepository();
    const result = await GameSession.resume('nonexistent', repo);
    expect(result).toBeNull();
  });

  it('resume preserves abandoned phase', async () => {
    const repo = new InMemorySessionRepository();
    const session = GameSession.create({ generatorConfig: config, players, repository: repo });

    session.applyAction('Alice', { type: 'skip' });
    session.abandon();
    await session.save();

    const resumed = await GameSession.resume(session.sessionId, repo);
    expect(resumed!.phase).toBe('abandoned');
  });

  it('save without repository is a no-op', async () => {
    const session = GameSession.create({ generatorConfig: config, players });
    // Should not throw
    await session.save();
  });
});
