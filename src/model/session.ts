import { Action, GeneratorConfig } from './types.js';

export type SessionPhase = 'configuring' | 'playing' | 'finished' | 'abandoned';

export type PlayerType = 'human' | 'ai';

export interface PlayerMeta {
  id: string;
  name: string;
  type: PlayerType;
  startPos: { x: number; y: number };
}

export interface ActionRecord {
  turn: number;
  playerId: string;
  action: Action;
  timestamp: number;
}

export interface SessionData {
  sessionId: string;
  createdAt: number;
  updatedAt: number;
  phase: SessionPhase;
  generatorConfig: GeneratorConfig;
  seed: number;
  players: PlayerMeta[];
  actionHistory: ActionRecord[];
  displayMode: 'grid' | 'text';
}
