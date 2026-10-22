import { Response, NextFunction } from 'express';
import { prisma } from '../db';
import { AuthenticatedRequest, UserRole } from './auth';
import { serverCache } from '../utils/cache';
import { matchesTeacherName } from '../utils/teacherMatcher';

/**
 * Standard Granular System Permissions
 */
export const Permissions = {
  // SUPER_ADMIN Permissions
  MANAGE_USERS: 'manage:users',
  MANAGE_TEACHERS: 'manage:teachers',
  MANAGE_STUDENTS: 'manage:students',
  MANAGE_PARENTS: 'manage:parents',
  MANAGE_COURSES: 'manage:courses',
  MANAGE_LESSONS: 'manage:lessons',
  MANAGE_LIVE_CLASSES: 'manage:live_classes',
  MANAGE_PAYMENTS: 'manage:payments',
  MANAGE_ASSIGNMENTS: 'manage:assignments',
  VIEW_REPORTS: 'view:reports',
  MANAGE_SETTINGS: 'manage:settings',
  VIEW_AUDIT_LOGS: 'view:audit_logs',

  // TEACHER Permissions
  VIEW_ASSIGNED_COURSES: 'view:assigned_courses',
  MANAGE_ASSIGNED_LESSONS: 'manage:assigned_lessons',
  MANAGE_ASSIGNED_LIVE_CLASSES: 'manage:assigned_live_classes',
  MANAGE_ASSIGNED_ASSIGNMENTS: 'manage:assigned_assignments',
  VIEW_ASSIGNED_STUDENTS: 'view:assigned_students',
  RECORD_ATTENDANCE: 'record:attendance',
  VIEW_ASSIGNED_STUDENT_PROGRESS: 'view:assigned_student_progress',

  // PARENT Permissions
  VIEW_OWN_CHILDREN: 'view:own_children',
  VIEW_CHILDREN_COURSES: 'view:children_courses',
  VIEW_CHILDREN_PROGRESS: 'view:children_progress',
  VIEW_CHILDREN_ATTENDANCE: 'view:children_attendance',
  VIEW_CHILDREN_LIVE_CLASSES: 'view:children_live_classes',
  VIEW_PAYMENTS_INVOICES: 'view:payments_invoices',
  RECEIVE_NOTIFICATIONS: 'receive:notifications',

  // STUDENT Permissions
  VIEW_ENROLLED_COURSES: 'view:enrolled_courses',
  VIEW_LESSONS: 'view:lessons',
  WATCH_VIDEOS: 'watch:videos',
  DOWNLOAD_DOCUMENTS: 'download:documents',
  JOIN_PERMITTED_LIVE_CLASSES: 'join:permitted_live_classes',
  SUBMIT_ASSIGNMENTS: 'submit:assignments',
  VIEW_OWN_PROGRESS: 'view:own_progress',
  VIEW_OWN_ATTENDANCE: 'view:own_attendance',
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

/**
 * Role to Permissions Matrix
 */
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: Object.values(Permissions),
  ADMIN: Object.values(Permissions),
  TEACHER: [
    Permissions.VIEW_ASSIGNED_COURSES,
    Permissions.MANAGE_ASSIGNED_LESSONS,
    Permissions.MANAGE_ASSIGNED_LIVE_CLASSES,
    Permissions.MANAGE_ASSIGNED_ASSIGNMENTS,
    Permissions.VIEW_ASSIGNED_STUDENTS,
    Permissions.RECORD_ATTENDANCE,
    Permissions.VIEW_ASSIGNED_STUDENT_PROGRESS,
    Permissions.RECEIVE_NOTIFICATIONS,
  ],
  PARENT: [
    Permissions.VIEW_OWN_CHILDREN,
    Permissions.VIEW_CHILDREN_COURSES,
    Permissions.VIEW_CHILDREN_PROGRESS,
    Permissions.VIEW_CHILDREN_ATTENDANCE,
    Permissions.VIEW_CHILDREN_LIVE_CLASSES,
    Permissions.VIEW_PAYMENTS_INVOICES,
    Permissions.RECEIVE_NOTIFICATIONS,
  ],
  STUDENT: [
    Permissions.VIEW_ENROLLED_COURSES,
    Permissions.VIEW_LESSONS,
    Permissions.WATCH_VIDEOS,
    Permissions.DOWNLOAD_DOCUMENTS,
    Permissions.JOIN_PERMITTED_LIVE_CLASSES,
    Permissions.SUBMIT_ASSIGNMENTS,
    Permissions.VIEW_OWN_PROGRESS,
    Permissions.VIEW_OWN_ATTENDANCE,
    Permissions.RECEIVE_NOTIFICATIONS,
  ],
};

/**
 * Checks if a role possesses a specific permission
 */
export function hasPermission(role: UserRole | string, permission: Permission): boolean {
  const normRole = (role === 'ADMIN' ? 'SUPER_ADMIN' : role) as UserRole;
  const perms = ROLE_PERMISSIONS[normRole] || [];
  return perms.includes(permission);
}

/**
 * Checks if a role possesses any of the specified permissions
 */
export function hasAnyPermission(role: UserRole | string, permissions: Permission[]): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

/**
 * Checks if a role possesses all of the specified permissions
 */
export function hasAllPermissions(role: UserRole | string, permissions: Permission[]): boolean {
  return permissions.every((p) => hasPermission(role, p));
}

/**
 * Middleware: Enforces that the authenticated user possesses the required permission(s)
 */
export function requirePermission(permission: Permission | Permission[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const perms = Array.isArray(permission) ? permission : [permission];
    const isAuthorized = hasAnyPermission(req.user.role, perms);

    if (!isAuthorized) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PERMISSION',
        message: `Forbidden: Missing required permission [${perms.join(', ')}]`,
      });
      return;
    }

    next();
  };
}

// Extended Request with resolved profiles to prevent redundant DB lookups
export interface ResolvedAuthContext {
  studentProfileId?: string;
  teacherProfileId?: string;
  parentProfileId?: string;
  childStudentIds?: string[];
  assignedCourseIds?: string[];
  enrolledCourseIds?: string[];
}

export interface SecurityContextRequest extends AuthenticatedRequest {
  securityContext?: ResolvedAuthContext;
}

/**
 * Resolves user profile relationships for object-level authorization (IDOR/BOLA prevention)
 */
export async function resolveAuthContext(req: SecurityContextRequest): Promise<ResolvedAuthContext> {
  if (req.securityContext) {
    return req.securityContext;
  }

  if (!req.user) {
    return {};
  }

  const userId = req.user.id || (req.user as any).sub;
  if (!userId) {
    return {};
  }
  const role = req.user.role;

  const cacheKey = `rbac_auth_context_${userId}_${role}`;
  const cachedContext = serverCache.get<ResolvedAuthContext>(cacheKey);
  if (cachedContext) {
    req.securityContext = cachedContext;
    return cachedContext;
  }

  const context: ResolvedAuthContext = {};

  try {
    if (role === 'STUDENT') {
      const student = await prisma.student.findUnique({
        where: { userId },
        include: { enrollments: { where: { status: 'ACTIVE' }, select: { courseId: true } } },
      });
      if (student) {
        context.studentProfileId = student.id;
        context.enrolledCourseIds = student.enrollments.map((e: { courseId: string }) => e.courseId);
      }
    } else if (role === 'TEACHER') {
      const teacher = await prisma.teacher.findUnique({
        where: { userId },
        include: { courses: { select: { id: true } } },
      });
      if (teacher) {
        context.teacherProfileId = teacher.id;
        context.assignedCourseIds = teacher.courses.map((c: { id: string }) => c.id);
      }
    } else if (role === 'PARENT') {
      const parent = await prisma.parent.findUnique({
        where: { userId },
        include: {
          students: {
            select: {
              id: true,
              studentIdNumber: true,
              enrollments: { where: { status: 'ACTIVE' }, select: { courseId: true } },
            },
          },
        },
      });
      if (parent) {
        context.parentProfileId = parent.id;
        context.childStudentIds = parent.students.flatMap((s: { id: string; studentIdNumber: string }) => [s.id, s.studentIdNumber]);
        const courseSet = new Set<string>();
        parent.students.forEach((s: { enrollments: { courseId: string }[] }) => {
          s.enrollments.forEach((e: { courseId: string }) => courseSet.add(e.courseId));
        });
        context.enrolledCourseIds = Array.from(courseSet);
      }
    }
  } catch {
    console.warn('[RBAC] Profile resolution DB query unavailable; checking fallback store.');
  }

  // If not resolved from DB, check devFallbackStore for offline / dev / fallback records
  if ((role === 'STUDENT' && !context.studentProfileId) || (role === 'TEACHER' && !context.teacherProfileId) || (role === 'PARENT' && !context.parentProfileId)) {
    try {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      if (role === 'STUDENT' && !context.studentProfileId) {
        const student = devFallbackStore.getStudents().find(s => s.userId === userId || s.id === userId);
        if (student) {
          context.studentProfileId = student.id;
          context.enrolledCourseIds = [student.level || 'LEVEL_1'];
        }
      } else if (role === 'PARENT' && !context.parentProfileId) {
        const children = devFallbackStore.getStudents().filter(s => s.parentId === userId || s.parentEmail === req.user?.email);
        if (children.length > 0) {
          context.parentProfileId = `parent-${userId}`;
          context.childStudentIds = children.flatMap(c => [c.id, c.studentId]);
          context.enrolledCourseIds = children.map(c => c.level || 'LEVEL_1');
        }
      } else if (role === 'TEACHER' && !context.teacherProfileId) {
        const teacher = devFallbackStore.getTeachers().find(t => t.userId === userId || t.id === userId || t.name === req.user?.name);
        if (teacher) {
          context.teacherProfileId = teacher.id;
          context.assignedCourseIds = ['LEVEL_1', 'LEVEL_2'];
        }
      }
    } catch {}
  }

  req.securityContext = context;
  serverCache.set(cacheKey, context, 300); // Cache for 5 minutes
  return context;
}

/**
 * OBJECT-LEVEL AUTHORIZATION: Student Data Access Check
 * Prevents IDOR: Student A viewing Student B, Teacher viewing outside assigned courses, Parent viewing non-children
 */
export async function verifyStudentAccess(
  req: SecurityContextRequest,
  targetStudentId: string
): Promise<{ allowed: boolean; reason?: string }> {
  if (!req.user) {
    return { allowed: false, reason: 'Unauthenticated' };
  }

  // Super Admins & Admins can access all students
  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    return { allowed: true };
  }

  const context = await resolveAuthContext(req);

  // Student can only access their own record
  if (req.user.role === 'STUDENT') {
    if (context.studentProfileId === targetStudentId || req.user.studentId === targetStudentId) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'IDOR Violation: Students cannot access other students records' };
  }

  // Parent can only access their own children
  if (req.user.role === 'PARENT') {
    if (context.childStudentIds && context.childStudentIds.includes(targetStudentId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'IDOR Violation: Parents can only access their own registered children' };
  }

  // Teacher can only access students enrolled in courses taught by this teacher
  if (req.user.role === 'TEACHER') {
    if (!context.teacherProfileId) {
      return { allowed: false, reason: 'No active teacher profile found' };
    }

    try {
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId: targetStudentId,
          status: 'ACTIVE',
          course: {
            teacherId: context.teacherProfileId,
          },
        },
      });

      if (enrollment) {
        return { allowed: true };
      }
    } catch {}

    // Fallback store check
    try {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const student = devFallbackStore.getStudents().find(s => s.id === targetStudentId || s.studentId === targetStudentId);
      if (student) {
        const isMatch = matchesTeacherName(student.teacherAssigned, req.user.name);
        if (isMatch || (student.level && context.assignedCourseIds?.includes(student.level))) {
          return { allowed: true };
        }
      }
    } catch {}

    return { allowed: false, reason: 'BOLA Violation: Teachers cannot access students outside their assigned courses' };
  }

  return { allowed: false, reason: 'Access denied' };
}

/**
 * OBJECT-LEVEL AUTHORIZATION: Course Access Check
 * Enforces course editing and reading boundaries
 */
export async function verifyCourseAccess(
  req: SecurityContextRequest,
  courseId: string,
  writeMode = false
): Promise<{ allowed: boolean; reason?: string }> {
  if (!req.user) {
    return { allowed: false, reason: 'Unauthenticated' };
  }

  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    return { allowed: true };
  }

  const context = await resolveAuthContext(req);

  // Teacher write or read access
  if (req.user.role === 'TEACHER') {
    const isAssigned = context.assignedCourseIds?.includes(courseId);
    if (isAssigned) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: writeMode
        ? 'Teachers can only manage lessons and materials for their assigned courses'
        : 'Teachers can only view their assigned courses',
    };
  }

  // Students and parents cannot modify course contents
  if (writeMode) {
    return { allowed: false, reason: 'Only administrators and assigned teachers can modify course content' };
  }

  // Student read access: course must be actively enrolled or published free preview
  if (req.user.role === 'STUDENT') {
    if (context.enrolledCourseIds?.includes(courseId)) {
      return { allowed: true };
    }
    // Check if course is published for catalog viewing
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { isPublished: true },
    });
    if (course?.isPublished) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Course not enrolled' };
  }

  // Parent read access: must have at least one child enrolled
  if (req.user.role === 'PARENT') {
    if (context.enrolledCourseIds?.includes(courseId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'None of your children are enrolled in this course' };
  }

  return { allowed: false, reason: 'Access denied' };
}

/**
 * OBJECT-LEVEL AUTHORIZATION: Live Class Access Check
 * Enforces join vs manage boundaries for Zoom sessions
 */
export async function verifyLiveClassAccess(
  req: SecurityContextRequest,
  liveClassId: string,
  manageMode = false
): Promise<{ allowed: boolean; reason?: string }> {
  if (!req.user) {
    return { allowed: false, reason: 'Unauthenticated' };
  }

  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    return { allowed: true };
  }

  const liveClass = await prisma.liveClass.findUnique({
    where: { id: liveClassId },
    include: { course: true },
  });

  if (!liveClass) {
    return { allowed: false, reason: 'Live class not found' };
  }

  const context = await resolveAuthContext(req);

  // Teacher manage or host
  if (req.user.role === 'TEACHER') {
    if (liveClass.teacherId === context.teacherProfileId || liveClass.course.teacherId === context.teacherProfileId) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Teachers can only manage live classes assigned to them' };
  }

  // Students and Parents cannot manage live classes
  if (manageMode) {
    return { allowed: false, reason: 'Only administrators and assigned teachers can manage live classes' };
  }

  // Student join access: must be enrolled in the course
  if (req.user.role === 'STUDENT') {
    if (context.enrolledCourseIds?.includes(liveClass.courseId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Student is not enrolled in the course for this live class' };
  }

  // Parent view access: at least one child must be enrolled
  if (req.user.role === 'PARENT') {
    if (context.enrolledCourseIds?.includes(liveClass.courseId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'None of your children are enrolled in the course for this live class' };
  }

  return { allowed: false, reason: 'Access denied' };
}

/**
 * OBJECT-LEVEL AUTHORIZATION: Assignment & Submission Check
 */
export async function verifySubmissionAccess(
  req: SecurityContextRequest,
  submissionId: string,
  action: 'submit' | 'grade' | 'view'
): Promise<{ allowed: boolean; reason?: string }> {
  if (!req.user) {
    return { allowed: false, reason: 'Unauthenticated' };
  }

  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    return { allowed: true };
  }

  const submission = await prisma.assignmentSubmission.findUnique({
    where: { id: submissionId },
    include: {
      student: true,
      assignment: { include: { course: true } },
    },
  });

  if (!submission) {
    return { allowed: false, reason: 'Submission not found' };
  }

  const context = await resolveAuthContext(req);

  if (action === 'grade') {
    if (req.user.role !== 'TEACHER') {
      return { allowed: false, reason: 'Only teachers and admins can grade submissions' };
    }
    if (submission.assignment.course.teacherId === context.teacherProfileId) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Teachers can only grade submissions for their assigned courses' };
  }

  if (req.user.role === 'STUDENT') {
    if (submission.studentId === context.studentProfileId) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'IDOR Violation: Students cannot view other students submissions' };
  }

  if (req.user.role === 'PARENT') {
    if (context.childStudentIds?.includes(submission.studentId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'IDOR Violation: Parents can only view submissions from their own children' };
  }

  if (req.user.role === 'TEACHER') {
    if (submission.assignment.course.teacherId === context.teacherProfileId) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Teachers can only view submissions for their assigned courses' };
  }

  return { allowed: false, reason: 'Access denied' };
}

/**
 * OBJECT-LEVEL AUTHORIZATION: Financial / Payment Check
 */
export async function verifyPaymentAccess(
  req: SecurityContextRequest,
  paymentId: string
): Promise<{ allowed: boolean; reason?: string }> {
  if (!req.user) {
    return { allowed: false, reason: 'Unauthenticated' };
  }

  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    return { allowed: true };
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      user: true,
      enrollment: {
        include: {
          student: true,
        },
      },
    },
  });

  if (!payment) {
    return { allowed: false, reason: 'Payment record not found' };
  }

  // Direct owner of payment
  if (payment.userId === req.user.id) {
    return { allowed: true };
  }

  const context = await resolveAuthContext(req);

  // Student linked to enrollment
  if (req.user.role === 'STUDENT' && payment.enrollment?.studentId === context.studentProfileId) {
    return { allowed: true };
  }

  // Parent whose child is linked
  if (req.user.role === 'PARENT' && payment.enrollment && context.childStudentIds?.includes(payment.enrollment.studentId)) {
    return { allowed: true };
  }

  return { allowed: false, reason: 'IDOR Violation: Not authorized to view this payment' };
}

import { AuditService } from '../services/audit.service';

/**
 * Audit Logging Helper (powered by production-grade AuditService)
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
