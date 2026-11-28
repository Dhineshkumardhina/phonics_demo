import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticateToken, requireRole } from '../middleware/auth';

export const phonicsRouter = Router();

// Validation Schemas
const demoRequestSchema = z.object({
  parentName: z.string().min(1, 'Parent name is required'),
  childName: z.string().min(1, 'Child name is required'),
  childAge: z.string().min(1, 'Child age is required'),
  phone: z.string().min(8, 'Phone number is required'),
  email: z.string().email().optional().or(z.literal('')),
  courseLevel: z.string().min(1, 'Course level is required'),
  preferredDay: z.string().min(1, 'Preferred day is required'),
  preferredTime: z.string().min(1, 'Preferred time is required'),
  message: z.string().optional()
});

const admissionRequestSchema = z.object({
  parentName: z.string().min(1, 'Parent name is required'),
  childName: z.string().min(1, 'Child name is required'),
  childAge: z.string().min(1, 'Child age is required'),
  phone: z.string().min(8, 'Phone number is required'),
  email: z.string().email().optional().or(z.literal('')),
  courseLevel: z.string().min(1, 'Course level is required'),
  preferredDay: z.string().min(1, 'Preferred day is required'),
  preferredTime: z.string().min(1, 'Preferred time is required'),
  message: z.string().optional()
});

const masterclassRegSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().min(8, 'Phone number is required'),
  email: z.string().email('Valid email is required'),
  participantType: z.string().min(1, 'Participant type is required'),
  courseTitle: z.string().default('Phonics Masterclass for Parents & Tutors'),
  totalFee: z.number().default(5500)
});

// ==========================================
// 1. DEMO REQUESTS
// ==========================================

// GET /api/phonics/demo-requests (Admin & Teacher)
phonicsRouter.get('/demo-requests', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const list = await prisma.demoRequest.findMany({
      orderBy: { createdAt: 'desc' }
    });

    const data = list.map(item => ({
      id: item.id,
      parentName: item.parentName,
      childName: item.childName,
      childAge: item.childAge,
      phone: item.phone,
      email: item.email,
      courseLevel: item.courseLevel,
      preferredDay: item.preferredDay,
      preferredTime: item.preferredTime,
      message: item.message,
      status: item.status,
      notes: item.notes,
      createdAt: item.createdAt.toISOString()
    }));

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for demo requests, returning fallback demo requests');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getDemoRequests() });
  }
});

// POST /api/phonics/demo-requests
phonicsRouter.post('/demo-requests', async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = demoRequestSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const d = validated.data;
    const created = await prisma.demoRequest.create({
      data: {
        parentName: d.parentName,
        childName: d.childName,
        childAge: d.childAge,
        phone: d.phone,
        email: d.email || null,
        courseLevel: d.courseLevel,
        preferredDay: d.preferredDay,
        preferredTime: d.preferredTime,
        message: d.message || null,
        status: 'NEW'
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        parentName: created.parentName,
        childName: created.childName,
        childAge: created.childAge,
        phone: created.phone,
        email: created.email,
        courseLevel: created.courseLevel,
        preferredDay: created.preferredDay,
        preferredTime: created.preferredTime,
        message: created.message,
        status: created.status,
        createdAt: created.createdAt.toISOString()
      }
    });
  } catch {
    console.warn('Database query unavailable for creating demo request, saving in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const d = req.body;
    const item = devFallbackStore.addDemoRequest({
      parentName: d.parentName || 'Parent',
      childName: d.childName || 'Child',
      childAge: d.childAge || '5 years',
      phone: d.phone || (process.env.DEMO_MODE === 'true' ? '' : '8220853392'),
      email: d.email || null,
      courseLevel: d.courseLevel || 'LEVEL_1',
      preferredDay: d.preferredDay || 'Monday',
      preferredTime: d.preferredTime || '5 PM',
      message: d.message || null
    });
    res.status(201).json({ success: true, data: item });
  }
});

// PATCH /api/phonics/demo-requests/:id (Admin & Teacher)
phonicsRouter.patch('/demo-requests/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body;

    const updated = await prisma.demoRequest.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(notes !== undefined && { notes })
      }
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        parentName: updated.parentName,
        childName: updated.childName,
        childAge: updated.childAge,
        phone: updated.phone,
        email: updated.email,
        courseLevel: updated.courseLevel,
        preferredDay: updated.preferredDay,
        preferredTime: updated.preferredTime,
        message: updated.message,
        status: updated.status,
        notes: updated.notes,
        createdAt: updated.createdAt.toISOString()
      }
    });
  } catch {
    console.warn('Database query unavailable for updating demo request, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const updated = devFallbackStore.updateDemoRequest(req.params.id as string, req.body);
    res.json({ success: true, data: updated || req.body });
  }
});

// DELETE /api/phonics/demo-requests/:id (Admin & Teacher)
phonicsRouter.delete('/demo-requests/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.demoRequest.delete({ where: { id } });
    res.json({ success: true, message: 'Demo request deleted successfully' });
  } catch {
    console.warn('Database query unavailable for deleting demo request, removing from fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteDemoRequest(req.params.id as string);
    res.json({ success: true, message: 'Demo request deleted successfully' });
  }
});

// ==========================================
// 2. ADMISSION REQUESTS
// ==========================================

// GET /api/phonics/admission-requests (Admin & Teacher)
phonicsRouter.get('/admission-requests', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const list = await prisma.admissionRequest.findMany({
      orderBy: { createdAt: 'desc' }
    });

    const data = list.map(item => ({
      id: item.id,
      parentName: item.parentName,
      childName: item.childName,
      childAge: item.childAge,
      phone: item.phone,
      email: item.email,
      courseLevel: item.courseLevel,
      preferredDay: item.preferredDay,
      preferredTime: item.preferredTime,
      message: item.message,
      status: item.status,
      notes: item.notes,
      createdAt: item.createdAt.toISOString()
    }));

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for admission requests, returning fallback admission requests');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getAdmissionRequests() });
  }
});

// POST /api/phonics/admission-requests
phonicsRouter.post('/admission-requests', async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = admissionRequestSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const d = validated.data;
    const created = await prisma.admissionRequest.create({
      data: {
        parentName: d.parentName,
        childName: d.childName,
        childAge: d.childAge,
        phone: d.phone,
        email: d.email || null,
        courseLevel: d.courseLevel,
        preferredDay: d.preferredDay,
        preferredTime: d.preferredTime,
        message: d.message || null,
        status: 'NEW'
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        parentName: created.parentName,
        childName: created.childName,
        childAge: created.childAge,
        phone: created.phone,
        email: created.email,
        courseLevel: created.courseLevel,
        preferredDay: created.preferredDay,
        preferredTime: created.preferredTime,
        message: created.message,
        status: created.status,
        createdAt: created.createdAt.toISOString()
      }
    });
  } catch {
    console.warn('Database query unavailable for creating admission request, saving in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const d = req.body;
    const item = devFallbackStore.addAdmissionRequest({
      parentName: d.parentName || 'Parent',
      childName: d.childName || 'Child',
      childAge: d.childAge || '5 years',
      phone: d.phone || (process.env.DEMO_MODE === 'true' ? '' : '8220853392'),
      email: d.email || null,
      courseLevel: d.courseLevel || 'LEVEL_1',
      preferredDay: d.preferredDay || 'Monday',
      preferredTime: d.preferredTime || '5 PM',
      message: d.message || null
    });
    res.status(201).json({ success: true, data: item });
  }
});

// PATCH /api/phonics/admission-requests/:id (Admin & Teacher)
phonicsRouter.patch('/admission-requests/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body;

    const updated = await prisma.admissionRequest.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(notes !== undefined && { notes })
      }
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        parentName: updated.parentName,
        childName: updated.childName,
        childAge: updated.childAge,
        phone: updated.phone,
        email: updated.email,
        courseLevel: updated.courseLevel,
        preferredDay: updated.preferredDay,
        preferredTime: updated.preferredTime,
        message: updated.message,
        status: updated.status,
        notes: updated.notes,
        createdAt: updated.createdAt.toISOString()
      }
    });
  } catch {
    console.warn('Database query unavailable for updating admission request, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const updated = devFallbackStore.updateAdmissionRequest(req.params.id as string, req.body);
    res.json({ success: true, data: updated || req.body });
  }
});

// DELETE /api/phonics/admission-requests/:id (Admin & Teacher)
phonicsRouter.delete('/admission-requests/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.admissionRequest.delete({ where: { id } });
    res.json({ success: true, message: 'Admission request deleted successfully' });
  } catch {
    console.warn('Database query unavailable for deleting admission request, removing from fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteAdmissionRequest(req.params.id as string);
    res.json({ success: true, message: 'Admission request deleted successfully' });
  }
});

// ==========================================
// 3. MASTERCLASS REGISTRATIONS
// ==========================================

// GET /api/phonics-masterclass/registrations (Admin & Teacher)
phonicsRouter.get('/registrations', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const list = await prisma.masterclassRegistration.findMany({
      orderBy: { createdAt: 'desc' }
    });

    const data = list.map(item => ({
      id: item.id,
      fullName: item.fullName,
      phone: item.phone,
      email: item.email,
      participantType: item.participantType,
      courseTitle: item.courseTitle,
      totalFee: Number(item.totalFee),
      status: item.status,
      notes: item.notes,
      createdAt: item.createdAt.toISOString()
    }));

    res.json({ success: true, data });
  } catch {
    console.warn('Database query unavailable for masterclass registrations, returning fallback registrations');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({ success: true, data: devFallbackStore.getMasterclassRegistrations() });
  }
});

// POST /api/phonics-masterclass/registrations
phonicsRouter.post('/registrations', async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = masterclassRegSchema.safeParse(req.body);
    if (!validated.success) {
      res.status(400).json({ success: false, message: validated.error.issues[0]?.message });
      return;
    }

    const d = validated.data;
    const created = await prisma.masterclassRegistration.create({
      data: {
        fullName: d.fullName,
        phone: d.phone,
        email: d.email,
        participantType: d.participantType,
        courseTitle: d.courseTitle,
        totalFee: d.totalFee,
        status: 'NEW'
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        fullName: created.fullName,
        phone: created.phone,
        email: created.email,
        participantType: created.participantType,
        courseTitle: created.courseTitle,
        totalFee: Number(created.totalFee),
        status: created.status,
        createdAt: created.createdAt.toISOString()
      }
    });
  } catch {
    console.warn('Database query unavailable for creating masterclass registration, saving in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const d = req.body;
    const item = devFallbackStore.addMasterclassRegistration({
      fullName: d.fullName || 'Participant',
      phone: d.phone || (process.env.DEMO_MODE === 'true' ? '' : '8220853392'),
      email: d.email || 'participant@example.com',
      participantType: d.participantType || 'Parent',
      courseTitle: d.courseTitle || 'Phonics Masterclass',
      totalFee: d.totalFee || 5500
    });
    res.status(201).json({ success: true, data: item });
  }
});

// PATCH /api/phonics-masterclass/registrations/:id (Admin & Teacher)
phonicsRouter.patch('/registrations/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body;

    const updated = await prisma.masterclassRegistration.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(notes !== undefined && { notes })
      }
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        fullName: updated.fullName,
        phone: updated.phone,
        email: updated.email,
        participantType: updated.participantType,
        courseTitle: updated.courseTitle,
        totalFee: Number(updated.totalFee),
        status: updated.status,
        notes: updated.notes,
        createdAt: updated.createdAt.toISOString()
      }
    });
  } catch {
    console.warn('Database query unavailable for updating masterclass registration, updating in fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const updated = devFallbackStore.updateMasterclassRegistration(req.params.id as string, req.body);
    res.json({ success: true, data: updated || req.body });
  }
});

// DELETE /api/phonics-masterclass/registrations/:id (Admin & Teacher)
phonicsRouter.delete('/registrations/:id', authenticateToken, requireRole(['ADMIN', 'SUPER_ADMIN', 'TEACHER']), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.masterclassRegistration.delete({ where: { id } });
    res.json({ success: true, message: 'Masterclass registration deleted successfully' });
  } catch {
    console.warn('Database query unavailable for deleting masterclass registration, removing from fallback store');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteMasterclassRegistration(req.params.id as string);
    res.json({ success: true, message: 'Masterclass registration deleted successfully' });
  }
});
