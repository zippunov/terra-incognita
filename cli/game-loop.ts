import * as readline from 'readline';
import { Action, Direction } from '../src/model/types.js';
import { GameState } from '../src/model/game-state.js';
import { GameSession } from '../src/usecases/session.js';
import { renderGrid, renderText } from './renderer.js';
import { parseCommand, HELP_TEXT } from './input.js';
import { pickAction } from './ai.js';

function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise(resolve => rl.question(prompt, resolve));
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function dirName(d: Direction): string {
  const map: Record<Direction, string> = { N: 'North', S: 'South', E: 'East', W: 'West' };
  return map[d];
}

function formatAction(action: Action): string {
  switch (action.type) {
    case 'move': return `moves ${dirName(action.direction)}`;
    case 'shoot': return `shoots ${dirName(action.direction)}`;
    case 'stab': return 'stabs';
    case 'detonate': return `detonates wall to the ${dirName(action.direction)}`;
    case 'skip': return 'skips';
  }
}

async function promptAction(
  state: GameState,
  playerId: string,
  rl: readline.Interface
): Promise<Action | null> {
  while (true) {
    const raw = await question(rl, '\nYour move (or "help"/"quit"): ');
    const trimmed = raw.trim().toLowerCase();

    if (trimmed === 'quit') return null;

    if (trimmed === 'help') {
      console.log('\n' + HELP_TEXT + '\n  help                 Show this list\n  quit                 Exit the game');
      continue;
    }

    const result = parseCommand(raw);
    if (!result.ok) {
      console.log(`Error: ${result.error}`);
      continue;
    }

    if (!state.validateAction(playerId, result.action)) {
      console.log(`Can't do that right now.`);
      continue;
    }

    return result.action;
  }
}

export async function runGameLoop(
  session: GameSession,
  rl: readline.Interface
): Promise<void> {
  const players = session.players;
  const displayMode = session.sessionData.displayMode;

  if (session.gameState.phase !== 'playing') {
    throw new Error(`runGameLoop expects phase 'playing', got '${session.gameState.phase}'`);
  }

  let nextPlayerIdx = 0;

  for (;;) {
    const state = session.gameState;
    if (state.phase === 'finished') break;

    // Find next alive player starting from nextPlayerIdx
    let found = false;
    for (let attempt = 0; attempt < players.length; attempt++) {
      const candidateIdx = (nextPlayerIdx + attempt) % players.length;
      const sp = state.players.find(p => p.id === players[candidateIdx].id);
      if (sp?.isAlive) {
        const current = players[candidateIdx];
        nextPlayerIdx = (candidateIdx + 1) % players.length;
        found = true;

        // render
        console.clear();
        const view = displayMode === 'grid'
          ? renderGrid(state, current.id)
          : renderText(state, current.id);
        console.log(view);

        // AI or human turn
        if (current.type === 'ai') {
          const action = pickAction(state, current.id);
          console.log(`\n${current.id} (AI) plays: ${formatAction(action)}`);
          await sleep(1000);
          session.applyAction(current.id, action);
        } else {
          const action = await promptAction(state, current.id, rl);
          if (action === null) {
            session.abandon();
            await session.save();
            console.log('Game saved. Goodbye!');
            rl.close();
            return;
          }
          session.applyAction(current.id, action);
        }

        await session.save();
        break;
      }
    }

    if (!found) {
      console.log('\nEveryone died. Game over.');
      break;
    }
  }

  if (session.gameState.winner) {
    console.clear();
    console.log(`\n${session.gameState.winner} wins! Congratulations!\n`);
    await session.save();
  }

  rl.close();
}
