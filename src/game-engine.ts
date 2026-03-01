import { Action, GameState } from './types';
import { canMove } from './labyrinth';

export function validateAction(state: GameState, playerId: string, action: Action): boolean {
  const player = state.players.find(p => p.id === playerId);
  if (!player || !player.isAlive) return false;

  switch (action.type) {
    case 'skip':
      return true;

    case 'move':
      return canMove(state.labyrinth, player.pos.x, player.pos.y, action.direction);

    case 'shoot':
      return player.health === 'healthy' && player.inventory.ammo > 0;

    case 'stab':
      return player.health === 'healthy' && player.inventory.daggers > 0;

    case 'detonate':
      return player.health === 'healthy' && player.inventory.explosives > 0;

    default:
      return false;
  }
}
