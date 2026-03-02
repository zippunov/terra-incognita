import { GameState } from './model/types';
import { Labyrinth } from './model/labyrinth';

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
  const state = parsed as GameState;
  state.labyrinth = Labyrinth.from(state.labyrinth);
  return state;
}
