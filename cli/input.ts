// cli/input.ts
import { Action, Direction } from '../src/types';

export type ParseResult =
  | { ok: true; action: Action }
  | { ok: false; error: string };

const DIR_MAP: Record<string, Direction> = {
  n: 'N', north: 'N',
  s: 'S', south: 'S',
  e: 'E', east: 'E',
  w: 'W', west: 'W',
};

export function parseCommand(raw: string): ParseResult {
  const parts = raw.trim().toLowerCase().split(/\s+/);
  const cmd = parts[0];

  switch (cmd) {
    case 'skip':
      return { ok: true, action: { type: 'skip' } };

    case 'stab':
      return { ok: true, action: { type: 'stab' } };

    case 'move':
    case 'shoot':
    case 'detonate': {
      const dirStr = parts[1];
      const direction = dirStr ? DIR_MAP[dirStr] : undefined;
      if (!direction) {
        return { ok: false, error: `'${cmd}' requires a direction: n, s, e, w (or north, south, east, west).` };
      }
      if (cmd === 'move') return { ok: true, action: { type: 'move', direction } };
      if (cmd === 'shoot') return { ok: true, action: { type: 'shoot', direction } };
      return { ok: true, action: { type: 'detonate', direction } };
    }

    default:
      return { ok: false, error: `Unknown command '${cmd}'. Type 'help' for the list of commands.` };
  }
}

export const HELP_TEXT = `
Commands:
  move <n|s|e|w>       Move in a direction
  shoot <n|s|e|w>      Shoot (costs 1 ammo)
  stab                 Stab players in same cell (costs 1 dagger)
  detonate <n|s|e|w>   Destroy adjacent wall (costs 1 explosive)
  skip                 Do nothing this turn
  help                 Show this list
  quit                 Exit the game
`.trim();
