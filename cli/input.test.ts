// cli/input.test.ts
import { parseCommand } from './input.js';

describe('parseCommand', () => {
  it('parses move with full direction word', () => {
    const r = parseCommand('move north');
    expect(r).toEqual({ ok: true, action: { type: 'move', direction: 'N' } });
  });

  it('parses move with single letter direction', () => {
    const r = parseCommand('move e');
    expect(r).toEqual({ ok: true, action: { type: 'move', direction: 'E' } });
  });

  it('parses shoot west', () => {
    const r = parseCommand('shoot w');
    expect(r).toEqual({ ok: true, action: { type: 'shoot', direction: 'W' } });
  });

  it('parses detonate south', () => {
    const r = parseCommand('detonate south');
    expect(r).toEqual({ ok: true, action: { type: 'detonate', direction: 'S' } });
  });

  it('parses stab', () => {
    expect(parseCommand('stab')).toEqual({ ok: true, action: { type: 'stab' } });
  });

  it('parses skip', () => {
    expect(parseCommand('skip')).toEqual({ ok: true, action: { type: 'skip' } });
  });

  it('is case-insensitive', () => {
    const r = parseCommand('MOVE NORTH');
    expect(r).toEqual({ ok: true, action: { type: 'move', direction: 'N' } });
  });

  it('trims whitespace', () => {
    const r = parseCommand('  skip  ');
    expect(r).toEqual({ ok: true, action: { type: 'skip' } });
  });

  it('returns error for unknown command', () => {
    const r = parseCommand('fly');
    expect(r.ok).toBe(false);
  });

  it('returns error for move without direction', () => {
    const r = parseCommand('move');
    expect(r.ok).toBe(false);
  });

  it('returns error for move with invalid direction', () => {
    const r = parseCommand('move up');
    expect(r.ok).toBe(false);
  });
});
