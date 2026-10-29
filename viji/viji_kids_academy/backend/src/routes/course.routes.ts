import { Router, Response, NextFunction } from 'express';
import { prisma } from '../db';
import jwt from 'jsonwebtoken';
import { devFallbackStore } from '../utils/devFallbackStore';
import {
  authenticateToken,
  requireRole,
  AuthenticatedRequest,
  AuthUser,
  getJwtSecret,
} from '../middleware/auth';
import {
  Permissions,
  requirePermission,
  SecurityContextRequest,
  resolveAuthContext,
  verifyCourseAccess,
  logAudit,
} from '../middleware/rbac';
import {
  CourseLevel,
  CourseStatus,
  LessonType,
  EnrollmentStatus,
} from '@prisma/client';

import { updateCatalogItem } from './payment.routes';

export const courseRouter = Router();

/**
 * Optional authentication helper - decodes token if present, but does not reject unauthenticated visitors
 */
function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
    req.user = decoded;
  } catch {
    // Ignore invalid token in optional auth
  }
  next();
}

// =========================================================================
// 1. COURSE CRUD & VISIBILITY
// =========================================================================

let publicCoursesCache: { data: any[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 60 * 1000;

export const invalidatePublicCoursesCache = () => {
  publicCoursesCache = null;
};

/**
 * GET /api/courses
 * List courses with role-based filtering:
 * - Public / Unauthenticated: Published courses only
 * - Student: Enrolled courses first + published catalog (with progress %)
 * - Teacher: Assigned courses + published catalog
 * - SuperAdmin: All courses (including Draft & Archived)
 */
courseRouter.get('/courses', optionalAuth, async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    let whereCondition: any = {};
    const role = req.user?.role;

    // Fast In-Memory Cache for Public Visitors (1ms response time)
    if (!role && publicCoursesCache && Date.now() - publicCoursesCache.timestamp < CACHE_TTL_MS) {
      res.json({ success: true, data: publicCoursesCache.data });
      return;
    }

    if (!role || role === 'STUDENT' || role === 'PARENT') {
      whereCondition = { isPublished: true, status: CourseStatus.PUBLISHED };
    } else if (role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      whereCondition = {
        OR: [
          { isPublished: true, status: CourseStatus.PUBLISHED },
          { teacherId: context.teacherProfileId },
        ],
      };
    }
    // SuperAdmin gets all courses (whereCondition = {})

    const courses = await prisma.course.findMany({
      where: whereCondition,
      include: {
        teacher: { include: { user: { select: { name: true, email: true } } } },
        _count: {
          select: {
            modules: { where: { isPublished: true } },
            enrollments: { where: { status: EnrollmentStatus.ACTIVE } },
          },
        },
      },
      orderBy: [{ level: 'asc' }, { createdAt: 'desc' }],
    });

    // Ensure baseline adult courses exist in Prisma
    const hasAdultPhonicsInDb = courses.some(c =>
      c.code === 'MASTERCLASS-01' ||
      c.code === 'PHON-MC' ||
      c.id === 'course-adult-phonics' ||
      (c.level === CourseLevel.MASTERCLASS && c.title.toLowerCase().includes('phonics'))
    );
    if (!hasAdultPhonicsInDb && (!role || role === 'SUPER_ADMIN' || role === 'ADMIN' || whereCondition.isPublished)) {
      try {
        const fallback = devFallbackStore.getCourseById('course-adult-phonics');
        const autoSeeded = await prisma.course.upsert({
          where: { code: 'MASTERCLASS-01' },
          update: {},
          create: {
            code: 'MASTERCLASS-01',
            title: fallback?.title || 'Phonics Teacher Training (Adults)',
            slug: 'phonics-masterclass',
            description: fallback?.description || 'Phonics Masterclass for Parents & Tutors',
            subtitle: fallback?.subtitle || 'Phonics Masterclass for Parents & Tutors',
            level: CourseLevel.MASTERCLASS,
            fee: fallback?.fee || 5500,
            currency: 'INR',
            status: CourseStatus.PUBLISHED,
            isPublished: true,
            targetAge: fallback?.targetAge || 'Adults (Parents, Teachers & Tutors)',
            duration: fallback?.duration || '10 Days',
            weeklySchedule: fallback?.weeklySchedule || 'Daily (7:00 PM – 8:00 PM IST)',
            classFormat: fallback?.classFormat || 'Group session',
            topics: fallback?.topics || [],
            features: fallback?.features || [],
          },
          include: {
            teacher: { include: { user: { select: { name: true, email: true } } } },
            _count: {
              select: {
                modules: { where: { isPublished: true } },
                enrollments: { where: { status: EnrollmentStatus.ACTIVE } },
              },
            },
          },
        });
        courses.push(autoSeeded as any);
      } catch (autoSeedErr) {
        console.warn('Auto-seed MASTERCLASS-01 warning:', autoSeedErr);
      }
    }

    // If student is logged in, attach their enrollment status & progress
    let enrolledCourseIds: string[] = [];
    let progressMap: Record<string, number> = {};

    if (req.user?.role === 'STUDENT') {
      const context = await resolveAuthContext(req);
      if (context.studentProfileId) {
        const enrollments = await prisma.enrollment.findMany({
          where: { studentId: context.studentProfileId, status: EnrollmentStatus.ACTIVE },
          select: { courseId: true },
        });
        enrolledCourseIds = enrollments.map((e) => e.courseId);

        // Calculate progress percentage for each enrolled course
        for (const cid of enrolledCourseIds) {
          const totalLessons = await prisma.lesson.count({
            where: { module: { courseId: cid, isPublished: true }, isPublished: true },
          });

          const completedLessons = await prisma.lessonProgress.count({
            where: {
              studentId: context.studentProfileId,
              isCompleted: true,
              lesson: { module: { courseId: cid, isPublished: true }, isPublished: true },
            },
          });

          progressMap[cid] = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
        }
      }
    }

    const data = courses.map((c) => {
      const isAdult = c.level === CourseLevel.MASTERCLASS || 
        (c.targetAge && c.targetAge.toLowerCase().includes('adult')) || 
        (c.code && (c.code.includes('ADULT') || c.code.includes('MASTERCLASS'))) ||
        (c.title && c.title.toLowerCase().includes('adult'));
      return {
        id: c.id,
        code: c.code,
        title: c.title,
        slug: c.slug,
        subtitle: c.subtitle,
        description: c.description,
        thumbnail: c.thumbnail,
        level: c.level,
        status: c.status,
        fee: Number(c.fee),
        currency: c.currency,
        isPublished: c.isPublished,
        targetAge: c.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 - 6 years'),
        duration: c.duration || (isAdult ? '10 Days' : '6 to 7 months'),
        weeklySchedule: c.weeklySchedule || (isAdult ? 'Daily (7:00 PM – 8:00 PM IST)' : '2 days a week'),
        classFormat: c.classFormat === 'One-to-one session' ? 'Zoom (1-on-1 & Group)' : (c.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)')),
        topics: c.topics,
        features: c.features,
        audience: isAdult ? 'ADULTS' : 'KIDS',
        teacher: c.teacher ? { id: c.teacher.id, name: c.teacher.user.name } : null,
        moduleCount: c._count.modules,
        enrolledCount: c._count.enrollments,
        isEnrolled: enrolledCourseIds.includes(c.id),
        progressPercentage: progressMap[c.id] ?? 0,
        createdAt: c.createdAt.toISOString(),
      };
    });

    if (!role) {
      publicCoursesCache = { data, timestamp: Date.now() };
    }

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for courses, returning fallback course catalog from store');
    const fallbackCourses = devFallbackStore.getCourses();
    res.json({ success: true, data: fallbackCourses });
  }
});

function parsePrismaCourseLevel(level?: string): CourseLevel {
  if (!level) return CourseLevel.BEGINNER;
  const l = String(level).toUpperCase();
  if (l.includes('ADULT') || l.includes('MASTERCLASS')) return CourseLevel.MASTERCLASS;
  if (l.includes('LEVEL_2') || l.includes('INTERMEDIATE') || l.includes('ADVANCED')) return CourseLevel.INTERMEDIATE;
  return CourseLevel.BEGINNER;
}

/**
 * GET /api/courses/:id
 * Full course detail with modules, lessons, and student progress
 */
courseRouter.get('/courses/:id', optionalAuth, async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const rawId = req.params.id as string;
    const role = req.user?.role;
    const context = await resolveAuthContext(req);

    const baseCourse = await prisma.course.findFirst({
      where: {
        OR: [
          { id: rawId },
          { code: rawId.toUpperCase() },
          { slug: rawId.toLowerCase() },
          { code: rawId === 'phonics-level-1' ? 'PHONICS-L1' : rawId === 'phonics-level-2' ? 'PHONICS-L2' : rawId === 'course-grammar-kids' ? 'GRAMMAR-KIDS' : rawId === 'course-adult-phonics' ? 'MASTERCLASS-01' : rawId === 'course-adult-grammar' ? 'GRAMMAR-ADULTS' : rawId }
        ],
      },
      select: { id: true, teacherId: true },
    });

    if (!baseCourse) {
      const fallback = devFallbackStore.getCourseById(rawId);
      if (fallback) {
        res.json({ success: true, data: fallback });
        return;
      }
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    const id = baseCourse.id;
    const isCourseTeacher = role === 'TEACHER' && baseCourse.teacherId === context.teacherProfileId;
    const canSeeDrafts = role === 'SUPER_ADMIN' || isCourseTeacher;

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        teacher: { include: { user: { select: { name: true, email: true } } } },
        modules: {
          where: canSeeDrafts ? {} : { isPublished: true },
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              where: canSeeDrafts ? {} : { isPublished: true },
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                title: true,
                type: true,
                content: true,
                videoUrl: true,
                audioUrl: true,
                documentUrl: true,
                allowDownload: true,
                quizData: true,
                durationMinutes: true,
                orderIndex: true,
                isFreePreview: true,
                isPublished: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    // Determine if student has active enrollment
    let isEnrolled = false;
    let completedLessonIds: string[] = [];

    if (role === 'STUDENT' && context.studentProfileId) {
      const enrollment = await prisma.enrollment.findUnique({
        where: { studentId_courseId: { studentId: context.studentProfileId, courseId: course.id } },
      });
      isEnrolled = enrollment?.status === EnrollmentStatus.ACTIVE;

      if (isEnrolled) {
        const completedProgress = await prisma.lessonProgress.findMany({
          where: { studentId: context.studentProfileId, isCompleted: true },
          select: { lessonId: true },
        });
        completedLessonIds = completedProgress.map((p) => p.lessonId);
      }
    }

    // Protect non-preview lessons for non-enrolled students
    const sanitizedModules = course.modules.map((m: any) => ({
      ...m,
      lessons: m.lessons.map((l: any) => {
        const canAccessFull =
          role === 'SUPER_ADMIN' ||
          (role === 'TEACHER' && course.teacherId === context.teacherProfileId) ||
          isEnrolled ||
          l.isFreePreview;

        return {
          ...l,
          // Hide full media URLs and quiz answers if un-enrolled and not preview
          videoUrl: canAccessFull ? l.videoUrl : null,
          documentUrl: canAccessFull ? l.documentUrl : null,
          content: canAccessFull ? l.content : (l.content ? l.content.slice(0, 100) + '...' : null),
          isLocked: !canAccessFull,
          isCompleted: completedLessonIds.includes(l.id),
        };
      }),
    }));

    const totalLessons = course.modules.reduce((acc: number, m: any) => acc + m.lessons.length, 0);
    const progressPercentage = totalLessons > 0 ? Math.round((completedLessonIds.length / totalLessons) * 100) : 0;

    res.json({
      success: true,
      data: {
        ...course,
        fee: Number(course.fee),
        modules: sanitizedModules,
        isEnrolled,
        completedLessonIds,
        progressPercentage,
      },
    });
  } catch (error) {
    console.error('Error fetching course details:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch course details' });
  }
});

/**
 * POST /api/courses (SuperAdmin only)
 */
courseRouter.post(
  '/courses',
  authenticateToken,
  requirePermission(Permissions.MANAGE_COURSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const {
        code,
        title,
        subtitle,
        description,
        thumbnail,
        level,
        status,
        fee,
        currency,
        targetAge,
        duration,
        weeklySchedule,
        classFormat,
        topics,
        features,
        teacherId,
      } = req.body;

      if (!code || !title || fee === undefined) {
        res.status(400).json({ success: false, message: 'Course code, title, and fee are required' });
        return;
      }

      let cleanCode = code.trim().toUpperCase();
      const existingWithCode = await prisma.course.findUnique({ where: { code: cleanCode } });
      if (existingWithCode) {
        cleanCode = `${cleanCode}-${Date.now().toString().slice(-4)}`;
      }
      const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
      const safeLevel = parsePrismaCourseLevel(level);

      const course = await prisma.course.create({
        data: {
          code: cleanCode,
          title: title.trim(),
          slug,
          subtitle: subtitle || null,
          description: description || null,
          thumbnail: thumbnail || null,
          level: safeLevel,
          status: (status as CourseStatus) || CourseStatus.PUBLISHED,
          fee,
          currency: currency || 'INR',
          isPublished: status === CourseStatus.ARCHIVED ? false : true,
          targetAge: targetAge || null,
          duration: duration || null,
          weeklySchedule: weeklySchedule || null,
          classFormat: classFormat || null,
          topics: topics || [],
          features: features || [],
          teacherId: teacherId || null,
        },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'CREATE_COURSE',
        entityType: 'Course',
        entityId: course.id,
        details: { code: cleanCode, title },
      });

      devFallbackStore.createCourse({
        ...req.body,
        id: course.id,
        code: cleanCode,
      });
      invalidatePublicCoursesCache();

      res.status(201).json({ success: true, data: course });
    } catch (error: any) {
      console.warn('Database error creating course, providing in-memory fallback course:', error.message);
      const fallbackCourse = devFallbackStore.createCourse(req.body);
      invalidatePublicCoursesCache();
      res.status(201).json({ success: true, data: fallbackCourse });
    }
  }
);

/**
 * PATCH /api/courses/:id
 * SuperAdmin or assigned Teacher
 */
courseRouter.patch(
  '/courses/:id',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const rawId = req.params.id as string;
      const existing = await prisma.course.findFirst({
        where: {
          OR: [
            { id: rawId },
            { code: rawId.toUpperCase() },
            { slug: rawId.toLowerCase() },
            { code: rawId === 'phonics-level-1' ? 'PHONICS-L1' : rawId === 'phonics-level-2' ? 'PHONICS-L2' : rawId === 'course-grammar-kids' ? 'GRAMMAR-KIDS' : rawId === 'course-adult-phonics' ? 'MASTERCLASS-01' : rawId === 'course-adult-grammar' ? 'GRAMMAR-ADULTS' : rawId }
          ]
        }
      });
      const targetId = existing ? existing.id : rawId;

      const check = await verifyCourseAccess(req, targetId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, code: 'FORBIDDEN_COURSE_EDIT', message: check.reason });
        return;
      }

      const {
        title,
        subtitle,
        description,
        thumbnail,
        level,
        status,
        fee,
        targetAge,
        duration,
        weeklySchedule,
        classFormat,
        topics,
        features,
        teacherId,
      } = req.body;

      const updateData: any = {};
      if (title !== undefined) updateData.title = title.trim();
      if (subtitle !== undefined) updateData.subtitle = subtitle;
      if (description !== undefined) updateData.description = description;
      if (thumbnail !== undefined) updateData.thumbnail = thumbnail;
      if (level !== undefined) updateData.level = parsePrismaCourseLevel(level);
      if (targetAge !== undefined) updateData.targetAge = targetAge;
      if (duration !== undefined) updateData.duration = duration;
      if (weeklySchedule !== undefined) updateData.weeklySchedule = weeklySchedule;
      if (classFormat !== undefined) updateData.classFormat = classFormat;
      if (topics !== undefined) updateData.topics = topics;
      if (features !== undefined) updateData.features = features;

      // Only SuperAdmin can reassign teacherId, fee, or status
      if (req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'ADMIN') {
        if (teacherId !== undefined) updateData.teacherId = teacherId || null;
        if (fee !== undefined) updateData.fee = fee;
        if (status !== undefined) {
          updateData.status = status;
          updateData.isPublished = status === CourseStatus.PUBLISHED;
        }
      }

      let updated: any;
      if (existing) {
        updated = await prisma.course.update({
          where: { id: existing.id },
          data: updateData,
          include: { teacher: { include: { user: { select: { name: true } } } } },
        });
      } else {
        const isAdult = req.body.audience === 'ADULTS' || req.body.targetAge?.toLowerCase().includes('adult') || req.body.level === 'ADULT_PHONICS' || req.body.level === 'ADULT_GRAMMAR' || req.body.level === 'MASTERCLASS';
        const code = (rawId === 'course-adult-phonics' ? 'MASTERCLASS-01' : rawId === 'course-adult-grammar' ? 'GRAMMAR-ADULTS' : (req.body.code || rawId)).toUpperCase();
        updated = await prisma.course.create({
          data: {
            code,
            title: updateData.title || (isAdult ? 'Phonics Teacher Training (Adults)' : 'Course'),
            slug: (updateData.title || rawId).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            description: updateData.description || updateData.subtitle || '',
            subtitle: updateData.subtitle || '',
            level: updateData.level || (isAdult ? CourseLevel.MASTERCLASS : CourseLevel.BEGINNER),
            fee: updateData.fee !== undefined ? updateData.fee : (isAdult ? 5500 : 1000),
            currency: 'INR',
            status: CourseStatus.PUBLISHED,
            isPublished: true,
            targetAge: updateData.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 - 6 years'),
            duration: updateData.duration || (isAdult ? '10 Days' : '6 to 7 months'),
            weeklySchedule: updateData.weeklySchedule || (isAdult ? 'Daily (7:00 PM – 8:00 PM IST)' : '2 days a week'),
            classFormat: updateData.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'),
            topics: updateData.topics || [],
            features: updateData.features || [],
          },
          include: { teacher: { include: { user: { select: { name: true } } } } },
        });
      }

      devFallbackStore.updateCourse(targetId, updateData);
      devFallbackStore.updateCourse(rawId, updateData);
      if (updated?.code) devFallbackStore.updateCourse(updated.code, updateData);
      invalidatePublicCoursesCache();

      // Sync payment catalog
      if (updateData.fee !== undefined) {
        updateCatalogItem(rawId, { price: Number(updateData.fee), title: updateData.title });
        if (updated?.id) updateCatalogItem(updated.id, { price: Number(updateData.fee), title: updateData.title });
        if (updated?.code) updateCatalogItem(updated.code, { price: Number(updateData.fee), title: updateData.title });
        if (rawId === 'course-adult-phonics' || updated?.code === 'MASTERCLASS-01') {
          updateCatalogItem('ADULT_PHONICS', { price: Number(updateData.fee), title: updateData.title });
        }
        if (rawId === 'course-adult-grammar' || updated?.code === 'GRAMMAR-ADULTS') {
          updateCatalogItem('ADULT_GRAMMAR', { price: Number(updateData.fee), title: updateData.title });
        }
      }

      await logAudit({
        userId: req.user!.id,
        action: 'UPDATE_COURSE',
        entityType: 'Course',
        entityId: updated.id,
        details: updateData,
      });

      res.json({ success: true, data: updated, message: 'Course updated successfully' });
    } catch (error) {
      console.warn('Database error during course update, updated dev fallback store successfully', error);
      const fallbackUpdated = devFallbackStore.updateCourse(req.params.id as string, req.body);
      invalidatePublicCoursesCache();
      if (req.body.fee !== undefined) {
        updateCatalogItem(req.params.id as string, { price: Number(req.body.fee), title: req.body.title });
        if (req.params.id === 'course-adult-phonics') {
          updateCatalogItem('ADULT_PHONICS', { price: Number(req.body.fee), title: req.body.title });
        }
        if (req.params.id === 'course-adult-grammar') {
          updateCatalogItem('ADULT_GRAMMAR', { price: Number(req.body.fee), title: req.body.title });
        }
      }
      res.json({ success: true, data: fallbackUpdated, message: 'Course updated successfully' });
    }
  }
);

/**
 * DELETE /api/courses/:id (SuperAdmin only)
 */
courseRouter.delete(
  '/courses/:id',
  authenticateToken,
  requirePermission(Permissions.MANAGE_COURSES),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const rawId = req.params.id as string;
      const existing = await prisma.course.findFirst({
        where: {
          OR: [
            { id: rawId },
            { code: rawId.toUpperCase() },
            { slug: rawId.toLowerCase() },
            { code: rawId === 'phonics-level-1' ? 'PHONICS-L1' : rawId === 'phonics-level-2' ? 'PHONICS-L2' : rawId === 'course-grammar-kids' ? 'GRAMMAR-KIDS' : rawId === 'course-adult-phonics' ? 'MASTERCLASS-01' : rawId === 'course-adult-grammar' ? 'GRAMMAR-ADULTS' : rawId }
          ]
        }
      });
      const targetId = existing ? existing.id : rawId;

      devFallbackStore.deleteCourse(targetId);
      devFallbackStore.deleteCourse(rawId);
      invalidatePublicCoursesCache();

      await prisma.course.delete({ where: { id: targetId } });

      await logAudit({
        userId: req.user!.id,
        action: 'DELETE_COURSE',
        entityType: 'Course',
        entityId: targetId,
      });

      res.json({ success: true, message: 'Course deleted successfully' });
    } catch (error) {
      console.warn('Database unavailable during course deletion, removed from dev fallback store successfully');
      devFallbackStore.deleteCourse(req.params.id as string);
      invalidatePublicCoursesCache();
      res.json({ success: true, message: 'Course deleted successfully' });
    }
  }
);

/**
 * PATCH /api/courses/:id/publish (SuperAdmin or assigned Teacher)
 */
courseRouter.patch(
  '/courses/:id/publish',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const check = await verifyCourseAccess(req, id, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const { isPublished } = req.body;
      const publishVal = isPublished !== undefined ? Boolean(isPublished) : true;

      const updated = await prisma.course.update({
        where: { id },
        data: {
          isPublished: publishVal,
          status: publishVal ? CourseStatus.PUBLISHED : CourseStatus.DRAFT,
        },
      });

      res.json({ success: true, data: updated, message: `Course ${publishVal ? 'published' : 'unpublished'}` });
    } catch (error) {
      console.error('Error toggling course publish state:', error);
      res.status(500).json({ success: false, message: 'Failed to update publish state' });
    }
  }
);

/**
 * PATCH /api/courses/:id/archive (SuperAdmin only)
 */
courseRouter.patch(
  '/courses/:id/archive',
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN']),
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const updated = await prisma.course.update({
        where: { id },
        data: { status: CourseStatus.ARCHIVED, isPublished: false },
      });

      res.json({ success: true, data: updated, message: 'Course archived successfully' });
    } catch (error) {
      console.error('Error archiving course:', error);
      res.status(500).json({ success: false, message: 'Failed to archive course' });
    }
  }
);

// =========================================================================
// 2. MODULE CRUD & REORDERING
// =========================================================================

/**
 * GET /api/courses/:courseId/modules
 */
courseRouter.get('/courses/:courseId/modules', optionalAuth, async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const courseId = req.params.courseId as string;
    const modules = await prisma.courseModule.findMany({
      where: { courseId, ...(req.user?.role === 'SUPER_ADMIN' ? {} : { isPublished: true }) },
      include: {
        _count: { select: { lessons: true } },
      },
      orderBy: { orderIndex: 'asc' },
    });

    res.json({ success: true, data: modules });
  } catch (error) {
    console.error('Error fetching modules:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch course modules' });
  }
});

/**
 * POST /api/courses/:courseId/modules
 * SuperAdmin or assigned Teacher
 */
courseRouter.post(
  '/courses/:courseId/modules',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const check = await verifyCourseAccess(req, courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const { title, description, orderIndex, isPublished } = req.body;
      if (!title) {
        res.status(400).json({ success: false, message: 'Module title is required' });
        return;
      }

      // Calculate next orderIndex if not provided
      let nextIndex = orderIndex;
      if (nextIndex === undefined) {
        const lastMod = await prisma.courseModule.findFirst({
          where: { courseId },
          orderBy: { orderIndex: 'desc' },
        });
        nextIndex = (lastMod?.orderIndex || 0) + 1;
      }

      const moduleItem = await prisma.courseModule.create({
        data: {
          courseId,
          title: title.trim(),
          description: description || null,
          orderIndex: nextIndex,
          isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
        },
      });

      res.status(201).json({ success: true, data: moduleItem, message: 'Module created successfully' });
    } catch (error) {
      console.error('Error creating module:', error);
      res.status(500).json({ success: false, message: 'Failed to create module' });
    }
  }
);

/**
 * PATCH /api/modules/:id
 * SuperAdmin or assigned Teacher
 */
courseRouter.patch(
  '/modules/:id',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const existing = await prisma.courseModule.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ success: false, message: 'Module not found' });
        return;
      }

      const check = await verifyCourseAccess(req, existing.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const { title, description, orderIndex, isPublished } = req.body;
      const updated = await prisma.courseModule.update({
        where: { id },
        data: {
          title: title !== undefined ? title.trim() : undefined,
          description: description !== undefined ? description : undefined,
          orderIndex: orderIndex !== undefined ? orderIndex : undefined,
          isPublished: isPublished !== undefined ? Boolean(isPublished) : undefined,
        },
      });

      res.json({ success: true, data: updated, message: 'Module updated successfully' });
    } catch (error) {
      console.error('Error updating module:', error);
      res.status(500).json({ success: false, message: 'Failed to update module' });
    }
  }
);

/**
 * DELETE /api/modules/:id
 */
courseRouter.delete(
  '/modules/:id',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const existing = await prisma.courseModule.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ success: false, message: 'Module not found' });
        return;
      }

      const check = await verifyCourseAccess(req, existing.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      await prisma.courseModule.delete({ where: { id } });
      res.json({ success: true, message: 'Module deleted successfully' });
    } catch (error) {
      console.error('Error deleting module:', error);
      res.status(500).json({ success: false, message: 'Failed to delete module' });
    }
  }
);

/**
 * PUT /api/courses/:courseId/modules/reorder
 */
courseRouter.put(
  '/courses/:courseId/modules/reorder',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const check = await verifyCourseAccess(req, courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const { orderedModuleIds } = req.body;
      if (!Array.isArray(orderedModuleIds)) {
        res.status(400).json({ success: false, message: 'orderedModuleIds must be an array of IDs' });
        return;
      }

      await prisma.$transaction(
        orderedModuleIds.map((modId: string, index: number) =>
          prisma.courseModule.update({
            where: { id: modId },
            data: { orderIndex: index + 1 },
          })
        )
      );

      res.json({ success: true, message: 'Modules reordered successfully' });
    } catch (error) {
      console.error('Error reordering modules:', error);
      res.status(500).json({ success: false, message: 'Failed to reorder modules' });
    }
  }
);

// =========================================================================
// 3. LESSON CRUD, TYPES & PUBLISHING
// =========================================================================

/**
 * GET /api/lessons/:id
 * Enforces course enrollment / permissions
 */
courseRouter.get('/lessons/:id', optionalAuth, async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const lesson = await prisma.lesson.findUnique({
      where: { id },
      include: {
        module: {
          include: {
            course: {
              include: { teacher: { include: { user: { select: { name: true } } } } },
            },
          },
        },
      },
    });

    if (!lesson) {
      res.status(404).json({ success: false, message: 'Lesson not found' });
      return;
    }

    const courseId = lesson.module.courseId;
    const role = req.user?.role;
    const context = await resolveAuthContext(req);

    // Draft lesson visibility check: only Admin or assigned Teacher can view draft lessons
    if (!lesson.isPublished) {
      const isOwner =
        role === 'SUPER_ADMIN' ||
        (role === 'TEACHER' && lesson.module.course.teacherId === context.teacherProfileId);
      if (!isOwner) {
        res.status(403).json({ success: false, message: 'This lesson is currently a draft and unpublished' });
        return;
      }
    }

    // Free preview or enrolled or admin/teacher
    const canAccessFull =
      lesson.isFreePreview ||
      role === 'SUPER_ADMIN' ||
      (role === 'TEACHER' && lesson.module.course.teacherId === context.teacherProfileId) ||
      (role === 'STUDENT' && context.enrolledCourseIds?.includes(courseId)) ||
      (role === 'PARENT' && context.enrolledCourseIds?.includes(courseId));

    if (!canAccessFull) {
      res.status(403).json({
        success: false,
        code: 'ENROLLMENT_REQUIRED',
        message: 'Active enrollment is required to access this lesson material',
      });
      return;
    }

    // Check completion status for student
    let isCompleted = false;
    if (role === 'STUDENT' && context.studentProfileId) {
      const progress = await prisma.lessonProgress.findUnique({
        where: { studentId_lessonId: { studentId: context.studentProfileId, lessonId: lesson.id } },
      });
      isCompleted = progress?.isCompleted || false;

      // Update lastViewedAt
      await prisma.lessonProgress.upsert({
        where: { studentId_lessonId: { studentId: context.studentProfileId, lessonId: lesson.id } },
        update: { lastViewedAt: new Date() },
        create: { studentId: context.studentProfileId, lessonId: lesson.id, isCompleted: false },
      });
    }

    res.json({
      success: true,
      data: {
        ...lesson,
        isCompleted,
      },
    });
  } catch (error) {
    console.error('Error fetching lesson:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch lesson' });
  }
});

/**
 * POST /api/modules/:moduleId/lessons
 * Supports VIDEO, PDF, DOCUMENT, TEXT, QUIZ, ASSIGNMENT
 * SuperAdmin or assigned Teacher
 */
courseRouter.post(
  '/modules/:moduleId/lessons',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const moduleId = req.params.moduleId as string;
      const mod = await prisma.courseModule.findUnique({ where: { id: moduleId } });
      if (!mod) {
        res.status(404).json({ success: false, message: 'Module not found' });
        return;
      }

      const check = await verifyCourseAccess(req, mod.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const {
        title,
        type,
        content,
        videoUrl,
        audioUrl,
        documentUrl,
        allowDownload,
        quizData,
        assignmentId,
        durationMinutes,
        orderIndex,
        isFreePreview,
        isPublished,
      } = req.body;

      if (!title) {
        res.status(400).json({ success: false, message: 'Lesson title is required' });
        return;
      }

      // Validate lesson type
      const validTypes = Object.values(LessonType);
      const lessonType = (type as LessonType) || LessonType.VIDEO;
      if (!validTypes.includes(lessonType)) {
        res.status(400).json({ success: false, message: `Invalid lesson type. Must be one of: ${validTypes.join(', ')}` });
        return;
      }

      // Next order index
      let nextIndex = orderIndex;
      if (nextIndex === undefined) {
        const lastLesson = await prisma.lesson.findFirst({
          where: { moduleId },
          orderBy: { orderIndex: 'desc' },
        });
        nextIndex = (lastLesson?.orderIndex || 0) + 1;
      }

      const lesson = await prisma.lesson.create({
        data: {
          moduleId,
          title: title.trim(),
          type: lessonType,
          content: content || null,
          videoUrl: videoUrl || null,
          audioUrl: audioUrl || null,
          documentUrl: documentUrl || null,
          allowDownload: allowDownload !== undefined ? Boolean(allowDownload) : true,
          quizData: quizData || null,
          assignmentId: assignmentId || null,
          durationMinutes: durationMinutes ? parseInt(durationMinutes, 10) : 20,
          orderIndex: nextIndex,
          isFreePreview: Boolean(isFreePreview),
          isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
        },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'CREATE_LESSON',
        entityType: 'Lesson',
        entityId: lesson.id,
        details: { moduleId, title, type: lessonType },
      });

      res.status(201).json({ success: true, data: lesson, message: 'Lesson created successfully' });
    } catch (error) {
      console.error('Error creating lesson:', error);
      res.status(500).json({ success: false, message: 'Failed to create lesson' });
    }
  }
);

/**
 * PATCH /api/lessons/:id
 */
courseRouter.patch(
  '/lessons/:id',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: { module: true },
      });

      if (!lesson) {
        res.status(404).json({ success: false, message: 'Lesson not found' });
        return;
      }

      const check = await verifyCourseAccess(req, lesson.module.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const {
        title,
        type,
        content,
        videoUrl,
        audioUrl,
        documentUrl,
        allowDownload,
        quizData,
        assignmentId,
        durationMinutes,
        orderIndex,
        isFreePreview,
        isPublished,
      } = req.body;

      const updated = await prisma.lesson.update({
        where: { id },
        data: {
          title: title !== undefined ? title.trim() : undefined,
          type: type !== undefined ? (type as LessonType) : undefined,
          content: content !== undefined ? content : undefined,
          videoUrl: videoUrl !== undefined ? videoUrl : undefined,
          audioUrl: audioUrl !== undefined ? audioUrl : undefined,
          documentUrl: documentUrl !== undefined ? documentUrl : undefined,
          allowDownload: allowDownload !== undefined ? Boolean(allowDownload) : undefined,
          quizData: quizData !== undefined ? quizData : undefined,
          assignmentId: assignmentId !== undefined ? assignmentId : undefined,
          durationMinutes: durationMinutes !== undefined ? parseInt(durationMinutes, 10) : undefined,
          orderIndex: orderIndex !== undefined ? orderIndex : undefined,
          isFreePreview: isFreePreview !== undefined ? Boolean(isFreePreview) : undefined,
          isPublished: isPublished !== undefined ? Boolean(isPublished) : undefined,
        },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'UPDATE_LESSON',
        entityType: 'Lesson',
        entityId: id,
        details: { title: updated.title, moduleId: updated.moduleId },
      });

      res.json({ success: true, data: updated, message: 'Lesson updated successfully' });
    } catch (error) {
      console.error('Error updating lesson:', error);
      res.status(500).json({ success: false, message: 'Failed to update lesson' });
    }
  }
);

/**
 * DELETE /api/lessons/:id
 */
courseRouter.delete(
  '/lessons/:id',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: { module: true },
      });

      if (!lesson) {
        res.status(404).json({ success: false, message: 'Lesson not found' });
        return;
      }

      const check = await verifyCourseAccess(req, lesson.module.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      await prisma.lesson.delete({ where: { id } });

      await logAudit({
        userId: req.user!.id,
        action: 'DELETE_LESSON',
        entityType: 'Lesson',
        entityId: id,
        details: { title: lesson.title, moduleId: lesson.moduleId },
      });

      res.json({ success: true, message: 'Lesson deleted successfully' });
    } catch (error) {
      console.error('Error deleting lesson:', error);
      res.status(500).json({ success: false, message: 'Failed to delete lesson' });
    }
  }
);

/**
 * PATCH /api/lessons/:id/publish (Toggle / Set lesson publish state)
 */
courseRouter.patch(
  '/lessons/:id/publish',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: { module: true },
      });

      if (!lesson) {
        res.status(404).json({ success: false, message: 'Lesson not found' });
        return;
      }

      const check = await verifyCourseAccess(req, lesson.module.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const { isPublished } = req.body;
      const publishVal = isPublished !== undefined ? Boolean(isPublished) : !lesson.isPublished;

      const updated = await prisma.lesson.update({
        where: { id },
        data: { isPublished: publishVal },
      });

      await logAudit({
        userId: req.user!.id,
        action: publishVal ? 'PUBLISH_LESSON' : 'UNPUBLISH_LESSON',
        entityType: 'Lesson',
        entityId: id,
        details: { title: updated.title, isPublished: publishVal },
      });

      res.json({ success: true, data: updated, message: `Lesson ${publishVal ? 'published' : 'unpublished'}` });
    } catch (error) {
      console.error('Error toggling lesson publish state:', error);
      res.status(500).json({ success: false, message: 'Failed to update lesson publish state' });
    }
  }
);

/**
 * PUT /api/modules/:moduleId/lessons/reorder
 */
courseRouter.put(
  '/modules/:moduleId/lessons/reorder',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const moduleId = req.params.moduleId as string;
      const mod = await prisma.courseModule.findUnique({ where: { id: moduleId } });
      if (!mod) {
        res.status(404).json({ success: false, message: 'Module not found' });
        return;
      }

      const check = await verifyCourseAccess(req, mod.courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const { orderedLessonIds } = req.body;
      if (!Array.isArray(orderedLessonIds)) {
        res.status(400).json({ success: false, message: 'orderedLessonIds must be an array of IDs' });
        return;
      }

      await prisma.$transaction(
        orderedLessonIds.map((lessonId: string, index: number) =>
          prisma.lesson.update({
            where: { id: lessonId },
            data: { orderIndex: index + 1 },
          })
        )
      );

      res.json({ success: true, message: 'Lessons reordered successfully' });
    } catch (error) {
      console.error('Error reordering lessons:', error);
      res.status(500).json({ success: false, message: 'Failed to reorder lessons' });
    }
  }
);

// =========================================================================
// 4. ENROLLMENT MANAGEMENT
// =========================================================================

/**
 * POST /api/courses/:courseId/enroll
 * SuperAdmin (any student), Parent (own child), or Student (self)
 */
courseRouter.post(
  '/courses/:courseId/enroll',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) {
        res.status(404).json({ success: false, message: 'Course not found' });
        return;
      }

      const context = await resolveAuthContext(req);
      const role = req.user!.role;
      let targetStudentId = req.body.studentId;

      if (role === 'STUDENT') {
        targetStudentId = context.studentProfileId;
      } else if (role === 'PARENT') {
        if (!targetStudentId || !context.childStudentIds?.includes(targetStudentId)) {
          res.status(403).json({ success: false, message: 'You can only enroll your own registered child' });
          return;
        }
      } else if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
        res.status(403).json({ success: false, message: 'Only students, parents, and administrators can create enrollments' });
        return;
      }

      if (!targetStudentId) {
        res.status(400).json({ success: false, message: 'Valid studentId is required' });
        return;
      }

      const enrollment = await prisma.enrollment.upsert({
        where: { studentId_courseId: { studentId: targetStudentId, courseId } },
        update: { status: EnrollmentStatus.ACTIVE },
        create: {
          studentId: targetStudentId,
          courseId,
          status: EnrollmentStatus.ACTIVE,
        },
        include: { course: true, student: { include: { user: true } } },
      });

      await logAudit({
        userId: req.user!.id,
        action: 'ENROLL_STUDENT',
        entityType: 'Enrollment',
        entityId: enrollment.id,
        details: { courseId, studentId: targetStudentId },
      });

      res.status(201).json({
        success: true,
        data: enrollment,
        message: `Successfully enrolled in ${course.title}`,
      });
    } catch (error) {
      console.error('Error creating enrollment:', error);
      res.status(500).json({ success: false, message: 'Failed to create enrollment' });
    }
  }
);

/**
 * GET /api/courses/:courseId/enrollments
 * SuperAdmin or assigned Teacher
 */
courseRouter.get(
  '/courses/:courseId/enrollments',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const check = await verifyCourseAccess(req, courseId, true);
      if (!check.allowed) {
        res.status(403).json({ success: false, message: check.reason });
        return;
      }

      const enrollments = await prisma.enrollment.findMany({
        where: { courseId, status: EnrollmentStatus.ACTIVE },
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true, phone: true } },
              parent: { include: { user: { select: { name: true, phone: true } } } },
            },
          },
        },
      });

      // Calculate progress for each student
      const totalLessons = await prisma.lesson.count({
        where: { module: { courseId, isPublished: true }, isPublished: true },
      });

      const data = await Promise.all(
        enrollments.map(async (e) => {
          const completed = await prisma.lessonProgress.count({
            where: {
              studentId: e.student.id,
              isCompleted: true,
              lesson: { module: { courseId, isPublished: true }, isPublished: true },
            },
          });

          return {
            id: e.id,
            studentId: e.student.id,
            studentIdNumber: e.student.studentIdNumber,
            name: e.student.user.name,
            email: e.student.user.email,
            phone: e.student.user.phone,
            parentName: e.student.parent?.user?.name || 'N/A',
            enrolledAt: e.enrolledAt.toISOString(),
            status: e.status,
            completedLessons: completed,
            totalLessons,
            progressPercentage: totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0,
          };
        })
      );

      res.json({ success: true, data });
    } catch (error) {
      console.error('Error fetching course enrollments:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch course enrollments' });
    }
  }
);

// =========================================================================
// 5. STUDENT PROGRESS TRACKING
// =========================================================================

/**
 * POST /api/lessons/:id/progress
 * Mark lesson completed or record last viewed
 */
courseRouter.post(
  '/lessons/:id/progress',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: { module: true },
      });

      if (!lesson) {
        res.status(404).json({ success: false, message: 'Lesson not found' });
        return;
      }

      const context = await resolveAuthContext(req);
      if (!context.studentProfileId && req.user!.role !== 'SUPER_ADMIN') {
        res.status(403).json({ success: false, message: 'Only enrolled students can record lesson progress' });
        return;
      }

      const studentId = context.studentProfileId!;

      // Verify active enrollment in the course
      const enrollment = await prisma.enrollment.findUnique({
        where: { studentId_courseId: { studentId, courseId: lesson.module.courseId } },
      });

      if (enrollment?.status !== EnrollmentStatus.ACTIVE && req.user!.role !== 'SUPER_ADMIN') {
        res.status(403).json({ success: false, message: 'Student is not actively enrolled in this course' });
        return;
      }

      const { isCompleted } = req.body;
      const completedVal = isCompleted !== undefined ? Boolean(isCompleted) : true;

      const progress = await prisma.lessonProgress.upsert({
        where: { studentId_lessonId: { studentId, lessonId: id } },
        update: {
          isCompleted: completedVal,
          completedAt: completedVal ? new Date() : null,
          lastViewedAt: new Date(),
        },
        create: {
          studentId,
          lessonId: id,
          isCompleted: completedVal,
          completedAt: completedVal ? new Date() : null,
          lastViewedAt: new Date(),
        },
      });

      // Calculate new overall course progress
      const totalLessons = await prisma.lesson.count({
        where: { module: { courseId: lesson.module.courseId, isPublished: true }, isPublished: true },
      });

      const completedCount = await prisma.lessonProgress.count({
        where: {
          studentId,
          isCompleted: true,
          lesson: { module: { courseId: lesson.module.courseId, isPublished: true }, isPublished: true },
        },
      });

      const courseProgress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      res.json({
        success: true,
        data: {
          progress,
          courseProgress,
          completedCount,
          totalLessons,
        },
        message: completedVal ? 'Lesson marked as completed!' : 'Lesson progress updated',
      });
    } catch (error) {
      console.error('Error recording lesson progress:', error);
      res.status(500).json({ success: false, message: 'Failed to record lesson progress' });
    }
  }
);

/**
 * GET /api/courses/:courseId/my-progress
 */
courseRouter.get(
  '/courses/:courseId/my-progress',
  authenticateToken,
  async (req: SecurityContextRequest, res: Response): Promise<void> => {
    try {
      const courseId = req.params.courseId as string;
      const context = await resolveAuthContext(req);
      if (!context.studentProfileId && req.user!.role !== 'SUPER_ADMIN') {
        res.status(403).json({ success: false, message: 'Student profile required' });
        return;
      }

      const studentId = context.studentProfileId!;

      const [totalLessons, completedRecords] = await Promise.all([
        prisma.lesson.count({
          where: { module: { courseId, isPublished: true }, isPublished: true },
        }),
        prisma.lessonProgress.findMany({
          where: {
            studentId,
            isCompleted: true,
            lesson: { module: { courseId, isPublished: true }, isPublished: true },
          },
          select: { lessonId: true, completedAt: true },
        }),
      ]);

      const percentage = totalLessons > 0 ? Math.round((completedRecords.length / totalLessons) * 100) : 0;

      res.json({
        success: true,
        data: {
          courseId,
          totalLessons,
          completedCount: completedRecords.length,
          percentage,
          completedLessons: completedRecords,
        },
      });
    } catch (error) {
      console.error('Error fetching course progress:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch course progress' });
    }
  }
);
