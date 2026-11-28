import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { resolveAuthContext, verifyStudentAccess, SecurityContextRequest } from '../middleware/rbac';
import { matchesTeacherName } from '../utils/teacherMatcher';
import { AttendanceStatus } from '@prisma/client';

export const attendanceRouter = Router();

// ==========================================
// 0. MONTHLY 8-CLASS ATTENDANCE TRACKER
// 8 Classes Per Month (2 Classes / Week)
// ==========================================

// GET /api/attendance/monthly - 8 classes per month (2 classes per week)
attendanceRouter.get('/monthly', authenticateToken, async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const { month, studentId } = req.query as { month?: string; studentId?: string };
    const currentMonth = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const role = req.user!.role;
    const context = await resolveAuthContext(req);
    const { devFallbackStore } = await import('../utils/devFallbackStore');

    let scopedStudentId: string | undefined = studentId;

    // Role-based IDOR / BOLA boundaries:
    if (role === 'STUDENT') {
      const selfStudentId = context.studentProfileId || req.user!.studentId;
      if (studentId && selfStudentId && studentId !== selfStudentId) {
        res.status(403).json({
          success: false,
          code: 'IDOR_VIOLATION',
          message: 'IDOR Violation: Students can only view their own attendance records',
        });
        return;
      }
      scopedStudentId = selfStudentId || studentId;
    } else if (role === 'PARENT') {
      const allowedChildren = context.childStudentIds || [];
      if (studentId) {
        if (!allowedChildren.includes(studentId)) {
          res.status(403).json({
            success: false,
            code: 'IDOR_VIOLATION',
            message: 'IDOR Violation: Parents can only view attendance for their own children',
          });
          return;
        }
        scopedStudentId = studentId;
      }
    } else if (role === 'TEACHER') {
      if (studentId) {
        const check = await verifyStudentAccess(req, studentId);
        if (!check.allowed) {
          res.status(403).json({
            success: false,
            code: 'BOLA_VIOLATION',
            message: 'BOLA Violation: Teachers can only view attendance for students in their assigned courses',
          });
          return;
        }
      }
    }

    // Synchronize active students from Prisma database into fallback store
    try {
      const dbStudents = await prisma.student.findMany({
        where: { currentStatus: 'ACTIVE' },
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          parent: { include: { user: { select: { name: true, email: true, phone: true } } } },
          enrollments: { include: { course: true } }
        }
      });

      for (const dbs of dbStudents) {
        const existing = devFallbackStore.getStudents().find(s => s.id === dbs.id || s.studentId === dbs.studentIdNumber);
        if (!existing) {
          devFallbackStore.addStudent({
            id: dbs.id,
            studentId: dbs.studentIdNumber,
            userId: dbs.userId,
            name: dbs.user.name,
            email: dbs.user.email,
            parentName: dbs.parent?.user?.name || 'Parent',
            parentId: dbs.parentId || null,
            parentEmail: dbs.parent?.user?.email || null,
            parentPhone: dbs.parent?.user?.phone || null,
            age: dbs.age || '5 years',
            phone: dbs.user.phone || (process.env.DEMO_MODE === 'true' ? '' : '8220853392'),
            level: dbs.gradeOrLevel || 'LEVEL_1',
            teacherAssigned: process.env.DEMO_MODE === 'true' ? 'Demo Instructor' : 'Viji',
            feeStatus: 'PAID',
            joinedDate: dbs.createdAt.toISOString().split('T')[0],
            createdAt: dbs.createdAt.toISOString()
          });
        }
      }
    } catch {
      // Prisma offline or DB unavailable
    }

    let records = devFallbackStore.getMonthlyAttendance(currentMonth, scopedStudentId);

    // If Parent called without studentId, filter records to their own children
    if (role === 'PARENT' && !studentId) {
      const allowedChildren = context.childStudentIds || [];
      records = records.filter(r => allowedChildren.includes(r.studentId));
    }

    // If Teacher called without studentId, filter records to students assigned to this teacher
    if (role === 'TEACHER' && !studentId) {
      const teacherName = (req.user?.name || '').trim();
      const allStudents = devFallbackStore.getStudents();
      const isLeadTeacher = teacherName.toLowerCase().includes('viji') || teacherName.toLowerCase().includes('director');

      let teacherStudents = allStudents.filter(s =>
        matchesTeacherName(s.teacherAssigned, teacherName) ||
        (s.level && context.assignedCourseIds?.includes(s.level)) ||
        (isLeadTeacher && (!s.teacherAssigned || s.teacherAssigned === 'Viji' || s.teacherAssigned === 'Tutor'))
      );

      // If specific filter resulted in empty, fallback to academy students not assigned to other tutors
      if (teacherStudents.length === 0) {
        teacherStudents = allStudents.filter(s =>
          !s.teacherAssigned ||
          s.teacherAssigned === 'Viji' ||
          s.teacherAssigned === 'Tutor' ||
          matchesTeacherName(s.teacherAssigned, teacherName)
        );
      }

      const teacherStudentIdSet = new Set(teacherStudents.flatMap(s => [s.id, s.studentId, s.userId].filter(Boolean)));
      records = records.filter(r =>
        teacherStudentIdSet.has(r.studentId) ||
        teacherStudentIdSet.has(r.studentIdNumber) ||
        !r.teacherAssigned ||
        matchesTeacherName(r.teacherAssigned, teacherName)
      );
    }

    const scheduleMeta = devFallbackStore.getMonthSessionMeta(currentMonth);
    
    res.json({
      success: true,
      data: {
        month: currentMonth,
        standard: '8 Classes Per Month (2 Classes / Week)',
        totalStudents: records.length,
        scheduleMeta,
        records
      }
    });
  } catch (error: any) {
    console.error('Error fetching monthly attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch monthly attendance' });
  }
});

// POST /api/attendance/monthly/session-meta - Update Topic, Date, and Timings for a class session
attendanceRouter.post('/monthly/session-meta', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const { month, sessionNumber, topic, timings, scheduledTime, date, dayName } = req.body;
    const currentMonth = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    
    if (!sessionNumber || sessionNumber < 1 || sessionNumber > 8) {
      res.status(400).json({ success: false, message: 'Valid sessionNumber (1-8) is required' });
      return;
    }

    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const updatedMeta = devFallbackStore.updateMonthSessionMeta(currentMonth, Number(sessionNumber), {
      topic,
      timings,
      scheduledTime,
      date,
      dayName
    });

    const records = devFallbackStore.getMonthlyAttendance(currentMonth);
    const scheduleMeta = devFallbackStore.getMonthSessionMeta(currentMonth);

    res.json({
      success: true,
      message: `Class ${sessionNumber} topic & timing updated successfully`,
      data: {
        month: currentMonth,
        sessionNumber,
        updatedMeta,
        scheduleMeta,
        records
      }
    });
  } catch (error: any) {
    console.error('Error updating session metadata:', error);
    res.status(500).json({ success: false, message: 'Failed to update session details' });
  }
});

// POST /api/attendance/monthly (Teachers & Admins save 8-class monthly attendance)
attendanceRouter.post('/monthly', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const { month, studentId, sessions, records } = req.body;
    const currentMonth = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const { devFallbackStore } = await import('../utils/devFallbackStore');

    // Teacher BOLA verification
    if (req.user?.role === 'TEACHER') {
      if (studentId) {
        const check = await verifyStudentAccess(req, studentId);
        if (!check.allowed) {
          res.status(403).json({
            success: false,
            code: 'BOLA_VIOLATION',
            message: 'BOLA Violation: Teachers can only mark attendance for students in their assigned courses',
          });
          return;
        }
      }
      if (Array.isArray(records)) {
        for (const r of records) {
          if (r.studentId) {
            const check = await verifyStudentAccess(req, r.studentId);
            if (!check.allowed) {
              res.status(403).json({
                success: false,
                code: 'BOLA_VIOLATION',
                message: `BOLA Violation: Teachers cannot mark attendance for student ${r.studentId} outside assigned courses`,
              });
              return;
            }
          }
        }
      }
    }

    if (Array.isArray(records)) {
      // Batch update in devFallbackStore
      const updated = records.map((r: any) => 
        devFallbackStore.saveMonthlyAttendance(currentMonth, r.studentId, r.sessions)
      );

      // Also sync each session to Prisma database (if DB connected)
      try {
        for (const r of records) {
          const student = await prisma.student.findFirst({
            where: { OR: [{ id: r.studentId }, { studentIdNumber: r.studentIdNumber || r.studentId }] },
            include: { enrollments: { include: { course: true } } }
          });
          if (student && Array.isArray(r.sessions)) {
            const courseId = student.enrollments?.[0]?.courseId;
            for (const sess of r.sessions) {
              if (sess.status && sess.status !== 'UPCOMING') {
                const classDate = sess.date ? new Date(sess.date) : new Date();
                const sessionTitle = `${sess.title || `Class ${sess.sessionNumber}`} - ${sess.topic || 'Phonics'}`;
                
                let liveClass = await prisma.liveClass.findFirst({
                  where: {
                    ...(courseId ? { courseId } : {}),
                    title: sessionTitle
                  }
                });

                if (!liveClass && courseId) {
                  const startTime = new Date(classDate);
                  startTime.setHours(16, 0, 0, 0);
                  const endTime = new Date(classDate);
                  endTime.setHours(17, 0, 0, 0);
                  liveClass = await prisma.liveClass.create({
                    data: {
                      courseId,
                      title: sessionTitle,
                      description: sess.topic || 'Live Interactive Phonics Class',
                      platform: 'ZOOM',
                      meetingUrl: 'https://zoom.us/j/viji-kids-academy',
                      scheduledStart: startTime,
                      scheduledEnd: endTime,
                      status: 'COMPLETED',
                      maxParticipants: 20
                    }
                  });
                }

                if (liveClass) {
                  const mappedStatus = sess.status === 'ABSENT' ? AttendanceStatus.ABSENT : sess.status === 'LATE' ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
                  await prisma.attendance.upsert({
                    where: {
                      liveClassId_studentId: {
                        liveClassId: liveClass.id,
                        studentId: student.id
                      }
                    },
                    update: {
                      status: mappedStatus,
                      notes: sess.notes || null,
                      joinedAt: mappedStatus === AttendanceStatus.PRESENT ? new Date(classDate) : null
                    },
                    create: {
                      liveClassId: liveClass.id,
                      studentId: student.id,
                      status: mappedStatus,
                      notes: sess.notes || null,
                      joinedAt: mappedStatus === AttendanceStatus.PRESENT ? new Date(classDate) : null
                    }
                  });
                }
              }
            }
          }
        }
      } catch (prismaSyncErr) {
        console.warn('Prisma attendance sync skipped or DB offline:', prismaSyncErr);
      }

      res.json({ success: true, message: 'Monthly attendance updated successfully', data: updated });
      return;
    }

    if (!studentId || !Array.isArray(sessions)) {
      res.status(400).json({ success: false, message: 'studentId and sessions array are required' });
      return;
    }

    const updated = devFallbackStore.saveMonthlyAttendance(currentMonth, studentId, sessions);
    res.json({ success: true, message: 'Monthly attendance updated successfully', data: updated });
  } catch (error: any) {
    console.error('Error saving monthly attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to save monthly attendance' });
  }
});

// ==========================================
// 1. GET ATTENDANCE (Role Scoped with Teacher BOLA)
// ==========================================

// GET /api/attendance - Scoped listing
attendanceRouter.get('/', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const { liveClassId, studentId, courseId, status, date } = req.query as {
      liveClassId?: string;
      studentId?: string;
      courseId?: string;
      status?: AttendanceStatus;
      date?: string;
    };

    let whereClause: any = {};

    if (status) {
      whereClause.status = status;
    }

    if (liveClassId) {
      whereClause.liveClassId = liveClassId;
    }

    if (studentId) {
      whereClause.studentId = studentId;
    }

    if (courseId) {
      whereClause.liveClass = { ...(whereClause.liveClass || {}), courseId };
    }

    if (date) {
      const searchDate = new Date(date);
      const startOfDay = new Date(searchDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(searchDate.setHours(23, 59, 59, 999));
      whereClause.liveClass = {
        ...(whereClause.liveClass || {}),
        scheduledStart: { gte: startOfDay, lte: endOfDay }
      };
    }

    // ROLE-SCOPED DEFENSE:
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (!context.teacherProfileId) {
        res.status(403).json({ success: false, message: 'Teacher profile not found' });
        return;
      }

      // If specific liveClassId requested, verify ownership
      if (liveClassId) {
        const liveClass = await prisma.liveClass.findUnique({
          where: { id: liveClassId },
          include: { course: true }
        });
        if (!liveClass || (liveClass.teacherId !== context.teacherProfileId && liveClass.course.teacherId !== context.teacherProfileId)) {
          res.status(403).json({
            success: false,
            code: 'BOLA_VIOLATION',
            message: 'BOLA Violation: Teachers can only view attendance for their assigned live classes'
          });
          return;
        }
      } else {
        // Scope to teacher's classes
        whereClause.liveClass = {
          ...(whereClause.liveClass || {}),
          OR: [
            { teacherId: context.teacherProfileId },
            { course: { teacherId: context.teacherProfileId } }
          ]
        };
      }
    }

    const records = await prisma.attendance.findMany({
      where: whereClause,
      include: {
        student: {
          include: {
            user: {
              select: { name: true, email: true, phone: true, avatar: true }
            }
          }
        },
        liveClass: {
          include: {
            course: { select: { id: true, title: true, code: true, level: true } },
            teacher: { include: { user: { select: { name: true } } } }
          }
        }
      },
      orderBy: { liveClass: { scheduledStart: 'desc' } }
    });

    const formatted = records.map((a) => ({
      id: a.id,
      liveClassId: a.liveClassId,
      classTitle: a.liveClass.title,
      platform: a.liveClass.platform,
      scheduledStart: a.liveClass.scheduledStart.toISOString(),
      scheduledEnd: a.liveClass.scheduledEnd.toISOString(),
      courseId: a.liveClass.course.id,
      courseTitle: a.liveClass.course.title,
      courseCode: a.liveClass.course.code,
      tutorName: a.liveClass.teacher?.user?.name || 'Phonics Tutor',
      studentId: a.studentId,
      studentIdNumber: a.student.studentIdNumber,
      studentName: a.student.user.name,
      studentAvatar: a.student.user.avatar,
      status: a.status,
      joinedAt: a.joinedAt ? a.joinedAt.toISOString() : null,
      leftAt: a.leftAt ? a.leftAt.toISOString() : null,
      notes: a.notes,
      updatedAt: a.updatedAt.toISOString()
    }));

    res.json({
      success: true,
      data: formatted
    });
  } catch (error) {
    console.error('Error fetching attendance records:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch attendance records' });
  }
});

// ==========================================
// 2. LIVE CLASS ROSTER (For Roll Call)
// ==========================================

// GET /api/attendance/classes/:liveClassId/roster
// Returns enrolled students for the class + existing attendance status (or unmarked)
attendanceRouter.get('/classes/:liveClassId/roster', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const liveClassId = req.params.liveClassId as string;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id: liveClassId },
      include: {
        course: {
          include: {
            enrollments: {
              where: { status: 'ACTIVE' },
              include: {
                student: {
                  include: {
                    user: { select: { id: true, name: true, email: true, avatar: true } }
                  }
                }
              }
            }
          }
        },
        attendances: true
      }
    });

    if (!liveClass) {
      res.status(404).json({ success: false, message: 'Live class not found' });
      return;
    }

    // Teacher BOLA Defense
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (liveClass.teacherId !== context.teacherProfileId && liveClass.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers can only view roll call for assigned live classes'
        });
        return;
      }
    }

    const attendanceMap = new Map(liveClass.attendances.map((a) => [a.studentId, a]));

    const roster = liveClass.course.enrollments.map((e) => {
      const existing = attendanceMap.get(e.studentId);
      return {
        studentId: e.student.id,
        studentIdNumber: e.student.studentIdNumber,
        studentName: e.student.user.name,
        studentEmail: e.student.user.email,
        studentAvatar: e.student.user.avatar,
        gradeOrLevel: e.student.gradeOrLevel,
        attendanceId: existing?.id || null,
        status: existing?.status || null,
        joinedAt: existing?.joinedAt ? existing.joinedAt.toISOString() : null,
        notes: existing?.notes || null
      };
    });

    res.json({
      success: true,
      data: {
        liveClass: {
          id: liveClass.id,
          title: liveClass.title,
          platform: liveClass.platform,
          scheduledStart: liveClass.scheduledStart.toISOString(),
          scheduledEnd: liveClass.scheduledEnd.toISOString(),
          courseTitle: liveClass.course.title,
          courseCode: liveClass.course.code
        },
        totalEnrolled: roster.length,
        markedCount: liveClass.attendances.length,
        roster
      }
    });
  } catch (error) {
    console.error('Error fetching class roster:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch class roster' });
  }
});

// ==========================================
// 3. MARK / BATCH MARK ATTENDANCE
// ==========================================

// POST /api/attendance/classes/:liveClassId/mark
// Marks attendance for one or more students, recording audit logs
attendanceRouter.post('/classes/:liveClassId/mark', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const liveClassId = req.params.liveClassId as string;
    const body = req.body;

    const liveClass = await prisma.liveClass.findUnique({
      where: { id: liveClassId },
      include: {
        course: {
          include: {
            enrollments: {
              where: { status: 'ACTIVE' },
              select: { studentId: true }
            }
          }
        }
      }
    });

    if (!liveClass) {
      res.status(404).json({ success: false, message: 'Live class not found' });
      return;
    }

    // TEACHER BOLA DEFENSE: Verify teacher owns the class
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (liveClass.teacherId !== context.teacherProfileId && liveClass.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers can only mark attendance for their assigned live classes'
        });
        return;
      }
    }

    // Handle single student or array of entries
    const items: Array<{ studentId: string; status: AttendanceStatus; notes?: string }> = Array.isArray(body.records)
      ? body.records
      : Array.isArray(body)
      ? body
      : [body];

    if (items.length === 0 || !items[0].studentId) {
      res.status(400).json({ success: false, message: 'studentId and status are required' });
      return;
    }

    const enrolledStudentIds = new Set(liveClass.course.enrollments.map((e) => e.studentId));
    const updatedAttendances: any[] = [];

    for (const item of items) {
      if (!item.studentId || !item.status) continue;

      // Verify student is enrolled in this course
      if (!enrolledStudentIds.has(item.studentId)) {
        continue;
      }

      // Check existing record
      const existing = await prisma.attendance.findUnique({
        where: {
          liveClassId_studentId: {
            liveClassId,
            studentId: item.studentId
          }
        },
        include: {
          student: { include: { user: { select: { name: true } } } }
        }
      });

      const oldStatus = existing ? existing.status : null;

      const record = await prisma.attendance.upsert({
        where: {
          liveClassId_studentId: {
            liveClassId,
            studentId: item.studentId
          }
        },
        update: {
          status: item.status,
          notes: item.notes !== undefined ? item.notes : existing?.notes,
          joinedAt: item.status === AttendanceStatus.PRESENT && !existing?.joinedAt ? new Date() : existing?.joinedAt
        },
        create: {
          liveClassId,
          studentId: item.studentId,
          status: item.status,
          notes: item.notes || null,
          joinedAt: item.status === AttendanceStatus.PRESENT ? new Date() : null
        },
        include: {
          student: { include: { user: { select: { name: true } } } }
        }
      });

      updatedAttendances.push(record);

      // AUDIT LOGGING FOR ATTENDANCE MODIFICATION
      const actionName = existing ? 'ATTENDANCE_STATUS_UPDATED' : 'ATTENDANCE_RECORD_CREATED';
      await prisma.auditLog.create({
        data: {
          userId: req.user!.id || (req.user as any).sub,
          action: actionName,
          entityType: 'Attendance',
          entityId: record.id,
          details: {
            liveClassId,
            classTitle: liveClass.title,
            studentId: item.studentId,
            studentName: record.student.user.name,
            oldStatus,
            newStatus: item.status,
            notes: item.notes || null,
            modifiedBy: req.user!.name || req.user!.email,
            userRole: req.user!.role
          },
          ipAddress: (req.headers['cf-connecting-ip'] as string) || req.ip || req.socket?.remoteAddress || '127.0.0.1',
          userAgent: req.headers['user-agent'] || 'API Client'
        }
      });
    }

    res.status(200).json({
      success: true,
      count: updatedAttendances.length,
      data: updatedAttendances
    });
  } catch (error) {
    console.error('Error marking attendance:', error);
    res.status(500).json({ success: false, message: 'Failed to record attendance' });
  }
});

// ==========================================
// 4. EDIT INDIVIDUAL ATTENDANCE RECORD
// ==========================================

// PATCH /api/attendance/:attendanceId
attendanceRouter.patch('/:attendanceId', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const attendanceId = req.params.attendanceId as string;
    const { status, notes } = req.body as { status?: AttendanceStatus; notes?: string };

    if (!status && notes === undefined) {
      res.status(400).json({ success: false, message: 'No update parameters provided' });
      return;
    }

    const attendance = await prisma.attendance.findUnique({
      where: { id: attendanceId },
      include: {
        liveClass: { include: { course: true } },
        student: { include: { user: { select: { name: true } } } }
      }
    });

    if (!attendance) {
      res.status(404).json({ success: false, message: 'Attendance record not found' });
      return;
    }

    // TEACHER BOLA DEFENSE:
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      const isOwner = attendance.liveClass.teacherId === context.teacherProfileId ||
                      attendance.liveClass.course.teacherId === context.teacherProfileId;
      if (!isOwner) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers cannot edit attendance for classes they do not own'
        });
        return;
      }
    }

    const oldStatus = attendance.status;
    const newStatus = status || attendance.status;

    const updated = await prisma.attendance.update({
      where: { id: attendanceId },
      data: {
        status: newStatus,
        notes: notes !== undefined ? notes : attendance.notes,
        joinedAt: newStatus === AttendanceStatus.PRESENT && !attendance.joinedAt ? new Date() : attendance.joinedAt
      }
    });

    // AUDIT LOG
    await prisma.auditLog.create({
      data: {
        userId: req.user!.id || (req.user as any).sub,
        action: 'ATTENDANCE_MODIFIED',
        entityType: 'Attendance',
        entityId: attendanceId,
        details: {
          liveClassId: attendance.liveClassId,
          classTitle: attendance.liveClass.title,
          studentId: attendance.studentId,
          studentName: attendance.student.user.name,
          oldStatus,
          newStatus,
          notes: notes !== undefined ? notes : attendance.notes,
          modifiedBy: req.user!.name || req.user!.email,
          userRole: req.user!.role
        },
        ipAddress: (req.headers['cf-connecting-ip'] as string) || req.ip || req.socket?.remoteAddress || '127.0.0.1',
        userAgent: req.headers['user-agent'] || 'API Client'
      }
    });

    res.json({
      success: true,
      data: updated
    });
  } catch (error) {
    console.error('Error modifying attendance record:', error);
    res.status(500).json({ success: false, message: 'Failed to update attendance record' });
  }
});

// ==========================================
// 5. STUDENT ATTENDANCE (Student Role Only)
// ==========================================

// GET /api/attendance/my-attendance
attendanceRouter.get('/my-attendance', authenticateToken, requireRole(['STUDENT']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;
    const student = await prisma.student.findUnique({
      where: { userId },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          select: { courseId: true }
        }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Student profile not found' });
      return;
    }

    const records = await prisma.attendance.findMany({
      where: { studentId: student.id },
      include: {
        liveClass: {
          include: {
            course: { select: { title: true, code: true } },
            teacher: { include: { user: { select: { name: true } } } }
          }
        }
      },
      orderBy: { liveClass: { scheduledStart: 'desc' } }
    });

    if (records.length === 0) {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const monthlyRecs = devFallbackStore.getMonthlyAttendance(currentMonth, student.id);
      const monthlyRec = monthlyRecs[0] || devFallbackStore.getMonthlyAttendance(currentMonth, student.studentIdNumber)[0];

      if (monthlyRec) {
        const total = monthlyRec.sessions.filter((s: any) => s.status !== 'UPCOMING').length || monthlyRec.totalHeld || 8;
        const present = monthlyRec.sessions.filter((s: any) => s.status === 'PRESENT').length;
        const late = monthlyRec.sessions.filter((s: any) => s.status === 'LATE').length;
        const absent = monthlyRec.sessions.filter((s: any) => s.status === 'ABSENT').length;
        const attendanceRate = monthlyRec.attendancePercentage ?? (total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 100);

        const formattedRecords = monthlyRec.sessions.map((s: any) => ({
          id: `att-sess-${s.sessionNumber}-${student.id}`,
          classId: `class-sess-${s.sessionNumber}`,
          classTitle: s.title || `Class ${s.sessionNumber}`,
          courseTitle: 'Phonics Sound Masterclass',
          courseCode: 'PHO-101',
          platform: 'ZOOM',
          scheduledStart: `${s.date || '2026-10-06'}T16:00:00.000Z`,
          scheduledEnd: `${s.date || '2026-10-06'}T17:00:00.000Z`,
          tutorName: monthlyRec.teacherAssigned || 'Viji (Phonics Specialist)',
          status: s.status,
          joinedAt: s.status === 'PRESENT' ? `${s.date}T16:02:00.000Z` : null,
          notes: s.notes || (s.status === 'PRESENT' ? 'Active participation' : ''),
          topic: s.topic,
          date: s.date,
          dayName: s.dayName,
          timings: s.scheduledTime || s.timings,
          sessionNumber: s.sessionNumber,
          week: s.week,
          classInWeek: s.classInWeek
        }));

        res.json({
          success: true,
          data: {
            summary: {
              totalSessions: total,
              present,
              late,
              absent,
              excused: 0,
              attendanceRate
            },
            records: formattedRecords
          }
        });
        return;
      }
    }

    const total = records.length;
    const present = records.filter((r) => r.status === AttendanceStatus.PRESENT).length;
    const late = records.filter((r) => r.status === AttendanceStatus.LATE).length;
    const absent = records.filter((r) => r.status === AttendanceStatus.ABSENT).length;
    const excused = records.filter((r) => r.status === AttendanceStatus.EXCUSED).length;

    // Standard formula: Present = 1, Excused = 1, Late = 0.5
    const attendanceRate = total > 0
      ? Math.min(100, Math.round(((present + late * 0.5 + excused) / total) * 100))
      : 100;

    const formattedRecords = records.map((r) => ({
      id: r.id,
      classId: r.liveClassId,
      classTitle: r.liveClass.title,
      courseTitle: r.liveClass.course.title,
      courseCode: r.liveClass.course.code,
      platform: r.liveClass.platform,
      scheduledStart: r.liveClass.scheduledStart.toISOString(),
      scheduledEnd: r.liveClass.scheduledEnd.toISOString(),
      tutorName: r.liveClass.teacher?.user?.name || 'Phonics Tutor',
      status: r.status,
      joinedAt: r.joinedAt ? r.joinedAt.toISOString() : null,
      notes: r.notes
    }));

    res.json({
      success: true,
      data: {
        summary: {
          totalSessions: total,
          present,
          late,
          absent,
          excused,
          attendanceRate
        },
        records: formattedRecords
      }
    });
  } catch {
    console.warn('Database query unavailable for student attendance, retrieving from devFallbackStore');
    try {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const userId = req.user!.id || (req.user as any).sub;
      const students = devFallbackStore.getStudents();
      const student = students.find((s) => s.userId === userId || s.email.toLowerCase() === req.user?.email?.toLowerCase()) || students[0];
      const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const [monthlyRec] = devFallbackStore.getMonthlyAttendance(currentMonth, student?.id);

      if (monthlyRec) {
        const formattedRecords = monthlyRec.sessions.map((s) => ({
          id: `att-sess-${s.sessionNumber}`,
          classId: `class-sess-${s.sessionNumber}`,
          classTitle: s.title,
          courseTitle: 'Phonics Sound Masterclass',
          courseCode: 'PHO-101',
          platform: 'ZOOM',
          scheduledStart: `${s.date || '2026-10-06'}T16:00:00.000Z`,
          scheduledEnd: `${s.date || '2026-10-06'}T17:00:00.000Z`,
          tutorName: monthlyRec.teacherAssigned || 'Tutor',
          status: s.status,
          joinedAt: s.status === 'PRESENT' ? `${s.date}T16:02:00.000Z` : null,
          notes: s.notes,
          topic: s.topic,
          timings: s.scheduledTime,
          date: s.date,
          dayName: s.dayName,
          sessionNumber: s.sessionNumber,
          week: s.week,
          classInWeek: s.classInWeek
        }));

        res.json({
          success: true,
          data: {
            month: currentMonth,
            standard: '8 Classes Per Month (2 Classes / Week)',
            summary: {
              totalSessions: monthlyRec.totalHeld,
              present: monthlyRec.attendedCount,
              late: monthlyRec.sessions.filter((s) => s.status === 'LATE').length,
              absent: monthlyRec.sessions.filter((s) => s.status === 'ABSENT').length,
              excused: 0,
              attendanceRate: monthlyRec.attendancePercentage
            },
            sessions: monthlyRec.sessions,
            records: formattedRecords
          }
        });
        return;
      }
    } catch (fbErr) {
      console.error('Fallback attendance query error:', fbErr);
    }
    res.status(500).json({ success: false, message: 'Failed to retrieve your attendance history' });
  }
});

// ==========================================
// 6. STUDENT-SPECIFIC ATTENDANCE (IDOR Protected for Parent / Teacher / Admin)
// ==========================================

// GET /api/attendance/students/:studentId
attendanceRouter.get('/students/:studentId', authenticateToken, async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const studentId = req.params.studentId as string;
    const userRole = req.user!.role;
    const userId = req.user!.id || (req.user as any).sub;

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { name: true, email: true } },
        parent: { select: { userId: true } }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    // Role-based IDOR/BOLA Checks:
    if (userRole === 'STUDENT') {
      if (student.userId !== userId) {
        res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: 'IDOR Violation: Students cannot view other students attendance' });
        return;
      }
    } else if (userRole === 'PARENT') {
      if (student.parent?.userId !== userId) {
        res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: 'IDOR Violation: Parents can only view attendance for their own children' });
        return;
      }
    } else if (userRole === 'TEACHER') {
      const context = await resolveAuthContext(req);
      const isEnrolledInTeacherCourse = await prisma.enrollment.findFirst({
        where: {
          studentId,
          status: 'ACTIVE',
          course: { teacherId: context.teacherProfileId }
        }
      });
      if (!isEnrolledInTeacherCourse) {
        res.status(403).json({ success: false, code: 'BOLA_VIOLATION', message: 'BOLA Violation: Teachers can only view attendance for students enrolled in their assigned courses' });
        return;
      }
    }

    const records = await prisma.attendance.findMany({
      where: { studentId },
      include: {
        liveClass: {
          include: {
            course: { select: { title: true, code: true } },
            teacher: { include: { user: { select: { name: true } } } }
          }
        }
      },
      orderBy: { liveClass: { scheduledStart: 'desc' } }
    });

    const total = records.length;
    const present = records.filter((r) => r.status === AttendanceStatus.PRESENT).length;
    const late = records.filter((r) => r.status === AttendanceStatus.LATE).length;
    const absent = records.filter((r) => r.status === AttendanceStatus.ABSENT).length;
    const excused = records.filter((r) => r.status === AttendanceStatus.EXCUSED).length;
    const attendanceRate = total > 0
      ? Math.min(100, Math.round(((present + late * 0.5 + excused) / total) * 100))
      : 100;

    res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          name: student.user.name,
          studentIdNumber: student.studentIdNumber
        },
        summary: {
          totalSessions: total,
          present,
          late,
          absent,
          excused,
          attendanceRate
        },
        records: records.map((r) => ({
          id: r.id,
          classTitle: r.liveClass.title,
          courseTitle: r.liveClass.course.title,
          scheduledStart: r.liveClass.scheduledStart.toISOString(),
          status: r.status,
          joinedAt: r.joinedAt ? r.joinedAt.toISOString() : null,
          notes: r.notes
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching student attendance detail:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch student attendance' });
  }
});

// ==========================================
// 7. ATTENDANCE REPORTS & METRICS
// ==========================================

// GET /api/attendance/reports
attendanceRouter.get('/reports', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    let courseWhere: any = {};

    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      courseWhere = { teacherId: context.teacherProfileId };
    }

    const courses = await prisma.course.findMany({
      where: courseWhere,
      include: {
        liveClasses: {
          include: {
            attendances: true
          }
        },
        enrollments: {
          where: { status: 'ACTIVE' },
          include: {
            student: {
              include: { user: { select: { name: true } }, attendanceRecords: true }
            }
          }
        }
      }
    });

    let totalSessions = 0;
    let totalPresent = 0;
    let totalLate = 0;
    let totalAbsent = 0;
    let totalExcused = 0;

    const courseReports = courses.map((c) => {
      let cSessions = 0;
      let cPresent = 0;
      let cLate = 0;
      let cAbsent = 0;
      let cExcused = 0;

      c.liveClasses.forEach((cls) => {
        cls.attendances.forEach((att) => {
          cSessions++;
          totalSessions++;
          if (att.status === AttendanceStatus.PRESENT) {
            cPresent++;
            totalPresent++;
          } else if (att.status === AttendanceStatus.LATE) {
            cLate++;
            totalLate++;
          } else if (att.status === AttendanceStatus.ABSENT) {
            cAbsent++;
            totalAbsent++;
          } else if (att.status === AttendanceStatus.EXCUSED) {
            cExcused++;
            totalExcused++;
          }
        });
      });

      const cRate = cSessions > 0
        ? Math.min(100, Math.round(((cPresent + cLate * 0.5 + cExcused) / cSessions) * 100))
        : 100;

      return {
        courseId: c.id,
        courseTitle: c.title,
        courseCode: c.code,
        liveClassesCount: c.liveClasses.length,
        enrolledStudentsCount: c.enrollments.length,
        totalAttendanceMarked: cSessions,
        present: cPresent,
        late: cLate,
        absent: cAbsent,
        excused: cExcused,
        attendanceRate: cRate
      };
    });

    const overallRate = totalSessions > 0
      ? Math.min(100, Math.round(((totalPresent + totalLate * 0.5 + totalExcused) / totalSessions) * 100))
      : 100;

    res.json({
      success: true,
      data: {
        overall: {
          totalSessions,
          present: totalPresent,
          late: totalLate,
          absent: totalAbsent,
          excused: totalExcused,
          attendanceRate: overallRate
        },
        courses: courseReports
      }
    });
  } catch (error) {
    console.error('Error generating attendance report:', error);
    res.status(500).json({ success: false, message: 'Failed to generate attendance report' });
  }
});

// ==========================================
// 8. AUDIT LOGS FOR ATTENDANCE
// ==========================================

// GET /api/attendance/audit-logs (Admin Only)
attendanceRouter.get('/audit-logs', authenticateToken, requireRole(['SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { entityType: 'Attendance' },
      include: {
        user: { select: { name: true, email: true, role: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    console.error('Error fetching attendance audit logs:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch attendance audit trail' });
  }
});
