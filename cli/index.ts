import * as readline from 'readline';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import { GameSession } from '../src/usecases/session.js';
import { PlayerMeta } from '../src/model/session.js';
import { PrismaSessionRepository } from '../src/adapters/prisma-session-repository.js';
import { runGameLoop } from './game-loop.js';

function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise(resolve => rl.question(prompt, resolve));
}

function getDbPath(): string {
  const dir = path.join(os.homedir(), '.labyrinth-engine');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'sessions.db');
}

async function createNewGame(rl: readline.Interface, repo: PrismaSessionRepository): Promise<GameSession> {
  const widthStr = await question(rl, 'Grid size (default 7): ');
  const size = Math.max(4, parseInt(widthStr, 10) || 7);

  const numPlayersStr = await question(rl, 'Number of players (1-4, default 2): ');
  const numPlayers = Math.min(4, Math.max(1, parseInt(numPlayersStr, 10) || 2));

  const players: PlayerMeta[] = [];
  const startPositions = [
    { x: 0, y: 0 },
    { x: size - 1, y: size - 1 },
    { x: size - 1, y: 0 },
    { x: 0, y: size - 1 },
  ];

  for (let i = 0; i < numPlayers; i++) {
    const defaultName = `Player ${i + 1}`;
    const name = (await question(rl, `Player ${i + 1} name (default "${defaultName}"): `)).trim() || defaultName;
    const typeStr = (await question(rl, `Player ${i + 1} type (human/ai, default human): `)).trim().toLowerCase();
    players.push({
      id: name,
      name,
      type: typeStr === 'ai' ? 'ai' : 'human',
      startPos: startPositions[i % startPositions.length],
    });
  }

  const displayStr = (await question(rl, 'Display mode (grid/text, default grid): ')).trim().toLowerCase();
  const displayMode: 'grid' | 'text' = displayStr === 'text' ? 'text' : 'grid';

  const seedStr = (await question(rl, 'Seed (optional, press Enter to skip): ')).trim();
  const parsed = parseInt(seedStr, 10);
  const seed = (!seedStr || isNaN(parsed)) ? undefined : parsed;

  const session = GameSession.create({
    generatorConfig: {
      width: size,
      height: size,
      riverCount: Math.floor(size / 3),
      wormholeGroupCount: Math.floor(size / 4),
      wormholesPerGroup: 2,
      seed,
    },
    players,
    displayMode,
    repository: repo,
  });

  await session.save();
  return session;
}

async function resumeGame(rl: readline.Interface, repo: PrismaSessionRepository): Promise<GameSession | null> {
  const sessions = await repo.list();
  const resumable = sessions.filter(s => s.phase === 'playing' || s.phase === 'abandoned');

  if (resumable.length === 0) {
    console.log('No saved games found.');
    return null;
  }

  console.log('\nSaved games:');
  for (let i = 0; i < resumable.length; i++) {
    const s = resumable[i];
    const date = new Date(s.createdAt).toLocaleDateString();
    console.log(`  ${i + 1}. ${s.playerNames.join(', ')} (${date})`);
  }

  const choice = await question(rl, `\nSelect game (1-${resumable.length}): `);
  const idx = parseInt(choice, 10) - 1;
  if (isNaN(idx) || idx < 0 || idx >= resumable.length) {
    console.log('Invalid choice.');
    return null;
  }

  const session = await GameSession.resume(resumable[idx].sessionId, repo);
  return session;
}

export async function start(): Promise<void> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log('\nTerra Incognita\n───────────────');

  const repo = new PrismaSessionRepository(getDbPath());
  await repo.ensureSchema();

  const menuChoice = await question(rl, '\n1. New Game\n2. Resume Game\n3. Quit\n\nChoice: ');

  let session: GameSession | null = null;

  switch (menuChoice.trim()) {
    case '1':
      session = await createNewGame(rl, repo);
      break;
    case '2':
      session = await resumeGame(rl, repo);
      break;
    case '3':
      console.log('Goodbye!');
      rl.close();
      await repo.close();
      return;
    default:
      console.log('Invalid choice.');
      rl.close();
      await repo.close();
      return;
  }

  if (!session) {
    rl.close();
    await repo.close();
    return;
  }

  await runGameLoop(session, rl);
  await repo.close();
}
