import { Router, Request, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { verifyStudentAccess, verifyLiveClassAccess, resolveAuthContext } from '../middleware/rbac';
import { matchesTeacherName } from '../utils/teacherMatcher';
import { Role, StudentStatus, TeacherStatus, LiveClassStatus, PaymentStatus, CourseLevel, EnrollmentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { AuditService } from '../services/audit.service';

export const managementRouter = Router();
const fallbackPhone = process.env.DEMO_MODE === 'true' ? '' : '8220853392';

// ==========================================
// 1. STUDENTS MANAGEMENT
// ==========================================

// GET /api/students (Admin & Teachers Only - Teachers scoped to their assigned students)
managementRouter.get('/students', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const students = await prisma.student.findMany({
      include: {
        user: true,
        parent: {
          include: {
            user: true
          }
        },
        enrollments: {
          include: {
            course: {
              include: {
                teacher: {
                  include: {
                    user: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const fallbackStudents = devFallbackStore.getStudents();

    let data = students.map(s => {
      const fb = fallbackStudents.find(fs => fs.id === s.id || fs.studentId === s.studentIdNumber);
      const enrolledTeacher = s.enrollments?.find(e => (e as any).course?.teacher?.user?.name)?.course?.teacher?.user?.name;
      const assigned = fb?.teacherAssigned || enrolledTeacher || 'Viji';
      const enrollmentTeacherId = s.enrollments?.find(e => (e as any).course?.teacherId)?.course?.teacherId;
      return {
        id: s.id,
        studentId: s.studentIdNumber,
        userId: s.userId,
        name: s.user.name,
        email: s.user.email,
        parentName: s.parent?.user?.name || 'Parent',
        parentId: s.parentId || null,
        parentEmail: s.parent?.user?.email || null,
        parentPhone: s.parent?.user?.phone || s.parent?.alternatePhone || null,
        hasParentAccount: Boolean(s.parentId),
        age: s.age || '5 years',
        phone: s.user.phone || s.parent?.alternatePhone || fallbackPhone,
        level: s.gradeOrLevel || 'LEVEL_1',
        teacherAssigned: assigned,
        enrollmentTeacherId,
        feeStatus: fb?.feeStatus || 'PAID',
        joinedDate: s.createdAt.toISOString().split('T')[0],
        createdAt: s.createdAt.toISOString()
      };
    });

    // Merge any students stored in devFallbackStore that are not in Prisma database
    const existingIds = new Set(data.map(s => s.id));
    const existingStudentIds = new Set(data.map(s => s.studentId));
    for (const fb of fallbackStudents) {
      if (!existingIds.has(fb.id) && !existingStudentIds.has(fb.studentId)) {
        data.push({
          id: fb.id,
          studentId: fb.studentId,
          userId: fb.userId || fb.id,
          name: fb.name,
          email: fb.email,
          parentName: fb.parentName || 'Parent',
          parentId: fb.parentId || null,
          parentEmail: fb.parentEmail || null,
          parentPhone: fb.parentPhone || fb.phone || null,
          hasParentAccount: Boolean(fb.parentId),
          age: fb.age || '5 years',
          phone: fb.phone || fallbackPhone,
          level: fb.level || 'LEVEL_1',
          teacherAssigned: fb.teacherAssigned || 'Viji',
          enrollmentTeacherId: undefined,
          feeStatus: fb.feeStatus || 'PAID',
          joinedDate: fb.joinedDate || new Date().toISOString().split('T')[0],
          createdAt: fb.createdAt || new Date().toISOString()
        });
      }
    }

    // Teachers only see their assigned students or students in their courses
    if (req.user?.role === 'TEACHER') {
      const teacherName = (req.user?.name || '').trim();
      const context = await resolveAuthContext(req as any).catch(() => ({} as any));
      const teacherProfileId = context?.teacherProfileId;
      const assignedCourseIds = context?.assignedCourseIds || [];

      data = data.filter(s => {
        const matchesTeacher = matchesTeacherName(s.teacherAssigned, teacherName);
        const matchesCourse = Boolean(
          (s.level && assignedCourseIds.includes(s.level)) ||
          (teacherProfileId && (s as any).enrollmentTeacherId === teacherProfileId)
        );
        return matchesTeacher || matchesCourse;
      });
    }

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for students, returning fallback students');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    let fallbackData: any[] = devFallbackStore.getStudents();
    if (req.user?.role === 'TEACHER') {
      const teacherName = (req.user?.name || '').trim();
      fallbackData = fallbackData.filter(s => matchesTeacherName(s.teacherAssigned, teacherName));
    }
    res.json({ success: true, data: fallbackData });
  }
});

// GET /api/students/:id (IDOR Protected: checks if Student, Parent, Teacher or Admin has permission)
managementRouter.get('/students/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const check = await verifyStudentAccess(req as any, id);
    if (!check.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: check.reason });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        parent: { include: { user: { select: { name: true, phone: true, email: true } } } },
        enrollments: { include: { course: true } }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    res.json({ success: true, data: student });
  } catch {
    console.warn('Database query unavailable for student details, checking fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const stu = devFallbackStore.getStudents().find(s => s.id === req.params.id);
    if (stu) {
      res.json({ success: true, data: stu });
    } else {
      res.status(404).json({ success: false, message: 'Student not found' });
    }
  }
});

// POST /api/students (Teachers, Admins & Super Admins can create student login & profile)
managementRouter.post('/students', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { studentId, name, parentName, parentId, email, password, age, phone, level, teacherAssigned, feeStatus } = req.body;
    if (!name || !name.trim()) {
      res.status(400).json({ success: false, message: 'Student Name is required' });
      return;
    }

    let resolvedParentId: string | null = null;
    if (parentId) {
      const p = await prisma.parent.findFirst({
        where: { OR: [{ id: parentId }, { userId: parentId }] }
      });
      if (p) resolvedParentId = p.id;
    }

    const sid = studentId ? studentId.trim().toUpperCase() : `VKA-2026-00${Math.floor(10 + Math.random() * 90)}`;
    const studentEmail = email ? email.toLowerCase().trim() : `student.${Date.now()}@example.com`;
    const plainPassword = password || 'Student@123';
    const passwordHash = await bcrypt.hash(plainPassword, 10);
    const assignedTeacher = teacherAssigned && teacherAssigned.trim()
      ? teacherAssigned.trim()
      : (req.user?.role === 'TEACHER' ? req.user.name : 'Viji');

    const newUser = await prisma.user.create({
      data: {
        email: studentEmail,
        passwordHash,
        name: name.trim(),
        role: Role.STUDENT,
        phone: phone || fallbackPhone,
        student: {
          create: {
            studentIdNumber: sid,
            age: age || '5 years',
            gradeOrLevel: level || 'LEVEL_1',
            currentStatus: StudentStatus.ACTIVE,
            ...(resolvedParentId ? { parentId: resolvedParentId } : {})
          }
        }
      },
      include: {
        student: true
      }
    });

    const createdStudent = newUser.student!;

    // Auto-enroll in teacher's course or appropriate level course
    try {
      const teacherProfile = await prisma.teacher.findFirst({
        where: {
          OR: [
            { id: assignedTeacher },
            { user: { name: assignedTeacher } },
            { user: { email: assignedTeacher } }
          ]
        },
        include: { user: true, courses: true }
      });

      const courseLevel = level === 'LEVEL_2' ? CourseLevel.INTERMEDIATE : CourseLevel.BEGINNER;
      const targetCourse = teacherProfile?.courses?.[0] || await prisma.course.findFirst({
        where: {
          OR: [
            { level: courseLevel },
            ...(teacherProfile ? [{ teacherId: teacherProfile.id }] : [])
          ]
        }
      });

      if (targetCourse) {
        await prisma.enrollment.create({
          data: {
            studentId: createdStudent.id,
            courseId: targetCourse.id,
            status: EnrollmentStatus.ACTIVE
          }
        });
      }
    } catch (enrollErr) {
      console.warn('Could not auto-enroll student in teacher course:', enrollErr);
    }

    // Record in fallback store so teacherAssigned & fee overrides are immediately available
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.addStudent({
      id: createdStudent.id,
      studentId: sid,
      userId: newUser.id,
      name: newUser.name,
      email: newUser.email,
      parentName: (parentName || 'Parent').trim(),
      parentId: createdStudent.parentId,
      parentEmail: null,
      parentPhone: null,
      parentUserId: null,
      age: createdStudent.age || '5 years',
      phone: newUser.phone || fallbackPhone,
      level: createdStudent.gradeOrLevel || 'LEVEL_1',
      teacherAssigned: assignedTeacher,
      feeStatus: feeStatus || 'PAID',
      joinedDate: createdStudent.createdAt.toISOString().split('T')[0]
    });

    AuditService.record({
      action: 'STUDENT_CREATED',
      entityType: 'STUDENT',
      entityId: createdStudent.id,
      actorUserId: req.user?.id,
      metadata: { studentId: sid, name: newUser.name, email: studentEmail, role: req.user?.role },
      req: req as any
    }).catch(console.error);

    res.status(201).json({
      success: true,
      message: 'Student account and profile created successfully',
      data: {
        id: createdStudent.id,
        studentId: createdStudent.studentIdNumber,
        userId: newUser.id,
        name: newUser.name,
        email: newUser.email,
        temporaryPassword: plainPassword,
        parentName: (parentName || 'Parent').trim(),
        parentId: createdStudent.parentId,
        hasParentAccount: Boolean(createdStudent.parentId),
        age: createdStudent.age,
        phone: newUser.phone,
        level: createdStudent.gradeOrLevel,
        teacherAssigned: assignedTeacher,
        feeStatus: feeStatus || 'PAID',
        joinedDate: createdStudent.createdAt.toISOString().split('T')[0]
      }
    });
  } catch (error: any) {
    console.warn('Database query unavailable for creating student, saving in fallback store:', error?.message);
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { studentId, name, parentName, email, password, age, phone, level, teacherAssigned, feeStatus } = req.body;
    const studentEmail = email ? email.toLowerCase().trim() : `student.${Date.now()}@example.com`;
    const plainPassword = password || 'Student@123';

    const item = devFallbackStore.addStudent({
      studentId: studentId ? studentId.trim().toUpperCase() : `VKA-2026-00${Math.floor(10 + Math.random() * 90)}`,
      userId: `user-stu-${Date.now()}`,
      name: name ? name.trim() : 'Student',
      email: studentEmail,
      password: plainPassword,
      parentName: parentName ? parentName.trim() : 'Parent',
      parentId: null,
      parentEmail: null,
      parentPhone: null,
      parentUserId: null,
      age: age || '5 years',
      phone: phone || fallbackPhone,
      level: level || 'LEVEL_1',
      teacherAssigned: teacherAssigned || (req.user?.role === 'TEACHER' ? req.user.name : 'Tutor'),
      feeStatus: feeStatus || 'PAID',
      joinedDate: new Date().toISOString().split('T')[0]
    });
    res.status(201).json({
      success: true,
      message: 'Student profile created successfully',
      data: {
        ...item,
        temporaryPassword: plainPassword,
        hasParentAccount: false
      }
    });
  }
});

// POST /api/students/:id/parent & /api/admin/students/:id/parent
// Enforces 1 Student = 1 Parent account creation (Only after student profile is created)
managementRouter.post(['/students/:id/parent', '/admin/students/:id/parent'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const studentIdentifier = req.params.id as string;
  const { name, email, password, phone, occupation, address, city, state } = req.body;

  if (!name || !name.trim()) {
    res.status(400).json({ success: false, message: 'Parent Full Name is required' });
    return;
  }
  if (!email || !email.trim()) {
    res.status(400).json({ success: false, message: 'Parent Login Email is required' });
    return;
  }

  const normalizedEmail = email.toLowerCase().trim();
  const plainPassword = password || 'Parent@123';

  try {
    // Parallelize student lookup, email uniqueness check, and bcrypt hashing to eliminate sequential WAN latency
    const [[student, existingUser], passwordHash] = await Promise.all([
      Promise.all([
        prisma.student.findFirst({
          where: { OR: [{ id: studentIdentifier }, { studentIdNumber: studentIdentifier }] },
          include: { user: true, parent: { include: { user: true } } }
        }),
        prisma.user.findUnique({ where: { email: normalizedEmail } })
      ]),
      bcrypt.hash(plainPassword, 10)
    ]);

    if (!student) {
      res.status(404).json({ success: false, message: 'Student profile not found. Student profile must exist before creating parent account.' });
      return;
    }

    // 2. Enforce 1-to-1 constraint: One particular student has only one parent login
    if (student.parentId) {
      const existingParentName = student.parent?.user?.name || 'an existing parent';
      res.status(400).json({
        success: false,
        code: 'PARENT_ALREADY_LINKED',
        message: `This student (${student.user.name}) already has a parent account linked (${existingParentName}). Each student can have only one parent login.`,
        data: {
          studentId: student.id,
          studentName: student.user.name,
          parentName: existingParentName,
          parentEmail: student.parent?.user?.email
        }
      });
      return;
    }

    // 3. Verify parent email is not already taken
    if (existingUser) {
      res.status(409).json({ success: false, message: 'A user account with this email already exists.' });
      return;
    }

    // 4. Create Parent User & Profile, then link to Student
    const newParentUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: Role.PARENT,
        phone: phone || student.user.phone || null,
        parent: {
          create: {
            occupation: occupation || 'Parent/Guardian',
            address: address || null,
            city: city || 'Chennai',
            state: state || 'Tamil Nadu',
            country: 'India',
          }
        }
      },
      include: { parent: true }
    });

    const parentProfile = newParentUser.parent!;

    // Link exclusively to this student
    const updatedStudent = await prisma.student.update({
      where: { id: student.id },
      data: { parentId: parentProfile.id },
      include: { user: true, parent: { include: { user: true } } }
    });

    AuditService.record({
      action: 'PARENT_ACCOUNT_CREATED',
      entityType: 'PARENT',
      entityId: parentProfile.id,
      actorUserId: req.user?.id,
      metadata: {
        studentId: student.id,
        studentName: student.user.name,
        parentEmail: normalizedEmail,
        createdByRole: req.user?.role
      },
      req: req as any
    }).catch(console.error);

    res.status(201).json({
      success: true,
      message: `Parent login account created successfully and linked to ${student.user.name}`,
      data: {
        parentId: parentProfile.id,
        parentUserId: newParentUser.id,
        parentName: newParentUser.name,
        parentEmail: newParentUser.email,
        parentPhone: newParentUser.phone,
        studentId: updatedStudent.id,
        studentName: updatedStudent.user.name,
        studentIdNumber: updatedStudent.studentIdNumber
      }
    });
  } catch (error: any) {
    console.warn('Database query unavailable for parent creation, processing in fallback store:', error?.message);
    const { devFallbackStore } = await import('../utils/devFallbackStore');

    try {
      const result = devFallbackStore.createParentForStudent(studentIdentifier, {
        name,
        email: normalizedEmail,
        password: plainPassword,
        phone,
        occupation,
        address,
        city,
        state
      });

      res.status(201).json({
        success: true,
        message: `Parent login account created successfully and linked to ${result.student.name}`,
        data: {
          parentId: result.parent.id,
          parentUserId: result.parent.userId,
          parentName: result.parent.name,
          parentEmail: result.parent.email,
          parentPhone: result.parent.phone,
          studentId: result.student.id,
          studentName: result.student.name,
          studentIdNumber: result.student.studentId
        }
      });
    } catch (fallbackError: any) {
      res.status(400).json({
        success: false,
        message: fallbackError.message || 'Failed to create parent account for student'
      });
    }
  }
});

// PATCH /api/students/:id (Admin & Teacher)
managementRouter.patch('/students/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { feeStatus, teacherAssigned, level, phone } = req.body;

    if (req.user?.role === 'TEACHER') {
      const check = await verifyStudentAccess(req as any, id);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'BOLA_VIOLATION', message: check.reason });
        return;
      }
    }

    const student = await prisma.student.findUnique({
      where: { id },
      include: { user: true, parent: { include: { user: true } } }
    });

    if (!student) {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const updated = devFallbackStore.updateStudent(id, {
        ...(level !== undefined ? { level } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(feeStatus ? { feeStatus } : {}),
        ...(teacherAssigned ? { teacherAssigned } : {})
      });
      if (updated) {
        res.json({ success: true, data: updated });
        return;
      }
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    if (level !== undefined) {
      await prisma.student.update({
        where: { id },
        data: { gradeOrLevel: level }
      });
    }

    if (phone !== undefined) {
      await prisma.user.update({
        where: { id: student.userId },
        data: { phone }
      });
    }

    const updated = await prisma.student.findUnique({
      where: { id },
      include: { user: true, parent: { include: { user: true } } }
    });

    const { devFallbackStore } = await import('../utils/devFallbackStore');
    let fbUpdated = devFallbackStore.updateStudent(id, {
      level: updated?.gradeOrLevel || undefined,
      phone: updated?.user.phone || undefined,
      ...(feeStatus ? { feeStatus } : {}),
      ...(teacherAssigned ? { teacherAssigned } : {})
    });

    if (!fbUpdated && updated) {
      fbUpdated = devFallbackStore.updateStudent(updated.studentIdNumber, {
        level: updated?.gradeOrLevel || undefined,
        phone: updated?.user.phone || undefined,
        ...(feeStatus ? { feeStatus } : {}),
        ...(teacherAssigned ? { teacherAssigned } : {})
      });
      if (!fbUpdated) {
        devFallbackStore.addStudent({
          id: updated.id,
          studentId: updated.studentIdNumber,
          userId: updated.userId,
          name: updated.user.name,
          email: updated.user.email,
          parentName: updated.parent?.user?.name || 'Parent',
          parentId: updated.parentId,
          parentEmail: updated.parent?.user?.email || null,
          parentPhone: updated.parent?.user?.phone || updated.user.phone,
          parentUserId: null,
          age: updated.age || '5 years',
          phone: updated.user.phone || fallbackPhone,
          level: updated.gradeOrLevel || 'LEVEL_1',
          teacherAssigned: teacherAssigned || 'Viji',
          feeStatus: feeStatus || 'PAID',
          joinedDate: updated.createdAt.toISOString().split('T')[0]
        });
      }
    }

    res.json({
      success: true,
      data: {
        id: updated!.id,
        studentId: updated!.studentIdNumber,
        name: updated!.user.name,
        parentName: updated!.parent?.user?.name || 'Parent',
        age: updated!.age,
        phone: updated!.user.phone,
        level: updated!.gradeOrLevel,
        teacherAssigned: teacherAssigned || 'Viji',
        feeStatus: feeStatus || 'PAID',
        joinedDate: updated!.createdAt.toISOString().split('T')[0]
      }
    });
  } catch {
    console.warn('Database query unavailable for updating student, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const updated = devFallbackStore.updateStudent(req.params.id as string, req.body);
    res.json({ success: true, data: updated || req.body });
  }
});

// DELETE /api/students/:id (Admin & Super Admin Only)
managementRouter.delete('/students/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const student = await prisma.student.findUnique({
      where: { id },
      include: { user: true }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    // Clean up dependent child records
    await prisma.attendance.deleteMany({ where: { studentId: id } });
    await prisma.lessonProgress.deleteMany({ where: { studentId: id } });
    await prisma.quizSubmission.deleteMany({ where: { studentId: id } });
    await prisma.assignmentSubmission.deleteMany({ where: { studentId: id } });
    await prisma.enrollment.deleteMany({ where: { studentId: id } });
    
    // Delete student record
    await prisma.student.delete({ where: { id } });

    // If student user has role STUDENT, remove user account
    if (student.user && student.user.role === 'STUDENT') {
      await prisma.user.delete({ where: { id: student.userId } });
    }

    res.json({ success: true, message: 'Student deleted successfully' });
  } catch {
    console.warn('Database query unavailable for deleting student, removing from fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteStudent(req.params.id as string);
    res.json({ success: true, message: 'Student deleted successfully' });
  }
});

// ==========================================
// 2. TEACHERS MANAGEMENT
// ==========================================

// GET /api/teachers
managementRouter.get('/teachers', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const fallbackStudents = devFallbackStore.getStudents();

    const [teachers, prismaStudents] = await Promise.all([
      prisma.teacher.findMany({
        include: {
          user: true,
          courses: true
        },
        orderBy: {
          createdAt: 'asc'
        }
      }),
      prisma.student.findMany({
        include: {
          user: true,
          enrollments: {
            include: {
              course: {
                include: {
                  teacher: {
                    include: {
                      user: true
                    }
                  }
                }
              }
            }
          }
        }
      }).catch(() => [])
    ]);

    // Consolidate student list to compute teacher assignments
    const allStudentsMap = new Map<string, { id: string; name: string; studentId: string; level: string; teacherAssigned: string; phone?: string; parentName?: string }>();

    prismaStudents.forEach(ps => {
      const fb = fallbackStudents.find(f => f.id === ps.id || f.studentId === ps.studentIdNumber);
      const enrolledTeacher = ps.enrollments?.find(e => (e as any).course?.teacher?.user?.name)?.course?.teacher?.user?.name;
      const assigned = fb?.teacherAssigned || enrolledTeacher || 'Viji';
      allStudentsMap.set(ps.id, {
        id: ps.id,
        name: ps.user.name,
        studentId: ps.studentIdNumber,
        level: ps.gradeOrLevel || 'LEVEL_1',
        teacherAssigned: assigned,
        phone: ps.user.phone || undefined
      });
    });

    fallbackStudents.forEach(fs => {
      if (!allStudentsMap.has(fs.id) && !allStudentsMap.has(fs.studentId)) {
        allStudentsMap.set(fs.id, {
          id: fs.id,
          name: fs.name,
          studentId: fs.studentId,
          level: fs.level || 'LEVEL_1',
          teacherAssigned: fs.teacherAssigned || 'Viji',
          phone: fs.phone,
          parentName: fs.parentName
        });
      }
    });

    const allStudents = Array.from(allStudentsMap.values());

    const data = teachers.map(t => {
      const assignedList = allStudents.filter(s => matchesTeacherName(s.teacherAssigned, t.user.name));

      return {
        id: t.id,
        name: t.user.name,
        email: t.user.email,
        phone: t.user.phone || fallbackPhone,
        specialization: t.specialization || 'Level 1 Phonics Tutor',
        activeStudents: assignedList.length,
        assignedStudents: assignedList.map(s => ({
          id: s.id,
          name: s.name,
          studentId: s.studentId,
          level: s.level,
          phone: s.phone,
          parentName: s.parentName
        })),
        status: t.status,
        createdAt: t.createdAt.toISOString()
      };
    });

    // Merge any devFallbackStore teachers not in Prisma database, excluding deleted ones
    const existingIds = new Set(data.map(t => t.id));
    const existingEmails = new Set(data.map(t => t.email.toLowerCase()));
    const fbTeachers = devFallbackStore.getTeachers();

    for (const fb of fbTeachers) {
      if (!existingIds.has(fb.id) && !existingEmails.has(fb.email.toLowerCase())) {
        data.push(fb as any);
      }
    }

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for teachers, returning fallback teachers');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getTeachers() });
  }
});

// POST /api/teachers (Admin)
managementRouter.post('/teachers', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, phone, specialization, password } = req.body;
    if (!name || !email) {
      res.status(400).json({ success: false, message: 'Teacher name and email are required' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPhone = phone ? String(phone).trim() : fallbackPhone;
    const cleanSpec = specialization ? specialization.trim() : 'Level 1 Phonics Tutor';
    const rawPass = password ? String(password).trim() : 'Teacher@2026';
    const passwordHash = await bcrypt.hash(rawPass, 10);

    // 1. Check if user already exists
    let existingUser: any = null;
    try {
      existingUser = await prisma.user.findFirst({
        where: { email: { equals: cleanEmail, mode: 'insensitive' } },
        include: { teacher: true }
      });
    } catch (e) {
      console.warn('Prisma lookup failed, checking fallback mode:', e);
    }

    if (existingUser) {
      if (existingUser.role === Role.TEACHER) {
        // Update credentials and profile for existing teacher
        const updated = await prisma.user.update({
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

        const { devFallbackStore } = await import('../utils/devFallbackStore');
        devFallbackStore.addTeacher({
          id: updated.teacher?.id || updated.id,
          userId: updated.id,
          name: cleanName,
          email: cleanEmail,
          password: rawPass,
          passwordHash,
          phone: cleanPhone,
          specialization: cleanSpec,
          activeStudents: 0,
          status: 'ACTIVE'
        });

        res.status(200).json({
          success: true,
          message: `Teacher credentials updated for "${cleanName}". Password has been refreshed.`,
          data: {
            id: updated.teacher?.id || updated.id,
            name: updated.name,
            email: updated.email,
            phone: updated.phone,
            specialization: updated.teacher?.specialization || cleanSpec,
            activeStudents: 0,
            status: 'ACTIVE'
          }
        });
        return;
      } else {
        res.status(409).json({
          success: false,
          message: `An account with email "${cleanEmail}" already exists with role "${existingUser.role}". Please use a separate email address for educator login.`
        });
        return;
      }
    }

    // 2. Create new teacher in database
    const newUser = await prisma.user.create({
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
      include: {
        teacher: true
      }
    });

    // Also mirror to dev fallback store for zero-latency lookups
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.addTeacher({
      id: newUser.teacher!.id,
      userId: newUser.id,
      name: cleanName,
      email: cleanEmail,
      password: rawPass,
      passwordHash,
      phone: cleanPhone,
      specialization: cleanSpec,
      activeStudents: 0,
      status: 'ACTIVE'
    });

    res.status(201).json({
      success: true,
      message: `Teacher account created for "${cleanName}". They can now log in at /teacher/login with email "${cleanEmail}".`,
      data: {
        id: newUser.teacher!.id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        specialization: newUser.teacher!.specialization,
        activeStudents: 0,
        status: 'ACTIVE'
      }
    });
  } catch (err: any) {
    console.warn('Database query unavailable for adding teacher, saving in fallback store:', err?.message || err);
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { name, email, phone, specialization, password } = req.body;
    const cleanEmail = email ? email.trim().toLowerCase() : `teacher.${Date.now()}@example.com`;
    const cleanName = name ? name.trim() : 'Educator';
    const rawPass = password ? String(password).trim() : 'Teacher@2026';
    const passwordHash = await bcrypt.hash(rawPass, 10);

    const newTeacher = devFallbackStore.addTeacher({
      name: cleanName,
      email: cleanEmail,
      password: rawPass,
      passwordHash,
      phone: phone || fallbackPhone,
      specialization: specialization || 'Level 1 Phonics Tutor',
      activeStudents: 0,
      status: 'ACTIVE'
    });
    res.status(201).json({
      success: true,
      message: `Teacher account created in local store for "${cleanName}".`,
      data: newTeacher
    });
  }
});

// DELETE /api/teachers/:id & /api/admin/teachers/:id (Admin & Super Admin)
managementRouter.delete(['/teachers/:id', '/admin/teachers/:id'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  const id = req.params.id as string;
  const { devFallbackStore } = await import('../utils/devFallbackStore');

  let dbDeleted = false;
  let teacherName = '';

  try {
    const teacher = await prisma.teacher.findFirst({
      where: {
        OR: [
          { id },
          { userId: id }
        ]
      },
      include: { user: true }
    });

    if (teacher) {
      teacherName = teacher.user?.name || '';

      // Unbind live classes and courses
      await prisma.liveClass.updateMany({
        where: { OR: [{ teacherId: teacher.id }, { teacherId: id }] },
        data: { teacherId: null }
      }).catch(console.error);

      await prisma.course.updateMany({
        where: { OR: [{ teacherId: teacher.id }, { teacherId: id }] },
        data: { teacherId: null }
      }).catch(console.error);

      // Delete teacher profile record
      await prisma.teacher.delete({ where: { id: teacher.id } });

      // If user account is dedicated to teacher, delete user account
      if (teacher.user && teacher.user.role === 'TEACHER') {
        await prisma.user.delete({ where: { id: teacher.userId } }).catch(console.error);
      }

      dbDeleted = true;

      // Clean up fallback store mirror
      devFallbackStore.deleteTeacher(teacher.id);
      if (teacher.userId) devFallbackStore.deleteTeacher(teacher.userId);
      if (teacher.user?.email) devFallbackStore.deleteTeacher(teacher.user.email);
    }
  } catch (err) {
    console.warn('Database error while attempting to delete teacher:', err);
  }

  // Also remove from fallback store (handles fallback-only teachers like teacher-viji-01)
  const fbDeleted = devFallbackStore.deleteTeacher(id);

  if (dbDeleted || fbDeleted) {
    AuditService.record({
      action: 'TEACHER_DELETED',
      entityType: 'TEACHER',
      entityId: id,
      actorUserId: (req as any).user?.id,
      metadata: { teacherId: id, teacherName },
      req: req as any
    }).catch(console.error);

    res.json({ success: true, message: 'Teacher removed successfully' });
    return;
  }

  res.status(404).json({ success: false, message: 'Teacher not found' });
});

// ==========================================
// 3. CLASSES / ZOOM SESSIONS
// ==========================================

// GET /api/classes (Scoped according to caller role)
managementRouter.get('/classes', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    let classWhere: any = {};

    if (req.user?.role === 'TEACHER') {
      const teacher = await prisma.teacher.findUnique({ where: { userId: req.user.id } });
      classWhere = teacher ? {
        OR: [
          { teacherId: teacher.id },
          { course: { teacherId: teacher.id } }
        ]
      } : { id: 'none' };
    } else if (req.user?.role === 'STUDENT') {
      const student = await prisma.student.findUnique({
        where: { userId: req.user.id },
        include: { enrollments: { where: { status: 'ACTIVE' } } }
      });
      const courseIds = student?.enrollments.map(e => e.courseId) || [];
      classWhere = { courseId: { in: courseIds } };
    } else if (req.user?.role === 'PARENT') {
      const parent = await prisma.parent.findUnique({
        where: { userId: req.user.id },
        include: {
          students: {
            include: { enrollments: { where: { status: 'ACTIVE' } } }
          }
        }
      });
      const courseIds: string[] = [];
      parent?.students.forEach(s => s.enrollments.forEach(e => courseIds.push(e.courseId)));
      classWhere = { courseId: { in: courseIds } };
    }

    const classes = await prisma.liveClass.findMany({
      where: classWhere,
      include: {
        course: true,
        teacher: {
          include: {
            user: true
          }
        },
        attendances: true
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    const data = classes.map(c => ({
      id: c.id,
      className: c.title,
      level: c.course.title,
      dayGroup: 'MONDAY - TUESDAY',
      timeSlot: '4 – 5 PM IST',
      tutor: c.teacher?.user?.name || 'Tutor',
      zoomLink: c.meetingUrl,
      studentCount: c.attendances.length || c.maxParticipants || 8,
      status: c.status,
      createdAt: c.createdAt.toISOString()
    }));

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for classes, returning fallback classes');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getClasses() });
  }
});

// GET /api/classes/:id (IDOR Protected: checks if Student, Parent, Teacher or Admin has permission to join/view)
managementRouter.get('/classes/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const check = await verifyLiveClassAccess(req as any, id, false);
    if (!check.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: check.reason });
      return;
    }

    const liveClass = await prisma.liveClass.findUnique({
      where: { id },
      include: {
        course: true,
        teacher: { include: { user: true } },
        attendances: true
      }
    });

    if (!liveClass) {
      res.status(404).json({ success: false, message: 'Class not found' });
      return;
    }

    res.json({ success: true, data: liveClass });
  } catch {
    console.warn('Database query unavailable for class details, checking fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const cls = devFallbackStore.getClasses().find(c => c.id === req.params.id);
    if (cls) {
      res.json({ success: true, data: cls });
    } else {
      res.status(404).json({ success: false, message: 'Class not found' });
    }
  }
});

// POST /api/classes (Admin & Teacher)
managementRouter.post('/classes', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const { className, level, dayGroup, timeSlot, tutor, zoomLink, studentCount } = req.body;

    // Connect to first course or create default course if none exists
    let course = await prisma.course.findFirst();
    if (!course) {
      course = await prisma.course.create({
        data: {
          code: 'PHONICS-GEN',
          title: level || 'Level 1 (Basic)',
          slug: 'phonics-general-' + Date.now(),
          fee: 4000.00
        }
      });
    }

    const teacher = await prisma.teacher.findFirst();

    const scheduledStart = new Date();
    scheduledStart.setDate(scheduledStart.getDate() + 1);
    const scheduledEnd = new Date(scheduledStart);
    scheduledEnd.setHours(scheduledEnd.getHours() + 1);

    const liveClass = await prisma.liveClass.create({
      data: {
        courseId: course.id,
        teacherId: teacher?.id || null,
        title: className || 'Live Phonics Batch',
        meetingUrl: zoomLink || 'https://zoom.us/j/1234567890',
        platform: 'ZOOM',
        scheduledStart: scheduledStart,
        scheduledEnd: scheduledEnd,
        status: LiveClassStatus.SCHEDULED,
        maxParticipants: studentCount ? parseInt(studentCount, 10) : 10
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: liveClass.id,
        className: liveClass.title,
        level: course.title,
        dayGroup: dayGroup || 'MONDAY - TUESDAY',
        timeSlot: timeSlot || '4 – 5 PM IST',
        tutor: tutor || 'Tutor',
        zoomLink: liveClass.meetingUrl,
        studentCount: liveClass.maxParticipants
      }
    });
  } catch {
    console.warn('Database query unavailable for scheduling class batch, saving in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { className, level, zoomLink } = req.body;
    const newClass = devFallbackStore.addClass({
      courseId: 'course-level-1',
      title: className || 'Live Phonics Batch',
      description: '',
      platform: 'ZOOM',
      meetingUrl: zoomLink || 'https://zoom.us/j/1234567890',
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date(Date.now() + 3600000).toISOString(),
      durationMinutes: 60,
      status: 'SCHEDULED',
      maxParticipants: 10,
      course: { id: 'course-level-1', title: level || 'Level 1 (Basic)', code: 'PHON-L1' },
      teacher: undefined
    });
    res.status(201).json({ success: true, data: newClass });
  }
});

// ==========================================
// 4. FEES LEDGER
// ==========================================

// GET /api/fees (Admin)
managementRouter.get('/fees', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        user: true,
        enrollment: {
          include: {
            course: true,
            student: {
              include: {
                user: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    const data = payments.map(p => ({
      id: p.id,
      studentId: p.enrollment?.student?.studentIdNumber || 'VKA-2026-001',
      studentName: p.enrollment?.student?.user?.name || p.user.name,
      parentName: p.user.name,
      phone: p.user.phone || fallbackPhone,
      courseName: p.enrollment?.course?.title || 'Phonics Course',
      amount: Number(p.amount),
      dueDate: p.paymentDate?.toISOString().split('T')[0] || p.createdAt.toISOString().split('T')[0],
      status: p.status,
      createdAt: p.createdAt.toISOString()
    }));

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for fee ledger, returning fallback fees');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getFees() });
  }
});

// PATCH /api/fees/:id (Admin)
managementRouter.patch('/fees/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status, reason } = req.body;

    const validStatus = status === 'PAID'
      ? PaymentStatus.COMPLETED
      : status === 'OVERDUE'
      ? PaymentStatus.FAILED
      : (status as PaymentStatus);

    const updated = await prisma.payment.update({
      where: { id },
      data: {
        status: validStatus
      }
    });

    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.updateFee(id, status);

    const action = validStatus === PaymentStatus.REFUNDED
      ? 'PAYMENT_REFUNDED'
      : validStatus === PaymentStatus.COMPLETED
      ? 'PAYMENT_COMPLETED'
      : 'PAYMENT_STATUS_UPDATED';

    await AuditService.record({
      action,
      entityType: 'PAYMENT',
      entityId: id,
      actorUserId: (req as any).user?.id,
      metadata: {
        amount: Number(updated.amount),
        currency: updated.currency,
        status: updated.status,
        reason: reason || null,
        invoiceNumber: updated.invoiceNumber,
      },
      req,
    });

    res.json({ success: true, data: updated });
  } catch {
    console.warn('Database query unavailable for updating fee record, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { status } = req.body;
    const updated = devFallbackStore.updateFee(req.params.id as string, status);
    res.json({ success: true, data: updated || { id: req.params.id, status } });
  }
});

// ==========================================
// 5. NOTICES
// ==========================================

// GET /api/notices
managementRouter.get('/notices', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    let whereCondition = {};

    if (req.user && req.user.role === Role.STUDENT) {
      whereCondition = { targetAudience: { in: ['ALL', 'STUDENTS'] } };
    } else if (req.user && req.user.role === Role.PARENT) {
      whereCondition = { targetAudience: { in: ['ALL', 'PARENTS', 'STUDENTS'] } };
    } else if (req.user && req.user.role === Role.TEACHER) {
      whereCondition = { targetAudience: { in: ['ALL', 'TEACHERS', 'STUDENTS'] } };
    }

    const notices = await prisma.notice.findMany({
      where: whereCondition,
      orderBy: { createdAt: 'desc' }
    });

    const data = notices.map(n => ({
      id: n.id,
      title: n.title,
      targetAudience: n.targetAudience,
      content: n.content,
      date: n.date,
      createdAt: n.createdAt.toISOString()
    }));

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for notices, returning fallback notices');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    let audience: string | undefined = undefined;
    if (req.user && req.user.role === Role.STUDENT) audience = 'STUDENT';
    else if (req.user && req.user.role === Role.PARENT) audience = 'PARENT';
    else if (req.user && req.user.role === Role.TEACHER) audience = 'TEACHER';

    res.json({ success: true, data: devFallbackStore.getNotices(audience) });
  }
});

// POST /api/notices (Admin & Teacher)
managementRouter.post('/notices', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, content, targetAudience } = req.body;
    if (!title || !content) {
      res.status(400).json({ success: false, message: 'Notice title and content are required' });
      return;
    }

    const created = await prisma.notice.create({
      data: {
        title,
        targetAudience: targetAudience || 'ALL',
        content,
        date: new Date().toISOString().split('T')[0]
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        title: created.title,
        targetAudience: created.targetAudience,
        content: created.content,
        date: created.date
      }
    });
  } catch {
    console.warn('Database query unavailable for creating notice, saving in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { title, content, targetAudience } = req.body;
    const newNotice = devFallbackStore.addNotice({
      title: title || 'Notice',
      content: content || '',
      targetAudience: targetAudience || 'ALL'
    });
    res.status(201).json({ success: true, data: newNotice });
  }
});

// PUT /api/notices/:id (Admin, Super Admin & Teacher)
managementRouter.put('/notices/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { title, content, targetAudience } = req.body;
    if (!title || !content) {
      res.status(400).json({ success: false, message: 'Notice title and content are required' });
      return;
    }

    const updated = await (prisma as any).notice.update({
      where: { id },
      data: {
        title,
        content,
        ...(targetAudience ? { targetAudience } : {})
      }
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        title: updated.title,
        targetAudience: updated.targetAudience,
        content: updated.content,
        date: updated.date
      },
      message: 'Notice updated successfully'
    });
  } catch {
    console.warn('Database query unavailable for updating notice, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { title, content, targetAudience } = req.body;
    const updated = devFallbackStore.updateNotice(req.params.id as string, {
      title,
      content,
      targetAudience: targetAudience || 'ALL'
    });

    if (!updated) {
      res.status(404).json({ success: false, message: 'Notice not found' });
      return;
    }

    res.json({ success: true, data: updated, message: 'Notice updated successfully' });
  }
});

// DELETE /api/notices/:id (Admin, Super Admin & Teacher)
managementRouter.delete('/notices/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.notice.delete({ where: { id } });
    res.json({ success: true, message: 'Notice deleted successfully' });
  } catch {
    console.warn('Database query unavailable for deleting notice, removing from fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteNotice(req.params.id as string);
    res.json({ success: true, message: 'Notice deleted successfully' });
  }
});

// ==========================================
// 6. SETTINGS & ACADEMY CONFIG
// ==========================================

// GET /api/settings
managementRouter.get('/settings', async (req: Request, res: Response): Promise<void> => {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'general' }
    });

    if (setting) {
      res.json({ success: true, data: setting.value });
    } else {
      res.json({
        success: true,
        data: {
          academyName: process.env.DEMO_MODE === 'true' ? 'Demo Organization' : 'Vijis Kids Academy',
          whatsappNumber: fallbackPhone,
          level1Fee: 4000,
          level2Fee: 4000,
          masterclassFee: 5500
        }
      });
    }
  } catch {
    console.warn('Database query unavailable for settings, returning fallback settings');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getSettings() });
  }
});

// PUT /api/settings (Admin)
managementRouter.put('/settings', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const { academyName, whatsappNumber, level1Fee, level2Fee, masterclassFee } = req.body;
    const settingsValue = { academyName, whatsappNumber, level1Fee, level2Fee, masterclassFee };

    await prisma.systemSetting.upsert({
      where: { key: 'general' },
      update: { value: settingsValue },
      create: { key: 'general', value: settingsValue }
    });

    res.json({ success: true, data: settingsValue });
  } catch {
    console.warn('Database query unavailable for updating settings, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const updated = devFallbackStore.updateSettings(req.body);
    res.json({ success: true, data: updated });
  }
});

// ==========================================
// 7. DASHBOARD SUMMARY STATS (Admin & Teacher)
// ==========================================

managementRouter.get('/dashboard/summary', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const [
      demosTotal,
      demosNew,
      admissionsTotal,
      admissionsPending,
      masterclassTotal,
      masterclassNew,
      studentsCount,
      teachersCount,
      classesCount
    ] = await Promise.all([
      prisma.demoRequest.count(),
      prisma.demoRequest.count({ where: { status: 'NEW' } }),
      prisma.admissionRequest.count(),
      prisma.admissionRequest.count({ where: { status: { in: ['NEW', 'ADMISSION PENDING'] } } }),
      prisma.masterclassRegistration.count(),
      prisma.masterclassRegistration.count({ where: { status: 'NEW' } }),
      prisma.student.count(),
      prisma.teacher.count({ where: { status: TeacherStatus.ACTIVE } }),
      prisma.liveClass.count()
    ]);

    res.json({
      success: true,
      data: {
        demos: {
          total: demosTotal,
          newCount: demosNew
        },
        admissions: {
          total: admissionsTotal,
          pendingCount: admissionsPending
        },
        masterclass: {
          total: masterclassTotal,
          newCount: masterclassNew
        },
        studentsCount,
        teachersCount,
        classesCount
      }
    });
  } catch {
    console.warn('Database query unavailable for dashboard summary, returning fallback summary');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getDashboardSummary() });
  }
});

// ==========================================
// 8. PARENTS & PARENT-STUDENT RELATIONSHIPS (Admin Only)
// ==========================================

// GET /api/parents & /api/admin/parents - List parents with their linked children (Admin & Teacher)
managementRouter.get(['/parents', '/admin/parents'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const parents = await prisma.parent.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            isActive: true,
            createdAt: true,
          }
        },
        students: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                isActive: true,
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formatted = parents.map(p => ({
      id: p.id,
      userId: p.userId,
      name: p.user.name,
      email: p.user.email,
      phone: p.user.phone || p.alternatePhone,
      occupation: p.occupation || 'Parent/Guardian',
      status: p.user.isActive ? 'ACTIVE' : 'INACTIVE',
      isActive: p.user.isActive,
      address: p.address,
      city: p.city,
      state: p.state,
      createdAt: p.createdAt,
      linkedStudents: p.students.map(s => ({
        id: s.id,
        studentIdNumber: s.studentIdNumber,
        name: s.user.name,
        email: s.user.email,
        status: s.currentStatus,
        isActive: s.user.isActive,
        age: s.age,
        gradeOrLevel: s.gradeOrLevel,
      }))
    }));

    res.json({ success: true, data: formatted });
  } catch {
    console.warn('Database query unavailable for parents, returning fallback parents');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getParents() });
  }
});

// POST /api/parents & /api/admin/parents - Create parent account (Admin & Teacher)
managementRouter.post(['/parents', '/admin/parents'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, phone, occupation, address, city, state, country } = req.body;
    if (!name || !email) {
      res.status(400).json({ success: false, message: 'Name and email are required' });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      res.status(409).json({ success: false, message: 'User with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password || 'parent123', 10);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: Role.PARENT,
        phone: phone || null,
        parent: {
          create: {
            occupation: occupation || 'Parent/Guardian',
            address: address || null,
            city: city || null,
            state: state || null,
            country: country || 'India',
          }
        }
      },
      include: {
        parent: true
      }
    });

    res.status(201).json({
      success: true,
      message: 'Parent created successfully',
      data: {
        id: user.parent!.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch {
    console.warn('Database query unavailable for creating parent, saving in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { name, email, phone, occupation, address, city, state } = req.body;
    const newParent = devFallbackStore.addParent({
      userId: `user-parent-${Date.now()}`,
      name: name ? name.trim() : 'Parent',
      email: email ? email.trim().toLowerCase() : `parent.${Date.now()}@example.com`,
      phone: phone || fallbackPhone,
      occupation: occupation || 'Parent/Guardian',
      status: 'ACTIVE',
      isActive: true,
      address: address || null,
      city: city || null,
      state: state || null,
      linkedStudents: []
    });
    res.status(201).json({ success: true, message: 'Parent created successfully', data: newParent });
  }
});

// POST /api/parents/:parentId/link-student (Admin & Teacher)
managementRouter.post(['/parents/:parentId/link-student', '/admin/parents/:parentId/link-student'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const parentId = req.params.parentId as string;
    const { studentId } = req.body;

    if (!studentId) {
      res.status(400).json({ success: false, message: 'studentId is required' });
      return;
    }

    const parent = await prisma.parent.findFirst({
      where: { OR: [{ id: parentId }, { userId: parentId }] }
    });
    if (!parent) {
      res.status(404).json({ success: false, message: 'Parent not found' });
      return;
    }

    const student = await prisma.student.findFirst({
      where: { OR: [{ id: studentId }, { studentIdNumber: studentId }] }
    });
    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    const updatedStudent = await prisma.student.update({
      where: { id: student.id },
      data: { parentId: parent.id },
      include: {
        user: { select: { name: true, email: true } },
        parent: { include: { user: { select: { name: true } } } }
      }
    });

    res.json({
      success: true,
      message: `Successfully linked ${updatedStudent.user.name} to parent ${updatedStudent.parent?.user?.name}`,
      data: updatedStudent
    });
  } catch (error) {
    console.error('Error linking student to parent:', error);
    res.status(500).json({ success: false, message: 'Failed to link student to parent' });
  }
});

// DELETE /api/parents/:parentId/unlink-student/:studentId (Admin & Teacher)
managementRouter.delete(['/parents/:parentId/unlink-student/:studentId', '/admin/parents/:parentId/unlink-student/:studentId'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const parentId = req.params.parentId as string;
    const studentId = req.params.studentId as string;

    const parent = await prisma.parent.findFirst({
      where: { OR: [{ id: parentId }, { userId: parentId }] }
    });
    if (!parent) {
      res.status(404).json({ success: false, message: 'Parent not found' });
      return;
    }

    const student = await prisma.student.findFirst({
      where: {
        OR: [{ id: studentId }, { studentIdNumber: studentId }],
        parentId: parent.id
      }
    });
    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found or not linked to this parent' });
      return;
    }

    await prisma.student.update({
      where: { id: student.id },
      data: { parentId: null }
    });

    res.json({
      success: true,
      message: 'Student unlinked successfully from parent'
    });
  } catch (error) {
    console.error('Error unlinking student:', error);
    res.status(500).json({ success: false, message: 'Failed to unlink student' });
  }
});

// DELETE /api/parents/:id & /api/admin/parents/:id (Admin & Super Admin Only)
managementRouter.delete(['/parents/:id', '/admin/parents/:id'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const parent = await prisma.parent.findFirst({
      where: { OR: [{ id }, { userId: id }] },
      include: { user: true, students: true }
    });

    if (!parent) {
      res.status(404).json({ success: false, message: 'Parent not found' });
      return;
    }

    // 1. Unlink any children first
    await prisma.student.updateMany({
      where: { parentId: parent.id },
      data: { parentId: null }
    });

    // 2. Delete Parent profile record
    await prisma.parent.delete({ where: { id: parent.id } });

    // 3. Delete user account if role is PARENT
    if (parent.user && parent.user.role === 'PARENT') {
      await prisma.user.delete({ where: { id: parent.userId } });
    }

    AuditService.record({
      action: 'PARENT_DELETED',
      entityType: 'PARENT',
      entityId: parent.id,
      actorUserId: (req as any).user?.id,
      metadata: { parentName: parent.user?.name, parentEmail: parent.user?.email },
      req: req as any
    }).catch(console.error);

    res.json({ success: true, message: 'Parent account deleted successfully' });
  } catch {
    console.warn('Database query unavailable for deleting parent, removing from fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteParent(req.params.id as string);
    res.json({ success: true, message: 'Parent account deleted successfully' });
  }
});

// PATCH /api/users/:userId/status & /api/admin/users/:userId/status - Toggle user active/inactive
managementRouter.patch(['/users/:userId/status', '/admin/users/:userId/status'], authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN']), async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const { status, isActive } = req.body;
    const activeBool = isActive !== undefined ? Boolean(isActive) : status === 'ACTIVE';

    const caller = (req as any).user;
    if (caller?.id === userId && !activeBool) {
      res.status(400).json({ success: false, message: 'Cannot deactivate own account' });
      return;
    }

    let targetUserRole: string | null = null;
    try {
      const targetUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (targetUser) targetUserRole = targetUser.role;
    } catch {}

    if (!targetUserRole) {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const fb = devFallbackStore.findUserById(userId);
      if (fb) targetUserRole = fb.role;
    }

    if (!targetUserRole) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (caller?.role !== 'SUPER_ADMIN' && targetUserRole === 'SUPER_ADMIN') {
      res.status(403).json({ success: false, message: 'Administrators cannot modify Super Administrator accounts' });
      return;
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: { isActive: activeBool }
    });

    res.json({
      success: true,
      message: `User status updated to ${user.isActive ? 'ACTIVE' : 'INACTIVE'}`,
      data: { id: user.id, name: user.name, email: user.email, isActive: user.isActive, status: user.isActive ? 'ACTIVE' : 'INACTIVE' }
    });
  } catch (error) {
    console.error('Error updating user status:', error);
    res.status(500).json({ success: false, message: 'Failed to update user status' });
  }
});

