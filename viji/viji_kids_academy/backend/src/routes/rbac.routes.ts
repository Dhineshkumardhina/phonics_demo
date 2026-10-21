import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken } from '../middleware/auth';
import {
  Permissions,
  requirePermission,
  SecurityContextRequest,
  resolveAuthContext,
  verifyStudentAccess,
  verifyCourseAccess,
  verifyLiveClassAccess,
  logAudit,
} from '../middleware/rbac';
import {
  Role,
  CourseLevel,
  EnrollmentStatus,
  AttendanceStatus,
  SubmissionStatus,
  PaymentStatus,
} from '@prisma/client';

export const rbacRouter = Router();

// Apply authentication to all RBAC routes (/admin, /teacher, /student, /parent, /rbac)
rbacRouter.use(['/admin', '/teacher', '/student', '/parent', '/rbac'], authenticateToken);

// =========================================================================
// 1. SUPER_ADMIN & ADMIN ENDPOINTS
// =========================================================================

/**
 * Manage Users: List users (filtered optionally by role)
 */
rbacRouter.get(
  '/admin/users',
  requirePermission(Permissions.MANAGE_USERS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const { role } = req.query;
      const where: any = {};
      if (role && typeof role === 'string' && Object.values(Role).includes(role as Role)) {
        where.role = role as Role;
      }

      const users = await prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          phone: true,
          isActive: true,
          createdAt: true,
          student: { select: { id: true, studentIdNumber: true, gradeOrLevel: true } },
          teacher: { select: { id: true, specialization: true, status: true } },
          parent: { select: { id: true, alternatePhone: true, students: { select: { id: true, studentIdNumber: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'LIST_USERS',
        entityType: 'User',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({ success: true, data: users });
    } catch (err) {
      console.error('Error fetching users:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch users' });
    }
  }
);

/**
 * Manage Users: Update user role
 */
rbacRouter.patch(
  '/admin/users/:id/role',
  requirePermission(Permissions.MANAGE_USERS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { role } = req.body;

      // Prevent self-role modification
      if (req.user?.id === id) {
        res.status(400).json({ success: false, code: 'CANNOT_MODIFY_OWN_ROLE', message: 'Users cannot change their own roles' });
        return;
      }

      if (!role || !Object.values(Role).includes(role as Role)) {
        res.status(400).json({ success: false, message: 'Valid role is required (SUPER_ADMIN, TEACHER, PARENT, STUDENT)' });
        return;
      }

      // Privilege Escalation Defense: Only SUPER_ADMIN can assign SUPER_ADMIN role (checked upfront)
      if (req.user?.role !== 'SUPER_ADMIN' && role === 'SUPER_ADMIN') {
        res.status(403).json({
          success: false,
          code: 'PRIVILEGE_ESCALATION_FORBIDDEN',
          message: 'Only Super Administrators can assign the SUPER_ADMIN role',
        });
        return;
      }

      // Look up target user to check current role
      let targetUserRole: string | null = null;
      try {
        const targetUser = await prisma.user.findUnique({ where: { id }, select: { role: true } });
        if (targetUser) targetUserRole = targetUser.role;
      } catch {}

      if (!targetUserRole) {
        const { devFallbackStore } = await import('../utils/devFallbackStore');
        const fb = devFallbackStore.findUserById(id);
        if (fb) targetUserRole = fb.role;
      }

      if (!targetUserRole) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      // Defense: Non-superadmins cannot modify a SUPER_ADMIN or ADMIN account
      if (req.user?.role !== 'SUPER_ADMIN') {
        if (targetUserRole === 'SUPER_ADMIN') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_TARGET_ROLE',
            message: 'Administrators cannot modify Super Administrator accounts',
          });
          return;
        }

        if (targetUserRole === 'ADMIN') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_TARGET_ROLE',
            message: 'Only Super Administrators can modify Administrator roles',
          });
          return;
        }
      }

      let updated: any = null;
      try {
        updated = await prisma.user.update({
          where: { id },
          data: { role: role as Role },
          select: { id: true, email: true, name: true, role: true },
        });
      } catch {
        const { devFallbackStore } = await import('../utils/devFallbackStore');
        const fb = devFallbackStore.findUserById(id);
        if (fb) {
          fb.role = role;
          updated = { id: fb.id, email: fb.email, name: fb.name, role: fb.role };
        }
      }

      await logAudit({
        userId: req.user!.id,
        action: 'UPDATE_USER_ROLE',
        entityType: 'User',
        entityId: id,
        details: { newRole: role },
      });

      res.json({ success: true, data: updated, message: `User role updated to ${role}` });
    } catch (err) {
      console.error('Error updating user role:', err);
      res.status(500).json({ success: false, message: 'Failed to update user role' });
    }
  }
);

/**
 * Manage Users: Delete user
 */
rbacRouter.delete(
  '/admin/users/:id',
  requirePermission(Permissions.MANAGE_USERS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;

      // Prevent self-deletion
      if (req.user!.id === id) {
        res.status(400).json({ success: false, message: 'Cannot delete own account' });
        return;
      }

      let targetUserRole: string | null = null;
      try {
        const targetUser = await prisma.user.findUnique({ where: { id }, select: { role: true } });
        if (targetUser) targetUserRole = targetUser.role;
      } catch {}

      if (!targetUserRole) {
        const { devFallbackStore } = await import('../utils/devFallbackStore');
        const fb = devFallbackStore.findUserById(id);
        if (fb) targetUserRole = fb.role;
      }

      if (!targetUserRole) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      if (req.user?.role !== 'SUPER_ADMIN') {
        if (targetUserRole === 'SUPER_ADMIN') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_TARGET_ROLE',
            message: 'Administrators cannot delete Super Administrator accounts',
          });
          return;
        }

        if (targetUserRole === 'ADMIN') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_TARGET_ROLE',
            message: 'Only Super Administrators can delete Administrator accounts',
          });
          return;
        }
      }

      await prisma.user.delete({ where: { id } });

      await logAudit({
        userId: req.user!.id,
        action: 'DELETE_USER',
        entityType: 'User',
        entityId: id,
      });

      res.json({ success: true, message: 'User deleted successfully' });
    } catch (err) {
      console.error('Error deleting user:', err);
      res.status(500).json({ success: false, message: 'Failed to delete user' });
    }
  }
);

/**
 * Manage Courses: Create Course
 */
rbacRouter.post(
  '/admin/courses',
  requirePermission(Permissions.MANAGE_COURSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const { code, title, description, level, fee, teacherId } = req.body;
      if (!code || !title || !fee) {
        res.status(400).json({ success: false, message: 'Course code, title, and fee are required' });
        return;
      }

      const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;

      const course = await prisma.course.create({
        data: {
          code: code.trim().toUpperCase(),
          title: title.trim(),
          slug,
          description: description || null,
          level: (level as CourseLevel) || CourseLevel.BEGINNER,
          fee,
          teacherId: teacherId || null,
          isPublished: true,
        },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'CREATE_COURSE',
        entityType: 'Course',
        entityId: course.id,
        details: { code, title },
      });

      res.status(201).json({ success: true, data: course });
    } catch (err: any) {
      console.error('Error creating course:', err);
      res.status(500).json({ success: false, message: err.message || 'Failed to create course' });
    }
  }
);

/**
 * Manage Courses: Assign Teacher to Course
 */
rbacRouter.post(
  '/admin/courses/:id/assign-teacher',
  requirePermission(Permissions.MANAGE_COURSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { teacherId } = req.body;

      const course = await prisma.course.update({
        where: { id },
        data: { teacherId: teacherId || null },
        include: { teacher: { include: { user: true } } },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'ASSIGN_TEACHER_COURSE',
        entityType: 'Course',
        entityId: id,
        details: { teacherId },
      });

      res.json({ success: true, data: course, message: 'Teacher assigned to course successfully' });
    } catch (err) {
      console.error('Error assigning teacher:', err);
      res.status(500).json({ success: false, message: 'Failed to assign teacher' });
    }
  }
);

/**
 * Manage Parents: List Parents and children
 */
rbacRouter.get(
  '/admin/parents',
  requirePermission(Permissions.MANAGE_PARENTS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const parents = await prisma.parent.findMany({
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          students: {
            include: {
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ success: true, data: parents });
    } catch (err) {
      console.error('Error fetching parents:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch parents' });
    }
  }
);

/**
 * Manage Parents: Link child to parent
 */
rbacRouter.post(
  '/admin/parents/:parentId/link-child/:studentId',
  requirePermission(Permissions.MANAGE_PARENTS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const parentId = req.params.parentId as string;
      const studentId = req.params.studentId as string;

      const updatedStudent = await prisma.student.update({
        where: { id: studentId },
        data: { parentId },
        include: { user: true, parent: { include: { user: true } } },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'LINK_PARENT_CHILD',
        entityType: 'Student',
        entityId: studentId,
        details: { parentId },
      });

      res.json({ success: true, data: updatedStudent, message: 'Child successfully linked to parent' });
    } catch (err) {
      console.error('Error linking child to parent:', err);
      res.status(500).json({ success: false, message: 'Failed to link child to parent' });
    }
  }
);

/**
 * View Reports: Academy Overview
 */
rbacRouter.get(
  '/admin/reports/overview',
  requirePermission(Permissions.VIEW_REPORTS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const [
        totalUsers,
        totalStudents,
        totalTeachers,
        totalCourses,
        totalEnrollments,
        totalCompletedPayments,
        recentPayments,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.student.count(),
        prisma.teacher.count(),
        prisma.course.count(),
        prisma.enrollment.count({ where: { status: EnrollmentStatus.ACTIVE } }),
        prisma.payment.aggregate({
          where: { status: PaymentStatus.COMPLETED },
          _sum: { amount: true },
          _count: true,
        }),
        prisma.payment.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: { user: true },
        }),
      ]);

      res.json({
        success: true,
        data: {
          metrics: {
            totalUsers,
            totalStudents,
            totalTeachers,
            totalCourses,
            activeEnrollments: totalEnrollments,
            totalRevenue: Number(totalCompletedPayments._sum.amount || 0),
            completedTransactionsCount: totalCompletedPayments._count,
          },
          recentPayments: recentPayments.map((p) => ({
            id: p.id,
            userName: p.user.name,
            amount: Number(p.amount),
            status: p.status,
            date: p.createdAt.toISOString(),
          })),
        },
      });
    } catch (err) {
      console.error('Error fetching reports:', err);
      res.status(500).json({ success: false, message: 'Failed to generate report overview' });
    }
  }
);

/**
 * View Audit Logs
 */
rbacRouter.get(
  '/admin/audit-logs',
  requirePermission(Permissions.VIEW_AUDIT_LOGS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const logs = await prisma.auditLog.findMany({
        take: 50,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });

      res.json({ success: true, data: logs });
    } catch (err) {
      console.error('Error fetching audit logs:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
    }
  }
);

// =========================================================================
// 2. TEACHER ENDPOINTS (Strictly Scoped & IDOR Protected)
// =========================================================================

/**
 * Teacher: View Assigned Courses
 */
rbacRouter.get(
  '/teacher/courses',
  requirePermission(Permissions.VIEW_ASSIGNED_COURSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);
      if (!context.teacherProfileId) {
        res.status(403).json({ success: false, message: 'Teacher profile not found' });
        return;
      }

      const courses = await prisma.course.findMany({
        where: { teacherId: context.teacherProfileId },
        include: {
          _count: { select: { enrollments: true, modules: true, liveClasses: true, assignments: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ success: true, data: courses });
    } catch (err) {
      console.error('Error fetching teacher courses:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch assigned courses' });
    }
  }
);

/**
 * Teacher: View Enrolled Students for Assigned Courses
 * BOLA Check: Teachers can NOT view students outside their assigned courses!
 */
rbacRouter.get(
  '/teacher/students',
  requirePermission(Permissions.VIEW_ASSIGNED_STUDENTS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);
      if (!context.teacherProfileId) {
        res.status(403).json({ success: false, message: 'Teacher profile not found' });
        return;
      }

      // Query only students enrolled in courses taught by this teacher
      const enrollments = await prisma.enrollment.findMany({
        where: {
          course: { teacherId: context.teacherProfileId },
          status: EnrollmentStatus.ACTIVE,
        },
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true, phone: true } },
              parent: { include: { user: { select: { name: true, phone: true } } } },
            },
          },
          course: { select: { id: true, title: true, code: true } },
        },
      });

      // Deduplicate students across multiple courses taught by same teacher
      const studentMap = new Map<string, any>();
      enrollments.forEach((e) => {
        if (!studentMap.has(e.student.id)) {
          studentMap.set(e.student.id, {
            id: e.student.id,
            studentIdNumber: e.student.studentIdNumber,
            name: e.student.user.name,
            email: e.student.user.email,
            phone: e.student.user.phone,
            parentName: e.student.parent?.user?.name || 'N/A',
            gradeOrLevel: e.student.gradeOrLevel,
            enrolledCourses: [e.course.title],
          });
        } else {
          studentMap.get(e.student.id).enrolledCourses.push(e.course.title);
        }
      });

      res.json({ success: true, data: Array.from(studentMap.values()) });
    } catch (err) {
      console.error('Error fetching teacher students:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch assigned students' });
    }
  }
);

/**
 * Teacher: View Relevant Student Progress
 * IDOR/BOLA Protection: verifies student is enrolled in teacher's course
 */
rbacRouter.get(
  '/teacher/students/:studentId/progress',
  requirePermission(Permissions.VIEW_ASSIGNED_STUDENT_PROGRESS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const studentId = req.params.studentId as string;
      const check = await verifyStudentAccess(req, studentId);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'BOLA_VIOLATION', message: check.reason });
        return;
      }

      const context = await resolveAuthContext(req);

      const [student, attendances, submissions] = await Promise.all([
        prisma.student.findUnique({
          where: { id: studentId },
          include: {
            user: { select: { name: true, email: true } },
            enrollments: {
              where: req.user!.role === 'TEACHER' ? { course: { teacherId: context.teacherProfileId } } : {},
              include: { course: true },
            },
          },
        }),
        prisma.attendance.findMany({
          where: {
            studentId,
            ...(req.user!.role === 'TEACHER'
              ? { liveClass: { course: { teacherId: context.teacherProfileId } } }
              : {}),
          },
          include: { liveClass: true },
        }),
        prisma.assignmentSubmission.findMany({
          where: {
            studentId,
            ...(req.user!.role === 'TEACHER'
              ? { assignment: { course: { teacherId: context.teacherProfileId } } }
              : {}),
          },
          include: { assignment: true },
        }),
      ]);

      if (!student) {
        res.status(404).json({ success: false, message: 'Student not found' });
        return;
      }

      res.json({
        success: true,
        data: {
          student: {
            id: student.id,
            studentIdNumber: student.studentIdNumber,
            name: student.user.name,
            gradeOrLevel: student.gradeOrLevel,
          },
          enrolledCourses: student.enrollments.map((e) => ({
            id: e.course.id,
            title: e.course.title,
            enrolledAt: e.enrolledAt,
          })),
          attendanceStats: {
            totalSessions: attendances.length,
            present: attendances.filter((a) => a.status === AttendanceStatus.PRESENT).length,
            absent: attendances.filter((a) => a.status === AttendanceStatus.ABSENT).length,
          },
          submissions: submissions.map((s) => ({
            id: s.id,
            assignmentTitle: s.assignment.title,
            status: s.status,
            score: s.score ? Number(s.score) : null,
            feedback: s.feedback,
            submittedAt: s.submittedAt,
          })),
        },
      });
    } catch (err) {
      console.error('Error fetching student progress:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch student progress' });
    }
  }
);

/**
 * Teacher: Manage Lessons for Assigned Courses
 * IDOR check: Teacher can only create lesson for their own assigned course
 */
rbacRouter.post(
  '/teacher/courses/:courseId/lessons',
  requirePermission(Permissions.MANAGE_ASSIGNED_LESSONS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const check = await verifyCourseAccess(req, courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'BOLA_VIOLATION', message: check.reason });
        return;
      }

      const { title, content, videoUrl, audioUrl, durationMinutes, moduleId } = req.body;
      if (!title) {
        res.status(400).json({ success: false, message: 'Lesson title is required' });
        return;
      }

      // Find or create default module for course
      let targetModuleId = moduleId;
      if (!targetModuleId) {
        let firstModule = await prisma.courseModule.findFirst({ where: { courseId } });
        if (!firstModule) {
          firstModule = await prisma.courseModule.create({
            data: { courseId, title: 'Module 1: Phonics Fundamentals', orderIndex: 1 },
          });
        }
        targetModuleId = firstModule.id;
      }

      const lesson = await prisma.lesson.create({
        data: {
          moduleId: targetModuleId,
          title: title.trim(),
          content: content || null,
          videoUrl: videoUrl || null,
          audioUrl: audioUrl || null,
          durationMinutes: durationMinutes ? parseInt(durationMinutes, 10) : 30,
        },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'CREATE_LESSON',
        entityType: 'Lesson',
        entityId: lesson.id,
        details: { courseId, title },
      });

      res.status(201).json({ success: true, data: lesson });
    } catch (err) {
      console.error('Error creating lesson:', err);
      res.status(500).json({ success: false, message: 'Failed to create lesson' });
    }
  }
);

/**
 * Teacher: Record Attendance for Assigned Live Class
 */
rbacRouter.post(
  '/teacher/classes/:classId/attendance',
  requirePermission(Permissions.RECORD_ATTENDANCE),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const classId = req.params.classId as string;
      const check = await verifyLiveClassAccess(req, classId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'BOLA_VIOLATION', message: check.reason });
        return;
      }

      const { studentId, status, notes } = req.body;
      if (!studentId || !status) {
        res.status(400).json({ success: false, message: 'Student ID and attendance status are required' });
        return;
      }

      const attendance = await prisma.attendance.upsert({
        where: {
          liveClassId_studentId: {
            liveClassId: classId,
            studentId,
          },
        },
        update: {
          status: status as AttendanceStatus,
          notes: notes || null,
        },
        create: {
          liveClassId: classId,
          studentId,
          status: status as AttendanceStatus,
          notes: notes || null,
        },
      });

      res.json({ success: true, data: attendance, message: 'Attendance recorded successfully' });
    } catch (err) {
      console.error('Error recording attendance:', err);
      res.status(500).json({ success: false, message: 'Failed to record attendance' });
    }
  }
);

// =========================================================================
// 3. PARENT ENDPOINTS (Strictly Scoped & IDOR Protected)
// =========================================================================

/**
 * Parent: View Own Children
 * IDOR Protection: returns ONLY children where parentId === parent.id
 */
rbacRouter.get(
  '/parent/children',
  requirePermission(Permissions.VIEW_OWN_CHILDREN),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);
      if (!context.parentProfileId) {
        res.status(403).json({ success: false, message: 'Parent profile not found' });
        return;
      }

      const children = await prisma.student.findMany({
        where: { parentId: context.parentProfileId },
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          enrollments: {
            include: { course: true },
          },
        },
      });

      const data = children.map((c) => ({
        id: c.id,
        studentIdNumber: c.studentIdNumber,
        name: c.user.name,
        age: c.age,
        gradeOrLevel: c.gradeOrLevel,
        enrolledCourses: c.enrollments.map((e) => ({
          id: e.course.id,
          title: e.course.title,
          code: e.course.code,
          status: e.status,
        })),
      }));

      res.json({ success: true, data });
    } catch (err) {
      console.error('Error fetching parent children:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch registered children' });
    }
  }
);

/**
 * Parent: View Child's Attendance
 * IDOR Check: Parent A cannot view Parent B's child attendance!
 */
rbacRouter.get(
  '/parent/children/:studentId/attendance',
  requirePermission(Permissions.VIEW_CHILDREN_ATTENDANCE),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const studentId = req.params.studentId as string;
      const check = await verifyStudentAccess(req, studentId);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: check.reason });
        return;
      }

      const attendances = await prisma.attendance.findMany({
        where: { studentId },
        include: {
          liveClass: {
            include: { course: true, teacher: { include: { user: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ success: true, data: attendances });
    } catch (err) {
      console.error('Error fetching child attendance:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch child attendance' });
    }
  }
);

/**
 * Parent: View Payments / Invoices
 * IDOR Check: Parent can only view invoices linked to their user account
 */
rbacRouter.get(
  '/parent/invoices',
  requirePermission(Permissions.VIEW_PAYMENTS_INVOICES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);

      const payments = await prisma.payment.findMany({
        where: {
          OR: [
            { userId: req.user!.id },
            {
              enrollment: {
                student: { parentId: context.parentProfileId },
              },
            },
          ],
        },
        include: {
          enrollment: {
            include: {
              course: true,
              student: { include: { user: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const data = payments.map((p) => ({
        id: p.id,
        invoiceNumber: p.invoiceNumber || `INV-${p.id.slice(0, 8).toUpperCase()}`,
        studentName: p.enrollment?.student?.user?.name || 'Child',
        courseName: p.enrollment?.course?.title || 'Phonics Course',
        amount: Number(p.amount),
        currency: p.currency,
        status: p.status,
        provider: p.provider,
        transactionReference: p.transactionReference,
        date: p.paymentDate?.toISOString() || p.createdAt.toISOString(),
      }));

      res.json({ success: true, data });
    } catch (err) {
      console.error('Error fetching invoices:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch invoices' });
    }
  }
);

// =========================================================================
// 4. STUDENT ENDPOINTS (Strictly Scoped & IDOR Protected)
// =========================================================================

/**
 * Student: View Enrolled Courses
 */
rbacRouter.get(
  '/student/courses',
  requirePermission(Permissions.VIEW_ENROLLED_COURSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);
      if (!context.studentProfileId) {
        res.status(403).json({ success: false, message: 'Student profile not found' });
        return;
      }

      const enrollments = await prisma.enrollment.findMany({
        where: {
          studentId: context.studentProfileId,
          status: EnrollmentStatus.ACTIVE,
        },
        include: {
          course: {
            include: {
              teacher: { include: { user: { select: { name: true } } } },
              modules: {
                include: {
                  lessons: { select: { id: true, title: true, durationMinutes: true, isFreePreview: true } },
                },
              },
            },
          },
        },
      });

      res.json({ success: true, data: enrollments.map((e) => e.course) });
    } catch (err) {
      console.error('Error fetching student courses:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch enrolled courses' });
    }
  }
);

/**
 * Student: View Lessons for a Course
 * IDOR Check: Student must be actively enrolled in the course
 */
rbacRouter.get(
  '/student/courses/:courseId/lessons',
  requirePermission(Permissions.VIEW_LESSONS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const check = await verifyCourseAccess(req, courseId, false);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: check.reason });
        return;
      }

      const modules = await prisma.courseModule.findMany({
        where: { courseId },
        include: {
          lessons: {
            select: {
              id: true,
              title: true,
              content: true,
              videoUrl: true,
              audioUrl: true,
              durationMinutes: true,
              orderIndex: true,
              isFreePreview: true,
            },
            orderBy: { orderIndex: 'asc' },
          },
        },
        orderBy: { orderIndex: 'asc' },
      });

      res.json({ success: true, data: modules });
    } catch (err) {
      console.error('Error fetching course lessons:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch lessons' });
    }
  }
);

/**
 * Student: Join Permitted Live Classes
 * IDOR Check: Only returns classes for courses the student is actively enrolled in
 */
rbacRouter.get(
  '/student/classes',
  requirePermission(Permissions.JOIN_PERMITTED_LIVE_CLASSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);
      if (!context.studentProfileId) {
        res.status(403).json({ success: false, message: 'Student profile not found' });
        return;
      }

      const classes = await prisma.liveClass.findMany({
        where: {
          courseId: { in: context.enrolledCourseIds || [] },
        },
        include: {
          course: { select: { title: true, code: true } },
          teacher: { include: { user: { select: { name: true } } } },
        },
        orderBy: { scheduledStart: 'asc' },
      });

      res.json({ success: true, data: classes });
    } catch (err) {
      console.error('Error fetching student live classes:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch live classes' });
    }
  }
);

/**
 * Student: Submit Assignment
 * IDOR Check: Student can only submit for themselves and must be enrolled in course
 */
rbacRouter.post(
  '/student/assignments/:assignmentId/submit',
  requirePermission(Permissions.SUBMIT_ASSIGNMENTS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const assignmentId = req.params.assignmentId as string;
      const context = await resolveAuthContext(req);
      if (!context.studentProfileId) {
        res.status(403).json({ success: false, message: 'Student profile not found' });
        return;
      }

      const assignment = await prisma.assignment.findUnique({
        where: { id: assignmentId },
      });

      if (!assignment) {
        res.status(404).json({ success: false, message: 'Assignment not found' });
        return;
      }

      // Check course enrollment
      const enrolled = context.enrolledCourseIds?.includes(assignment.courseId);
      if (!enrolled) {
        res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: 'You are not enrolled in the course for this assignment' });
        return;
      }

      const { submissionText, fileUrl, audioRecordingUrl } = req.body;

      const submission = await prisma.assignmentSubmission.upsert({
        where: {
          assignmentId_studentId: {
            assignmentId,
            studentId: context.studentProfileId,
          },
        },
        update: {
          submissionText: submissionText || null,
          fileUrl: fileUrl || null,
          audioRecordingUrl: audioRecordingUrl || null,
          status: SubmissionStatus.SUBMITTED,
          submittedAt: new Date(),
        },
        create: {
          assignmentId,
          studentId: context.studentProfileId,
          submissionText: submissionText || null,
          fileUrl: fileUrl || null,
          audioRecordingUrl: audioRecordingUrl || null,
          status: SubmissionStatus.SUBMITTED,
        },
      });

      res.status(201).json({ success: true, data: submission, message: 'Assignment submitted successfully' });
    } catch (err) {
      console.error('Error submitting assignment:', err);
      res.status(500).json({ success: false, message: 'Failed to submit assignment' });
    }
  }
);

/**
 * Student: View Own Progress & Attendance
 * IDOR Protection: strictly limited to the authenticated student's own ID
 */
rbacRouter.get(
  '/student/progress',
  requirePermission(Permissions.VIEW_OWN_PROGRESS),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const context = await resolveAuthContext(req);
      if (!context.studentProfileId) {
        res.status(403).json({ success: false, message: 'Student profile not found' });
        return;
      }

      const [attendances, submissions] = await Promise.all([
        prisma.attendance.findMany({
          where: { studentId: context.studentProfileId },
          include: { liveClass: true },
        }),
        prisma.assignmentSubmission.findMany({
          where: { studentId: context.studentProfileId },
          include: { assignment: true },
        }),
      ]);

      res.json({
        success: true,
        data: {
          totalClassesAttended: attendances.filter((a) => a.status === AttendanceStatus.PRESENT).length,
          totalSubmissions: submissions.length,
          gradedSubmissions: submissions.filter((s) => s.status === SubmissionStatus.GRADED).length,
          recentAttendance: attendances.slice(0, 10),
          recentSubmissions: submissions.slice(0, 10),
        },
      });
    } catch (err) {
      console.error('Error fetching student progress:', err);
      res.status(500).json({ success: false, message: 'Failed to fetch personal progress' });
    }
  }
);
