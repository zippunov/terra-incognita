import * as readline from 'readline';
import { generateLabyrinth } from '../src/generator';
import { GameState } from '../src/model/game-state';
import { runGameLoop, PlayerConfig } from './game-loop';

function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise(resolve => rl.question(prompt, resolve));
}

export async function start(): Promise<void> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log('\nTerra Incognita\n───────────────');

  const widthStr = await question(rl, 'Grid size (default 7): ');
  const size = Math.max(4, parseInt(widthStr, 10) || 7);

  const numPlayersStr = await question(rl, 'Number of players (1-4, default 2): ');
  const numPlayers = Math.min(4, Math.max(1, parseInt(numPlayersStr, 10) || 2));

  const playerConfigs: PlayerConfig[] = [];
  for (let i = 0; i < numPlayers; i++) {
    const defaultName = `Player ${i + 1}`;
    const name = (await question(rl, `Player ${i + 1} name (default "${defaultName}"): `)).trim() || defaultName;
    const typeStr = (await question(rl, `Player ${i + 1} type (human/ai, default human): `)).trim().toLowerCase();
    const isAI = typeStr === 'ai';
    playerConfigs.push({ id: name, isAI });
  }

  const displayStr = (await question(rl, 'Display mode (grid/text, default grid): ')).trim().toLowerCase();
  const displayMode: 'grid' | 'text' = displayStr === 'text' ? 'text' : 'grid';

  const seedStr = (await question(rl, 'Seed (optional, press Enter to skip): ')).trim();
  const parsed = parseInt(seedStr, 10);
  const seed = (!seedStr || isNaN(parsed)) ? undefined : parsed;

  const lab = generateLabyrinth({
    width: size,
    height: size,
    riverCount: Math.floor(size / 3),
    wormholeGroupCount: Math.floor(size / 4),
    wormholesPerGroup: 2,
    seed,
  });

  let state = new GameState(lab);

  const startPositions = [
    { x: 0, y: 0 },
    { x: size - 1, y: size - 1 },
    { x: size - 1, y: 0 },
    { x: 0, y: size - 1 },
  ];
  for (let i = 0; i < playerConfigs.length; i++) {
    state = state.addPlayer(playerConfigs[i].id, startPositions[i % startPositions.length]);
  }
  state = GameState.from({ ...state, phase: 'playing' });

  await runGameLoop(state, playerConfigs, displayMode, rl);
}
