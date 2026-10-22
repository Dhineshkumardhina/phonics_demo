/**
 * Vercel Serverless Function Entry Point
 *
 * Wraps the full Express application (with Prisma, JWT auth, all routes,
 * and security middleware) as a Vercel-compatible serverless handler.
 *
 * All /api/* requests are routed here via vercel.json rewrites.
 */

import type { IncomingMessage, ServerResponse } from 'http';
import app from '../backend/src/app';
import { getJwtSecret } from '../backend/src/middleware/auth';
import { isPlaceholderUrl, setDbConnected } from '../backend/src/db';

// On Vercel, per-request PrismaClient is created by the middleware in app.ts.
// We mark the DB as connected here (unless DATABASE_URL is missing/placeholder)
// so isDbConnected() returns true and auth routes use the real DB.
if (process.env.VERCEL && !isPlaceholderUrl(process.env.DATABASE_URL)) {
  setDbConnected(true);
}

export default function handler(req: IncomingMessage & { url?: string }, res: ServerResponse) {
  // Production Configuration Guard: Return clear 500 JSON if required secrets are missing
  if (process.env.NODE_ENV === 'production' && req.url?.startsWith('/api')) {
    try {
      getJwtSecret();
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: false,
          code: 'CONFIGURATION_ERROR',
          message: 'Production configuration validation failed. Required security secrets (JWT_SECRET) are missing or invalid in Vercel environment variables.',
        })
      );
      return;
    }
  }

  // If Vercel rewrites stripped the /api prefix, restore it so Express /api routes match
  if (req.url && !req.url.startsWith('/api') && !req.url.startsWith('/health')) {
    req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  }

  return (app as any)(req, res);
}


