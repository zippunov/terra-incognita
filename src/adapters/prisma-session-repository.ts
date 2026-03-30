import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './prisma/generated/client/client.js';
import { SessionRepository, SessionListItem } from '../usecases/session-repository.js';
import { SessionData } from '../model/session.js';

export class PrismaSessionRepository implements SessionRepository {
  private prisma: InstanceType<typeof PrismaClient>;

  constructor(dbPath: string) {
    const url = dbPath === ':memory:' ? 'file::memory:' : `file:${dbPath}`;
    const adapter = new PrismaBetterSqlite3({ url });
    this.prisma = new PrismaClient({ adapter }) as InstanceType<typeof PrismaClient>;
  }

  async ensureSchema(): Promise<void> {
    await this.prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Session" (
        "sessionId"       TEXT PRIMARY KEY,
        "createdAt"       INTEGER NOT NULL,
        "updatedAt"       INTEGER NOT NULL,
        "phase"           TEXT NOT NULL,
        "seed"            INTEGER NOT NULL,
        "generatorConfig" TEXT NOT NULL,
        "players"         TEXT NOT NULL,
        "displayMode"     TEXT NOT NULL
      )
    `);
    await this.prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "ActionEntry" (
        "id"        INTEGER PRIMARY KEY AUTOINCREMENT,
        "sessionId" TEXT NOT NULL REFERENCES "Session"("sessionId") ON DELETE CASCADE,
        "turn"      INTEGER NOT NULL,
        "playerId"  TEXT NOT NULL,
        "action"    TEXT NOT NULL,
        "timestamp" INTEGER NOT NULL
      )
    `);
    await this.prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "ActionEntry_sessionId_idx" ON "ActionEntry"("sessionId")
    `);
  }

  async save(session: SessionData): Promise<void> {
    await this.prisma.session.upsert({
      where: { sessionId: session.sessionId },
      create: {
        sessionId: session.sessionId,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        phase: session.phase,
        seed: session.seed,
        generatorConfig: JSON.stringify(session.generatorConfig),
        players: JSON.stringify(session.players),
        displayMode: session.displayMode,
      },
      update: {
        updatedAt: session.updatedAt,
        phase: session.phase,
        generatorConfig: JSON.stringify(session.generatorConfig),
        players: JSON.stringify(session.players),
        displayMode: session.displayMode,
      },
    });

    // Delete existing actions and re-insert all
    await this.prisma.actionEntry.deleteMany({
      where: { sessionId: session.sessionId },
    });

    if (session.actionHistory.length > 0) {
      await this.prisma.actionEntry.createMany({
        data: session.actionHistory.map(record => ({
          sessionId: session.sessionId,
          turn: record.turn,
          playerId: record.playerId,
          action: JSON.stringify(record.action),
          timestamp: record.timestamp,
        })),
      });
    }
  }

  async load(sessionId: string): Promise<SessionData | null> {
    const row = await this.prisma.session.findUnique({
      where: { sessionId },
      include: { actions: { orderBy: { id: 'asc' } } },
    });

    if (!row) return null;

    return {
      sessionId: row.sessionId,
      createdAt: Number(row.createdAt),
      updatedAt: Number(row.updatedAt),
      phase: row.phase as SessionData['phase'],
      seed: Number(row.seed),
      generatorConfig: JSON.parse(row.generatorConfig),
      players: JSON.parse(row.players),
      displayMode: row.displayMode as SessionData['displayMode'],
      actionHistory: row.actions.map(a => ({
        turn: Number(a.turn),
        playerId: a.playerId,
        action: JSON.parse(a.action),
        timestamp: Number(a.timestamp),
      })),
    };
  }

  async list(): Promise<SessionListItem[]> {
    const rows = await this.prisma.session.findMany({
      orderBy: { updatedAt: 'desc' },
      select: {
        sessionId: true,
        createdAt: true,
        phase: true,
        players: true,
      },
    });

    return rows.map(row => ({
      sessionId: row.sessionId,
      createdAt: Number(row.createdAt),
      phase: row.phase as SessionData['phase'],
      playerNames: (JSON.parse(row.players) as Array<{ name: string }>).map(p => p.name),
    }));
  }

  async delete(sessionId: string): Promise<void> {
    await this.prisma.actionEntry.deleteMany({ where: { sessionId } });
    await this.prisma.session.delete({ where: { sessionId } });
  }

  async close(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
