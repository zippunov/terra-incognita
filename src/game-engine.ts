import { Action, GameStateData } from './model/types';
import { Labyrinth, DELTA } from './model/labyrinth';
import { applyLandingEffects, applyRiverDrift } from './effects';

export function validateAction(state: GameStateData, playerId: string, action: Action): boolean {
  const player = state.players.find(p => p.id === playerId);
  if (!player || !player.isAlive) return false;

  switch (action.type) {
    case 'skip':
      return true;

    case 'move':
      return (state.labyrinth as Labyrinth).canMove(player.pos.x, player.pos.y, action.direction);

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

export function applyAction(state: GameStateData, playerId: string, action: Action): GameStateData {
  const player = state.players.find(p => p.id === playerId);
  if (!player) throw new Error(`Player ${playerId} not found`);
  if (!validateAction(state, playerId, action)) {
    throw new Error(`Invalid action ${action.type} for player ${playerId}`);
  }

  let s: GameStateData = JSON.parse(JSON.stringify(state)); // deep clone
  s = { ...s, labyrinth: Labyrinth.from(s.labyrinth) }; // restore class instance
  let p = s.players.find(p => p.id === playerId)!;

  switch (action.type) {
    case 'skip':
      break;

    case 'move': {
      const { dx, dy } = DELTA[action.direction];
      p = { ...p, pos: { x: p.pos.x + dx, y: p.pos.y + dy } };
      s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
      s = applyLandingEffects(s, p);
      p = s.players.find(pl => pl.id === playerId)!;
      break;
    }

    case 'shoot': {
      p = { ...p, inventory: { ...p.inventory, ammo: p.inventory.ammo - 1 } };
      s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
      const { dx: sdx, dy: sdy } = DELTA[action.direction];
      let tx = p.pos.x + sdx;
      let ty = p.pos.y + sdy;
      while (tx >= 0 && tx < s.labyrinth.width && ty >= 0 && ty < s.labyrinth.height) {
        const target = s.players.find(pl => pl.id !== playerId && pl.isAlive && pl.pos.x === tx && pl.pos.y === ty);
        if (target) {
          let wounded = { ...target, health: 'wounded' as const };
          if (target.carryingTreasure) {
            wounded = { ...wounded, carryingTreasure: false };
            s = { ...s, treasurePos: { ...target.pos } };
          }
          s = { ...s, players: s.players.map(pl => pl.id === target.id ? wounded : pl) };
          break;
        }
        // Stop at wall
        const cell = s.labyrinth.getCell(tx, ty);
        if (cell.walls[action.direction]) break;
        tx += sdx;
        ty += sdy;
      }
      break;
    }

    case 'stab': {
      p = { ...p, inventory: { ...p.inventory, daggers: p.inventory.daggers - 1 } };
      s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
      const targets = s.players.filter(pl => pl.id !== playerId && pl.isAlive && pl.pos.x === p.pos.x && pl.pos.y === p.pos.y);
      for (const target of targets) {
        let wounded = { ...target, health: 'wounded' as const };
        if (target.carryingTreasure) {
          wounded = { ...wounded, carryingTreasure: false };
          s = { ...s, treasurePos: { ...target.pos } };
        }
        s = { ...s, players: s.players.map(pl => pl.id === target.id ? wounded : pl) };
      }
      break;
    }

    case 'detonate': {
      p = { ...p, inventory: { ...p.inventory, explosives: p.inventory.explosives - 1 } };
      s = { ...s, players: s.players.map(pl => pl.id === playerId ? p : pl) };
      const { dx: ddx, dy: ddy } = DELTA[action.direction];
      const nx = p.pos.x + ddx;
      const ny = p.pos.y + ddy;
      if (nx >= 0 && nx < s.labyrinth.width && ny >= 0 && ny < s.labyrinth.height) {
        (s.labyrinth as Labyrinth).setWall(p.pos.x, p.pos.y, nx, ny, false);
      }
      break;
    }
  }

  // Apply river drift
  s = applyRiverDrift(s);

  // Check win: player at exit carrying treasure and healthy
  const currentPlayer = s.players.find(pl => pl.id === playerId)!;
  const { exitCell } = s.labyrinth;
  if (
    currentPlayer.carryingTreasure &&
    currentPlayer.health === 'healthy' &&
    currentPlayer.pos.x === exitCell.x &&
    currentPlayer.pos.y === exitCell.y
  ) {
    s = { ...s, phase: 'finished', winner: playerId };
  }

  s = { ...s, turn: s.turn + 1 };
  return s;
}
