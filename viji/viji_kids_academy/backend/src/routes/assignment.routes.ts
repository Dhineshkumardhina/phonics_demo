import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { resolveAuthContext, SecurityContextRequest, logAudit } from '../middleware/rbac';
import { SubmissionStatus, Prisma } from '@prisma/client';

export const assignmentRouter = Router();

// Apply authentication to all assignment endpoints
assignmentRouter.use(authenticateToken);

// ==========================================
// 1. LIST ASSIGNMENTS (Role-Scoped)
// ==========================================

/**
 * GET /api/assignments
 * - ADMIN: all assignments
 * - TEACHER: assignments for courses taught by teacher
 * - STUDENT: assignments for enrolled courses (isPublished: true only)
 */
assignmentRouter.get('/', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const role = req.user!.role;
    const context = await resolveAuthContext(req);
    const { courseId, moduleId } = req.query as { courseId?: string; moduleId?: string };

    let whereClause: Prisma.AssignmentWhereInput = {};

    if (courseId) {
      whereClause.courseId = courseId;
    }
    if (moduleId) {
      whereClause.moduleId = moduleId;
    }

    if (role === 'TEACHER') {
      if (!context.teacherProfileId) {
        res.status(403).json({ success: false, message: 'Teacher profile not found' });
        return;
      }
      // If courseId requested, verify ownership
      if (courseId) {
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (!course || course.teacherId !== context.teacherProfileId) {
          res.status(403).json({
            success: false,
            code: 'BOLA_VIOLATION',
            message: 'BOLA Violation: Teachers can only view assignments for their assigned courses',
          });
          return;
        }
      } else {
        // Scope to teacher's courses
        whereClause.course = { teacherId: context.teacherProfileId };
      }
    } else if (role === 'STUDENT') {
      if (!context.studentProfileId) {
        res.status(403).json({ success: false, message: 'Student profile not found' });
        return;
      }
      const enrolledIds = context.enrolledCourseIds || [];
      if (courseId && !enrolledIds.includes(courseId)) {
        res.status(403).json({
          success: false,
          code: 'IDOR_VIOLATION',
          message: 'You are not enrolled in this course',
        });
        return;
      }
      whereClause.courseId = { in: enrolledIds };
      whereClause.isPublished = true;
    } else if (role === 'PARENT') {
      // Parents view through child-specific endpoint, or default to all child enrolled courses
      const childIds = context.childStudentIds || [];
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: { in: childIds }, status: 'ACTIVE' },
        select: { courseId: true },
      });
      const enrolledCourseIds = Array.from(new Set(enrollments.map((e) => e.courseId)));
      whereClause.courseId = { in: enrolledCourseIds };
      whereClause.isPublished = true;
    }

    const assignments = await prisma.assignment.findMany({
      where: whereClause,
      include: {
        course: { select: { id: true, title: true, code: true, level: true, teacherId: true } },
        module: { select: { id: true, title: true } },
        attachments: true,
        submissions: role === 'STUDENT'
          ? {
              where: { studentId: context.studentProfileId },
              include: { attachments: true },
            }
          : {
              include: {
                student: {
                  include: {
                    user: { select: { name: true, email: true, avatar: true } },
                  },
                },
                attachments: true,
              },
            },
      },
      orderBy: { dueDate: 'asc' },
    });

    const formatted = assignments.map((a) => {
      const now = new Date();
      const isPastDue = a.dueDate ? now > a.dueDate : false;
      const studentSub = role === 'STUDENT' ? a.submissions[0] || null : null;

      return {
        id: a.id,
        courseId: a.courseId,
        courseTitle: a.course.title,
        courseCode: a.course.code,
        moduleId: a.moduleId,
        moduleTitle: a.module?.title || null,
        title: a.title,
        description: a.description,
        instructions: a.instructions,
        maxScore: Number(a.maxScore),
        dueDate: a.dueDate ? a.dueDate.toISOString() : null,
        isPublished: a.isPublished,
        allowLateSubmission: a.allowLateSubmission,
        isPastDue,
        attachments: a.attachments.map((att) => ({
          id: att.id,
          fileName: att.fileName,
          fileUrl: att.fileUrl,
          fileSize: att.fileSize,
          fileType: att.fileType,
        })),
        totalSubmissions: a.submissions.length,
        // For student view
        studentSubmission: studentSub
          ? {
              id: studentSub.id,
              status: studentSub.status,
              score: studentSub.score ? Number(studentSub.score) : null,
              grade: studentSub.grade,
              feedback: studentSub.feedback,
              submittedAt: studentSub.submittedAt ? studentSub.submittedAt.toISOString() : null,
              gradedAt: studentSub.gradedAt ? studentSub.gradedAt.toISOString() : null,
              fileUrl: studentSub.fileUrl,
              submissionText: studentSub.submissionText,
              audioRecordingUrl: studentSub.audioRecordingUrl,
              attachments: studentSub.attachments,
            }
          : null,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      };
    });

    res.json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('Error listing assignments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch assignments' });
  }
});

// ==========================================
// 2. STUDENT'S OWN SUBMISSIONS
// ==========================================

/**
 * GET /api/assignments/my-submissions
 */
assignmentRouter.get('/my-submissions', requireRole(['STUDENT']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const context = await resolveAuthContext(req);
    if (!context.studentProfileId) {
      res.status(403).json({ success: false, message: 'Student profile not found' });
      return;
    }

    const submissions = await prisma.assignmentSubmission.findMany({
      where: { studentId: context.studentProfileId },
      include: {
        assignment: {
          include: {
            course: { select: { title: true, code: true } },
          },
        },
        attachments: true,
      },
      orderBy: { submittedAt: 'desc' },
    });

    const formatted = submissions.map((s) => ({
      id: s.id,
      assignmentId: s.assignmentId,
      assignmentTitle: s.assignment.title,
      courseTitle: s.assignment.course.title,
      courseCode: s.assignment.course.code,
      maxScore: Number(s.assignment.maxScore),
      dueDate: s.assignment.dueDate ? s.assignment.dueDate.toISOString() : null,
      status: s.status,
      score: s.score ? Number(s.score) : null,
      grade: s.grade,
      feedback: s.feedback,
      gradedAt: s.gradedAt ? s.gradedAt.toISOString() : null,
      gradedBy: s.gradedBy,
      submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
      submissionText: s.submissionText,
      fileUrl: s.fileUrl,
      audioRecordingUrl: s.audioRecordingUrl,
      attachments: s.attachments,
    }));

    res.json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('Error fetching student submissions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch personal submissions' });
  }
});

// ==========================================
// 3. PARENT CHILD ASSIGNMENTS
// ==========================================

/**
 * GET /api/assignments/children/:childId
 * Parents can only view their registered children's assignments
 */
assignmentRouter.get('/children/:childId', requireRole(['PARENT', 'SUPER_ADMIN', 'ADMIN']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const childId = req.params.childId as string;
    const role = req.user!.role;
    const context = await resolveAuthContext(req);

    // IDOR Check for Parent:
    if (role === 'PARENT') {
      if (!context.childStudentIds || !context.childStudentIds.includes(childId)) {
        res.status(403).json({
          success: false,
          code: 'IDOR_VIOLATION',
          message: 'IDOR Violation: Parents can only view assignments for their own children',
        });
        return;
      }
    }

    const student = await prisma.student.findUnique({
      where: { id: childId },
      include: {
        user: { select: { name: true } },
        enrollments: {
          where: { status: 'ACTIVE' },
          select: { courseId: true },
        },
      },
    });

    if (!student) {
      res.status(404).json({ success: false, message: 'Child student record not found' });
      return;
    }

    const courseIds = student.enrollments.map((e) => e.courseId);

    const assignments = await prisma.assignment.findMany({
      where: {
        courseId: { in: courseIds },
        isPublished: true,
      },
      include: {
        course: { select: { title: true, code: true } },
        module: { select: { title: true } },
        attachments: true,
        submissions: {
          where: { studentId: childId },
          include: { attachments: true },
        },
      },
      orderBy: { dueDate: 'asc' },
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
        grade: sub?.grade || null,
        feedback: sub?.feedback || null,
        gradedBy: sub?.gradedBy || null,
        gradedAt: sub?.gradedAt ? sub.gradedAt.toISOString() : null,
        submittedAt: sub?.submittedAt ? sub.submittedAt.toISOString() : null,
        submissionText: sub?.submissionText || null,
        fileUrl: sub?.fileUrl || null,
        audioRecordingUrl: sub?.audioRecordingUrl || null,
        attachments: a.attachments,
        submissionAttachments: sub?.attachments || [],
      };
    });

    const total = items.length;
    const submitted = items.filter((i) => i.status !== 'PENDING').length;
    const graded = items.filter((i) => i.status === 'GRADED').length;
    const pending = total - submitted;

    res.json({
      success: true,
      data: {
        child: { id: student.id, name: student.user.name },
        summary: { total, submitted, graded, pending },
        assignments: items,
      },
    });
  } catch (error) {
    console.error('Error fetching child assignments:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch child assignments' });
  }
});

// ==========================================
// 4. GET SINGLE ASSIGNMENT DETAIL
// ==========================================

/**
 * GET /api/assignments/:id
 * Detailed view with authorization check
 */
assignmentRouter.get('/:id', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const assignmentId = req.params.id as string;
    const role = req.user!.role;
    const context = await resolveAuthContext(req);

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        course: { select: { id: true, title: true, code: true, teacherId: true } },
        module: { select: { id: true, title: true } },
        attachments: true,
        submissions: role === 'STUDENT'
          ? {
              where: { studentId: context.studentProfileId },
              include: { attachments: true },
            }
          : {
              include: {
                student: {
                  include: {
                    user: { select: { name: true, email: true, avatar: true } },
                  },
                },
                attachments: true,
              },
            },
      },
    });

    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    // Role-based Access Verification
    if (role === 'TEACHER') {
      if (assignment.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers cannot view assignments for courses they do not teach',
        });
        return;
      }
    } else if (role === 'STUDENT') {
      if (!context.enrolledCourseIds?.includes(assignment.courseId)) {
        res.status(403).json({
          success: false,
          code: 'IDOR_VIOLATION',
          message: 'You are not enrolled in the course for this assignment',
        });
        return;
      }
      if (!assignment.isPublished) {
        res.status(404).json({ success: false, message: 'Assignment is not currently published' });
        return;
      }
    }

    const now = new Date();
    const isPastDue = assignment.dueDate ? now > assignment.dueDate : false;
    const studentSub = role === 'STUDENT' ? assignment.submissions[0] || null : null;

    res.json({
      success: true,
      data: {
        id: assignment.id,
        courseId: assignment.courseId,
        courseTitle: assignment.course.title,
        courseCode: assignment.course.code,
        moduleId: assignment.moduleId,
        moduleTitle: assignment.module?.title || null,
        title: assignment.title,
        description: assignment.description,
        instructions: assignment.instructions,
        maxScore: Number(assignment.maxScore),
        dueDate: assignment.dueDate ? assignment.dueDate.toISOString() : null,
        isPublished: assignment.isPublished,
        allowLateSubmission: assignment.allowLateSubmission,
        isPastDue,
        canSubmit: !isPastDue || assignment.allowLateSubmission,
        attachments: assignment.attachments,
        submissions: role !== 'STUDENT' ? assignment.submissions : undefined,
        mySubmission: studentSub,
        createdAt: assignment.createdAt.toISOString(),
        updatedAt: assignment.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('Error fetching assignment detail:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch assignment details' });
  }
});

// ==========================================
// 3. CREATE ASSIGNMENT (Teacher & Admin)
// ==========================================

/**
 * POST /api/assignments
 * Teacher: only for authorized/assigned courses
 * Admin: any course
 */
assignmentRouter.post('/', requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const {
      courseId,
      moduleId,
      title,
      description,
      instructions,
      maxScore,
      dueDate,
      isPublished,
      allowLateSubmission,
      attachmentFileIds,
    } = req.body;

    if (!courseId || !title || !description) {
      res.status(400).json({
        success: false,
        message: 'courseId, title, and description are required fields',
      });
      return;
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    // TEACHER BOLA DEFENSE:
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers can only create assignments for assigned courses',
        });
        return;
      }
    }

    // Parse dueDate safely
    let parsedDueDate: Date | null = null;
    if (dueDate) {
      const d = new Date(dueDate);
      if (isNaN(d.getTime())) {
        res.status(400).json({ success: false, message: 'Invalid dueDate format provided' });
        return;
      }
      parsedDueDate = d;
    }

    const assignment = await prisma.assignment.create({
      data: {
        courseId,
        moduleId: moduleId || null,
        title: title.trim(),
        description: description.trim(),
        instructions: instructions ? instructions.trim() : null,
        maxScore: maxScore ? Number(maxScore) : 100,
        dueDate: parsedDueDate,
        isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
        allowLateSubmission: allowLateSubmission !== undefined ? Boolean(allowLateSubmission) : false,
      },
    });

    // Link uploaded attachments if provided
    if (Array.isArray(attachmentFileIds) && attachmentFileIds.length > 0) {
      const uploadedFiles = await prisma.uploadedFile.findMany({
        where: { id: { in: attachmentFileIds } },
      });

      for (const uf of uploadedFiles) {
        await prisma.assignmentAttachment.create({
          data: {
            assignmentId: assignment.id,
            fileId: uf.id,
            fileName: uf.originalName,
            fileUrl: `/api/files/download/${uf.id}`,
            fileSize: uf.sizeBytes,
            fileType: uf.mimeType,
          },
        });
        // Update uploadedFile's assignmentId
        await prisma.uploadedFile.update({
          where: { id: uf.id },
          data: { assignmentId: assignment.id },
        });
      }
    }

    // Fetch created assignment with attachments
    const createdWithAttachments = await prisma.assignment.findUnique({
      where: { id: assignment.id },
      include: {
        course: { select: { title: true, code: true } },
        attachments: true,
      },
    });

    // AUDIT LOG
    await logAudit({
      userId: req.user!.id,
      action: 'ASSIGNMENT_CREATED',
      entityType: 'Assignment',
      entityId: assignment.id,
      details: {
        title: assignment.title,
        courseId,
        dueDate: parsedDueDate?.toISOString() || null,
        maxScore: assignment.maxScore,
        isPublished: assignment.isPublished,
      },
    });

    res.status(201).json({
      success: true,
      data: createdWithAttachments,
      message: 'Assignment created successfully',
    });
  } catch (error) {
    console.error('Error creating assignment:', error);
    res.status(500).json({ success: false, message: 'Failed to create assignment' });
  }
});

// ==========================================
// 4. EDIT ASSIGNMENT (Teacher & Admin)
// ==========================================

/**
 * PUT /api/assignments/:id
 * Teacher: only for assigned courses
 * Admin: any course
 */
assignmentRouter.put('/:id', requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const assignmentId = req.params.id as string;
    const {
      title,
      description,
      instructions,
      maxScore,
      dueDate,
      isPublished,
      allowLateSubmission,
      attachmentFileIds,
    } = req.body;

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { course: true },
    });

    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    // TEACHER BOLA DEFENSE:
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (assignment.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers cannot edit assignments for courses they do not teach',
        });
        return;
      }
    }

    let parsedDueDate: Date | null | undefined = undefined;
    if (dueDate !== undefined) {
      if (dueDate === null || dueDate === '') {
        parsedDueDate = null;
      } else {
        const d = new Date(dueDate);
        if (isNaN(d.getTime())) {
          res.status(400).json({ success: false, message: 'Invalid dueDate format' });
          return;
        }
        parsedDueDate = d;
      }
    }

    const updated = await prisma.assignment.update({
      where: { id: assignmentId },
      data: {
        title: title !== undefined ? title.trim() : undefined,
        description: description !== undefined ? description.trim() : undefined,
        instructions: instructions !== undefined ? instructions : undefined,
        maxScore: maxScore !== undefined ? Number(maxScore) : undefined,
        dueDate: parsedDueDate !== undefined ? parsedDueDate : undefined,
        isPublished: isPublished !== undefined ? Boolean(isPublished) : undefined,
        allowLateSubmission: allowLateSubmission !== undefined ? Boolean(allowLateSubmission) : undefined,
      },
    });

    // Handle new attachments if specified
    if (Array.isArray(attachmentFileIds)) {
      const uploadedFiles = await prisma.uploadedFile.findMany({
        where: { id: { in: attachmentFileIds } },
      });
      for (const uf of uploadedFiles) {
        const exists = await prisma.assignmentAttachment.findFirst({
          where: { assignmentId, fileId: uf.id },
        });
        if (!exists) {
          await prisma.assignmentAttachment.create({
            data: {
              assignmentId,
              fileId: uf.id,
              fileName: uf.originalName,
              fileUrl: `/api/files/download/${uf.id}`,
              fileSize: uf.sizeBytes,
              fileType: uf.mimeType,
            },
          });
          await prisma.uploadedFile.update({
            where: { id: uf.id },
            data: { assignmentId },
          });
        }
      }
    }

    // AUDIT LOG
    await logAudit({
      userId: req.user!.id,
      action: 'ASSIGNMENT_UPDATED',
      entityType: 'Assignment',
      entityId: assignmentId,
      details: {
        title: updated.title,
        dueDate: updated.dueDate?.toISOString() || null,
        isPublished: updated.isPublished,
      },
    });

    const result = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { course: true, attachments: true },
    });

    res.json({
      success: true,
      data: result,
      message: 'Assignment updated successfully',
    });
  } catch (error) {
    console.error('Error updating assignment:', error);
    res.status(500).json({ success: false, message: 'Failed to update assignment' });
  }
});

// ==========================================
// 5. PUBLISH / UNPUBLISH ASSIGNMENT
// ==========================================

/**
 * PATCH /api/assignments/:id/publish
 */
assignmentRouter.patch('/:id/publish', requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const assignmentId = req.params.id as string;
    const { isPublished } = req.body as { isPublished: boolean };

    if (isPublished === undefined) {
      res.status(400).json({ success: false, message: 'isPublished boolean field is required' });
      return;
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { course: true },
    });

    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    // TEACHER BOLA DEFENSE
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (assignment.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers cannot alter assignment visibility for courses they do not teach',
        });
        return;
      }
    }

    const updated = await prisma.assignment.update({
      where: { id: assignmentId },
      data: { isPublished: Boolean(isPublished) },
    });

    // AUDIT LOG
    await logAudit({
      userId: req.user!.id,
      action: isPublished ? 'ASSIGNMENT_PUBLISHED' : 'ASSIGNMENT_UNPUBLISHED',
      entityType: 'Assignment',
      entityId: assignmentId,
      details: { title: assignment.title, isPublished: Boolean(isPublished) },
    });

    res.json({
      success: true,
      data: updated,
      message: `Assignment ${isPublished ? 'published' : 'unpublished'} successfully`,
    });
  } catch (error) {
    console.error('Error toggling assignment publication:', error);
    res.status(500).json({ success: false, message: 'Failed to update publication status' });
  }
});

// ==========================================
// 6. DELETE ASSIGNMENT (Admin Only)
// ==========================================

/**
 * DELETE /api/assignments/:id
 */
assignmentRouter.delete('/:id', requireRole(['SUPER_ADMIN', 'ADMIN']), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const assignmentId = req.params.id as string;

    const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    await prisma.assignment.delete({ where: { id: assignmentId } });

    await logAudit({
      userId: req.user!.id,
      action: 'ASSIGNMENT_DELETED',
      entityType: 'Assignment',
      entityId: assignmentId,
      details: { title: assignment.title },
    });

    res.json({ success: true, message: 'Assignment deleted successfully' });
  } catch (error) {
    console.error('Error deleting assignment:', error);
    res.status(500).json({ success: false, message: 'Failed to delete assignment' });
  }
});

// ==========================================
// 7. SUBMIT / EDIT SUBMISSION (Student Only)
// ==========================================

/**
 * POST /api/assignments/:id/submit
 * - Students can only submit to enrolled courses
 * - Students cannot submit to another student's assignment
 * - Students cannot modify submissions after deadline unless explicitly allowed
 */
assignmentRouter.post('/:id/submit', requireRole(['STUDENT']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const assignmentId = req.params.id as string;
    const { submissionText, fileUrl, audioRecordingUrl, attachmentFileIds } = req.body;
    const context = await resolveAuthContext(req);

    if (!context.studentProfileId) {
      res.status(403).json({ success: false, message: 'Student profile not found' });
      return;
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { course: true },
    });

    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    // 1. Enrollment Check (IDOR defense)
    if (!context.enrolledCourseIds?.includes(assignment.courseId)) {
      res.status(403).json({
        success: false,
        code: 'IDOR_VIOLATION',
        message: 'You are not enrolled in the course for this assignment',
      });
      return;
    }

    // 2. Publication Check
    if (!assignment.isPublished) {
      res.status(403).json({
        success: false,
        message: 'Cannot submit to an unpublished assignment',
      });
      return;
    }

    // 3. Deadline Enforcement Check
    const now = new Date();
    const isPastDue = assignment.dueDate ? now > assignment.dueDate : false;
    if (isPastDue && !assignment.allowLateSubmission) {
      res.status(403).json({
        success: false,
        code: 'DEADLINE_PASSED',
        message: 'The deadline for this assignment has passed and late submissions are not allowed',
      });
      return;
    }

    // Check existing submission
    const existing = await prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: context.studentProfileId,
        },
      },
    });

    // If existing and already graded, block edits
    if (existing && existing.status === SubmissionStatus.GRADED) {
      res.status(400).json({
        success: false,
        code: 'ALREADY_GRADED',
        message: 'This assignment has already been evaluated and graded. Submissions cannot be modified.',
      });
      return;
    }

    const submission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: context.studentProfileId,
        },
      },
      update: {
        submissionText: submissionText !== undefined ? submissionText : existing?.submissionText,
        fileUrl: fileUrl !== undefined ? fileUrl : existing?.fileUrl,
        audioRecordingUrl: audioRecordingUrl !== undefined ? audioRecordingUrl : existing?.audioRecordingUrl,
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
        submittedAt: new Date(),
      },
    });

    // Link attachment files
    if (Array.isArray(attachmentFileIds) && attachmentFileIds.length > 0) {
      const uploadedFiles = await prisma.uploadedFile.findMany({
        where: { id: { in: attachmentFileIds } },
      });

      for (const uf of uploadedFiles) {
        await prisma.submissionAttachment.create({
          data: {
            submissionId: submission.id,
            fileId: uf.id,
            fileName: uf.originalName,
            fileUrl: `/api/files/download/${uf.id}`,
            fileSize: uf.sizeBytes,
            fileType: uf.mimeType,
          },
        });
        await prisma.uploadedFile.update({
          where: { id: uf.id },
          data: { submissionId: submission.id },
        });
      }
    }

    // AUDIT LOG
    await logAudit({
      userId: req.user!.id,
      action: existing ? 'SUBMISSION_UPDATED' : 'SUBMISSION_CREATED',
      entityType: 'AssignmentSubmission',
      entityId: submission.id,
      details: {
        assignmentId,
        assignmentTitle: assignment.title,
        studentId: context.studentProfileId,
        submittedAt: submission.submittedAt.toISOString(),
      },
    });

    const result = await prisma.assignmentSubmission.findUnique({
      where: { id: submission.id },
      include: { attachments: true },
    });

    res.status(200).json({
      success: true,
      data: result,
      message: existing ? 'Submission updated successfully' : 'Assignment submitted successfully',
    });
  } catch (error) {
    console.error('Error submitting assignment:', error);
    res.status(500).json({ success: false, message: 'Failed to submit assignment' });
  }
});

// ==========================================
// 8. VIEW SUBMISSIONS FOR AN ASSIGNMENT (Teacher & Admin)
// ==========================================

/**
 * GET /api/assignments/:id/submissions
 * Teachers can only view submissions for their assigned courses
 */
assignmentRouter.get('/:id/submissions', requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const assignmentId = req.params.id as string;
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        course: { select: { id: true, title: true, teacherId: true } },
      },
    });

    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    // TEACHER BOLA DEFENSE:
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (assignment.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers can only view submissions for courses they teach',
        });
        return;
      }
    }

    const submissions = await prisma.assignmentSubmission.findMany({
      where: { assignmentId },
      include: {
        student: {
          include: {
            user: { select: { id: true, name: true, email: true, avatar: true } },
          },
        },
        attachments: true,
      },
      orderBy: { submittedAt: 'desc' },
    });

    const formatted = submissions.map((s) => ({
      id: s.id,
      assignmentId: s.assignmentId,
      studentId: s.studentId,
      studentName: s.student.user.name,
      studentEmail: s.student.user.email,
      studentAvatar: s.student.user.avatar,
      studentIdNumber: s.student.studentIdNumber,
      submissionText: s.submissionText,
      fileUrl: s.fileUrl,
      audioRecordingUrl: s.audioRecordingUrl,
      status: s.status,
      score: s.score ? Number(s.score) : null,
      grade: s.grade,
      feedback: s.feedback,
      gradedAt: s.gradedAt ? s.gradedAt.toISOString() : null,
      gradedBy: s.gradedBy,
      submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
      attachments: s.attachments.map((att) => ({
        id: att.id,
        fileName: att.fileName,
        fileUrl: att.fileUrl,
        fileSize: att.fileSize,
        fileType: att.fileType,
      })),
    }));

    res.json({
      success: true,
      data: {
        assignment: {
          id: assignment.id,
          title: assignment.title,
          maxScore: Number(assignment.maxScore),
          dueDate: assignment.dueDate ? assignment.dueDate.toISOString() : null,
          courseTitle: assignment.course.title,
        },
        totalSubmissions: formatted.length,
        gradedSubmissions: formatted.filter((s) => s.status === 'GRADED').length,
        submissions: formatted,
      },
    });
  } catch (error) {
    console.error('Error fetching assignment submissions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch submissions' });
  }
});

// ==========================================
// 9. GRADE SUBMISSION (Teacher & Admin)
// ==========================================

/**
 * POST /api/assignments/submissions/:submissionId/grade
 * Teachers can only grade submissions for courses they teach
 */
assignmentRouter.post('/submissions/:submissionId/grade', requireRole(['SUPER_ADMIN', 'ADMIN', 'TEACHER']), async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const submissionId = req.params.submissionId as string;
    const { score, grade, feedback } = req.body as {
      score?: number;
      grade?: string;
      feedback?: string;
    };

    const submission = await prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: { course: true },
        },
        student: {
          include: { user: { select: { name: true } } },
        },
      },
    });

    if (!submission) {
      res.status(404).json({ success: false, message: 'Submission record not found' });
      return;
    }

    // TEACHER BOLA DEFENSE:
    if (req.user!.role === 'TEACHER') {
      const context = await resolveAuthContext(req);
      if (submission.assignment.course.teacherId !== context.teacherProfileId) {
        res.status(403).json({
          success: false,
          code: 'BOLA_VIOLATION',
          message: 'BOLA Violation: Teachers can only grade submissions for courses they teach',
        });
        return;
      }
    }

    const maxScore = Number(submission.assignment.maxScore);
    if (score !== undefined && (score < 0 || score > maxScore)) {
      res.status(400).json({
        success: false,
        message: `Score must be between 0 and maximum score (${maxScore})`,
      });
      return;
    }

    const graderName = req.user!.name || req.user!.email;

    const updated = await prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: {
        status: SubmissionStatus.GRADED,
        score: score !== undefined ? score : submission.score,
        grade: grade !== undefined ? grade : submission.grade,
        feedback: feedback !== undefined ? feedback : submission.feedback,
        gradedAt: new Date(),
        gradedBy: graderName,
      },
      include: {
        attachments: true,
      },
    });

    // AUDIT LOG FOR GRADING
    await logAudit({
      userId: req.user!.id,
      action: 'SUBMISSION_GRADED',
      entityType: 'AssignmentSubmission',
      entityId: submissionId,
      details: {
        assignmentId: submission.assignmentId,
        assignmentTitle: submission.assignment.title,
        studentId: submission.studentId,
        studentName: submission.student.user.name,
        score: updated.score ? Number(updated.score) : null,
        grade: updated.grade,
        feedback: updated.feedback,
        gradedBy: graderName,
      },
    });

    res.json({
      success: true,
      data: updated,
      message: 'Submission graded successfully',
    });
  } catch (error) {
    console.error('Error grading submission:', error);
    res.status(500).json({ success: false, message: 'Failed to grade submission' });
  }
});

