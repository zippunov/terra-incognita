import { GameState } from './types';

export function toJSON(state: GameState): string {
  return JSON.stringify(state);
}

export function fromJSON(json: string): GameState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || !('labyrinth' in parsed)) {
    throw new Error('Invalid GameState JSON: missing labyrinth');
  }
  return parsed as GameState;
}
