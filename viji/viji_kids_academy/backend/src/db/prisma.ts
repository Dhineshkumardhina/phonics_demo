import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';
import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import ws from 'ws';

if (process.env.DEMO_MODE === 'true') {
  const demoDatabaseUrl = process.env.DEMO_DATABASE_URL?.trim();
  let databaseName = '';
  let databaseHost = '';

  try {
    const parsedDatabaseUrl = new URL(demoDatabaseUrl || '');
    databaseName = parsedDatabaseUrl.pathname.replace(/^\/+/, '').split('/')[0];
    databaseHost = parsedDatabaseUrl.hostname.toLowerCase();
  } catch {
    throw new Error('DEMO_DATABASE_URL must be a valid PostgreSQL URL when DEMO_MODE is enabled.');
  }

  if (!['localhost', '127.0.0.1', '[::1]'].includes(databaseHost)) {
    throw new Error('DEMO_DATABASE_URL must target a local database host.');
  }

  if (!databaseName.toLowerCase().includes('demo')) {
    throw new Error('DEMO_DATABASE_URL must target a database whose name contains "demo".');
  }

  process.env.DATABASE_URL = demoDatabaseUrl;
}

// Always set ws for Neon — Node.js 21+ has a global WebSocket but Neon needs
// the node:ws implementation specifically for reliable serverless WS connections.
neonConfig.webSocketConstructor = ws;

// In Vercel serverless, enable connection caching across requests in the same
// Lambda invocation and use secure WebSocket (wss://).
if (process.env.VERCEL) {
  neonConfig.fetchConnectionCache = true;
  neonConfig.useSecureWebSocket = true;
}

export const prismaStorage = new AsyncLocalStorage<PrismaClient>();

export const isPlaceholderUrl = (url?: string): boolean => {
  if (!url || typeof url !== 'string' || url.trim() === '') return true;
  return (
    url.includes('username:password') ||
    url.includes('ep-sample-pooler') ||
    url.includes('example.com') ||
    url.includes('your-neon-database-url')
  );
};

let _isDbConnected: boolean | null = null;

export const isDbConnected = (): boolean => {
  if (isPlaceholderUrl(process.env.DATABASE_URL)) return false;
  if (_isDbConnected !== null) return _isDbConnected;
  return true;
};
export const setDbConnected = (val: boolean): void => {
  _isDbConnected = val;
};

export const createPrismaClient = (): PrismaClient => {
  const connectionString = process.env.DATABASE_URL;

  // In serverless / edge runtime (Vercel, AWS Lambda, Cloudflare) or whenever Neon is configured, use Neon WebSocket adapter
  if (
    process.env.VERCEL ||
    process.env.CF_WORKER ||
    process.env.CF_PAGES ||
    (connectionString && connectionString.includes('neon.tech'))
  ) {
    try {
      const adapter = new PrismaNeon({ connectionString });
      return new PrismaClient({
        adapter,
        log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
      });
    } catch (adapterErr) {
      console.warn('Notice: PrismaNeon adapter fallback:', adapterErr);
    }
  }

  // In Node.js (local development & servers), use Prisma's native engine with connection pooling & pipelining
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
};

// Global fallback for standalone scripts/seeds/tests outside of HTTP requests
let globalFallback: PrismaClient | null = null;
const getFallbackClient = (): PrismaClient => {
  if (!globalFallback) {
    globalFallback = createPrismaClient();
  }
  return globalFallback;
};

// Fast offline model proxy that rejects immediately without network latency
const offlineModelProxy = new Proxy({}, {
  get(_target, _prop) {
    return () => Promise.reject(new Error('Database offline — fast fallback active'));
  }
});

// Proxy that forwards every access to the current request's PrismaClient (or global fallback)
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    // Methods that must remain callable regardless of DB connection state
    if (prop === '$connect') {
      const client = prismaStorage.getStore() || getFallbackClient();
      return client.$connect.bind(client);
    }
    if (prop === '$disconnect') {
      return async () => {};
    }
    if (prop === 'then' || prop === Symbol.toStringTag) {
      return undefined;
    }

    // If database is offline, reject immediately so catch-block fallbacks execute with 0ms latency
    if (!isDbConnected()) {
      if (typeof prop === 'string' && prop.startsWith('$')) {
        return () => Promise.reject(new Error('Database offline — fast fallback active'));
      }
      return offlineModelProxy;
    }

    const client = prismaStorage.getStore() || getFallbackClient();
    const value = (client as any)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  },
});

export default prisma;
