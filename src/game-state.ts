import { GameStateData, Player } from './model/types';
import { Labyrinth } from './model/labyrinth';

export function createGameState(labyrinth: Labyrinth): GameStateData {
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
  state: GameStateData,
  id: string,
  pos: { x: number; y: number }
): GameStateData {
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
