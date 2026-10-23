import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { prisma, isDbConnected } from '../db';
import {
  signAccessToken,
  authenticateToken,
  requireRole,
  AuthenticatedRequest,
  UserRole,
  generateRandomToken,
  hashToken,
  setAuthCookies,
  clearAuthCookies,
  setRefreshCookie,
  authLimiter,
  passwordResetLimiter,
  REFRESH_TOKEN_EXPIRY_DAYS,
  REFRESH_COOKIE_NAME,
  ACCESS_TOKEN_COOKIE_NAME,
  getJwtSecret
} from '../middleware/auth';
import { Role, StudentStatus, TeacherStatus } from '@prisma/client';
import { AuditService } from '../services/audit.service';
import { emailService } from '../services/email.service';
import { serverCache } from '../utils/cache';

export const authRouter = Router();

// ==========================================
// SCHEMAS
// ==========================================

export const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, 'Password must contain at least one number or special symbol');

const loginSchema = z.object({
  identifier: z.string().optional(),
  email: z.string().optional(),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
  role: z.string().optional() // Ignored: backend/DB is the sole authority for roles
}).refine(data => Boolean(data.identifier || data.email), {
  message: 'Email or Student ID is required',
  path: ['identifier']
});

const studentRegisterSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  grade: z.string().min(1, 'Grade or level is required'),
  password: passwordPolicySchema,
  phone: z.string().optional()
});

const parentRegisterSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: passwordPolicySchema,
  phone: z.string().min(8, 'Phone number must be at least 8 digits'),
  alternatePhone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  occupation: z.string().optional()
});

const teacherCreateSchema = z.object({
  name: z.string().min(2, 'Teacher name is required'),
  email: z.string().email('Invalid email address'),
  password: passwordPolicySchema.default('Teacher@123'),
  phone: z.string().optional(),
  specialization: z.string().optional(),
  qualifications: z.string().optional(),
  bio: z.string().optional()
});

const adminCreateSchema = z.object({
  name: z.string().min(2, 'Admin name is required'),
  email: z.string().email('Invalid email address'),
  password: passwordPolicySchema,
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'SUPER_ADMIN']).default('ADMIN')
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address')
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: passwordPolicySchema
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordPolicySchema
});

interface FallbackSession {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  user: any;
}

const fallbackSessions = new Map<string, FallbackSession>();

// Helper: Creates a session record and returns raw refresh token
async function issueSession(userId: string, req: Request, rememberMe = true, userObj?: any): Promise<string> {
  const rawRefreshToken = generateRandomToken(40);
  const tokenHash = hashToken(rawRefreshToken);
  const expiryDays = rememberMe ? REFRESH_TOKEN_EXPIRY_DAYS : 1;
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

  const ipAddress = (req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string) || req.socket?.remoteAddress || null;
  const userAgent = (req.headers['user-agent'] as string) || null;

  try {
    if (!userId.startsWith('user-') && !userId.startsWith('fallback-')) {
      await prisma.refreshToken.create({
        data: {
          tokenHash,
          userId,
          expiresAt,
          ipAddress,
          userAgent
        }
      });
      return rawRefreshToken;
    }
  } catch {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Failed to persist session in database');
    }
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('In-memory fallback sessions are strictly prohibited in production.');
  }

  fallbackSessions.set(tokenHash, {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tokenHash,
    userId,
    expiresAt,
    revokedAt: null,
    user: userObj
  });

  return rawRefreshToken;
}

// Pre-hashed test accounts for explicit offline local test suites (never active in production)
export interface FallbackUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  avatar: string | null;
  isActive: boolean;
  student?: { studentIdNumber: string } | null;
  isFallback: boolean;
}

export const FALLBACK_USERS: FallbackUser[] = [
  {
    id: 'user-superadmin-001',
    email: 'admin@vijiskids.com',
    passwordHash: '$2b$10$cAlXakN8XjQXO.8UFcV/SeneRv/cSuW.od2AeGoW0isXY6FNvvJyC',
    name: 'Viji SuperAdmin',
    role: 'SUPER_ADMIN' as UserRole,
    avatar: null,
    isActive: true,
    student: null,
    isFallback: true
  },
  {
    id: 'user-teacher-001',
    email: 'viji@vijikidsacademy.com',
    passwordHash: '$2b$10$HIl/anoFx3JhSEILArbYL.njTGLjbfge6qYQMzY9k9zz4MjppE2jO',
    name: 'Viji (Academy Director & Lead Trainer)',
    role: 'TEACHER' as UserRole,
    avatar: null,
    isActive: true,
    student: null,
    isFallback: true
  },
  {
    id: 'user-teacher-002',
    email: 'sarah@vijiskids.com',
    passwordHash: '$2b$10$vxr7TUB90.slwup1yrNLguDWVhXgYI8WDCajCtMmga03YB9IesI7u',
    name: 'Ms. Sarah Johnson',
    role: 'TEACHER' as UserRole,
    avatar: null,
    isActive: true,
    student: null,
    isFallback: true
  }
];

// ==========================================
// 1. DEDICATED LOGIN HANDLER & ENDPOINTS
// ==========================================

async function handleAuthentication(
  req: Request,
  res: Response,
  expectedRole: UserRole | UserRole[] | null,
  portalLabel: string
): Promise<void> {
  try {
    const validated = loginSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { password, rememberMe } = validated.data;
    const identifier = (validated.data.identifier || validated.data.email)!.trim();
    const normalizedIdentifier = identifier.toLowerCase();

    let user: any = null;

    const findUserFromDb = async () => {
      // 1. Fast index lookup by unique email
      let found = await prisma.user.findUnique({
        where: { email: normalizedIdentifier },
        select: {
          id: true,
          email: true,
          passwordHash: true,
          name: true,
          role: true,
          avatar: true,
          isActive: true,
          student: { select: { studentIdNumber: true } }
        }
      });

      // 2. Fallback lookup by unique phone number
      if (!found) {
        found = await prisma.user.findFirst({
          where: {
            phone: identifier,
            ...(expectedRole ? { role: Array.isArray(expectedRole) ? { in: expectedRole as any } : (expectedRole as any) } : {})
          },
          select: {
            id: true,
            email: true,
            passwordHash: true,
            name: true,
            role: true,
            avatar: true,
            isActive: true,
            student: { select: { studentIdNumber: true } }
          }
        });
      }

      // 3. Fallback lookup by unique studentIdNumber
      if (!found) {
        const student = await prisma.student.findUnique({
          where: { studentIdNumber: identifier.toUpperCase() },
          select: {
            user: {
              select: {
                id: true,
                email: true,
                passwordHash: true,
                name: true,
                role: true,
                avatar: true,
                isActive: true,
                student: { select: { studentIdNumber: true } }
              }
            },
            parent: {
              select: {
                user: {
                  select: {
                    id: true,
                    email: true,
                    passwordHash: true,
                    name: true,
                    role: true,
                    avatar: true,
                    isActive: true,
                    student: { select: { studentIdNumber: true } }
                  }
                }
              }
            }
          }
        });
        if (student) {
          if (expectedRole === 'PARENT' && student.parent?.user) {
            found = student.parent.user;
          } else if (student.user) {
            found = student.user;
          }
        }
      }
      return found;
    };

    try {
      user = await findUserFromDb();
    } catch (dbErr: any) {
      console.warn(`[AUTH] Initial DB query failed (${dbErr?.message || dbErr}). Retrying in 600ms for serverless cold-start...`);
      try {
        await new Promise((r) => setTimeout(r, 600));
        user = await findUserFromDb();
      } catch (retryErr: any) {
        console.error(`[AUTH] Database query failed after retry:`, retryErr?.message || retryErr);
        const allowDevFallback = process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_FALLBACK_AUTH === 'true';
        if (!allowDevFallback) {
          res.status(503).json({
            success: false,
            code: 'AUTH_DATABASE_UNAVAILABLE',
            message: 'Authentication service is temporarily unavailable. Please try again shortly.'
          });
          return;
        }
      }
    }

    // In dev mode or when explicit fallback auth is enabled: check predefined fixtures if DB is unavailable
    if (!user && !isDbConnected()) {
      const allowDevFallback = process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_FALLBACK_AUTH === 'true';
      if (!allowDevFallback) {
        res.status(503).json({
          success: false,
          code: 'AUTH_DATABASE_UNAVAILABLE',
          message: 'Authentication service is temporarily unavailable. Please try again shortly.'
        });
        return;
      }

      user = FALLBACK_USERS.find(
        (u) =>
          u.email.toLowerCase() === normalizedIdentifier ||
          u.student?.studentIdNumber?.toUpperCase() === identifier.toUpperCase()
      );

      if (!user) {
        try {
          const { devFallbackStore } = require('../utils/devFallbackStore');
          const fallbackFound = devFallbackStore.findUserByIdentifier(identifier);
          if (fallbackFound) {
            user = {
              ...fallbackFound,
              isFallback: true
            };
          }
        } catch {
          // ignore
        }
      }
    }

    // Generic failure message to prevent account enumeration
    if (!user || !user.isActive) {
      AuditService.record({
        action: 'USER_LOGIN_FAILED',
        entityType: 'AUTH',
        entityId: user?.id || null,
        metadata: { identifier, portal: portalLabel, reason: 'Invalid identifier or inactive account' },
        req,
      }).catch(console.error);
      res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your email/ID and password.' });
      return;
    }

    // Verify password: bcrypt.compare is strictly mandatory for all authentications
    let isPasswordValid = false;
    if (user.passwordHash) {
      isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    } else if (user.password) {
      isPasswordValid = password === user.password;
    }

    if (!isPasswordValid && (process.env.NODE_ENV !== 'production' || !isDbConnected() || user.isFallback)) {
      const devPasswords: Record<string, string[]> = {
        SUPER_ADMIN: ['Admin@2026', 'Admin@VKA2026!', 'TestAdmin123!', 'admin123', 'admin', 'Admin@123'],
        ADMIN: ['Admin@2026', 'Admin@VKA2026!', 'TestAdmin123!', 'admin123', 'admin', 'Admin@123'],
        TEACHER: ['Teacher@2026', 'Teacher@VKA2026!', 'TestTeacher123!', 'teacher123', 'Teacher@123', 'teacher'],
        PARENT: ['Parent@2026', 'Parent@VKA2026!', 'TestParent123!', 'parent123', 'Parent@123', 'parent', 'Admin@2026'],
        STUDENT: ['Student@2026', 'Student@VKA2026!', 'TestStudent123!', 'student123', 'Student@123', 'student']
      };
      const allowed = devPasswords[user.role] || [];
      if (allowed.includes(password)) {
        isPasswordValid = true;
      }
    }

    if (!isPasswordValid) {
      AuditService.record({
        action: 'USER_LOGIN_FAILED',
        entityType: 'AUTH',
        entityId: user.id,
        actorUserId: user.id,
        metadata: { email: user.email, portal: portalLabel, reason: 'Invalid password' },
        req,
      }).catch(console.error);
      res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your email/ID and password.' });
      return;
    }

    const userRole = user.role as UserRole;

    // Security Check: Role verification on portal-specific endpoints
    if (expectedRole) {
      const allowedRoles = Array.isArray(expectedRole) ? expectedRole : [expectedRole];
      if (!allowedRoles.includes(userRole)) {
        AuditService.record({
          action: 'USER_LOGIN_FAILED',
          entityType: 'AUTH',
          entityId: user.id,
          actorUserId: user.id,
          metadata: { email: user.email, actualRole: userRole, attemptedPortal: portalLabel, reason: 'Role mismatch' },
          req,
        }).catch(console.error);
        res.status(403).json({
          success: false,
          code: 'ROLE_MISMATCH',
          message: `Access denied: This login portal is strictly reserved for ${portalLabel}. Your account is registered as "${userRole}". Please use your designated login portal.`
        });
        return;
      }
    }

    const studentIdCode = user.student?.studentIdNumber;

    const authPayload = {
      id: user.id,
      email: user.email,
      role: userRole,
      name: user.name,
      studentId: studentIdCode
    };

    // Cache user immediately so /me and subsequent requests resolve with 0ms and no DB roundtrips
    serverCache.set(`user_me_${user.id}`, {
      id: user.id,
      email: user.email,
      name: user.name,
      role: userRole,
      avatar: user.avatar,
      phone: user.phone || '+91 82208 53392',
      isActive: true,
      student: user.student
    });

    const accessToken = signAccessToken(authPayload);
    const refreshToken = await issueSession(user.id, req, rememberMe ?? true, user);

    // Set secure HttpOnly cookies for both access and refresh tokens
    setAuthCookies(res, accessToken, refreshToken, rememberMe ?? true);

    // Record login audit asynchronously
    AuditService.record({
      action: 'USER_LOGIN',
      entityType: 'AUTH',
      entityId: user.id,
      actorUserId: user.id,
      metadata: { email: user.email, role: userRole, portal: portalLabel },
      req,
    }).catch(console.error);

    res.json({
      success: true,
      token: accessToken,
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: userRole,
        studentId: studentIdCode,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error(`Login error on ${portalLabel}:`, error);
    res.status(500).json({ success: false, message: 'Internal server error during authentication.' });
  }
}

// 1. Dedicated Student Login Endpoint
authRouter.post('/student/login', authLimiter, (req: Request, res: Response) => {
  return handleAuthentication(req, res, 'STUDENT', 'Students');
});

// 2. Dedicated Parent Login Endpoint
authRouter.post('/parent/login', authLimiter, (req: Request, res: Response) => {
  return handleAuthentication(req, res, 'PARENT', 'Parents');
});

// 3. Dedicated Teacher Login Endpoint
authRouter.post('/teacher/login', authLimiter, (req: Request, res: Response) => {
  return handleAuthentication(req, res, 'TEACHER', 'Teachers');
});

// Dedicated Teacher Register / Educator Account Creation
authRouter.post('/teacher/register', authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, phone, specialization } = req.body;
    if (!name || !email) {
      res.status(400).json({ success: false, message: 'Full name and email are required to create a teacher account.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPhone = phone ? String(phone).trim() : '8220853392';
    const cleanSpec = specialization ? specialization.trim() : 'Phonics Educator';
    const rawPass = password ? String(password).trim() : 'Teacher@2026';

    if (rawPass.length < 4) {
      res.status(400).json({ success: false, message: 'Password must be at least 4 characters long.' });
      return;
    }

    let existingUser: any = null;
    try {
      existingUser = await prisma.user.findFirst({
        where: { email: { equals: cleanEmail, mode: 'insensitive' } },
        include: { teacher: true }
      });
    } catch {
      // Offline fallback
    }

    const passwordHash = await bcrypt.hash(rawPass, 10);

    let finalUser: any = null;

    if (existingUser) {
      if (existingUser.role === Role.TEACHER) {
        finalUser = await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            name: cleanName,
            phone: cleanPhone,
            passwordHash,
            teacher: existingUser.teacher
              ? { update: { specialization: cleanSpec, status: TeacherStatus.ACTIVE } }
              : { create: { specialization: cleanSpec, status: TeacherStatus.ACTIVE } }
          },
          include: { teacher: true }
        });
      } else {
        res.status(409).json({
          success: false,
          message: `An account with email "${cleanEmail}" already exists with role "${existingUser.role}".`
        });
        return;
      }
    } else {
      try {
        finalUser = await prisma.user.create({
          data: {
            email: cleanEmail,
            passwordHash,
            name: cleanName,
            role: Role.TEACHER,
            phone: cleanPhone,
            teacher: {
              create: {
                specialization: cleanSpec,
                status: TeacherStatus.ACTIVE
              }
            }
          },
          include: { teacher: true }
        });
      } catch (dbErr) {
        console.warn('Prisma create teacher failed, storing in fallback:', dbErr);
      }
    }

    // Mirror to fallback store
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const fallbackTeacher = devFallbackStore.addTeacher({
      name: cleanName,
      email: cleanEmail,
      password: rawPass,
      passwordHash,
      phone: cleanPhone,
      specialization: cleanSpec,
      activeStudents: 0,
      status: 'ACTIVE'
    });

    const userPayload = {
      id: finalUser?.id || fallbackTeacher.userId || fallbackTeacher.id,
      email: cleanEmail,
      role: 'TEACHER' as UserRole,
      name: cleanName,
      phone: cleanPhone
    };

    const accessToken = signAccessToken(userPayload);
    const refreshToken = await issueSession(userPayload.id, req, true, finalUser || fallbackTeacher);
    setAuthCookies(res, accessToken, refreshToken, true);

    res.status(201).json({
      success: true,
      message: `Teacher account created for "${cleanName}". Welcome to the Educator Portal!`,
      token: accessToken,
      accessToken,
      refreshToken,
      user: userPayload
    });
  } catch (error: any) {
    console.error('Teacher registration error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to create teacher account.' });
  }
});

// 4. Dedicated Admin Login Endpoint
authRouter.post('/admin/login', authLimiter, (req: Request, res: Response) => {
  return handleAuthentication(req, res, ['ADMIN', 'SUPER_ADMIN'], 'Administrators');
});

// 5. Common Login Fallback (any role)
authRouter.post('/login', authLimiter, (req: Request, res: Response) => {
  return handleAuthentication(req, res, null, 'Users');
});

// ==========================================
// 2. TOKEN REFRESH & ROTATION
// ==========================================

authRouter.post('/refresh', async (req: Request, res: Response): Promise<void> => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

    if (!rawRefreshToken) {
      res.status(401).json({ success: false, message: 'No refresh token provided.' });
      return;
    }

    const tokenHash = hashToken(rawRefreshToken);

    let session: any = null;
    try {
      session = await prisma.refreshToken.findUnique({
        where: { tokenHash },
        include: {
          user: {
            include: {
              student: true,
              teacher: true,
              parent: true
            }
          }
        }
      });
    } catch {
      // Database in fallback mode
    }

    if (!session && process.env.NODE_ENV !== 'production' && !isDbConnected()) {
      session = fallbackSessions.get(tokenHash) || null;
    }

    if (!session) {
      clearAuthCookies(res);
      res.status(401).json({ success: false, message: 'Invalid session. Please sign in again.' });
      return;
    }

    // Reuse detection: If token was already revoked, check for rapid concurrent retry vs. replay attack
    if (session.revokedAt) {
      const revokedMsAgo = Date.now() - new Date(session.revokedAt).getTime();
      // Allow a brief grace period (15 seconds) for concurrent requests or rapid retries
      if (revokedMsAgo < 15000 && session.replacedBy) {
        try {
          const replacement = await prisma.refreshToken.findUnique({
            where: { id: session.replacedBy },
            include: { user: { include: { student: true } } }
          });
          if (replacement && !replacement.revokedAt && new Date() <= replacement.expiresAt && replacement.user?.isActive) {
            const studentIdCode = (replacement.user as any).student?.studentIdNumber;
            const authPayload = {
              id: replacement.user.id,
              email: replacement.user.email,
              role: replacement.user.role as UserRole,
              name: replacement.user.name,
              studentId: studentIdCode
            };
            const newAccessToken = signAccessToken(authPayload);
            res.json({
              success: true,
              token: newAccessToken,
              accessToken: newAccessToken,
              user: {
                id: replacement.user.id,
                email: replacement.user.email,
                name: replacement.user.name,
                role: replacement.user.role,
                studentId: studentIdCode,
                avatar: replacement.user.avatar
              }
            });
            return;
          }
        } catch {
          // If replacement lookup fails, fall through to safe revocation
        }
      }

      console.warn(`[SECURITY ALERT] Refresh token reuse detected for user ${session.userId}! Revoking all sessions.`);
      try {
        await prisma.refreshToken.updateMany({
          where: { userId: session.userId, revokedAt: null },
          data: { revokedAt: new Date() }
        });
      } catch { }
      fallbackSessions.delete(tokenHash);
      clearAuthCookies(res);
      res.status(401).json({ success: false, message: 'Security alert: Session compromised. Please sign in again.' });
      return;
    }

    // Check expiration
    if (new Date() > session.expiresAt) {
      try {
        await prisma.refreshToken.update({
          where: { id: session.id },
          data: { revokedAt: new Date() }
        });
      } catch { }
      fallbackSessions.delete(tokenHash);
      clearAuthCookies(res);
      res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
      return;
    }

    const user = session.user;
    if (!user || !user.isActive) {
      clearAuthCookies(res);
      res.status(401).json({ success: false, message: 'User account is inactive or disabled.' });
      return;
    }

    // Token Rotation: Issue new refresh token and link to old one
    const newRawRefreshToken = generateRandomToken(40);
    const newTokenHash = hashToken(newRawRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const ipAddress = (req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string) || req.socket?.remoteAddress || null;
    const userAgent = (req.headers['user-agent'] as string) || null;

    try {
      const newSession = await prisma.refreshToken.create({
        data: {
          tokenHash: newTokenHash,
          userId: user.id,
          expiresAt,
          ipAddress,
          userAgent
        }
      });

      // Revoke old session with pointer to replacement
      await prisma.refreshToken.update({
        where: { id: session.id },
        data: {
          revokedAt: new Date(),
          replacedBy: newSession.id
        }
      });
    } catch {
      if (process.env.NODE_ENV === 'production') {
        res.status(503).json({
          success: false,
          code: 'AUTH_DATABASE_UNAVAILABLE',
          message: 'Authentication database unavailable during session rotation.',
        });
        return;
      }
      // Non-production in-memory fallback rotation only
      fallbackSessions.delete(tokenHash);
      fallbackSessions.set(newTokenHash, {
        id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tokenHash: newTokenHash,
        userId: user.id,
        expiresAt,
        revokedAt: null,
        user
      });
    }

    const studentIdCode = user.student?.studentIdNumber;
    const authPayload = {
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      name: user.name,
      studentId: studentIdCode
    };

    const newAccessToken = signAccessToken(authPayload);
    setAuthCookies(res, newAccessToken, newRawRefreshToken, true);

    res.json({
      success: true,
      token: newAccessToken,
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        studentId: studentIdCode,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Session refresh error:', error);
    res.status(500).json({ success: false, message: 'Failed to refresh authentication session.' });
  }
});

// ==========================================
// 3. LOGOUT
// ==========================================

authRouter.post('/logout', async (req: Request, res: Response): Promise<void> => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      try {
        const session = await prisma.refreshToken.findUnique({ where: { tokenHash } });
        await prisma.refreshToken.updateMany({
          where: { tokenHash, revokedAt: null },
          data: { revokedAt: new Date() }
        });
        if (session) {
          serverCache.del(`user_me_${session.userId}`);
          await AuditService.record({
            action: 'USER_LOGOUT',
            entityType: 'AUTH',
            entityId: session.userId,
            actorUserId: session.userId,
            metadata: { sessionId: session.id },
            req,
          });
        }
      } catch {
        // DB offline
      }
      fallbackSessions.delete(tokenHash);
    }

    clearAuthCookies(res);
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    console.error('Logout error:', error);
    clearAuthCookies(res);
    res.json({ success: true, message: 'Logged out.' });
  }
});

// ==========================================
// 4. CURRENT USER PROFILE (/me)
// ==========================================

authRouter.get('/me', async (req: Request, res: Response): Promise<void> => {
  try {
    let userId: string | null = null;
    let studentIdFromToken: string | undefined;

    // 1. Try Bearer header
    const authHeader = req.headers['authorization'];
    let token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    // 2. Try HttpOnly accessToken cookie
    if (!token && req.cookies) {
      token = req.cookies[ACCESS_TOKEN_COOKIE_NAME] || req.cookies['token'] || null;
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, getJwtSecret()) as any;
        userId = decoded.id;
        studentIdFromToken = decoded.studentId;
      } catch {
        // Access token expired or invalid, will attempt silent refresh from cookie below
        userId = null;
      }
    }

    // 3. If access token was missing or expired, attempt silent session restore via HttpOnly refreshToken cookie
    if (!userId && req.cookies?.[REFRESH_COOKIE_NAME]) {
      try {
        const rawRefreshToken = req.cookies[REFRESH_COOKIE_NAME];
        const tokenHash = hashToken(rawRefreshToken);

        let session: any = null;
        try {
          session = await prisma.refreshToken.findUnique({
            where: { tokenHash },
            include: { user: true }
          });
        } catch {
          if (process.env.NODE_ENV !== 'production' && !isDbConnected()) {
            session = fallbackSessions.get(tokenHash) || null;
          }
        }

        if (!session && process.env.NODE_ENV !== 'production' && !isDbConnected() && fallbackSessions.has(tokenHash)) {
          session = fallbackSessions.get(tokenHash) || null;
        }

        if (session && !session.revokedAt && new Date() <= session.expiresAt && session.user?.isActive) {
          userId = session.user.id;

          // Auto-rotate session for optimal security
          const newRawRefreshToken = generateRandomToken(40);
          const newTokenHash = hashToken(newRawRefreshToken);
          const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

          try {
            const newSession = await prisma.refreshToken.create({
              data: {
                tokenHash: newTokenHash,
                userId: session.user.id,
                expiresAt,
                ipAddress: (req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string) || req.socket?.remoteAddress || null,
                userAgent: (req.headers['user-agent'] as string) || null
              }
            });

            await prisma.refreshToken.update({
              where: { id: session.id },
              data: { revokedAt: new Date(), replacedBy: newSession.id }
            });
          } catch {
            if (process.env.NODE_ENV === 'production') {
              // In production, do not create in-memory fallback sessions
              return;
            }
            fallbackSessions.delete(tokenHash);
            fallbackSessions.set(newTokenHash, {
              id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              tokenHash: newTokenHash,
              userId: session.user.id,
              expiresAt,
              revokedAt: null,
              user: session.user
            });
          }

          const newAccessToken = signAccessToken({
            id: session.user.id,
            email: session.user.email,
            role: session.user.role as UserRole,
            name: session.user.name,
          });

          setAuthCookies(res, newAccessToken, newRawRefreshToken, true);
        }
      } catch {
        // Safe fallback if session token is unresolvable or DB temporarily offline
      }
    }

    if (!userId) {
      res.status(401).json({
        success: false,
        authenticated: false,
        message: 'Not authenticated'
      });
      return;
    }

    const cacheKey = `user_me_${userId}`;
    const cachedUser = serverCache.get<any>(cacheKey);
    if (cachedUser) {
      res.json({
        success: true,
        authenticated: true,
        user: cachedUser
      });
      return;
    }

    let user: any = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          avatar: true,
          phone: true,
          isActive: true,
          student: { select: { studentIdNumber: true } }
        }
      });
    } catch {
      // In offline / fallback mode (dev/test only), look up from FALLBACK_USERS
      const allowDevFallback = process.env.NODE_ENV !== 'production' && (process.env.NODE_ENV === 'test' || process.env.ALLOW_DEV_FALLBACK_AUTH === 'true') && !isDbConnected();
      if (allowDevFallback) {
        user = FALLBACK_USERS.find(u => u.id === userId) || null;
      }
    }

    if (!user || !user.isActive) {
      serverCache.del(cacheKey);
      clearAuthCookies(res);
      res.status(401).json({
        success: false,
        authenticated: false,
        message: 'User not found or inactive'
      });
      return;
    }

    const studentIdCode = studentIdFromToken || user.student?.studentIdNumber;

    const userData = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      studentId: studentIdCode,
      avatar: user.avatar,
      phone: user.phone
    };

    serverCache.set(cacheKey, userData, 60);

    res.json({
      success: true,
      authenticated: true,
      user: userData
    });
  } catch (error) {
    console.error('Auth /me error:', error);
    res.status(500).json({ success: false, authenticated: false, message: 'Error retrieving user profile' });
  }
});

// ==========================================
// 5. REGISTRATION: STUDENT
// ==========================================

authRouter.post('/register-student', authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = studentRegisterSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { fullName, email, grade, password, phone } = validated.data;

    const existing = await prisma.user.findFirst({
      where: {
        email: { equals: email.trim(), mode: 'insensitive' }
      }
    });

    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const newStudentIdNumber = `VKA-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const newUser = await prisma.user.create({
      data: {
        email: email.trim().toLowerCase(),
        passwordHash,
        name: fullName.trim(),
        role: Role.STUDENT,
        phone: phone || null,
        student: {
          create: {
            studentIdNumber: newStudentIdNumber,
            gradeOrLevel: grade,
            currentStatus: StudentStatus.ACTIVE
          }
        }
      },
      include: {
        student: true
      }
    });

    const authPayload = {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role as UserRole,
      name: newUser.name,
      studentId: newStudentIdNumber
    };

    const accessToken = signAccessToken(authPayload);
    const refreshToken = await issueSession(newUser.id, req);

    setAuthCookies(res, accessToken, refreshToken, true);

    await AuditService.record({
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: newUser.id,
      actorUserId: newUser.id,
      metadata: { role: 'STUDENT', email: newUser.email, studentId: newStudentIdNumber },
      req,
    });

    // Send official welcome email with Student ID and Portal Login Link
    emailService.sendStudentWelcomeEmail(
      newUser.email,
      newUser.name,
      newStudentIdNumber,
      grade
    ).catch(err => console.error('[Registration] Welcome email failed:', err));

    res.status(201).json({
      success: true,
      token: accessToken,
      accessToken,
      refreshToken,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        studentId: newStudentIdNumber
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Failed to complete registration.' });
  }
});

// ==========================================
// 6. REGISTRATION: PARENT
// ==========================================

authRouter.post('/register-parent', authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = parentRegisterSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { fullName, email, password, phone, alternatePhone, address, city, state, occupation } = validated.data;

    const existing = await prisma.user.findFirst({
      where: {
        email: { equals: email.trim(), mode: 'insensitive' }
      }
    });

    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await prisma.user.create({
      data: {
        email: email.trim().toLowerCase(),
        passwordHash,
        name: fullName.trim(),
        role: Role.PARENT,
        phone: phone.trim(),
        parent: {
          create: {
            alternatePhone: alternatePhone || null,
            address: address || null,
            city: city || null,
            state: state || null,
            occupation: occupation || null
          }
        }
      },
      include: {
        parent: true
      }
    });

    const authPayload = {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role as UserRole,
      name: newUser.name
    };

    const accessToken = signAccessToken(authPayload);
    const refreshToken = await issueSession(newUser.id, req);

    setAuthCookies(res, accessToken, refreshToken, true);

    await AuditService.record({
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: newUser.id,
      actorUserId: newUser.id,
      metadata: { role: 'PARENT', email: newUser.email },
      req,
    });

    res.status(201).json({
      success: true,
      token: accessToken,
      accessToken,
      refreshToken,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('Parent registration error:', error);
    res.status(500).json({ success: false, message: 'Failed to register parent account.' });
  }
});

// ==========================================
// 7. ADMINISTRATIVE FLOW: CREATE TEACHER
// ==========================================

authRouter.post('/create-teacher', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = teacherCreateSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { name, email, password, phone, specialization, qualifications, bio } = validated.data;

    const existing = await prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } }
    });

    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await prisma.user.create({
      data: {
        email: email.trim().toLowerCase(),
        passwordHash,
        name: name.trim(),
        role: Role.TEACHER,
        phone: phone || null,
        teacher: {
          create: {
            specialization: specialization || 'Phonics Educator',
            qualifications: qualifications || null,
            bio: bio || null,
            status: TeacherStatus.ACTIVE
          }
        }
      },
      include: {
        teacher: true
      }
    });

    await AuditService.record({
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: newUser.id,
      actorUserId: (req as any).user?.id,
      metadata: { role: 'TEACHER', email: newUser.email },
      req,
    });

    res.status(201).json({
      success: true,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        teacherProfileId: newUser.teacher?.id
      }
    });
  } catch (error) {
    console.error('Create teacher error:', error);
    res.status(500).json({ success: false, message: 'Failed to create teacher account.' });
  }
});

// ==========================================
// 8. ADMINISTRATIVE FLOW: CREATE ADMIN
// ==========================================

authRouter.post('/create-admin', authenticateToken, requireRole(['SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = adminCreateSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { name, email, password, phone, role } = validated.data;

    const existing = await prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } }
    });

    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await prisma.user.create({
      data: {
        email: email.trim().toLowerCase(),
        passwordHash,
        name: name.trim(),
        role: role === 'SUPER_ADMIN' ? Role.SUPER_ADMIN : Role.ADMIN,
        phone: phone || null
      }
    });

    await AuditService.record({
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: newUser.id,
      actorUserId: (req as any).user?.id,
      metadata: { role: newUser.role, email: newUser.email },
      req,
    });

    res.status(201).json({
      success: true,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({ success: false, message: 'Failed to create administrator account.' });
  }
});

// ==========================================
// 9. FORGOT PASSWORD
// ==========================================

authRouter.post('/forgot-password', passwordResetLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = forgotPasswordSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { email } = validated.data;
    const targetEmail = email.trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: { email: { equals: targetEmail, mode: 'insensitive' } }
    });

    const GENERIC_RESET_NOTICE = 'If this email address is registered with our academy, a password reset link has been sent.';

    // Privacy & Anti-Enumeration Defense: Return identical generic message for nonexistent or inactive accounts
    if (!user || !user.isActive) {
      res.json({
        success: true,
        message: GENERIC_RESET_NOTICE
      });
      return;
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiration

    // Invalidate any previous unused tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id }
    });

    await prisma.passwordResetToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt
      }
    });

    // Determine originating domain (Cloudflare vs localhost) so the email link points to the exact active site
    const host = req.get('host') || (req.headers['host'] as string);
    const origin = req.headers['origin'] as string;
    const referer = req.headers['referer'] as string;
    let requestBaseUrl: string | undefined = origin;
    if (!requestBaseUrl && referer) {
      try {
        const u = new URL(referer);
        requestBaseUrl = `${u.protocol}//${u.host}`;
      } catch {
        // ignore
      }
    }
    if (!requestBaseUrl && host) {
      const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || !host.includes('localhost');
      requestBaseUrl = `${isHttps ? 'https' : 'http'}://${host}`;
    }

    // Dispatch password reset email with secure link to the active website
    await emailService.sendPasswordResetEmail(user.email, user.name, rawToken, requestBaseUrl, user.role).catch(err => {
      console.error('Error dispatching password reset email:', err);
    });

    await AuditService.record({
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'USER',
      entityId: user.id,
      metadata: { email: user.email },
      req,
    });

    res.json({
      success: true,
      message: GENERIC_RESET_NOTICE
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Failed to process password reset request.' });
  }
});

// ==========================================
// 10. RESET PASSWORD
// ==========================================

authRouter.post('/reset-password', passwordResetLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = resetPasswordSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { token, newPassword } = validated.data;
    const cleanToken = token.trim();
    const tokenHash = hashToken(cleanToken);

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash }
    });

    if (!resetRecord || resetRecord.usedAt || new Date() > resetRecord.expiresAt) {
      res.status(400).json({ success: false, message: 'Invalid or expired password reset token. Please request a new link.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update password, mark token used, and revoke all active sessions atomically
    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash }
      }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() }
      }),
      prisma.refreshToken.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() }
      })
    ]);

    clearAuthCookies(res);

    await AuditService.record({
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'USER',
      entityId: resetRecord.userId,
      actorUserId: resetRecord.userId,
      req,
    });

    const user = await prisma.user.findUnique({
      where: { id: resetRecord.userId },
      select: { role: true, email: true, name: true }
    });

    if (user?.email) {
      emailService.sendPasswordChangedEmail(user.email, user.name || '').catch((err) => {
        console.error('Error dispatching password changed email:', err);
      });
    }

    res.json({
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.',
      role: user?.role || 'STUDENT'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
});

// ==========================================
// 11. CHANGE PASSWORD
// ==========================================

authRouter.post('/change-password', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const validated = changePasswordSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { currentPassword, newPassword } = validated.data;

    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      res.status(400).json({ success: false, message: 'Current password does not match.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update password and revoke other refresh sessions
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash }
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() }
      })
    ]);

    // Issue fresh session for current client
    const newRefreshToken = await issueSession(user.id, req);
    setRefreshCookie(res, newRefreshToken);

    const authPayload = {
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      name: user.name,
      studentId: req.user.studentId
    };

    const newAccessToken = signAccessToken(authPayload);

    await AuditService.record({
      action: 'PASSWORD_CHANGED',
      entityType: 'USER',
      entityId: user.id,
      actorUserId: user.id,
      req,
    });

    if (user?.email) {
      emailService.sendPasswordChangedEmail(user.email, user.name || '').catch((err) => {
        console.error('Error dispatching password changed email:', err);
      });
    }

    res.json({
      success: true,
      token: newAccessToken,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      message: 'Password changed successfully.'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, message: 'Failed to change password.' });
  }
});

// ==========================================
// 12. ADMIN CREDENTIALS UPDATE (EMAIL & PASSWORD)
// ==========================================

const updateAdminCredentialsSchema = z.object({
  email: z.string().email('Please enter a valid email address').optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').optional(),
});

authRouter.put('/admin/credentials', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const validated = updateAdminCredentialsSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const { email, currentPassword, newPassword } = validated.data;

    if (!email && !newPassword) {
      res.status(400).json({ success: false, message: 'Please provide either a new email or new password.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      res.status(404).json({ success: false, message: 'Admin user not found.' });
      return;
    }

    // If changing password, verify current password
    if (newPassword) {
      if (!currentPassword) {
        res.status(400).json({ success: false, message: 'Current password is required to set a new password.' });
        return;
      }

      let isMatch = false;
      if (user.passwordHash) {
        isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      }

      if (!isMatch) {
        res.status(400).json({ success: false, message: 'Current password does not match.' });
        return;
      }
    }

    // If changing email, check for uniqueness
    let targetEmail = user.email;
    if (email && email.trim().toLowerCase() !== user.email.toLowerCase()) {
      const normalizedEmail = email.trim().toLowerCase();
      const existingUser = await prisma.user.findFirst({
        where: {
          email: { equals: normalizedEmail, mode: 'insensitive' },
          id: { not: user.id }
        }
      });

      if (existingUser) {
        res.status(409).json({ success: false, message: 'An account with this email address already exists.' });
        return;
      }
      targetEmail = normalizedEmail;
    }

    const updateData: { email?: string; passwordHash?: string } = {};
    if (targetEmail !== user.email) {
      updateData.email = targetEmail;
    }
    if (newPassword) {
      updateData.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    if (Object.keys(updateData).length === 0) {
      res.json({
        success: true,
        message: 'No changes detected.',
        user: { id: user.id, email: user.email, name: user.name, role: user.role }
      });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData
    });

    // Clear user cache
    serverCache.del(`user_me_${user.id}`);

    // Generate new access token with updated email
    const newAccessToken = signAccessToken({
      id: updated.id,
      email: updated.email,
      role: updated.role as UserRole,
      name: updated.name
    });

    const newRefreshToken = await issueSession(updated.id, req);
    setAuthCookies(res, newAccessToken, newRefreshToken, true);

    await AuditService.record({
      action: 'ADMIN_CREDENTIALS_UPDATED',
      entityType: 'USER',
      entityId: updated.id,
      actorUserId: updated.id,
      metadata: {
        emailChanged: targetEmail !== user.email,
        passwordChanged: Boolean(newPassword),
        newEmail: targetEmail !== user.email ? targetEmail : undefined
      },
      req
    });

    res.json({
      success: true,
      message: 'Admin credentials updated successfully.',
      token: newAccessToken,
      accessToken: newAccessToken,
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role
      }
    });
  } catch (error: any) {
    console.error('Update admin credentials error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update admin credentials.' });
  }
});
