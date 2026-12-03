import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  __konohaPrisma?: PrismaClient;
};

/**
 * Instância singleton do PrismaClient para ambientes serverless (Vercel) e hot-reload,
 * evitando esgotamento de conexões no PostgreSQL (Neon / Supabase / pooler).
 */
export const prisma: PrismaClient =
  globalForPrisma.__konohaPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (!globalForPrisma.__konohaPrisma) {
  globalForPrisma.__konohaPrisma = prisma;
}
