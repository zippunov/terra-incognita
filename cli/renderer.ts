import { GameStateData, Direction, CellType, LabyrinthData } from '../src/model/types.js';
import { Labyrinth } from '../src/model/labyrinth.js';

// Horizontal wall between row (jy-1) and row jy at column x
function hWallAt(lab: LabyrinthData, x: number, jy: number): boolean {
  if (jy === 0) return lab.getCell(x, 0).walls.N;
  if (jy === lab.height) return lab.getCell(x, lab.height - 1).walls.S;
  return lab.getCell(x, jy).walls.N;
}

// Vertical wall between col (jx-1) and col jx at row y
function vWallAt(lab: LabyrinthData, jx: number, y: number): boolean {
  if (jx === 0) return lab.getCell(0, y).walls.W;
  if (jx === lab.width) return lab.getCell(lab.width - 1, y).walls.E;
  return lab.getCell(jx, y).walls.W;
}

// 4-char horizontal segment
function hSeg(lab: LabyrinthData, x: number, jy: number): string {
  return hWallAt(lab, x, jy) ? '────' : '    ';
}

// 1-char vertical segment
function vSeg(lab: LabyrinthData, jx: number, y: number): string {
  return vWallAt(lab, jx, y) ? '│' : ' ';
}

// Junction character at grid point (jx, jy)
function junctionChar(lab: LabyrinthData, jx: number, jy: number): string {
  const N = jy > 0 && vWallAt(lab, jx, jy - 1);
  const S = jy < lab.height && vWallAt(lab, jx, jy);
  const W = jx > 0 && hWallAt(lab, jx - 1, jy);
  const E = jx < lab.width && hWallAt(lab, jx, jy);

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

function statusBar(state: GameStateData, playerId: string): string {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return '';
  const { health, inventory } = player;
  const { ammo, daggers, explosives } = inventory;
  const line1 = `Turn ${state.turn} — ${playerId}'s turn`;
  const line2 = `${health} | ammo×${ammo}  daggers×${daggers}  explosives×${explosives}`;
  return `${line1}\n${line2}`;
}

export function renderText(state: GameStateData, playerId: string): string {
  const player = state.players.find(p => p.id === playerId);
  if (!player) throw new Error(`Player '${playerId}' not found in game state`);

  const lab = state.labyrinth;
  const { x, y } = player.pos;
  const cell = lab.getCell(x, y);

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

export function renderGrid(state: GameStateData, playerId: string): string {
  const player = state.players.find(p => p.id === playerId);
  if (!player) throw new Error(`Player '${playerId}' not found in game state`);

  const lab = state.labyrinth;
  const { width, height } = lab;
  const { x: px, y: py } = player.pos;

  const rows: string[] = [];

  for (let y = 0; y < height; y++) {
    // Top wall row
    let topRow = '';
    for (let x = 0; x < width; x++) {
      topRow += junctionChar(lab, x, y);
      topRow += hSeg(lab, x, y);
    }
    topRow += junctionChar(lab, width, y);
    rows.push(topRow);

    // Content row
    let contentRow = '';
    for (let x = 0; x < width; x++) {
      contentRow += vSeg(lab, x, y);
      if (x === px && y === py) {
        contentRow += '[P] ';
      } else {
        contentRow += cellContent(lab.getCell(x, y).type);
      }
    }
    contentRow += vSeg(lab, width, y);
    rows.push(contentRow);
  }

  // Final bottom row
  let bottomRow = '';
  for (let x = 0; x < width; x++) {
    bottomRow += junctionChar(lab, x, height);
    bottomRow += hSeg(lab, x, height);
  }
  bottomRow += junctionChar(lab, width, height);
  rows.push(bottomRow);

  // Legend
  rows.push('');
  rows.push('Legend: A=Arsenal  H=Hospital  X=Exit  ~~=River  ◎=Wormhole');

  const grid = rows.join('\n');
  return `${statusBar(state, playerId)}\n${grid}`;
}
