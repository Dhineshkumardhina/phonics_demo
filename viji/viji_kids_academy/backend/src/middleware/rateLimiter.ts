import rateLimit from 'express-rate-limit';

/**
 * Production-Grade Tiered Rate Limiting Configuration
 * Aligned with OWASP ASVS V13 (API & Web Service Architecture) & OWASP Top 10 A04 (Insecure Design)
 */

const isTestMode = process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development' || process.env.SECURITY_TEST_MODE === 'true';

const getClientIp = (req: any): string => {
  return (
    (req.headers['cf-connecting-ip'] as string) ||
    (req.headers['x-real-ip'] as string) ||
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.ip ||
    req.socket?.remoteAddress ||
    '127.0.0.1'
  );
};
const isEdgeWorker = Boolean(
  process.env.CF_WORKER ||
  process.env.CF_PAGES ||
  process.env.VERCEL ||
  typeof (globalThis as any).WebSocketPair !== 'undefined'
);

const createLimiter = (options: any) => {
  if (isEdgeWorker) {
    return (_req: any, _res: any, next: any) => next();
  }
  return rateLimit(options);
};

/**
 * 1. Global API Rate Limiter
 * Applies to all `/api/*` endpoints to prevent volumetric Denial of Service (DoS)
 */
export const globalApiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isTestMode ? 50000 : Number(process.env.RATE_LIMIT_GLOBAL_MAX || 600), // Elevated during authorized DAST/ZAP testing
  standardHeaders: true, // Return standard `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  keyGenerator: getClientIp,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests from this IP. Please slow down and try again later.',
  },
  skip: (req: any) => {
    // Optionally skip internal health check endpoint or authorized DAST scanner token
    if (req.path === '/health' || req.path === '/api/health' || req.originalUrl?.includes('/health')) return true;
    if (process.env.SECURITY_TEST_TOKEN && req.headers['x-security-test-token'] === process.env.SECURITY_TEST_TOKEN) {
      return true;
    }
    return false;
  },
});

/**
 * 2. Strict Authentication Limiter
 * Applies to `/api/auth/login` and `/api/auth/register` to block credential stuffing and brute force
 */
export const strictAuthLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isTestMode ? 50000 : Number(process.env.RATE_LIMIT_AUTH_MAX || 15), // 15 attempts in prod, elevated in DAST mode
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
    message: 'Too many login attempts. Your IP has been temporarily throttled. Please try again after 15 minutes.',
  },
  skip: (req: any) => {
    if (process.env.SECURITY_TEST_TOKEN && req.headers['x-security-test-token'] === process.env.SECURITY_TEST_TOKEN) {
      return true;
    }
    return false;
  },
});

/**
 * 3. Password Reset Request Limiter
 * Prevents enumeration, email flooding, and token harvesting
 */
export const passwordResetLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isTestMode ? 50000 : Number(process.env.RATE_LIMIT_RESET_MAX || 5), // 5 reset attempts in prod
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    code: 'PASSWORD_RESET_LIMIT_EXCEEDED',
    message: 'Too many password reset requests. Please wait 15 minutes before requesting another reset.',
  },
  skip: (req: any) => {
    if (process.env.SECURITY_TEST_TOKEN && req.headers['x-security-test-token'] === process.env.SECURITY_TEST_TOKEN) {
      return true;
    }
    return false;
  },
});

/**
 * 4. File Upload Limiter
 * Protects against disk exhaustion DoS
 */
export const fileUploadLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 uploads per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
    message: 'File upload rate limit reached. Please wait a few minutes before uploading more learning materials.',
  },
});

/**
 * 5. Payment Webhook Limiter
 * Ensures payment gateway webhook endpoints cannot be spammed
 */
export const paymentWebhookLimiter = createLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // 120 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  validate: { keyGeneratorIpFallback: false },
  message: {
    success: false,
    code: 'WEBHOOK_RATE_LIMIT_EXCEEDED',
    message: 'Too many webhook delivery requests.',
  },
});
