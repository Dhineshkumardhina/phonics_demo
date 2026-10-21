import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticateToken } from '../middleware/auth';
import { SecurityContextRequest } from '../middleware/rbac';
import { NotificationType } from '@prisma/client';
import { notificationService } from '../services/notification.service';

export const notificationRouter = Router();

// Apply authentication to all notification endpoints
notificationRouter.use(authenticateToken);

// ==========================================
// 1. GET USER NOTIFICATIONS
// ==========================================

/**
 * GET /api/notifications
 * Lists in-app notifications for the authenticated user only.
 * Strictly prevents data leakage belonging to other users.
 */
notificationRouter.get('/', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;
    const { unreadOnly, type, limit = '30', offset = '0' } = req.query as {
      unreadOnly?: string;
      type?: NotificationType;
      limit?: string;
      offset?: string;
    };

    const take = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
    const skip = Math.max(0, parseInt(offset, 10) || 0);

    const whereClause: any = {
      userId, // STRICT USER ISOLATION
    };

    if (unreadOnly === 'true' || unreadOnly === '1') {
      whereClause.isRead = false;
    }

    if (type) {
      whereClause.type = type;
    }

    const [notifications, totalCount, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      prisma.notification.count({ where: whereClause }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    const formatted = notifications.map((n) => ({
      id: n.id,
      userId: n.userId,
      type: n.type,
      title: n.title,
      message: n.message,
      isRead: n.isRead,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      metadata: n.metadata,
      createdAt: n.createdAt.toISOString(),
    }));

    res.json({
      success: true,
      data: {
        notifications: formatted,
        totalCount,
        unreadCount,
        hasMore: skip + notifications.length < totalCount,
      },
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve notifications' });
  }
});

// ==========================================
// 2. GET UNREAD COUNT
// ==========================================

/**
 * GET /api/notifications/unread-count
 * Fast endpoint for header notification badge
 */
notificationRouter.get('/unread-count', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;
    const count = await prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });

    res.json({
      success: true,
      data: { count },
    });
  } catch (error) {
    console.error('Error fetching unread notification count:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch unread count' });
  }
});

// ==========================================
// 3. MARK SINGLE NOTIFICATION AS READ
// ==========================================

/**
 * PATCH /api/notifications/:id/read
 * Strictly checks that the notification belongs to the authenticated user (IDOR Defense)
 */
notificationRouter.patch('/:id/read', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.id || (req.user as any).sub;

    const notification = await prisma.notification.findUnique({
      where: { id },
    });

    if (!notification) {
      res.status(404).json({ success: false, message: 'Notification not found' });
      return;
    }

    // IDOR DEFENSE: User can only mark their own notification
    if (notification.userId !== userId) {
      res.status(403).json({
        success: false,
        code: 'IDOR_VIOLATION',
        message: 'Forbidden: You cannot modify notifications belonging to another user',
      });
      return;
    }

    const now = new Date();
    const updated = await prisma.notification.update({
      where: { id },
      data: {
        isRead: true,
        readAt: notification.readAt || now,
      },
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        isRead: updated.isRead,
        readAt: updated.readAt?.toISOString() || null,
      },
      message: 'Notification marked as read',
    });
  } catch (error) {
    console.error('Error marking notification read:', error);
    res.status(500).json({ success: false, message: 'Failed to mark notification as read' });
  }
});

// ==========================================
// 4. MARK ALL AS READ
// ==========================================

/**
 * PATCH /api/notifications/read-all
 * Marks all unread notifications for current user as read
 */
notificationRouter.patch('/read-all', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;
    const now = new Date();

    const updateResult = await prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });

    res.json({
      success: true,
      data: { count: updateResult.count },
      message: `Marked ${updateResult.count} notifications as read`,
    });
  } catch (error) {
    console.error('Error marking all notifications read:', error);
    res.status(500).json({ success: false, message: 'Failed to mark all notifications as read' });
  }
});

// ==========================================
// 5. DELETE NOTIFICATION
// ==========================================

/**
 * DELETE /api/notifications/:id
 * Allows a user to delete their own notification
 */
notificationRouter.delete('/:id', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.user!.id || (req.user as any).sub;

    const notification = await prisma.notification.findUnique({ where: { id } });

    if (!notification) {
      res.status(404).json({ success: false, message: 'Notification not found' });
      return;
    }

    // IDOR DEFENSE: User can only delete their own notification
    if (notification.userId !== userId) {
      res.status(403).json({
        success: false,
        code: 'IDOR_VIOLATION',
        message: 'Forbidden: You cannot delete notifications belonging to another user',
      });
      return;
    }

    await prisma.notification.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Notification deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ success: false, message: 'Failed to delete notification' });
  }
});

// ==========================================
// 6. DISPATCH TEST NOTIFICATION
// ==========================================

/**
 * POST /api/notifications/test
 * Triggers a test notification to the authenticated user with any supported type
 */
notificationRouter.post('/test', async (req: SecurityContextRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id || (req.user as any).sub;
    const { type, title, message, channels } = req.body;

    const notificationType: NotificationType = type && Object.values(NotificationType).includes(type)
      ? type
      : NotificationType.GENERAL;

    const result = await notificationService.send({
      userId,
      type: notificationType,
      title: title || `Test Notification (${notificationType})`,
      message: message || `This is a test notification verifying the ${notificationType} pipeline.`,
      channels: channels || ['IN_APP'],
    });

    res.status(201).json({
      success: true,
      data: result,
      message: 'Test notification dispatched successfully',
    });
  } catch (error) {
    console.error('Error dispatching test notification:', error);
    res.status(500).json({ success: false, message: 'Failed to dispatch test notification' });
  }
});
