import { GameState, LabyrinthData, Player } from './types';
import { Labyrinth } from './labyrinth';

export function createGameState(labyrinth: Labyrinth): GameState {
  return {
    labyrinth,
    players: [],
    treasurePos: { ...labyrinth.treasurePos },
    turn: 0,
    phase: 'setup',
    winner: null,
  };
}

export function addPlayer(
  state: GameState,
  id: string,
  pos: { x: number; y: number }
): GameState {
  const player: Player = {
    id,
    pos: { ...pos },
    health: 'healthy',
    inventory: { ammo: 3, daggers: 3, explosives: 3 },
    carryingTreasure: false,
    isAlive: true,
  };
  return {
    ...state,
    players: [...state.players, player],
  };
}
