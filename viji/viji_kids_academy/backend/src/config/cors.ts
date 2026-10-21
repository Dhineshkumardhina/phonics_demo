import { CorsOptions } from 'cors';

/**
 * Strict CORS Configuration
 * Defends against OWASP Top 10 A01: Broken Access Control & Cross-Origin Data Leaks
 * Replaces insecure wildcard/origin:true reflection with strict whitelist validation
 */

const defaultAllowedOrigins = [
  'http://localhost:3030',
  'http://127.0.0.1:3030',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];

export function getCorsOptions(): CorsOptions {
  // Read extra origins from environment variable (comma-separated)
  const envOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : [];

  if (process.env.FRONTEND_URL) {
    envOrigins.push(process.env.FRONTEND_URL.trim());
  }

  const allowedOrigins = Array.from(new Set([...defaultAllowedOrigins, ...envOrigins]));

  return {
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile native apps, curl, server-to-server, or same-origin)
      if (!origin) {
        return callback(null, true);
      }

      // Check if origin matches whitelist
      const isAllowed = allowedOrigins.includes(origin);

      if (isAllowed) {
        return callback(null, true);
      }

      // Automatically allow Vercel deployment URLs and preview URLs if running on Vercel
      if (process.env.VERCEL && (origin.endsWith('.vercel.app') || (process.env.VERCEL_URL && origin === `https://${process.env.VERCEL_URL}`))) {
        return callback(null, true);
      }

      // In production or development with non-whitelisted origin, reject
      console.warn(`[CORS Blocked] Unauthorized origin attempted connection: ${origin}`);
      return callback(null, false);
    },
    credentials: true, // Allow cookies and authorization headers only for whitelisted origins
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Origin',
      'X-Requested-With',
      'Content-Type',
      'Accept',
      'Authorization',
      'X-Razorpay-Signature',
      'X-Webhook-Secret',
      'Idempotency-Key'
    ],
    exposedHeaders: [
      'RateLimit-Limit',
      'RateLimit-Remaining',
      'RateLimit-Reset',
      'Retry-After'
    ],
    maxAge: 86400 // Cache preflight requests for 24 hours
  };
}
