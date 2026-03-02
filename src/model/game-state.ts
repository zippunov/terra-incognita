import { GameStateData, Player, Action, GamePhase } from './types';
import { Labyrinth, DELTA } from './labyrinth';
import { applyLandingEffects, applyRiverDrift } from '../effects';

export class GameState {
  readonly labyrinth: Labyrinth;
  readonly players: Player[];
  readonly treasurePos: { x: number; y: number } | null;
  readonly turn: number;
  readonly phase: GamePhase;
  readonly winner: string | null;

  constructor(labyrinth: Labyrinth) {
    this.labyrinth = labyrinth;
    this.players = [];
    this.treasurePos = { ...labyrinth.treasurePos };
    this.turn = 0;
    this.phase = 'setup';
    this.winner = null;
  }

  static from(data: Omit<GameStateData, 'applyRiverDrift' | 'applyLandingEffects'>): GameState {
    return Object.assign(Object.create(GameState.prototype), {
      ...data,
      labyrinth: data.labyrinth instanceof Labyrinth
        ? data.labyrinth
        : Labyrinth.from(data.labyrinth),
    }) as GameState;
  }

  addPlayer(id: string, pos: { x: number; y: number }): GameState {
    const player: Player = {
      id,
      pos: { ...pos },
      health: 'healthy',
      inventory: { ammo: 3, daggers: 3, explosives: 3 },
      carryingTreasure: false,
      isAlive: true,
    };
    return GameState.from({ ...this, players: [...this.players, player] });
  }

  validateAction(playerId: string, action: Action): boolean {
    const player = this.players.find(p => p.id === playerId);
    if (!player || !player.isAlive) return false;

    switch (action.type) {
      case 'skip':
        return true;
      case 'move':
        return this.labyrinth.canMove(player.pos.x, player.pos.y, action.direction);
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

  applyAction(playerId: string, action: Action): GameState {
    if (!this.players.find(p => p.id === playerId)) {
      throw new Error(`Player ${playerId} not found`);
    }
    if (!this.validateAction(playerId, action)) {
      throw new Error(`Invalid action ${action.type} for player ${playerId}`);
    }

    // Deep clone via JSON round-trip, restore Labyrinth instance
    let s: GameStateData = JSON.parse(JSON.stringify(this));
    s = { ...s, labyrinth: Labyrinth.from(s.labyrinth) };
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
          s.labyrinth.setWall(p.pos.x, p.pos.y, nx, ny, false);
        }
        break;
      }
    }

    // Apply river drift
    s = applyRiverDrift(s);

    // Check win condition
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
    return GameState.from(s);
  }

  private updatePlayer(updated: Player): GameState {
    return GameState.from({
      ...this,
      players: this.players.map(p => p.id === updated.id ? updated : p),
    });
  }

  applyRiverDrift(): GameState {
    let s: GameStateData = { ...this, players: [...this.players] };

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

    return GameState.from(s);
  }

  applyLandingEffects(player: Player): GameState {
    const { x, y } = player.pos;
    const cell = this.labyrinth.getCell(x, y);

    let s: GameState = this;
    let p = { ...player };

    if (cell.type === 'arsenal') {
      p = { ...p, inventory: { ammo: 3, daggers: 3, explosives: 3 } };
      s = s.updatePlayer(p);
    }

    if (cell.type === 'hospital') {
      p = { ...p, health: 'healthy' };
      s = s.updatePlayer(p);
    }

    if (cell.type === 'treasure' && s.treasurePos !== null && p.health === 'healthy') {
      p = { ...p, carryingTreasure: true };
      s = GameState.from({ ...s, treasurePos: null });
      s = s.updatePlayer(p);
    }

    if (cell.type === 'wormhole') {
      const group = s.labyrinth.wormholeGroups.find(g =>
        g.cells.some(c => c.x === x && c.y === y)
      );
      if (group) {
        const idx = group.cells.findIndex(c => c.x === x && c.y === y);
        const dest = group.cells[(idx + 1) % group.cells.length];
        p = { ...p, pos: { ...dest } };
        s = s.updatePlayer(p);
        // Recurse to apply effects at destination (non-wormhole cells only to avoid loops)
        const destCell = s.labyrinth.getCell(dest.x, dest.y);
        if (destCell.type !== 'wormhole') {
          s = s.applyLandingEffects(p);
        }
      }
    }

    return s;
  }
}
