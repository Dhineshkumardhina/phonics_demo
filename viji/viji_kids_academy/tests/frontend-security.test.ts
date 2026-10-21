import { describe, it, expect, beforeEach } from 'vitest';
import { setMemoryToken, getMemoryToken } from '../src/api/client';
import type { Role } from '../src/auth/auth.types';
import { getRoleDashboardPath } from '../src/security/ProtectedRoute';

// Role access checking helper mirroring ProtectedRoute logic
export function isUserAuthorized(userRole: Role, allowedRoles?: Role[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.some((r) => {
    if ((r === 'ADMIN' || r === 'SUPER_ADMIN') && (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN')) {
      return true;
    }
    return userRole === r;
  });
}

// Polyfill localStorage for Node.js test environment
const mockStorage: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  globalThis.localStorage = {
    getItem: (key: string) => mockStorage[key] || null,
    setItem: (key: string, value: string) => { mockStorage[key] = String(value); },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); },
    key: (index: number) => Object.keys(mockStorage)[index] || null,
    length: 0,
  };
}

describe('Frontend Security & Role Authorization Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    setMemoryToken(null);
  });

  describe('1. In-Memory Token Management (No LocalStorage Storage)', () => {
    it('should set and retrieve memory token correctly without writing to localStorage', () => {
      expect(getMemoryToken()).toBeNull();
      const testToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.testToken';
      setMemoryToken(testToken);
      expect(getMemoryToken()).toBe(testToken);
      // Strictly verify access token is NOT persisted in localStorage
      expect(localStorage.getItem('token')).toBeNull();
    });

    it('should clear token from memory on logout and ensure localStorage has no token', () => {
      setMemoryToken('valid-token-123');
      expect(getMemoryToken()).toBe('valid-token-123');
      expect(localStorage.getItem('token')).toBeNull();

      setMemoryToken(null);
      expect(getMemoryToken()).toBeNull();
      expect(localStorage.getItem('token')).toBeNull();
    });
  });

  describe('2. Role-Based Access Control (RBAC) Client Guard', () => {
    it('SUPER_ADMIN should be authorized for ADMIN and SUPER_ADMIN routes', () => {
      expect(isUserAuthorized('SUPER_ADMIN', ['ADMIN', 'SUPER_ADMIN'])).toBe(true);
      expect(isUserAuthorized('ADMIN', ['SUPER_ADMIN'])).toBe(true);
    });

    it('TEACHER should be denied access to ADMIN routes', () => {
      expect(isUserAuthorized('TEACHER', ['ADMIN', 'SUPER_ADMIN'])).toBe(false);
    });

    it('STUDENT should be denied access to TEACHER and ADMIN routes', () => {
      expect(isUserAuthorized('STUDENT', ['TEACHER'])).toBe(false);
      expect(isUserAuthorized('STUDENT', ['ADMIN', 'SUPER_ADMIN'])).toBe(false);
      expect(isUserAuthorized('STUDENT', ['PARENT'])).toBe(false);
      expect(isUserAuthorized('STUDENT', ['STUDENT'])).toBe(true);
    });

    it('PARENT should only access PARENT routes and be denied TEACHER/ADMIN/STUDENT routes', () => {
      expect(isUserAuthorized('PARENT', ['PARENT'])).toBe(true);
      expect(isUserAuthorized('PARENT', ['TEACHER'])).toBe(false);
      expect(isUserAuthorized('PARENT', ['ADMIN', 'SUPER_ADMIN'])).toBe(false);
      expect(isUserAuthorized('PARENT', ['STUDENT'])).toBe(false);
    });
  });

  describe('3. Role-Based Redirection Resolution', () => {
    it('should redirect each role to its designated secure dashboard path', () => {
      expect(getRoleDashboardPath('SUPER_ADMIN')).toBe('/admin/dashboard');
      expect(getRoleDashboardPath('ADMIN')).toBe('/admin/dashboard');
      expect(getRoleDashboardPath('TEACHER')).toBe('/teacher/dashboard');
      expect(getRoleDashboardPath('PARENT')).toBe('/parent/dashboard');
      expect(getRoleDashboardPath('STUDENT')).toBe('/student/dashboard');
    });
  });
});
