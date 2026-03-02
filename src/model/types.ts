export type Direction = 'N' | 'S' | 'E' | 'W';

export type CellType =
  | 'empty'
  | 'arsenal'
  | 'hospital'
  | 'treasure'
  | 'exit'
  | 'river'
  | 'wormhole';

export interface Cell {
  x: number;
  y: number;
  type: CellType;
  walls: Record<Direction, boolean>;
}

export interface River {
  id: string;
  cells: Array<{ x: number; y: number }>;
}

export interface WormholeGroup {
  id: string;
  cells: Array<{ x: number; y: number }>;
}

export interface LabyrinthData {
  width: number;
  height: number;
  rivers: River[];
  wormholeGroups: WormholeGroup[];
  exitCell: { x: number; y: number; wallSide: Direction };
  treasurePos: { x: number; y: number };
  arsenalPos: { x: number; y: number };
  hospitalPos: { x: number; y: number };
  getCell(x: number, y: number): Cell;
  setWall(x1: number, y1: number, x2: number, y2: number, value: boolean): void;
  canMove(x: number, y: number, dir: Direction): boolean;
  neighbors(x: number, y: number): Array<{ x: number; y: number; dir: Direction }>;
  listCells(): Cell[];
}

export type Health = 'healthy' | 'wounded';

export interface Inventory {
  ammo: number;
  daggers: number;
  explosives: number;
}

export interface Player {
  id: string;
  pos: { x: number; y: number };
  health: Health;
  inventory: Inventory;
  carryingTreasure: boolean;
  isAlive: boolean;
}

export type GamePhase = 'setup' | 'playing' | 'finished';

export interface GameStateData {
  labyrinth: LabyrinthData;
  players: Player[];
  treasurePos: { x: number; y: number } | null;
  turn: number;
  phase: GamePhase;
  winner: string | null;
  applyRiverDrift(): GameStateData;
  applyLandingEffects(player: Player): GameStateData;
}

export type Action =
  | { type: 'move'; direction: Direction }
  | { type: 'skip' }
  | { type: 'shoot'; direction: Direction }
  | { type: 'stab' }
  | { type: 'detonate'; direction: Direction };

export interface GeneratorConfig {
  width: number;
  height: number;
  riverCount: number;
  wormholeGroupCount: number;
  wormholesPerGroup: number;
  seed?: number;
}
