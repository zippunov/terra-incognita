// cli/ai.ts
import { GameStateData, Action } from '../src/model/types';
import { validateAction } from '../src/game-engine';

function shuffle<T>(arr: ReadonlyArray<T>): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ALL_ACTIONS: ReadonlyArray<Action> = [
  { type: 'move', direction: 'N' },
  { type: 'move', direction: 'S' },
  { type: 'move', direction: 'E' },
  { type: 'move', direction: 'W' },
  { type: 'shoot', direction: 'N' },
  { type: 'shoot', direction: 'S' },
  { type: 'shoot', direction: 'E' },
  { type: 'shoot', direction: 'W' },
  { type: 'stab' },
  { type: 'detonate', direction: 'N' },
  { type: 'detonate', direction: 'S' },
  { type: 'detonate', direction: 'E' },
  { type: 'detonate', direction: 'W' },
  { type: 'skip' },
];

export function pickAction(state: GameStateData, playerId: string): Action {
  for (const action of shuffle(ALL_ACTIONS)) {
    if (validateAction(state, playerId, action)) return action;
  }
  return { type: 'skip' };
}
