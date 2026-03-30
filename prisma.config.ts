import path from 'node:path';
import os from 'node:os';
import { defineConfig } from 'prisma/config';

const dbDir = path.join(os.homedir(), '.labyrinth-engine');
const dbUrl = `file:${path.join(dbDir, 'sessions.db')}`;

export default defineConfig({
  schema: 'src/adapters/prisma/schema.prisma',
  migrate: {
    directory: 'src/adapters/prisma/migrations',
  },
  datasource: {
    url: dbUrl,
  },
});
