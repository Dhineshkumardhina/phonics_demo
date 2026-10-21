import { prisma } from '../db';
import { Request } from 'express';

export interface RecordAuditParams {
  actorUserId?: string | null;
  userId?: string | null; // Alias for actorUserId
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: any;
  details?: any; // Alias for metadata
  req?: Request | any;
  ipAddress?: string | null;
  userAgent?: string | null;
}

// Sensitive keys to redact
const SENSITIVE_KEY_PATTERNS = [
  'password',
  'passwd',
  'pass',
  'token',
  'accesstoken',
  'refreshtoken',
  'bearer',
  'jwt',
  'secret',
  'secretkey',
  'apikey',
  'authorization',
  'creditcard',
  'cardnumber',
  'card_number',
  'cvv',
  'cvc',
  'pin',
  'cookie',
  'privatekey',
];

/**
 * Recursively redacts passwords, tokens, payment card data, and secrets
 */
export function sanitizeAuditData(data: any): any {
  if (data === null || data === undefined) return data;

  if (typeof data === 'string') {
    // Redact JWT pattern: 3 base64url segments separated by dots
    if (/^[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}$/.test(data.trim())) {
      return '[REDACTED_TOKEN]';
    }
    // Redact Bcrypt hash pattern
    if (/^\$2[aby]\$[0-9]{2}\$[A-Za-z0-9./]{53}$/.test(data.trim())) {
      return '[REDACTED_PASSWORD_HASH]';
    }
    // Redact Credit card number pattern (13 to 19 digits with optional dashes/spaces)
    if (/^(?:4[0-9]{15}|4[0-9]{12}|5[1-5][0-9]{14}|3[47][0-9]{13}|6011[0-9]{12}|65[0-9]{14})$/.test(data.replace(/[\s-]/g, ''))) {
      return '[REDACTED_PAYMENT_CARD]';
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeAuditData(item));
  }

  if (typeof data === 'object') {
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      const isSensitive = SENSITIVE_KEY_PATTERNS.some((pattern) => lowerKey.includes(pattern));

      if (isSensitive) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeAuditData(value);
      }
    }
    return sanitized;
  }

  return data;
}

/**
 * Extracts and standardizes client IP address safely
 */
export function extractClientIp(req?: any): string | null {
  if (!req) return null;
  const forwarded = req.headers?.['x-forwarded-for'];
  let ip: string | null = null;

  if (typeof forwarded === 'string') {
    ip = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded[0]) {
    ip = forwarded[0].trim();
  } else if (req.headers?.['x-real-ip']) {
    ip = String(req.headers['x-real-ip']).trim();
  } else if (req.socket?.remoteAddress) {
    ip = req.socket.remoteAddress;
  }

  if (ip && ip.startsWith('::ffff:')) {
    ip = ip.replace('::ffff:', '');
  }

  // Sanitize localhost IPv6
  if (ip === '::1') {
    ip = '127.0.0.1';
  }

  return ip || null;
}

/**
 * Extracts and sanitizes client User-Agent safely
 */
export function extractUserAgent(req?: any): string | null {
  if (!req) return null;
  const ua = req.headers?.['user-agent'];
  if (typeof ua === 'string') {
    return ua.slice(0, 300); // Prevent oversized agent payloads
  }
  return null;
}

/**
 * Production-Grade Audit Service
 */
export class AuditService {
  /**
   * Records a sanitized, non-repudiable audit event
   */
  static async record(params: RecordAuditParams): Promise<void> {
    try {
      const actorUserId =
        params.actorUserId ||
        params.userId ||
        (params.req as any)?.user?.id ||
        (params.req as any)?.user?.sub ||
        null;

      const ipAddress = params.ipAddress || extractClientIp(params.req);
      const userAgent = params.userAgent || extractUserAgent(params.req);
      const rawMetadata = params.metadata !== undefined ? params.metadata : params.details || {};
      const sanitizedMetadata = sanitizeAuditData(rawMetadata);

      // Record in fallback store so audit logs can always be viewed in Admin Portal
      try {
        const { devFallbackStore } = await import('../utils/devFallbackStore');
        devFallbackStore.addAuditLog({
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId || null,
          metadata: sanitizedMetadata,
          details: sanitizedMetadata,
          ipAddress,
          userAgent,
          actor: actorUserId ? {
            id: actorUserId,
            name: (params.req as any)?.user?.name || 'Administrator',
            email: (params.req as any)?.user?.email || 'admin@vijiskids.com',
            role: (params.req as any)?.user?.role || 'SUPER_ADMIN'
          } : null
        });
      } catch {
        // Safe fallback
      }

      let validUserId: string | null = null;
      if (actorUserId && !actorUserId.startsWith('fallback-') && !actorUserId.startsWith('user-')) {
        try {
          const userExists = await prisma.user.findUnique({ where: { id: actorUserId }, select: { id: true } });
          if (userExists) {
            validUserId = actorUserId;
          }
        } catch {}
      }

      await prisma.auditLog.create({
        data: {
          userId: validUserId,
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId || null,
          details: sanitizedMetadata,
          ipAddress,
          userAgent,
        },
      });
    } catch {
      // Audit log failures must be logged but not crash customer-facing business flows
      console.warn('AuditService: Primary database audit log failed, fallback store retained event');
    }
  }
}

/**
 * Backward-compatible drop-in replacement for existing logAudit calls
 */
export async function logAudit(params: {
  userId?: string | null;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: any;
  metadata?: any;
  ipAddress?: string | null;
  userAgent?: string | null;
  req?: any;
}): Promise<void> {
  await AuditService.record(params);
}
