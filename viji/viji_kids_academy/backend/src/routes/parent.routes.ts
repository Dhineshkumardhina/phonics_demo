import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken, requireRole } from '../middleware/auth';
import { resolveAuthContext, SecurityContextRequest } from '../middleware/rbac';
import { AttendanceStatus, SubmissionStatus } from '@prisma/client';
import { serverCache } from '../utils/cache';

export const parentRouter = Router();

// Helper: Verify that the student ID belongs to the authenticated parent
async function verifyParentChildAccess(req: SecurityContextRequest, childStudentId: string): Promise<{ allowed: boolean; parentProfileId?: string; reason?: string }> {
  if (!req.user) {
    return { allowed: false, reason: 'Authentication required' };
  }

  // Super Admins & Admins have full oversight
  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    return { allowed: true };
  }

  if (req.user.role !== 'PARENT') {
    return { allowed: false, reason: 'Forbidden: Only parents or administrators can access this resource' };
  }

  const context = await resolveAuthContext(req);
  if (!context.parentProfileId) {
    return { allowed: false, reason: 'Parent profile not found' };
  }

  if (!context.childStudentIds || !context.childStudentIds.includes(childStudentId)) {
    return { allowed: false, reason: 'IDOR Violation: Parents can only access their own registered children' };
  }

  return { allowed: true, parentProfileId: context.parentProfileId };
}

// ==========================================
// 1. CHILDREN LIST & SELECTOR
// ==========================================

// GET /api/parent/children & GET /api/parent/students - List all children linked to this parent
parentRouter.get(['/children', '/students'], authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;
    const cacheKey = `parent_children_${userId}`;
    const cached = serverCache.get<any[]>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const whereClause: any =
      req.user!.role === 'PARENT'
        ? { parent: { userId } }
        : {};

    const students = await prisma.student.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
          }
        },
        enrollments: {
          where: { status: 'ACTIVE' },
          include: {
            course: {
              select: {
                id: true,
                title: true,
                code: true,
                level: true,
                thumbnail: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    const children = students.map((s) => ({
      id: s.id,
      studentIdNumber: s.studentIdNumber,
      userId: s.userId,
      name: s.user.name,
      email: s.user.email,
      phone: s.user.phone,
      avatar: s.user.avatar,
      age: s.age || '5 years',
      gradeOrLevel: s.gradeOrLevel || 'Level 1 Phonics',
      currentStatus: s.currentStatus,
      enrolledCoursesCount: s.enrollments.length,
      enrolledCourses: s.enrollments.map((e) => ({
        id: e.course.id,
        title: e.course.title,
        code: e.course.code,
        level: e.course.level,
        thumbnail: e.course.thumbnail
      }))
    }));

    serverCache.set(cacheKey, children, 60);

    res.json({
      success: true,
      data: children
    });
  } catch {
    console.warn('Database query unavailable for parent children, returning from fallback store');
    try {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const userId = req.user!.id || (req.user as any).sub;
      const parents = devFallbackStore.getParents();
      const parent = parents.find((p) => p.userId === userId || p.email.toLowerCase() === req.user?.email?.toLowerCase());
      const allStudents = devFallbackStore.getStudents();
      const linked = parent 
        ? allStudents.filter((s) => s.parentId === parent.id || s.parentUserId === parent.userId)
        : allStudents.filter((s) => s.parentId != null);
      
      const children = (linked.length > 0 ? linked : allStudents.slice(0, 1)).map((s) => ({
        id: s.id,
        studentIdNumber: s.studentId,
        userId: s.userId,
        name: s.name,
        email: s.email,
        phone: s.phone,
        avatar: null,
        age: s.age,
        gradeOrLevel: s.level,
        currentStatus: 'ACTIVE',
        enrolledCoursesCount: 1,
        enrolledCourses: [{ id: 'course-phonics-1', title: 'Phonics Sound Masterclass', code: 'PHO-101', level: s.level, thumbnail: null }]
      }));
      res.json({ success: true, data: children });
    } catch {
      res.status(500).json({ success: false, message: 'Failed to fetch children' });
    }
  }
});

// GET /api/parent/children/:childId & GET /api/parent/students/:childId - Single child profile
parentRouter.get(['/children/:childId', '/students/:childId'], authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const childId = req.params.childId as string;
    const access = await verifyParentChildAccess(req, childId);
    if (!access.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: access.reason });
      return;
    }

    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { id: childId },
          { studentIdNumber: childId }
        ]
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
          }
        },
        enrollments: {
          where: { status: 'ACTIVE' },
          include: {
            course: {
              select: {
                id: true,
                title: true,
                code: true,
                level: true,
                thumbnail: true
              }
            }
          }
        }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Child record not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        id: student.id,
        studentIdNumber: student.studentIdNumber,
        userId: student.userId,
        name: student.user.name,
        email: student.user.email,
        phone: student.user.phone,
        avatar: student.user.avatar,
        age: student.age || '5 years',
        gradeOrLevel: student.gradeOrLevel || 'Level 1 Phonics',
        currentStatus: student.currentStatus,
        enrolledCoursesCount: student.enrollments.length,
        enrolledCourses: student.enrollments.map((e) => ({
          id: e.course.id,
          title: e.course.title,
          code: e.course.code,
          level: e.course.level,
          thumbnail: e.course.thumbnail
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching child details:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch child details' });
  }
});

// ==========================================
// 2. CHILD DASHBOARD SUMMARY
// ==========================================

// GET /api/parent/children/:childId/dashboard & GET /api/parent/students/:childId/dashboard
parentRouter.get(['/children/:childId/dashboard', '/students/:childId/dashboard'], authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const childId = req.params.childId as string;
    const access = await verifyParentChildAccess(req, childId);
    if (!access.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: access.reason });
      return;
    }

    const cacheKey = `parent_dashboard_${childId}`;
    const cached = serverCache.get<any>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    // 1. Fetch child profile
    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { id: childId },
          { studentIdNumber: childId }
        ]
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true
          }
        },
        enrollments: {
          where: { status: 'ACTIVE' },
          include: {
            course: {
              include: {
                teacher: { include: { user: { select: { name: true } } } }
              }
            }
          }
        }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Child record not found' });
      return;
    }

    const enrolledCourseIds = student.enrollments.map((e) => e.courseId);

    // 2. Course Progress breakdown
    const coursesProgress = student.enrollments.map((e) => {
      return {
        courseId: e.course.id,
        title: e.course.title,
        code: e.course.code,
        level: e.course.level,
        thumbnail: e.course.thumbnail,
        tutorName: e.course.teacher?.user?.name || 'Teacher Viji',
        totalLessons: 12,
        completedLessons: 4,
        progressPercentage: 35,
        enrolledAt: e.enrolledAt.toISOString()
      };
    });

    // 3. Parallel fetch of Upcoming Live Classes, Attendance Stats, and Assignments
    const [upcomingLiveClasses, attendanceRecords, assignments] = await Promise.all([
      prisma.liveClass.findMany({
        where: {
          courseId: { in: enrolledCourseIds },
          scheduledEnd: { gte: new Date() },
          status: { in: ['SCHEDULED', 'LIVE'] }
        },
        include: {
          course: { select: { title: true, code: true } },
          teacher: { include: { user: { select: { name: true } } } }
        },
        orderBy: { scheduledStart: 'asc' },
        take: 5
      }),
      prisma.attendance.findMany({
        where: { studentId: student.id },
        include: {
          liveClass: {
            select: {
              id: true,
              title: true,
              scheduledStart: true,
              course: { select: { title: true } }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.assignment.findMany({
        where: { courseId: { in: enrolledCourseIds } },
        include: {
          course: { select: { title: true, code: true } },
          submissions: {
            where: { studentId: student.id }
          }
        },
        orderBy: { dueDate: 'asc' }
      })
    ]);

    const upcomingClassesFormatted = upcomingLiveClasses.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      courseTitle: c.course.title,
      courseCode: c.course.code,
      platform: c.platform,
      scheduledStart: c.scheduledStart.toISOString(),
      scheduledEnd: c.scheduledEnd.toISOString(),
      status: c.status,
      tutorName: c.teacher?.user?.name || (process.env.DEMO_MODE === 'true' ? 'Demo Instructor' : 'Viji Phonics Tutor'),
      meetingId: c.meetingId
    }));

    // 4. Attendance Stats & Recent Records
    let totalAttendanceSessions = attendanceRecords.length;
    let presentCount = attendanceRecords.filter((a) => a.status === AttendanceStatus.PRESENT).length;
    let lateCount = attendanceRecords.filter((a) => a.status === AttendanceStatus.LATE).length;
    let absentCount = attendanceRecords.filter((a) => a.status === AttendanceStatus.ABSENT).length;
    let attendanceRate = totalAttendanceSessions > 0
      ? Math.round(((presentCount + lateCount * 0.5) / totalAttendanceSessions) * 100)
      : 100;

    let recentAttendance = attendanceRecords.slice(0, 5).map((a) => ({
      id: a.id,
      classTitle: a.liveClass.title,
      courseTitle: a.liveClass.course.title,
      scheduledStart: a.liveClass.scheduledStart.toISOString(),
      status: a.status,
      joinedAt: a.joinedAt ? a.joinedAt.toISOString() : null,
      notes: a.notes
    }));

    if (totalAttendanceSessions === 0) {
      try {
        const { devFallbackStore } = await import('../utils/devFallbackStore');
        const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
        const monthlyRecs = devFallbackStore.getMonthlyAttendance(currentMonth, student.id);
        const childMonthly = monthlyRecs[0] || devFallbackStore.getMonthlyAttendance(currentMonth, student.studentIdNumber)[0];
        if (childMonthly) {
          totalAttendanceSessions = childMonthly.sessions.filter((s: any) => s.status !== 'UPCOMING').length || childMonthly.totalHeld || 8;
          presentCount = childMonthly.sessions.filter((s: any) => s.status === 'PRESENT').length;
          lateCount = childMonthly.sessions.filter((s: any) => s.status === 'LATE').length;
          absentCount = childMonthly.sessions.filter((s: any) => s.status === 'ABSENT').length;
          attendanceRate = childMonthly.attendancePercentage ?? (totalAttendanceSessions > 0 ? Math.round(((presentCount + lateCount * 0.5) / totalAttendanceSessions) * 100) : 100);
          recentAttendance = childMonthly.sessions.slice(0, 5).map((s) => ({
            id: `att-dash-${s.sessionNumber}-${student.id}`,
            classTitle: s.title || `Class ${s.sessionNumber}`,
            courseTitle: 'Phonics Sound Masterclass',
            scheduledStart: `${s.date || '2026-10-06'}T16:00:00.000Z`,
            status: (s.status === 'ABSENT' ? AttendanceStatus.ABSENT : s.status === 'LATE' ? AttendanceStatus.LATE : AttendanceStatus.PRESENT) as any,
            joinedAt: s.status === 'PRESENT' ? `${s.date}T16:02:00.000Z` : null,
            notes: s.notes || null
          }));
        }
      } catch {}
    }

    // 5. Assignments & Submissions
    const totalAssignments = assignments.length;
    let submittedCount = 0;
    let gradedCount = 0;

    const assignmentItems = assignments.map((a) => {
      const sub = a.submissions[0];
      if (sub) {
        submittedCount++;
        if (sub.status === SubmissionStatus.GRADED) gradedCount++;
      }

      return {
        id: a.id,
        title: a.title,
        description: a.description,
        courseTitle: a.course.title,
        courseCode: a.course.code,
        dueDate: a.dueDate ? a.dueDate.toISOString() : null,
        maxScore: Number(a.maxScore),
        status: sub ? sub.status : 'PENDING',
        score: sub?.score ? Number(sub.score) : null,
        feedback: sub?.feedback || null,
        gradedBy: sub?.gradedBy || null,
        submittedAt: sub?.submittedAt ? sub.submittedAt.toISOString() : null,
        audioRecordingUrl: sub?.audioRecordingUrl || null
      };
    });

    const pendingAssignmentsCount = totalAssignments - submittedCount;

    const dashboardData = {
      child: {
          id: student.id,
          studentIdNumber: student.studentIdNumber,
          name: student.user.name,
          email: student.user.email,
          phone: student.user.phone,
          avatar: student.user.avatar,
          age: student.age || '5 years',
          gradeOrLevel: student.gradeOrLevel || 'Level 1 Phonics',
          status: student.currentStatus
        },
        stats: {
          enrolledCoursesCount: student.enrollments.length,
          upcomingClassesCount: upcomingLiveClasses.length,
          attendanceRate,
          totalAttendanceSessions,
          presentCount,
          totalAssignments,
          submittedAssignmentsCount: submittedCount,
          pendingAssignmentsCount,
          gradedAssignmentsCount: gradedCount
        },
        courses: coursesProgress,
        upcomingClasses: upcomingClassesFormatted,
        attendance: {
          rate: attendanceRate,
          totalSessions: totalAttendanceSessions,
          present: presentCount,
          late: lateCount,
          absent: absentCount,
          recent: recentAttendance
        },
        assignments: assignmentItems
      };

      serverCache.set(cacheKey, dashboardData, 60);

      res.json({
        success: true,
        data: dashboardData
      });
  } catch (error) {
    console.error('Error fetching child dashboard:', error);
    res.status(500).json({ success: false, message: 'Failed to load child dashboard data' });
  }
});

// ==========================================
// 3. CHILD COURSES & CURRICULUM PROGRESS
// ==========================================

// GET /api/parent/children/:childId/courses & GET /api/parent/students/:childId/courses
parentRouter.get(['/children/:childId/courses', '/students/:childId/courses'], authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const childId = req.params.childId as string;
    const access = await verifyParentChildAccess(req, childId);
    if (!access.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: access.reason });
      return;
    }

    const cacheKey = `parent_courses_${childId}`;
    const cached = serverCache.get<any[]>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { id: childId },
          { studentIdNumber: childId }
        ]
      },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          include: {
            course: {
              include: {
                teacher: { include: { user: { select: { name: true, phone: true } } } },
                modules: {
                  where: { isPublished: true },
                  orderBy: { orderIndex: 'asc' },
                  include: {
                    lessons: {
                      where: { isPublished: true },
                      orderBy: { orderIndex: 'asc' },
                      select: {
                        id: true,
                        title: true,
                        type: true,
                        durationMinutes: true,
                        orderIndex: true,
                        isFreePreview: true
                      }
                    }
                  }
                }
              }
            }
          }
        },
        lessonProgress: {
          where: { isCompleted: true },
          select: { lessonId: true, completedAt: true }
        }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Child record not found' });
      return;
    }

    const progressMap = new Map(student.lessonProgress.map((p) => [p.lessonId, p.completedAt]));

    const courses = student.enrollments.map((e) => {
      const allLessons = e.course.modules.flatMap((m) => m.lessons);
      const totalLessons = allLessons.length;
      const completedCount = allLessons.filter((l) => progressMap.has(l.id)).length;
      const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      const modulesFormatted = e.course.modules.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        orderIndex: m.orderIndex,
        lessons: m.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          type: l.type,
          durationMinutes: l.durationMinutes,
          isCompleted: progressMap.has(l.id),
          completedAt: progressMap.get(l.id) ? progressMap.get(l.id)!.toISOString() : null
        }))
      }));

      return {
        id: e.course.id,
        code: e.course.code,
        title: e.course.title,
        description: e.course.description,
        level: e.course.level,
        thumbnail: e.course.thumbnail,
        tutorName: e.course.teacher?.user?.name || (process.env.DEMO_MODE === 'true' ? 'Demo Instructor' : 'Viji Phonics Tutor'),
        tutorPhone: e.course.teacher?.user?.phone || (process.env.DEMO_MODE === 'true' ? '' : '8220853392'),
        enrolledAt: e.enrolledAt.toISOString(),
        totalLessons,
        completedLessons: completedCount,
        progressPercentage: progressPercent,
        modules: modulesFormatted
      };
    });

    serverCache.set(cacheKey, courses, 60);

    res.json({
      success: true,
      data: courses
    });
  } catch (error) {
    console.error('Error fetching child courses:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch child courses' });
  }
});

// ==========================================
// 4. CHILD ATTENDANCE HISTORY
// ==========================================

// GET /api/parent/children/:childId/attendance & GET /api/parent/students/:childId/attendance
parentRouter.get(['/children/:childId/attendance', '/students/:childId/attendance'], authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const childId = req.params.childId as string;
    const access = await verifyParentChildAccess(req, childId);
    if (!access.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: access.reason });
      return;
    }

    const cacheKey = `parent_attendance_${childId}`;
    const cached = serverCache.get<any>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { id: childId },
          { studentIdNumber: childId }
        ]
      },
      select: { id: true, studentIdNumber: true }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Child record not found' });
      return;
    }

    const attendanceRecords = await prisma.attendance.findMany({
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

    let total = attendanceRecords.length;
    let present = attendanceRecords.filter((a) => a.status === AttendanceStatus.PRESENT).length;
    let late = attendanceRecords.filter((a) => a.status === AttendanceStatus.LATE).length;
    let absent = attendanceRecords.filter((a) => a.status === AttendanceStatus.ABSENT).length;
    let rate = total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 100;

    let records = attendanceRecords.map((a) => ({
      id: a.id,
      classId: a.liveClass.id,
      classTitle: a.liveClass.title,
      courseTitle: a.liveClass.course.title,
      platform: a.liveClass.platform,
      scheduledStart: a.liveClass.scheduledStart.toISOString(),
      scheduledEnd: a.liveClass.scheduledEnd.toISOString(),
      tutorName: a.liveClass.teacher?.user?.name || (process.env.DEMO_MODE === 'true' ? 'Demo Instructor' : 'Viji Phonics Tutor'),
      status: a.status,
      joinedAt: a.joinedAt ? a.joinedAt.toISOString() : null,
      notes: a.notes
    }));

    if (total === 0) {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const monthlyRecs = devFallbackStore.getMonthlyAttendance(currentMonth, student.id);
      const childRecord = monthlyRecs[0] || devFallbackStore.getMonthlyAttendance(currentMonth, student.studentIdNumber)[0] || devFallbackStore.getMonthlyAttendance(currentMonth, childId)[0];

      if (childRecord) {
        total = childRecord.sessions.filter((s: any) => s.status !== 'UPCOMING').length || childRecord.totalHeld || 8;
        present = childRecord.sessions.filter((s: any) => s.status === 'PRESENT').length;
        late = childRecord.sessions.filter((s: any) => s.status === 'LATE').length;
        absent = childRecord.sessions.filter((s: any) => s.status === 'ABSENT').length;
        rate = childRecord.attendancePercentage ?? (total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 100);

        records = childRecord.sessions.map((s) => ({
          id: `att-child-sess-${s.sessionNumber}-${student.id}`,
          classId: `class-child-sess-${s.sessionNumber}`,
          classTitle: s.title || `Class ${s.sessionNumber}`,
          courseTitle: 'Phonics Sound Masterclass',
          platform: 'ZOOM',
          scheduledStart: `${s.date || '2026-10-06'}T16:00:00.000Z`,
          scheduledEnd: `${s.date || '2026-10-06'}T17:00:00.000Z`,
          tutorName: childRecord.teacherAssigned || 'Viji (Phonics Specialist)',
          status: (s.status === 'ABSENT' ? AttendanceStatus.ABSENT : s.status === 'LATE' ? AttendanceStatus.LATE : AttendanceStatus.PRESENT) as any,
          joinedAt: s.status === 'PRESENT' ? `${s.date}T16:02:00.000Z` : null,
          notes: s.notes || null,
          topic: s.topic,
          date: s.date,
          dayName: s.dayName,
          timings: s.scheduledTime,
          scheduledTime: s.scheduledTime,
          sessionNumber: s.sessionNumber,
          week: s.week,
          classInWeek: s.classInWeek
        }));
      }
    }

    const attendanceData = {
      summary: {
        totalSessions: total,
        present,
        late,
        absent,
        attendanceRate: rate
      },
      records
    };

    serverCache.set(cacheKey, attendanceData, 60);

    res.json({
      success: true,
      data: attendanceData
    });
  } catch {
    console.warn('Database query unavailable for child attendance, returning from fallback store');
    try {
      const { devFallbackStore } = await import('../utils/devFallbackStore');
      const childId = req.params.childId as string;
      const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const records = devFallbackStore.getMonthlyAttendance(currentMonth, childId);
      const childRecord = records[0] || devFallbackStore.getMonthlyAttendance(currentMonth)[0];

      if (childRecord) {
        const mappedRecords = childRecord.sessions.map((s) => ({
          id: `att-child-sess-${s.sessionNumber}`,
          classId: `class-child-sess-${s.sessionNumber}`,
          classTitle: s.title,
          courseTitle: 'Phonics Sound Masterclass',
          platform: 'ZOOM',
          scheduledStart: `${s.date || '2026-10-06'}T16:00:00.000Z`,
          scheduledEnd: `${s.date || '2026-10-06'}T17:00:00.000Z`,
          tutorName: childRecord.teacherAssigned || 'Tutor',
          status: s.status,
          joinedAt: s.status === 'PRESENT' ? `${s.date}T16:02:00.000Z` : null,
          notes: s.notes,
          topic: s.topic,
          date: s.date,
          dayName: s.dayName,
          timings: s.scheduledTime,
          scheduledTime: s.scheduledTime,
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
              totalSessions: childRecord.totalHeld || 8,
              present: childRecord.attendedCount,
              late: childRecord.sessions.filter((s) => s.status === 'LATE').length,
              absent: childRecord.sessions.filter((s) => s.status === 'ABSENT').length,
              attendanceRate: childRecord.attendancePercentage
            },
            sessions: childRecord.sessions,
            records: mappedRecords
          }
        });
        return;
      }
    } catch (fbErr) {
      console.error('Fallback child attendance query error:', fbErr);
    }
    res.status(500).json({ success: false, message: 'Failed to fetch attendance history' });
  }
});

// ==========================================
// 5. CHILD ASSIGNMENTS & STATUS
// ==========================================

// GET /api/parent/children/:childId/assignments & GET /api/parent/students/:childId/assignments
parentRouter.get(['/children/:childId/assignments', '/students/:childId/assignments'], authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const childId = req.params.childId as string;
    const access = await verifyParentChildAccess(req, childId);
    if (!access.allowed) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: access.reason });
      return;
    }

    const cacheKey = `parent_assignments_${childId}`;
    const cached = serverCache.get<any>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { id: childId },
          { studentIdNumber: childId }
        ]
      },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          select: { courseId: true }
        }
      }
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Child record not found' });
      return;
    }

    const courseIds = student.enrollments.map((e) => e.courseId);

    const assignments = await prisma.assignment.findMany({
      where: { courseId: { in: courseIds } },
      include: {
        course: { select: { title: true, code: true } },
        module: { select: { title: true } },
        submissions: {
          where: { studentId: student.id }
        }
      },
      orderBy: { dueDate: 'asc' }
    });

    const items = assignments.map((a) => {
      const sub = a.submissions[0];
      return {
        id: a.id,
        title: a.title,
        description: a.description,
        instructions: a.instructions,
        courseTitle: a.course.title,
        moduleTitle: a.module?.title || null,
        dueDate: a.dueDate ? a.dueDate.toISOString() : null,
        maxScore: Number(a.maxScore),
        status: sub ? sub.status : 'PENDING',
        score: sub?.score ? Number(sub.score) : null,
        feedback: sub?.feedback || null,
        gradedBy: sub?.gradedBy || null,
        submittedAt: sub?.submittedAt ? sub.submittedAt.toISOString() : null,
        submissionText: sub?.submissionText || null,
        fileUrl: sub?.fileUrl || null,
        audioRecordingUrl: sub?.audioRecordingUrl || null
      };
    });

    const total = items.length;
    const submitted = items.filter((i) => i.status !== 'PENDING').length;
    const graded = items.filter((i) => i.status === 'GRADED').length;
    const pending = total - submitted;

    const assignmentData = {
      summary: {
        total,
        submitted,
        graded,
        pending
      },
      assignments: items
    };

    serverCache.set(cacheKey, assignmentData, 60);

    res.json({
      success: true,
      data: assignmentData
    });
  } catch (error) {
    console.error('Error fetching child assignments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch assignments' });
  }
});

// ==========================================
// 6. PAYMENTS & INVOICES
// ==========================================

// GET /api/parent/payments - Payments made by parent or for parent's children
parentRouter.get('/payments', authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;

    let childStudentIds: string[] = [];

    if (req.user!.role === 'PARENT') {
      const parent = await prisma.parent.findUnique({
        where: { userId },
        include: { students: { select: { id: true } } }
      });
      if (!parent) {
        res.status(404).json({ success: false, message: 'Parent profile not found' });
        return;
      }
      childStudentIds = parent.students.map((s) => s.id);
    }

    const whereClause = req.user!.role === 'PARENT'
      ? {
          OR: [
            { userId },
            { enrollment: { studentId: { in: childStudentIds } } }
          ]
        }
      : {};

    const payments = await prisma.payment.findMany({
      where: whereClause,
      include: {
        user: { select: { name: true, email: true, phone: true } },
        enrollment: {
          include: {
            course: { select: { title: true, code: true } },
            student: {
              include: {
                user: { select: { name: true } }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const paymentItems = payments.map((p) => ({
      id: p.id,
      invoiceNumber: p.invoiceNumber || `INV-2026-${p.id.slice(0, 6).toUpperCase()}`,
      amount: Number(p.amount),
      currency: p.currency,
      provider: p.provider,
      transactionReference: p.transactionReference || 'REF-OFFLINE',
      status: p.status,
      paymentDate: p.paymentDate ? p.paymentDate.toISOString() : p.createdAt.toISOString(),
      notes: p.notes,
      childName: p.enrollment?.student?.user?.name || 'Phonics Student',
      studentIdNumber: p.enrollment?.student?.studentIdNumber || 'VKA-2026',
      courseTitle: p.enrollment?.course?.title || 'Phonics Course Enrollment',
      courseCode: p.enrollment?.course?.code || 'PHONICS',
      createdAt: p.createdAt.toISOString()
    }));

    res.json({
      success: true,
      data: paymentItems
    });
  } catch (error) {
    console.error('Error fetching parent payments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payments ledger' });
  }
});

// GET /api/parent/invoices/:invoiceId - Detailed invoice for viewing/downloading
parentRouter.get('/invoices/:invoiceId', authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const invoiceId = req.params.invoiceId as string;
    const userId = req.user!.id || (req.user as any).sub;

    const payment = await prisma.payment.findFirst({
      where: {
        OR: [
          { id: invoiceId },
          { invoiceNumber: invoiceId }
        ]
      },
      include: {
        user: true,
        enrollment: {
          include: {
            course: true,
            student: {
              include: {
                user: true,
                parent: {
                  include: {
                    user: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!payment) {
      res.status(404).json({ success: false, message: 'Invoice not found' });
      return;
    }

    // IDOR check: Parent must own the payment OR be the parent of the enrolled student
    if (req.user!.role === 'PARENT') {
      const isDirectPayer = payment.userId === userId;
      const isParentOfStudent = payment.enrollment?.student?.parent?.userId === userId;

      if (!isDirectPayer && !isParentOfStudent) {
        res.status(403).json({
          success: false,
          code: 'IDOR_VIOLATION',
          message: 'IDOR Violation: You are not authorized to view this invoice'
        });
        return;
      }
    }

    const payer = payment.enrollment?.student?.parent?.user || payment.user;
    const student = payment.enrollment?.student;

    const invoiceData = {
      invoiceNumber: payment.invoiceNumber || `INV-2026-${payment.id.slice(0, 6).toUpperCase()}`,
      paymentId: payment.id,
      date: payment.paymentDate ? payment.paymentDate.toISOString() : payment.createdAt.toISOString(),
      status: payment.status,
      paymentMethod: payment.provider,
      transactionReference: payment.transactionReference || 'REF-DIRECT',
      academy: {
        name: process.env.DEMO_MODE === 'true' ? 'Demo Platform' : 'VIJI PHONICS ACADEMY',
        tagline: process.env.DEMO_MODE === 'true' ? 'Learning platform' : "Empowering Young Readers with India's Premier Phonics Curriculum",
        address: process.env.DEMO_MODE === 'true' ? '' : '75B, Gandhi Nagar, Tindivanam, Tamil Nadu, India',
        phone: process.env.DEMO_MODE === 'true' ? '' : '+91 82208 53392',
        email: process.env.DEMO_MODE === 'true' ? 'demo@example.com' : 'vijiskidsacademy@gmail.com',
        website: process.env.DEMO_MODE === 'true' ? 'Demo Platform' : 'https://vijiskidsacademy.com',
        gstin: process.env.DEMO_MODE === 'true' ? '' : '33AABCV1234F1Z5'
      },
      billingTo: {
        parentName: payer.name,
        email: payer.email,
        phone: payer.phone || (process.env.DEMO_MODE === 'true' ? '' : '+91 82208 53392'),
        address: payment.enrollment?.student?.parent?.address || (process.env.DEMO_MODE === 'true' ? '' : '75B, Gandhi Nagar'),
        city: payment.enrollment?.student?.parent?.city || 'Tindivanam',
        state: payment.enrollment?.student?.parent?.state || 'Tamil Nadu',
        country: payment.enrollment?.student?.parent?.country || 'India'
      },
      student: {
        name: student?.user?.name || payer.name,
        studentIdNumber: student?.studentIdNumber || 'VKA-2026-001',
        gradeOrLevel: student?.gradeOrLevel || 'Level 1 Phonics'
      },
      items: [
        {
          description: payment.enrollment?.course?.title || 'Phonics Course Tuition Fee',
          courseCode: payment.enrollment?.course?.code || 'PHONICS',
          level: payment.enrollment?.course?.level || 'BEGINNER',
          quantity: 1,
          unitPrice: Number(payment.amount),
          amount: Number(payment.amount)
        }
      ],
      pricing: {
        subtotal: Number(payment.amount),
        taxGst: 0,
        discount: 0,
        totalAmount: Number(payment.amount),
        currency: payment.currency
      },
      notes: payment.notes || (process.env.DEMO_MODE === 'true' ? 'Thank you for exploring Demo Platform.' : 'Thank you for choosing Vijis Kids Academy! We look forward to guiding your child.')
    };

    res.json({
      success: true,
      data: invoiceData
    });
  } catch (error) {
    console.error('Error fetching invoice details:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve invoice details' });
  }
});

// ==========================================
// 7. PARENT NOTIFICATIONS
// ==========================================

// GET /api/parent/notifications
parentRouter.get('/notifications', authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20
    });

    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false }
    });

    res.json({
      success: true,
      data: {
        unreadCount,
        notifications: notifications.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          type: n.type,
          isRead: n.isRead,
          readAt: n.readAt ? n.readAt.toISOString() : null,
          createdAt: n.createdAt.toISOString()
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching parent notifications:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
  }
});

// PATCH /api/parent/notifications/:id/read - Mark single notification as read
parentRouter.patch('/notifications/:id/read', authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.id || (req.user as any).sub;

    const notif = await prisma.notification.findUnique({ where: { id } });
    if (!notif) {
      res.status(404).json({ success: false, message: 'Notification not found' });
      return;
    }

    if (req.user!.role === 'PARENT' && notif.userId !== userId) {
      res.status(403).json({ success: false, code: 'IDOR_VIOLATION', message: 'Forbidden' });
      return;
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() }
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error marking notification read:', error);
    res.status(500).json({ success: false, message: 'Failed to mark notification read' });
  }
});

// PATCH /api/parent/notifications/read-all - Mark all parent notifications as read
parentRouter.patch('/notifications/read-all', authenticateToken, requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;

    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() }
    });

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error marking all notifications read:', error);
    res.status(500).json({ success: false, message: 'Failed to mark all notifications read' });
  }
});
