import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';

/**
 * Production-Grade Security Headers Middleware
 * Aligned with OWASP ASVS v4.0 (V14: Configuration) and OWASP Top 10:2021 A05 (Security Misconfiguration)
 */
export const configureSecurityHeaders = () => {
  const isProd = process.env.NODE_ENV === 'production';

  return helmet({
    // Content Security Policy
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'", 
          "'unsafe-inline'", // Needed for Vite/HMR in dev and inline scripts
          'https://accounts.google.com',
          'https://apis.google.com'
        ],
        styleSrc: [
          "'self'", 
          "'unsafe-inline'", // Needed for Tailwind CSS & styled components
          'https://fonts.googleapis.com'
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        mediaSrc: ["'self'", 'blob:', 'https:'],
        connectSrc: [
          "'self'",
          'http://localhost:5000',
          'http://localhost:5173',
          'http://127.0.0.1:5000',
          'http://127.0.0.1:5173',
          'https://accounts.google.com',
          'https://*.neon.tech',
          // Dynamically include production origins from environment
          ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.trim()] : []),
          ...(process.env.ALLOWED_ORIGINS
            ? process.env.ALLOWED_ORIGINS.split(',').map((o: string) => o.trim()).filter(Boolean)
            : []),
          ...(process.env.VERCEL ? ['https://*.vercel.app'] : []),
        ],
        frameSrc: ["'self'", 'https://meet.google.com', 'https://*.zoom.us', 'https://accounts.google.com'],
        frameAncestors: [
          "'self'",
          'http://localhost:*',
          'http://127.0.0.1:*',
          ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.trim()] : []),
          ...(process.env.VERCEL ? ['https://*.vercel.app'] : []),
        ],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: [
          "'self'",
          'https://secure.payu.in',
          'https://sandboxsecure.payu.in',
          'https://test.payu.in',
        ],
        upgradeInsecureRequests: isProd ? [] : null
      }
    },

    // Anti-Clickjacking: Allow sameorigin embedding for in-app document viewer
    frameguard: {
      action: 'sameorigin'
    },

    // Prevent MIME-sniffing: X-Content-Type-Options: nosniff
    noSniff: true,

    // Legacy XSS Filter protection
    xssFilter: true,

    // Referrer-Policy: strict-origin-when-cross-origin
    referrerPolicy: {
      policy: 'strict-origin-when-cross-origin'
    },

    // HTTP Strict Transport Security (HSTS) - 1 year with preload
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    },

    // Cross-Origin Resource Policy
    crossOriginResourcePolicy: {
      policy: 'cross-origin'
    },

    // Cross-Origin Opener Policy
    crossOriginOpenerPolicy: {
      policy: 'same-origin-allow-popups'
    },

    // Cross-Origin Embedder Policy
    crossOriginEmbedderPolicy: false,

    // DNS Prefetch Control (allow browser to resolve external CDN domains in advance)
    dnsPrefetchControl: {
      allow: true
    },

    // Hide X-Powered-By
    hidePoweredBy: true
  });
};

/**
 * Custom permissions and anti-fingerprinting header middleware
 */
export const permissionsPolicyMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Restrict sensitive browser features (Microphone, Camera, Geolocation, Payment)
  res.setHeader(
    'Permissions-Policy',
    'camera=(self "https://meet.google.com" "https://*.zoom.us"), microphone=(self "https://meet.google.com" "https://*.zoom.us"), geolocation=(), payment=(), usb=(), vr=()'
  );

  // Prevent caching of private or sensitive API responses
  const isPrivateOrSensitiveApi = 
    req.path.startsWith('/api/auth') || 
    req.path.startsWith('/api/admin') || 
    req.path.startsWith('/api/parent') ||
    req.path.startsWith('/api/student') ||
    req.path.startsWith('/api/teacher') ||
    req.path.startsWith('/api/payment') ||
    req.path.startsWith('/api/user') ||
    req.path.startsWith('/api/attendance') ||
    req.path.startsWith('/api/assignments') ||
    req.path.startsWith('/api/notifications') ||
    req.path.startsWith('/api/live-classes') ||
    req.path.startsWith('/api/classes');

  if (isPrivateOrSensitiveApi) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }

  next();
};
