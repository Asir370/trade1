import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { initPostgresStore, persistStoreToPostgres } from './config/pgStore';
import { initOperationsCache } from './modules/operations/operations.cache';
import { store } from './mock-data/store';
import { syncIdCounter } from './utils/id';

async function bootstrap() {
  try {
    await initPostgresStore();
    await initOperationsCache();
    syncIdCounter(store);
  } catch (error) {
    console.error(
      'Failed to connect to local PostgreSQL via Prisma:',
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`E26 Trade Backend running on http://localhost:${env.port}`);
    console.log('Connected to local PostgreSQL via Prisma ORM (localhost:5432/e26trade)');
  });

  const shutdown = async () => {
    await persistStoreToPostgres();
    await prisma.$disconnect();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrap();
