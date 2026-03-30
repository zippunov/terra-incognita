import { GameState } from '../model/game-state.js';
import { SessionData, PlayerMeta, SessionPhase, ActionRecord } from '../model/session.js';
import { GeneratorConfig, Action } from '../model/types.js';
import { Xid } from 'xid-ts';
import { SessionRepository } from './session-repository.js';
import { generateLabyrinth } from './generator.js';

export class GameSession {
  private session: SessionData;
  private state: GameState;
  private repository: SessionRepository | null;

  private constructor(session: SessionData, state: GameState, repository: SessionRepository | null) {
    this.session = session;
    this.state = state;
    this.repository = repository;
  }

  static create(params: {
    generatorConfig: GeneratorConfig;
    players: PlayerMeta[];
    displayMode?: 'grid' | 'text';
    repository?: SessionRepository;
  }): GameSession {
    const seed = params.generatorConfig.seed ?? Math.floor(Math.random() * 0xffffffff);
    const config = { ...params.generatorConfig, seed };
    const lab = generateLabyrinth(config);

    let gameState = new GameState(lab);
    for (const p of params.players) {
      gameState = gameState.addPlayer(p.id, p.startPos);
    }
    gameState = GameState.from({ ...gameState, phase: 'playing' });

    const now = Date.now();
    const session: SessionData = {
      sessionId: new Xid().toString(),
      createdAt: now,
      updatedAt: now,
      phase: 'playing',
      generatorConfig: config,
      seed,
      players: params.players,
      actionHistory: [],
      displayMode: params.displayMode ?? 'grid',
    };

    return new GameSession(session, gameState, params.repository ?? null);
  }

  static async resume(sessionId: string, repository: SessionRepository): Promise<GameSession | null> {
    const session = await repository.load(sessionId);
    if (!session) return null;

    const config = { ...session.generatorConfig, seed: session.seed };
    const lab = generateLabyrinth(config);
    let gameState = new GameState(lab);
    for (const p of session.players) {
      gameState = gameState.addPlayer(p.id, p.startPos);
    }
    gameState = GameState.from({ ...gameState, phase: 'playing' });

    for (const record of session.actionHistory) {
      gameState = gameState.applyAction(record.playerId, record.action);
    }

    return new GameSession(session, gameState, repository);
  }

  applyAction(playerId: string, action: Action): GameState {
    const record: ActionRecord = {
      turn: this.state.turn,
      playerId,
      action,
      timestamp: Date.now(),
    };

    const newState = this.state.applyAction(playerId, action);

    this.session = {
      ...this.session,
      actionHistory: [...this.session.actionHistory, record],
      updatedAt: Date.now(),
      phase: newState.phase === 'finished' ? 'finished' : this.session.phase,
    };

    this.state = newState;
    return newState;
  }

  abandon(): void {
    this.session = { ...this.session, phase: 'abandoned', updatedAt: Date.now() };
  }

  async save(): Promise<void> {
    if (!this.repository) return;
    await this.repository.save(this.session);
  }

  get sessionId(): string { return this.session.sessionId; }
  get sessionData(): Readonly<SessionData> { return this.session; }
  get gameState(): GameState { return this.state; }
  get phase(): SessionPhase { return this.session.phase; }
  get players(): readonly PlayerMeta[] { return this.session.players; }
  get actionHistory(): readonly ActionRecord[] { return this.session.actionHistory; }
}
