import { PrismaSessionRepository } from './prisma-session-repository.js';
import { SessionData } from '../model/session.js';

function makeSession(overrides: Partial<SessionData> = {}): SessionData {
  return {
    sessionId: 'test-session-1',
    createdAt: 1000,
    updatedAt: 2000,
    phase: 'playing',
    generatorConfig: {
      width: 6, height: 6,
      riverCount: 0, wormholeGroupCount: 0, wormholesPerGroup: 0,
      seed: 42,
    },
    seed: 42,
    players: [
      { id: 'Alice', name: 'Alice', type: 'human', startPos: { x: 0, y: 0 } },
      { id: 'Bob', name: 'Bob', type: 'ai', startPos: { x: 5, y: 5 } },
    ],
    actionHistory: [],
    displayMode: 'grid',
    ...overrides,
  };
}

describe('PrismaSessionRepository', () => {
  let repo: PrismaSessionRepository;

  beforeEach(async () => {
    // Use in-memory SQLite for tests
    repo = new PrismaSessionRepository(':memory:');
    await repo.ensureSchema();
  });

  afterEach(async () => {
    await repo.close();
  });

  it('save and load round-trip', async () => {
    const session = makeSession();
    await repo.save(session);

    const loaded = await repo.load('test-session-1');
    expect(loaded).toEqual(session);
  });

  it('load returns null for unknown session', async () => {
    const loaded = await repo.load('nonexistent');
    expect(loaded).toBeNull();
  });

  it('save with action history', async () => {
    const session = makeSession({
      actionHistory: [
        { turn: 0, playerId: 'Alice', action: { type: 'skip' }, timestamp: 3000 },
        { turn: 1, playerId: 'Bob', action: { type: 'move', direction: 'N' }, timestamp: 4000 },
      ],
    });
    await repo.save(session);

    const loaded = await repo.load('test-session-1');
    expect(loaded!.actionHistory).toHaveLength(2);
    expect(loaded!.actionHistory[0]).toEqual({
      turn: 0, playerId: 'Alice', action: { type: 'skip' }, timestamp: 3000,
    });
    expect(loaded!.actionHistory[1]).toEqual({
      turn: 1, playerId: 'Bob', action: { type: 'move', direction: 'N' }, timestamp: 4000,
    });
  });

  it('save upserts (updates existing session)', async () => {
    const session = makeSession();
    await repo.save(session);

    const updated = makeSession({
      updatedAt: 5000,
      phase: 'abandoned',
      actionHistory: [
        { turn: 0, playerId: 'Alice', action: { type: 'skip' }, timestamp: 3000 },
      ],
    });
    await repo.save(updated);

    const loaded = await repo.load('test-session-1');
    expect(loaded!.phase).toBe('abandoned');
    expect(loaded!.updatedAt).toBe(5000);
    expect(loaded!.actionHistory).toHaveLength(1);
  });

  it('list returns summaries ordered by updatedAt desc', async () => {
    await repo.save(makeSession({ sessionId: 's1', updatedAt: 1000 }));
    await repo.save(makeSession({ sessionId: 's2', updatedAt: 3000 }));
    await repo.save(makeSession({ sessionId: 's3', updatedAt: 2000 }));

    const list = await repo.list();
    expect(list).toHaveLength(3);
    expect(list[0].sessionId).toBe('s2');
    expect(list[1].sessionId).toBe('s3');
    expect(list[2].sessionId).toBe('s1');
    expect(list[0].playerNames).toEqual(['Alice', 'Bob']);
    expect(list[0].phase).toBe('playing');
  });

  it('delete removes session and its actions', async () => {
    const session = makeSession({
      actionHistory: [
        { turn: 0, playerId: 'Alice', action: { type: 'skip' }, timestamp: 3000 },
      ],
    });
    await repo.save(session);
    await repo.delete('test-session-1');

    const loaded = await repo.load('test-session-1');
    expect(loaded).toBeNull();

    const list = await repo.list();
    expect(list).toHaveLength(0);
  });
});
