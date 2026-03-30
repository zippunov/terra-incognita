import { SessionData, SessionPhase } from '../model/session.js';

export interface SessionListItem {
  sessionId: string;
  createdAt: number;
  phase: SessionPhase;
  playerNames: string[];
}

export interface SessionRepository {
  save(session: SessionData): Promise<void>;
  load(sessionId: string): Promise<SessionData | null>;
  list(): Promise<SessionListItem[]>;
  delete(sessionId: string): Promise<void>;
}
