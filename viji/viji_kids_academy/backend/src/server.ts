/**
 * VIJI PHONICS ACADEMY — Local Development Server
 *
 * Imports the shared Express app from app.ts and adds:
 *   - Database initialization (explicit Prisma connection)
 *   - HTTP server listening
 *   - Graceful shutdown handlers
 *
 * NOT used in production (Vercel uses api/index.ts → app.ts directly)
 */

import dotenv from 'dotenv';
import { initDb, prisma, isDbConnected } from './db';
import app from './app';
import { validateProductionConfig } from './middleware/auth';

dotenv.config();

// Fail safely at startup if required production secrets are missing or weak
validateProductionConfig();

const port = process.env.PORT || 5000;

// Initialize database and start listening
let server: any;

initDb()
  .then(() => {
    server = app.listen(port, () => {
      if (isDbConnected()) {
        console.log(`Server is running on port ${port} with Neon PostgreSQL (Hardened Production Mode)`);
      } else {
        console.log(`Server is running on port ${port} with Fast Offline Fallback Store (Local Dev Mode)`);
      }
    });
  })
  .catch((err) => {
    console.error('Database connection failed, starting server in fallback mode:', err.message);
    server = app.listen(port, () => {
      console.log(`Server is running on port ${port} (fallback mode)`);
    });
  });

// Graceful Shutdown Handlers for Container & Cloud Environments
const handleShutdown = async (signal: string) => {
  console.log(`[Process] Received ${signal}. Starting graceful shutdown...`);
  if (server) {
    server.close(async () => {
      try {
        await prisma.$disconnect();
        console.log('[Process] Database connections closed. Process terminating cleanly.');
        process.exit(0);
      } catch (err) {
        console.error('[Process] Error during clean disconnect:', err);
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

export default app;
