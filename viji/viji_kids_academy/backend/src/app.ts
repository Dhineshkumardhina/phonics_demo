/**
 * VIJI PHONICS ACADEMY — Express Application (Serverless-Compatible)
 *
 * This module creates and configures the Express app with all middleware,
 * routes, and error handlers. It does NOT call app.listen() — that's handled
 * by server.ts (local dev) or the Vercel serverless wrapper (production).
 *
 * Shared by:
 *   - backend/src/server.ts   (local development)
 *   - api/index.ts            (Vercel serverless function)
 */

import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { prisma, createPrismaClient, prismaStorage, isDbConnected } from './db';
import { getCorsOptions } from './config/cors';
import { configureSecurityHeaders, permissionsPolicyMiddleware } from './middleware/securityHeaders';
import { globalApiLimiter } from './middleware/rateLimiter';
import { requestSanitizer } from './middleware/sanitizer';
import { authRouter } from './routes/auth.routes';
import { phonicsRouter } from './routes/phonics.routes';
import { managementRouter } from './routes/management.routes';
import { rbacRouter } from './routes/rbac.routes';
import { courseRouter } from './routes/course.routes';
import { fileRouter } from './routes/file.routes';
import { liveClassRouter } from './routes/liveClass.routes';
import { parentRouter } from './routes/parent.routes';
import { attendanceRouter } from './routes/attendance.routes';
import { assignmentRouter } from './routes/assignment.routes';
import { notificationRouter } from './routes/notification.routes';
import { analyticsRouter } from './routes/analytics.routes';
import { auditRouter } from './routes/audit.routes';
import { paymentWebhookRouter } from './routes/paymentWebhook.routes';
import { paymentRouter } from './routes/payment.routes';

// Load .env for local development (no-op on Vercel where env vars are injected)
dotenv.config();

const app = express();

// Trust reverse proxy (Cloudflare edge / Vercel proxy)
app.set('trust proxy', 1);

// In edge serverless environments (Cloudflare Worker isolates), request-isolate Prisma
if (process.env.CF_WORKER || process.env.VERCEL) {
  app.use((_req, res, next) => {
    const client = createPrismaClient();
    prismaStorage.run(client, () => {
      res.on('finish', () => {
        client.$disconnect().catch(() => {});
      });
      next();
    });
  });
}

// Security: Disable X-Powered-By header to avoid framework fingerprinting
app.disable('x-powered-by');

// Security: Enforce production-grade security headers & anti-clickjacking
app.use(configureSecurityHeaders());
app.use(permissionsPolicyMiddleware);

// Security: Strict CORS with origin whitelisting & credential isolation
app.use(cors(getCorsOptions()));

// Security: Volumetric DoS protection across API routes
app.use('/api', globalApiLimiter);

// Request Logging (Edge-Safe, Zero-Eval)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Cookie parsing
app.use(cookieParser());

// Security: Enforce explicit payload size limits and capture raw buffer for webhook HMAC verification
app.use(
  express.json({
    limit: '2mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Security: Gracefully catch malformed JSON payloads
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction): void => {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      success: false,
      code: 'MALFORMED_JSON_PAYLOAD',
      message: 'The request payload contains malformed JSON syntax.',
    });
    return;
  }
  next(err);
});

// Security: Input sanitization and XSS prevention
app.use(requestSanitizer);

// Root Welcome & Status Handler (Browser & API Friendly)
app.get(['/', '/api'], (req, res) => {
  if (process.env.DEMO_MODE === 'true') {
    return res.status(200).json({ name: 'Demo Platform API', status: 'online' });
  }

  const isHtml = req.accepts(['text/html', 'application/json']) === 'text/html';
  const dbConnected = isDbConnected();

  if (isHtml) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Viji Phonics Academy — API Server</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background: #0b0f19;
      color: #e2e8f0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 16px;
      padding: 32px;
      max-width: 580px;
      width: 100%;
      box-shadow: 0 20px 40px rgba(0,0,0,0.5);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.4);
      color: #34d399;
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.03em;
    }
    .dot {
      width: 8px;
      height: 8px;
      background: #34d399;
      border-radius: 50%;
      box-shadow: 0 0 8px #34d399;
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(0.85); }
    }
    h1 {
      font-size: 22px;
      font-weight: 700;
      color: #f8fafc;
      margin: 18px 0 8px 0;
    }
    p {
      color: #94a3b8;
      font-size: 14px;
      line-height: 1.6;
      margin-bottom: 24px;
    }
    .links-title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-bottom: 12px;
    }
    .links-grid {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .link-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      background: #1f2937;
      border: 1px solid #374151;
      border-radius: 8px;
      text-decoration: none;
      color: #f1f5f9;
      font-size: 14px;
      transition: all 0.2s ease;
    }
    .link-item:hover {
      background: #2563eb;
      border-color: #3b82f6;
      color: #ffffff;
      transform: translateY(-1px);
    }
    .link-tag {
      font-size: 12px;
      color: #94a3b8;
      background: #111827;
      padding: 2px 8px;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <span class="badge"><span class="dot"></span> Backend API Online</span>
      <span style="font-size: 12px; color: #64748b;">v1.0.0</span>
    </div>
    <h1>VIJI PHONICS ACADEMY — Backend Server</h1>
    <p>The Express API backend is actively running and connected to Neon PostgreSQL (${dbConnected ? 'Database Connected' : 'Offline Fallback'}).</p>

    <div class="links-title">Quick Links</div>
    <div class="links-grid">
      <a class="link-item" href="http://localhost:3030">
        <span>🎨 Open Frontend Application</span>
        <span class="link-tag">port 3030</span>
      </a>
      <a class="link-item" href="/api/health">
        <span>🩺 Health Check Status</span>
        <span class="link-tag">GET /api/health</span>
      </a>
      <a class="link-item" href="/health/db">
        <span>🗄️ Database Connection Status</span>
        <span class="link-tag">GET /health/db</span>
      </a>
      <a class="link-item" href="/api/courses">
        <span>📚 Courses API Endpoint</span>
        <span class="link-tag">GET /api/courses</span>
      </a>
    </div>
  </div>
</body>
</html>`);
  }

  return res.status(200).json({
    name: 'VIJI PHONICS ACADEMY API',
    status: 'online',
    database: dbConnected ? 'connected' : 'offline-fallback',
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      db: '/health/db',
      courses: '/api/courses',
      frontend: 'http://localhost:3030'
    }
  });
});

// Production Health Endpoints (safe responses, no secrets exposed)
app.get('/health', (_req, res) => {
  if (process.env.DEMO_MODE === 'true') {
    return res.status(200).json({ status: 'ok' });
  }

  res.status(200).json({
    status: 'ok',
    mode: isDbConnected() ? 'connected' : 'offline-fallback',
  });
});

app.get('/health/db', async (_req, res) => {
  if (process.env.DEMO_MODE === 'true') {
    if (!isDbConnected()) {
      return res.status(503).json({ status: 'unavailable' });
    }

    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.status(200).json({ status: 'ok' });
    } catch {
      return res.status(503).json({ status: 'unavailable' });
    }
  }

  if (isDbConnected()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', database: 'connected' });
      return;
    } catch {
      res.status(503).json({ status: 'unhealthy', database: 'disconnected' });
      return;
    }
  }
  res.status(200).json({
    status: 'ok',
    database: 'offline-fallback',
    message: 'Running in local dev fallback mode with in-memory store',
  });
});

// Legacy /api/health check
app.get('/api/health', async (_req, res) => {
  if (process.env.DEMO_MODE === 'true') {
    if (!isDbConnected()) {
      return res.status(503).json({ status: 'unavailable' });
    }

    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.status(200).json({ status: 'healthy' });
    } catch {
      return res.status(503).json({ status: 'unavailable' });
    }
  }

  if (isDbConnected()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      res.status(503).json({ status: 'unavailable' });
      return;
    }
  }

  res.status(200).json({ status: 'healthy' });
});

// Mount Application Routes
app.use('/api/auth', authRouter);
app.use('/api/phonics', phonicsRouter);
app.use('/api/phonics-masterclass', phonicsRouter);
app.use('/api/files', fileRouter);
app.use('/api/live-classes', liveClassRouter);
app.use('/api/classes', liveClassRouter);
app.use('/api/parent', parentRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/assignments', assignmentRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/admin/analytics', analyticsRouter);
app.use('/api/management/analytics', analyticsRouter);
app.use('/api/admin/audit-logs', auditRouter);
app.use('/api/audit-logs', auditRouter);
app.use('/api/payments/webhook', paymentWebhookRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/admin/payments', paymentRouter);
app.use('/api', courseRouter);
app.use('/api/rbac', rbacRouter);
app.use('/api', rbacRouter);
app.use('/api', managementRouter);

// 404 Handler for undefined API routes
app.use('/api', (req: express.Request, res: express.Response) => {
  res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.path}`,
  });
});

// Global Error Handler (Production Safe - Never leaks credentials, DB topology, or raw stack traces)
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Internal Server Error]', err);

  const isDevelopment = process.env.NODE_ENV === 'development';
  const statusCode = err.status || err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    code: err.code || 'INTERNAL_SERVER_ERROR',
    message: statusCode === 500 && !isDevelopment
      ? 'An unexpected internal error occurred. Please contact system administration.'
      : err.message || 'An unexpected error occurred.',
  });
});

export default app;
