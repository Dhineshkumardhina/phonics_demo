import pg from 'pg';
import dotenv from 'dotenv';
import {
  prisma,
  createPrismaClient,
  prismaStorage,
  isDbConnected,
  setDbConnected,
  isPlaceholderUrl,
} from './prisma';

export { createPrismaClient, prismaStorage, isDbConnected, setDbConnected, isPlaceholderUrl };

dotenv.config();

const { Pool } = pg;

let _pool: pg.Pool | null = null;

export const getPool = (): pg.Pool => {
  if (!_pool) {
    const useSsl =
      Boolean(process.env.DATABASE_URL?.includes('sslmode=require')) ||
      (process.env.NODE_ENV === 'production' &&
        !process.env.DATABASE_URL?.includes('localhost') &&
        !process.env.DATABASE_URL?.includes('127.0.0.1'));

    _pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return _pool;
};

// Lazy proxy so importing db does not create an unmanaged connection pool during build
export const pool = new Proxy({} as pg.Pool, {
  get(_target, prop) {
    const instance = getPool();
    const val = (instance as any)[prop];
    return typeof val === 'function' ? val.bind(instance) : val;
  },
});

export async function query(text: string, params?: any[]) {
  return pool.query(text, params);
}

export { prisma };

export async function initDb() {
  const dbUrl = process.env.DATABASE_URL;

  if (isPlaceholderUrl(dbUrl)) {
    console.warn('[DB] Placeholder DATABASE_URL detected. Running in instant offline fallback store mode.');
    setDbConnected(false);
    return;
  }

  try {
    console.log('Connecting to database via Prisma ORM...');
    await Promise.race([
      prisma.$connect(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Database connection timed out after 12s')), 12000)
      ),
    ]);
    setDbConnected(true);
    console.log('Prisma ORM database connection established.');
  } catch (error: any) {
    setDbConnected(false);
    console.warn('Database connection failed, starting server in fallback mode:', error.message || error);
  }
}

