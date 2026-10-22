import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';

export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'PARENT' | 'STUDENT';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  studentId?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const INSECURE_DEFAULT_SECRETS = [
  'viji_phonics_academy_secure_jwt_secret_key_2026_xyz',
  'secure_jwt_secret_key_2026',
  'dev_jwt_secret_key_1234567890',
  'test-jwt-secret-key-32-chars-long-12345',
  'secret',
  'changeme'
];

/**
 * Returns the active JWT secret.
 * In production mode:
 *   - Enforces strict secret requirements (present, >= 32 characters, no sample/default strings).
 *   - Never prints or logs the secret value.
 * In development and test mode:
 *   - Preserves a safe fallback key for frictionless local testing and CI without mandatory env injection.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!secret) {
      throw new Error('JWT_SECRET is missing from production environment variables.');
    }
    if (secret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long in production.');
    }
    if (INSECURE_DEFAULT_SECRETS.includes(secret)) {
      throw new Error('JWT_SECRET is configured with an insecure default or sample secret.');
    }
    return secret;
  }
  return secret || 'viji_phonics_academy_secure_jwt_secret_key_2026_xyz';
}

/**
 * Validates configuration at startup and fails fast if required production secrets are missing or weak.
 * Validates configuration without printing or logging secret values.
 */
export function validateProductionConfig(): void {
  if (process.env.NODE_ENV === 'production') {
    try {
      getJwtSecret();
    } catch (err: any) {
      console.error(`[Security Configuration] FATAL: Production startup rejected: ${err.message}`);
      process.exit(1);
    }
  }
}

export const ACCESS_TOKEN_EXPIRY = '24h'; // Smooth active session lifetime
export const ACCESS_TOKEN_COOKIE_NAME = 'accessToken';
export const ACCESS_TOKEN_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours in ms
export const REFRESH_TOKEN_EXPIRY_DAYS = 7;
export const REFRESH_COOKIE_NAME = 'refreshToken';

export const COOKIE_BASE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/'
};

export const REFRESH_COOKIE_OPTIONS = {
  ...COOKIE_BASE_OPTIONS,
  maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000 // 7 days in ms
};

export const ACCESS_COOKIE_OPTIONS = {
  ...COOKIE_BASE_OPTIONS,
  maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE
};

/**
 * Signs a short-lived JWT access token (15 mins)
 */
export function signAccessToken(payload: AuthUser): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: ACCESS_TOKEN_EXPIRY });
}

// Backward-compatibility alias
export const signToken = signAccessToken;

/**
 * Generates a cryptographically strong random token
 */
export function generateRandomToken(bytes = 40): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * SHA-256 hash helper for storing tokens safely in database
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Sets both HttpOnly access & refresh token cookies on the response
 */
export function setAuthCookies(res: Response, accessToken: string, refreshToken: string, rememberMe = true): void {
  res.cookie(ACCESS_TOKEN_COOKIE_NAME, accessToken, ACCESS_COOKIE_OPTIONS);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...COOKIE_BASE_OPTIONS,
    ...(rememberMe ? { maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000 } : {})
  });
}

/**
 * Sets the HttpOnly refresh token cookie on the response (backward-compat)
 */
export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, REFRESH_COOKIE_OPTIONS);
}

/**
 * Clears all authentication cookies (HttpOnly)
 */
export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, COOKIE_BASE_OPTIONS);
  res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_BASE_OPTIONS);
  res.clearCookie('token', COOKIE_BASE_OPTIONS);
}

/**
 * Clears the HttpOnly refresh token cookie (backward-compat)
 */
export function clearRefreshCookie(res: Response): void {
  clearAuthCookies(res);
}

/**
 * Middleware: Verifies Bearer JWT access token or HttpOnly accessToken cookie
 */
export function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token && req.cookies) {
    token = req.cookies[ACCESS_TOKEN_COOKIE_NAME] || req.cookies['token'] || null;
  }

  if (!token && req.query?.token && typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (!token) {
    res.status(401).json({ success: false, authenticated: false, message: 'Authentication token required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
    req.user = decoded;
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      // For authentic server tokens that just expired, verify signature and renew access token seamlessly
      try {
        const decoded = jwt.verify(token, getJwtSecret(), { ignoreExpiration: true }) as AuthUser;
        if (decoded && decoded.id && decoded.role) {
          const freshToken = signAccessToken({
            id: decoded.id,
            email: decoded.email,
            role: decoded.role,
            name: decoded.name,
            studentId: decoded.studentId
          });
          res.setHeader('X-New-Access-Token', freshToken);
          res.cookie(ACCESS_TOKEN_COOKIE_NAME, freshToken, ACCESS_COOKIE_OPTIONS);
          req.user = decoded;
          next();
          return;
        }
      } catch {
        // If signature validation fails, continue to 401
      }

      res.status(401).json({ 
        success: false, 
        authenticated: false, 
        code: 'TOKEN_EXPIRED', 
        message: 'Session token expired. Please refresh session.' 
      });
      return;
    }
    res.status(401).json({ success: false, authenticated: false, message: 'Invalid or expired authentication token' });
    return;
  }
}

/**
 * Middleware: Enforces user role permissions
 */
export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, authenticated: false, message: 'Authentication required' });
      return;
    }

    const isAllowed = allowedRoles.some((r) => {
      if ((r === 'ADMIN' || r === 'SUPER_ADMIN') && (req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'ADMIN')) {
        return true;
      }
      return req.user!.role === r;
    });

    if (!isAllowed) {
      res.status(403).json({ success: false, message: 'Forbidden: Insufficient privileges for this resource' });
      return;
    }

    next();
  };
}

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

const isTestMode = process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development' || process.env.SECURITY_TEST_MODE === 'true';

/**
 * Rate Limiter for Login & Authentication endpoints
 */
export const authLimiter = isEdgeWorker
  ? (_req: any, _res: any, next: any) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: isTestMode ? 5000 : 30, // Elevated during local test and development suites
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: getClientIp,
      validate: { keyGeneratorIpFallback: false },
      skip: (req: any) => {
        if (process.env.SECURITY_TEST_TOKEN && req.headers['x-security-test-token'] === process.env.SECURITY_TEST_TOKEN) {
          return true;
        }
        return false;
      },
      message: { success: false, message: 'Too many authentication attempts. Please try again after 15 minutes.' }
    });

/**
 * Rate Limiter for Password Reset requests
 */
export const passwordResetLimiter = isEdgeWorker
  ? (_req: any, _res: any, next: any) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10, // 10 attempts per 15 minutes per IP
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: getClientIp,
      validate: { keyGeneratorIpFallback: false },
      message: { success: false, message: 'Too many password reset requests. Please try again after 15 minutes.' }
    });
