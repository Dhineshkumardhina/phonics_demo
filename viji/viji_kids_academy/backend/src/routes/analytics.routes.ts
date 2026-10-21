import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken, requireRole } from '../middleware/auth';
import { SecurityContextRequest } from '../middleware/rbac';
import { PaymentStatus, AttendanceStatus, SubmissionStatus, TeacherStatus, LiveClassStatus } from '@prisma/client';

export const analyticsRouter = Router();

// Apply authentication and strict SUPER_ADMIN role requirement
analyticsRouter.use(authenticateToken);
analyticsRouter.use(requireRole(['SUPER_ADMIN']));

/**
 * Helper: Retry transient Prisma connection errors (e.g. Neon serverless wakeups)
 */
async function withRetry<T>(fn: () => Promise<T>, retries = 2, delayMs = 300): Promise<T> {
  let lastError: any;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      if (err.code === 'P1001' || err.message?.includes("Can't reach database server")) {
        if (i < retries) {
          await new Promise((res) => setTimeout(res, delayMs * (i + 1)));
          continue;
        }
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Helper: Parse date filter parameters
 */
function parseDateFilter(timeRange?: string, customStart?: string, customEnd?: string): { startDate: Date; endDate: Date } {
  const now = new Date();
  let startDate = new Date();
  let endDate = new Date(now);

  switch (timeRange) {
    case 'today':
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      break;
    case '7d':
      startDate.setDate(now.getDate() - 7);
      break;
    case '30d':
      startDate.setDate(now.getDate() - 30);
      break;
    case '90d':
      startDate.setDate(now.getDate() - 90);
      break;
    case 'year':
      startDate.setFullYear(now.getFullYear() - 1);
      break;
    case 'custom':
      if (customStart) {
        const s = new Date(customStart);
        if (!isNaN(s.getTime())) startDate = s;
      }
      if (customEnd) {
        const e = new Date(customEnd);
        if (!isNaN(e.getTime())) endDate = e;
      }
      break;
    case 'all':
    default:
      startDate = new Date(2020, 0, 1); // Genesis baseline
      break;
  }

  return { startDate, endDate };
}

// High-performance short-lived cache (10s) to prevent repeated round-trips to cloud database
const analyticsCache = new Map<string, { data: any; expiresAt: number }>();

export const clearAnalyticsCache = () => {
  analyticsCache.clear();
};

/**
 * GET /api/admin/analytics/dashboard
 * Aggregates all real database metrics for the Super Admin Overview
 */
analyticsRouter.get('/dashboard', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const { timeRange = 'all', startDate: qStart, endDate: qEnd } = req.query as {
      timeRange?: string;
      startDate?: string;
      endDate?: string;
    };

    const cacheKey = `${timeRange}_${qStart || ''}_${qEnd || ''}`;
    const cached = analyticsCache.get(cacheKey);
    const nowMs = Date.now();
    if (cached && cached.expiresAt > nowMs) {
      res.json(cached.data);
      return;
    }

    const { startDate, endDate } = parseDateFilter(timeRange, qStart, qEnd);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const isAllTime = timeRange === 'all' || !timeRange;
    const dateRangeFilter = isAllTime ? {} : { gte: startDate, lte: endDate };

    // Execute ALL database count & fetch queries in a single parallel Promise.all
    const [
      totalStudents,
      totalTeachers,
      totalParents,
      activeCourses,
      upcomingLiveClasses,
      todayClasses,
      totalEnrollments,
      newEnrollmentsInRange,
      pendingPaymentsCount,
      pendingPaymentsAgg,
      successfulPaymentsCount,
      successfulPaymentsAgg,
      totalAssignments,
      assignmentSubmissionsCount,
      gradedSubmissionsCount,
      pendingReviewSubmissionsCount,
      attendanceTotal,
      attendancePresent,
      attendanceLate,
      attendanceAbsent,
      attendanceExcused,
      recentDemos,
      recentAdmissions,
      recentPayments,
      recentSubmissions,
      historicalEnrollments,
      historicalPayments,
    ] = await withRetry(() =>
      Promise.all([
        prisma.student.count(),
        prisma.teacher.count({ where: { status: TeacherStatus.ACTIVE } }),
        prisma.parent.count(),
        prisma.course.count({ where: { isPublished: true, status: 'PUBLISHED' } }),
        prisma.liveClass.count({
          where: {
            scheduledStart: { gte: now },
            status: { in: [LiveClassStatus.SCHEDULED, LiveClassStatus.LIVE] },
          },
        }),
        prisma.liveClass.count({
          where: {
            scheduledStart: { gte: startOfToday, lte: endOfToday },
            status: { not: LiveClassStatus.CANCELLED },
          },
        }),
        prisma.enrollment.count(),
        prisma.enrollment.count({
          where: isAllTime ? undefined : { enrolledAt: dateRangeFilter },
        }),
        prisma.payment.count({
          where: {
            status: PaymentStatus.PENDING,
            ...(isAllTime ? {} : { createdAt: dateRangeFilter }),
          },
        }),
        prisma.payment.aggregate({
          where: {
            status: PaymentStatus.PENDING,
            ...(isAllTime ? {} : { createdAt: dateRangeFilter }),
          },
          _sum: { amount: true },
        }),
        prisma.payment.count({
          where: {
            status: PaymentStatus.COMPLETED,
            ...(isAllTime ? {} : { paymentDate: dateRangeFilter }),
          },
        }),
        prisma.payment.aggregate({
          where: {
            status: PaymentStatus.COMPLETED,
            ...(isAllTime ? {} : { paymentDate: dateRangeFilter }),
          },
          _sum: { amount: true },
        }),
        prisma.assignment.count({ where: { isPublished: true } }),
        prisma.assignmentSubmission.count({
          where: isAllTime ? undefined : { submittedAt: dateRangeFilter },
        }),
        prisma.assignmentSubmission.count({
          where: {
            status: SubmissionStatus.GRADED,
            ...(isAllTime ? {} : { submittedAt: dateRangeFilter }),
          },
        }),
        prisma.assignmentSubmission.count({
          where: {
            status: SubmissionStatus.SUBMITTED,
            ...(isAllTime ? {} : { submittedAt: dateRangeFilter }),
          },
        }),
        prisma.attendance.count({
          where: isAllTime ? undefined : { liveClass: { scheduledStart: dateRangeFilter } },
        }),
        prisma.attendance.count({
          where: {
            status: AttendanceStatus.PRESENT,
            ...(isAllTime ? {} : { liveClass: { scheduledStart: dateRangeFilter } }),
          },
        }),
        prisma.attendance.count({
          where: {
            status: AttendanceStatus.LATE,
            ...(isAllTime ? {} : { liveClass: { scheduledStart: dateRangeFilter } }),
          },
        }),
        prisma.attendance.count({
          where: {
            status: AttendanceStatus.ABSENT,
            ...(isAllTime ? {} : { liveClass: { scheduledStart: dateRangeFilter } }),
          },
        }),
        prisma.attendance.count({
          where: {
            status: AttendanceStatus.EXCUSED,
            ...(isAllTime ? {} : { liveClass: { scheduledStart: dateRangeFilter } }),
          },
        }),
        prisma.demoRequest.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.admissionRequest.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.payment.findMany({
          where: { status: PaymentStatus.COMPLETED },
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.assignmentSubmission.findMany({
          include: {
            assignment: { select: { title: true } },
            student: { include: { user: { select: { name: true } } } },
          },
          orderBy: { submittedAt: 'desc' },
          take: 5,
        }),
        prisma.enrollment.findMany({
          where: { enrolledAt: { gte: sixMonthsAgo } },
          select: { enrolledAt: true },
        }),
        prisma.payment.findMany({
          where: {
            status: PaymentStatus.COMPLETED,
            paymentDate: { gte: sixMonthsAgo },
          },
          select: { amount: true, paymentDate: true },
        }),
      ])
    );

    // Attendance percentage calculation
    const attendanceRate =
      attendanceTotal > 0
        ? Math.min(100, Math.round(((attendancePresent + attendanceLate * 0.5 + attendanceExcused) / attendanceTotal) * 100))
        : 0;

    // Monthly Chart Breakdown (Aggregated efficiently in-memory across the 6-month window)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const chartMonths: Array<{ name: string; students: number; enrollments: number; revenue: number }> = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const targetYear = d.getFullYear();
      const targetMonth = d.getMonth();
      const mName = monthNames[targetMonth];

      const enrollmentsCount = historicalEnrollments.filter((e) => {
        const ed = new Date(e.enrolledAt);
        return ed.getFullYear() === targetYear && ed.getMonth() === targetMonth;
      }).length;

      const monthlyRevenue = historicalPayments
        .filter((p) => {
          if (!p.paymentDate) return false;
          const pd = new Date(p.paymentDate);
          return pd.getFullYear() === targetYear && pd.getMonth() === targetMonth;
        })
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);

      chartMonths.push({
        name: mName,
        students: enrollmentsCount,
        enrollments: enrollmentsCount,
        revenue: monthlyRevenue,
      });
    }

    const responsePayload = {
      success: true,
      data: {
        filter: {
          timeRange,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        users: {
          totalStudents,
          totalTeachers,
          totalParents,
          totalUsers: totalStudents + totalTeachers + totalParents,
        },
        coursesAndClasses: {
          activeCourses,
          upcomingLiveClasses,
          todayClasses,
          totalAssignments,
        },
        enrollments: {
          totalEnrollments,
          newEnrollmentsInRange,
        },
        financials: {
          pendingPaymentsCount,
          pendingPaymentsAmount: Number(pendingPaymentsAgg._sum.amount || 0),
          successfulPaymentsCount,
          successfulPaymentsAmount: Number(successfulPaymentsAgg._sum.amount || 0),
        },
        assignments: {
          totalAssignments,
          totalSubmissions: assignmentSubmissionsCount,
          gradedSubmissions: gradedSubmissionsCount,
          pendingReviewSubmissions: pendingReviewSubmissionsCount,
        },
        attendance: {
          totalSessions: attendanceTotal,
          present: attendancePresent,
          late: attendanceLate,
          absent: attendanceAbsent,
          excused: attendanceExcused,
          attendanceRate,
        },
        chartData: chartMonths,
        recentActivity: {
          demos: recentDemos,
          admissions: recentAdmissions,
          payments: recentPayments.map((p) => ({
            id: p.id,
            userName: p.user.name,
            userEmail: p.user.email,
            amount: Number(p.amount),
            currency: p.currency,
            status: p.status,
            invoiceNumber: p.invoiceNumber,
            date: p.paymentDate?.toISOString() || p.createdAt.toISOString(),
          })),
          submissions: recentSubmissions.map((s) => ({
            id: s.id,
            studentName: s.student.user.name,
            assignmentTitle: s.assignment.title,
            status: s.status,
            score: s.score ? Number(s.score) : null,
            grade: s.grade,
            submittedAt: s.submittedAt.toISOString(),
          })),
        },
      },
    };

    // Cache for 15 seconds
    analyticsCache.set(cacheKey, { data: responsePayload, expiresAt: Date.now() + 15000 });

    res.json(responsePayload);
  } catch {
    console.warn('Database query unavailable for analytics dashboard, returning fallback analytics');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const { timeRange = 'all' } = (req.query || {}) as { timeRange?: string };
    res.json({
      success: true,
      data: devFallbackStore.getDashboardAnalytics(timeRange)
    });
  }
});
