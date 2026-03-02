import { GameStateData, Player } from './model/types';

export function applyRiverDrift(state: GameStateData): GameStateData {
  let s = { ...state, players: [...state.players] };

  for (const player of s.players) {
    if (!player.isAlive) continue;

    const river = s.labyrinth.rivers.find(r =>
      r.cells.some(c => c.x === player.pos.x && c.y === player.pos.y)
    );
    if (!river) continue;

    const idx = river.cells.findIndex(c => c.x === player.pos.x && c.y === player.pos.y);
    if (idx === -1) continue;

    const newIdx = Math.min(idx + 2, river.cells.length - 1);
    const newPos = river.cells[newIdx];

    let updatedPlayer = { ...player, pos: { ...newPos } };

    // Wounded carrier drops treasure; it drifts to mouth
    if (player.health === 'wounded' && player.carryingTreasure) {
      updatedPlayer = { ...updatedPlayer, carryingTreasure: false };
      const mouth = river.cells[river.cells.length - 1];
      s = { ...s, treasurePos: { ...mouth } };
    }

    s = { ...s, players: s.players.map(p => p.id === player.id ? updatedPlayer : p) };
  }

  return s;
}

function updatePlayer(state: GameStateData, updated: Player): GameStateData {
  return {
    ...state,
    players: state.players.map(p => p.id === updated.id ? updated : p),
  };
}

export function applyLandingEffects(state: GameStateData, player: Player): GameStateData {
  const { x, y } = player.pos;
  const cell = state.labyrinth.getCell(x, y);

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
      const destCell = s.labyrinth.getCell(dest.x, dest.y);
      if (destCell.type !== 'wormhole') {
        s = applyLandingEffects(s, p);
      }
    }
  }

  return s;
}
