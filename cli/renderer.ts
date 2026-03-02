import { GameState, Cell, Direction, CellType } from '../src/types';
import { Labyrinth } from '../src/labyrinth';

// Horizontal wall between row (jy-1) and row jy at column x
function hWallAt(cells: Cell[][], height: number, x: number, jy: number): boolean {
  if (jy === 0) return cells[0][x].walls.N;
  if (jy === height) return cells[height - 1][x].walls.S;
  return cells[jy][x].walls.N;
}

// Vertical wall between col (jx-1) and col jx at row y
function vWallAt(cells: Cell[][], width: number, jx: number, y: number): boolean {
  if (jx === 0) return cells[y][0].walls.W;
  if (jx === width) return cells[y][width - 1].walls.E;
  return cells[y][jx].walls.W;
}

// 4-char horizontal segment
function hSeg(cells: Cell[][], height: number, x: number, jy: number): string {
  return hWallAt(cells, height, x, jy) ? '────' : '    ';
}

// 1-char vertical segment
function vSeg(cells: Cell[][], width: number, jx: number, y: number): string {
  return vWallAt(cells, width, jx, y) ? '│' : ' ';
}

// Junction character at grid point (jx, jy)
function junctionChar(cells: Cell[][], width: number, height: number, jx: number, jy: number): string {
  const N = jy > 0 && vWallAt(cells, width, jx, jy - 1);
  const S = jy < height && vWallAt(cells, width, jx, jy);
  const W = jx > 0 && hWallAt(cells, height, jx - 1, jy);
  const E = jx < width && hWallAt(cells, height, jx, jy);

  const key = `${N ? 1 : 0}${S ? 1 : 0}${E ? 1 : 0}${W ? 1 : 0}`; // NSEW bits
  const map: Record<string, string> = {
    '1111': '┼', '1110': '├', '1101': '┤', '1011': '┴', '0111': '┬',
    '1100': '│', '0011': '─', '1010': '└', '1001': '┘', '0110': '┌',
    '0101': '┐', '1000': '╵', '0100': '╷', '0010': '╶', '0001': '╴',
    '0000': ' ',
  };
  return map[key] ?? ' ';
}

function cellContent(type: CellType): string {
  switch (type) {
    case 'arsenal':  return ' A  ';
    case 'hospital': return ' H  ';
    case 'exit':     return ' X  ';
    case 'river':    return ' ~~ ';
    case 'wormhole': return ' ◎  ';
    default:         return '    ';
  }
}

function statusBar(state: GameState, playerId: string): string {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return '';
  const { health, inventory } = player;
  const { ammo, daggers, explosives } = inventory;
  const line1 = `Turn ${state.turn} — ${playerId}'s turn`;
  const line2 = `${health} | ammo×${ammo}  daggers×${daggers}  explosives×${explosives}`;
  return `${line1}\n${line2}`;
}

export function renderText(state: GameState, playerId: string): string {
  const player = state.players.find(p => p.id === playerId);
  if (!player) throw new Error(`Player '${playerId}' not found in game state`);

  const lab = state.labyrinth;
  const { x, y } = player.pos;
  const cell = lab.cells[y][x];

  const cellTypeLabel: Record<CellType, string> = {
    empty:    'an empty cell',
    arsenal:  'an Arsenal cell',
    hospital: 'a Hospital cell',
    river:    'a River cell',
    wormhole: 'a Wormhole cell',
    exit:     'the Exit cell',
    treasure: 'a Treasure cell',
  };

  const dirLabel: Record<Direction, string> = {
    N: 'North',
    S: 'South',
    E: 'East',
    W: 'West',
  };

  const dirs: Direction[] = ['N', 'S', 'E', 'W'];
  const exits = dirs
    .filter(dir => (lab as Labyrinth).canMove(x, y, dir))
    .map(dir => dirLabel[dir])
    .join(', ');

  const lines = [
    statusBar(state, playerId),
    `You are on ${cellTypeLabel[cell.type]}.`,
    `Exits: ${exits}`,
  ];

  return lines.join('\n');
}

export function renderGrid(state: GameState, playerId: string): string {
  const player = state.players.find(p => p.id === playerId);
  if (!player) throw new Error(`Player '${playerId}' not found in game state`);

  const lab = state.labyrinth;
  const { cells, width, height } = lab;
  const { x: px, y: py } = player.pos;

  const rows: string[] = [];

  for (let y = 0; y < height; y++) {
    // Top wall row
    let topRow = '';
    for (let x = 0; x < width; x++) {
      topRow += junctionChar(cells, width, height, x, y);
      topRow += hSeg(cells, height, x, y);
    }
    topRow += junctionChar(cells, width, height, width, y);
    rows.push(topRow);

    // Content row
    let contentRow = '';
    for (let x = 0; x < width; x++) {
      contentRow += vSeg(cells, width, x, y);
      if (x === px && y === py) {
        contentRow += '[P] ';
      } else {
        contentRow += cellContent(cells[y][x].type);
      }
    }
    contentRow += vSeg(cells, width, width, y);
    rows.push(contentRow);
  }

  // Final bottom row
  let bottomRow = '';
  for (let x = 0; x < width; x++) {
    bottomRow += junctionChar(cells, width, height, x, height);
    bottomRow += hSeg(cells, height, x, height);
  }
  bottomRow += junctionChar(cells, width, height, width, height);
  rows.push(bottomRow);

  // Legend
  rows.push('');
  rows.push('Legend: A=Arsenal  H=Hospital  X=Exit  ~~=River  ◎=Wormhole');

  const grid = rows.join('\n');
  return `${statusBar(state, playerId)}\n${grid}`;
}
