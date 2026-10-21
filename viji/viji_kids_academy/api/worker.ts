/**
 * Cloudflare Worker Unified Entry Point — VIJI PHONICS ACADEMY
 *
 * Runs Express directly inside Cloudflare Workers using httpServerHandler
 * Bridges Express with Cloudflare Edge and env.ASSETS
 */
import http from 'node:http';
import { handleAsNodeRequest } from 'cloudflare:node';
import app from '../backend/src/app';
import { getJwtSecret } from '../backend/src/middleware/auth';

// Create Node HTTP server wrapping Express application
const server = http.createServer(app);
server.listen(8080);

export default {
  async fetch(request: Request, env: any, _ctx: any): Promise<Response> {
    // Populate process.env with Cloudflare Worker bindings & secrets, and expose env globally
    if (env) {
      (globalThis as any).__CF_ENV__ = env;
      for (const [key, value] of Object.entries(env)) {
        if (typeof value === 'string') {
          process.env[key] = value;
        }
      }
    }

    const url = new URL(request.url);

    // If API route or health endpoint, route to Express via internal port 8080
    if (url.pathname.startsWith('/api') || url.pathname.startsWith('/health')) {
      // 1. Production Configuration Guard: Fail safely if required secrets are missing or weak
      if (process.env.NODE_ENV === 'production' && url.pathname.startsWith('/api')) {
        try {
          getJwtSecret();
        } catch {
          return new Response(
            JSON.stringify({
              success: false,
              code: 'CONFIGURATION_ERROR',
              message: 'Server security configuration error. Please contact the administrator.',
            }),
            {
              status: 500,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }
      }

      // 2. Cloudflare Edge Rate Limiting (enforced if Workers Rate Limiting binding is provisioned)
      const pathname = url.pathname;
      const isSensitiveEndpoint =
        pathname === '/api/auth/login' ||
        pathname === '/api/auth/forgot-password' ||
        pathname === '/api/auth/reset-password' ||
        pathname.startsWith('/api/payments/payu/create-order') ||
        pathname.startsWith('/api/payments/manual-submission') ||
        pathname.includes('/purchase');

      if (isSensitiveEndpoint && env?.RATE_LIMITER) {
        try {
          const clientIp =
            request.headers.get('cf-connecting-ip') ||
            request.headers.get('x-real-ip') ||
            'unknown';
          const { success } = await env.RATE_LIMITER.limit({
            key: `${clientIp}:${pathname}`,
          });
          if (!success) {
            return new Response(
              JSON.stringify({
                success: false,
                code: 'EDGE_RATE_LIMIT_EXCEEDED',
                message:
                  'Too many requests to this endpoint. Please wait a few minutes before trying again.',
              }),
              {
                status: 429,
                headers: {
                  'Content-Type': 'application/json',
                  'Retry-After': '60',
                },
              }
            );
          }
        } catch (edgeRateErr) {
          console.warn('[Edge RateLimiter] Warning: Rate limit evaluation error:', edgeRateErr);
        }
      }

      return handleAsNodeRequest(8080, request);
    }

    // Otherwise serve static frontend assets with SPA fallback
    return env.ASSETS.fetch(request);
  },
};
