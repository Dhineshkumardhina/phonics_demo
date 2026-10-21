import { Request, Response, NextFunction } from 'express';

/**
 * Production-Grade Input Sanitization & Anti-XSS Middleware
 * Defends against OWASP Top 10 A03: Injection & Stored Cross-Site Scripting (XSS)
 * Recursively sanitizes string inputs in req.body, req.query, and req.params
 */

// Regex patterns for dangerous payload patterns
const DANGEROUS_HTML_PATTERNS = /<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>|<\s*iframe[^>]*>[\s\S]*?<\s*\/\s*iframe\s*>|javascript\s*:/gi;
const NULL_BYTE_PATTERN = /\0/g;
const PROTOTYPE_POLLUTION_KEYS = ['__proto__', 'constructor', 'prototype'];

export function sanitizeString(val: string): string {
  if (typeof val !== 'string') return val;

  // Strip null bytes (prevents poison null byte attacks on filesystem/C libraries)
  let clean = val.replace(NULL_BYTE_PATTERN, '');

  // Strip dangerous inline executable script tags and javascript: pseudoprotocol
  clean = clean.replace(DANGEROUS_HTML_PATTERNS, '');

  return clean;
}

export function sanitizeObject<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === 'string') {
    return sanitizeString(obj) as unknown as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObject(item)) as unknown as T;
  }

  if (typeof obj === 'object') {
    const cleanObj: Record<string, any> = {};

    for (const [key, value] of Object.entries(obj)) {
      // Prevent prototype pollution
      if (PROTOTYPE_POLLUTION_KEYS.includes(key)) {
        continue;
      }

      cleanObj[key] = sanitizeObject(value);
    }

    return cleanObj as T;
  }

  return obj;
}

/**
 * Express middleware for global request payload sanitization
 */
export const requestSanitizer = (req: Request, res: Response, next: NextFunction): void => {
  try {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }

    if (req.query && typeof req.query === 'object') {
      for (const key of Object.keys(req.query)) {
        (req.query as any)[key] = sanitizeObject((req.query as any)[key]);
      }
    }

    if (req.params && typeof req.params === 'object') {
      for (const key of Object.keys(req.params)) {
        (req.params as any)[key] = sanitizeObject((req.params as any)[key]);
      }
    }

    next();
  } catch (err) {
    console.error('Error during request sanitization:', err);
    next();
  }
};
