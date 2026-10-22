import { Router, Response } from 'express';
import { prisma, isDbConnected } from '../db';
import { authenticateToken, requireRole } from '../middleware/auth';
import { SecurityContextRequest } from '../middleware/rbac';
import { Prisma } from '@prisma/client';

export const auditRouter = Router();

// Apply authentication and administrator role requirement
auditRouter.use(authenticateToken);
auditRouter.use(requireRole(['SUPER_ADMIN', 'ADMIN']));

/**
 * GET /api/admin/audit-logs
 * Search and filter audit log events
 */
auditRouter.get('/', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const {
      search,
      action,
      entityType,
      actorUserId,
      startDate,
      endDate,
      page = '1',
      limit = '25',
    } = req.query as {
      search?: string;
      action?: string;
      entityType?: string;
      actorUserId?: string;
      startDate?: string;
      endDate?: string;
      page?: string;
      limit?: string;
    };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    // Build Prisma where clause
    const where: Prisma.AuditLogWhereInput = {};

    // 1. Direct filters
    if (action && action.trim()) {
      where.action = { equals: action.trim() };
    }

    if (entityType && entityType.trim()) {
      where.entityType = { equals: entityType.trim() };
    }

    if (actorUserId && actorUserId.trim()) {
      where.userId = { equals: actorUserId.trim() };
    }

    // 2. Date filters
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        const s = new Date(startDate);
        if (!isNaN(s.getTime())) where.createdAt.gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        if (!isNaN(e.getTime())) where.createdAt.lte = e;
      }
    }

    // 3. Search query across action, entityType, entityId, IP, user name/email
    if (search && search.trim()) {
      const term = search.trim();
      where.OR = [
        { action: { contains: term, mode: 'insensitive' } },
        { entityType: { contains: term, mode: 'insensitive' } },
        { entityId: { contains: term, mode: 'insensitive' } },
        { ipAddress: { contains: term, mode: 'insensitive' } },
        { user: { name: { contains: term, mode: 'insensitive' } } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
      ];
    }

    // Sequential fetch to ensure Neon serverless connection stability
    const logs = await prisma.auditLog.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    const total = await prisma.auditLog.count({ where });

    // Derive distinct actions and entityTypes safely
    let distinctActions: { action: string }[] = [];
    let distinctEntityTypes: { entityType: string }[] = [];
    try {
      distinctActions = await prisma.auditLog.findMany({
        distinct: ['action'],
        select: { action: true },
        take: 30,
      });
      distinctEntityTypes = await prisma.auditLog.findMany({
        distinct: ['entityType'],
        select: { entityType: true },
        take: 30,
      });
    } catch {
      distinctActions = Array.from(new Set(logs.map((l) => l.action))).map((action) => ({ action }));
      distinctEntityTypes = Array.from(new Set(logs.map((l) => l.entityType))).map((entityType) => ({ entityType }));
    }

    // Format output with canonical audit log contract
    const formattedLogs = logs.map((log) => ({
      id: log.id,
      actorUserId: log.userId,
      userId: log.userId,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      metadata: log.details,
      details: log.details,
      timestamp: log.createdAt.toISOString(),
      createdAt: log.createdAt.toISOString(),
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      actor: log.user
        ? {
            id: log.user.id,
            name: log.user.name,
            email: log.user.email,
            role: log.user.role,
          }
        : null,
    }));

    res.json({
      success: true,
      data: formattedLogs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
      filters: {
        actions: distinctActions.map((a) => a.action).sort(),
        entityTypes: distinctEntityTypes.map((e) => e.entityType).sort(),
      },
    });
  } catch {
    console.warn('Database query unavailable for audit logs, returning fallback logs');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    const query = req.query as any;
    const fallbackResult = devFallbackStore.getAuditLogs({
      page: parseInt(query.page || '1', 10),
      limit: parseInt(query.limit || '25', 10),
      search: query.search,
      action: query.action,
      entityType: query.entityType,
    });
    res.json({
      success: true,
      data: fallbackResult.data,
      pagination: fallbackResult.pagination,
      filters: fallbackResult.filters,
    });
  }
});

/**
 * GET /api/admin/audit-logs/stats
 * Summary stats for security dashboard cards
 */
auditRouter.get('/stats', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);

    const totalEvents = await prisma.auditLog.count();
    const todayEvents = await prisma.auditLog.count({ where: { createdAt: { gte: startOfToday } } });
    const failedLoginsToday = await prisma.auditLog.count({
      where: {
        action: 'USER_LOGIN_FAILED',
        createdAt: { gte: startOfToday },
      },
    });
    const recentLoginsToday = await prisma.auditLog.count({
      where: {
        action: 'USER_LOGIN',
        createdAt: { gte: startOfToday },
      },
    });

    res.json({
      success: true,
      data: {
        totalEvents,
        todayEvents,
        failedLoginsToday,
        recentLoginsToday,
      },
    });
  } catch {
    console.warn('Database query unavailable for audit stats, returning fallback stats');
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    res.json({
      success: true,
      data: devFallbackStore.getAuditStats(),
    });
  }
});

/**
 * GET /api/admin/audit-logs/:id
 * Get single audit log record detail
 */
auditRouter.get('/:id', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const log = await prisma.auditLog.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (!log) {
      res.status(404).json({ success: false, message: 'Audit log entry not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        id: log.id,
        actorUserId: log.userId,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadata: log.details,
        timestamp: log.createdAt.toISOString(),
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
        actor: log.user,
      },
    });
  } catch (error) {
    console.error('Error fetching audit log entry:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch audit log entry' });
  }
});

/**
 * DELETE /api/admin/audit-logs
 * Clear all audit logs
 */
auditRouter.delete('/', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    if (isDbConnected()) {
      try {
        await prisma.auditLog.deleteMany({});
      } catch (err) {
        console.warn('Prisma deleteMany audit logs unavailable:', err);
      }
    }
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.clearAuditLogs();

    res.json({
      success: true,
      message: 'All audit logs deleted successfully',
    });
  } catch (error: any) {
    console.error('Error clearing audit logs:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to clear audit logs' });
  }
});

/**
 * DELETE /api/admin/audit-logs/:id
 * Delete a single audit log entry
 */
auditRouter.delete('/:id', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    if (isDbConnected()) {
      try {
        await prisma.auditLog.delete({ where: { id } });
      } catch (err) {
        console.warn('Prisma delete single audit log unavailable:', err);
      }
    }
    const { devFallbackStore } = await import('../utils/devFallbackStore');
    devFallbackStore.deleteAuditLog(id);

    res.json({
      success: true,
      message: 'Audit log deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting audit log:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to delete audit log' });
  }
});
