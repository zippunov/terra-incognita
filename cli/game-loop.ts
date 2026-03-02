import * as readline from 'readline';
import { GameState, Action, Direction } from '../src/types';
import { applyAction, validateAction } from '../src/game-engine';
import { renderGrid, renderText } from './renderer';
import { parseCommand, HELP_TEXT } from './input';
import { pickAction } from './ai';

export interface PlayerConfig {
  id: string;
  isAI: boolean;
}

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

    if (!validateAction(state, playerId, result.action)) {
      console.log(`Can't do that right now.`);
      continue;
    }

    return result.action;
  }
}

export async function runGameLoop(
  initialState: GameState,
  players: PlayerConfig[],
  displayMode: 'grid' | 'text',
  rl: readline.Interface
): Promise<void> {
  if (initialState.phase !== 'playing') {
    throw new Error(`runGameLoop expects phase 'playing', got '${initialState.phase}'`);
  }
  let state = initialState;

  while (state.phase !== 'finished') {
    const livingPlayers = players.filter(p =>
      state.players.find(sp => sp.id === p.id)?.isAlive
    );

    if (livingPlayers.length === 0) {
      console.log('\nEveryone died. Game over.');
      break;
    }

    const turnIndex = state.turn % livingPlayers.length;
    const current = livingPlayers[turnIndex];

    console.clear();
    const view = displayMode === 'grid'
      ? renderGrid(state, current.id)
      : renderText(state, current.id);
    console.log(view);

    if (current.isAI) {
      const action = pickAction(state, current.id);
      console.log(`\n${current.id} (AI) plays: ${formatAction(action)}`);
      await sleep(1000);
      state = applyAction(state, current.id, action);
    } else {
      const action = await promptAction(state, current.id, rl);
      if (action === null) {
        console.log('Goodbye!');
        rl.close();
        return;
      }
      state = applyAction(state, current.id, action);
    }
  }

  if (state.winner) {
    console.clear();
    console.log(`\n${state.winner} wins! Congratulations!\n`);
  }

  rl.close();
}
