import { GameState, Player } from './types';

function updatePlayer(state: GameState, updated: Player): GameState {
  return {
    ...state,
    players: state.players.map(p => p.id === updated.id ? updated : p),
  };
}

export function applyLandingEffects(state: GameState, player: Player): GameState {
  const { x, y } = player.pos;
  const cell = state.labyrinth.cells[y][x];

  let s = { ...state };
  let p = { ...player };

  if (cell.type === 'arsenal') {
    p = { ...p, inventory: { ammo: 3, daggers: 3, explosives: 3 } };
    s = updatePlayer(s, p);
  }

  if (cell.type === 'hospital') {
    p = { ...p, health: 'healthy' };
    s = updatePlayer(s, p);
  }

  if (cell.type === 'treasure' && s.treasurePos !== null && p.health === 'healthy') {
    p = { ...p, carryingTreasure: true };
    s = { ...s, treasurePos: null };
    s = updatePlayer(s, p);
  }

  if (cell.type === 'wormhole') {
    const group = s.labyrinth.wormholeGroups.find(g =>
      g.cells.some(c => c.x === x && c.y === y)
    );
    if (group) {
      const idx = group.cells.findIndex(c => c.x === x && c.y === y);
      const dest = group.cells[(idx + 1) % group.cells.length];
      p = { ...p, pos: { ...dest } };
      s = updatePlayer(s, p);
      // Recurse to apply effects at destination (non-wormhole cells only to avoid loops)
      const destCell = s.labyrinth.cells[dest.y][dest.x];
      if (destCell.type !== 'wormhole') {
        s = applyLandingEffects(s, p);
      }
    }
  }

  return s;
}
