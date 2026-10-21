export type NotificationType =
  | 'COURSE_ENROLLED'
  | 'LIVE_CLASS_CREATED'
  | 'LIVE_CLASS_UPDATED'
  | 'LIVE_CLASS_CANCELLED'
  | 'LIVE_CLASS_REMINDER'
  | 'ASSIGNMENT_CREATED'
  | 'ASSIGNMENT_DEADLINE'
  | 'ASSIGNMENT_GRADED'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'INVOICE_CREATED'
  | 'PASSWORD_CHANGED'
  | 'ACCOUNT_SECURITY'
  | 'GENERAL'
  | 'CLASS_REMINDER'
  | 'ASSIGNMENT'
  | 'PAYMENT'
  | 'ANNOUNCEMENT';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  metadata?: Record<string, any> | null;
  createdAt: string;
}

export interface NotificationListResponse {
  notifications: AppNotification[];
  totalCount: number;
  unreadCount: number;
  hasMore: boolean;
}

import { getMemoryToken } from '../api/client';

function getAuthHeader(): Record<string, string> {
  const token = getMemoryToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Format timestamp into relative user-friendly string
 */
export function formatNotificationTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;

    return new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return 'Recently';
  }
}

/**
 * API service for authenticated user notifications
 */
export const NotificationService = {
  /**
   * Fetch in-app notifications
   */
  async getNotifications(params?: {
    unreadOnly?: boolean;
    type?: NotificationType;
    limit?: number;
    offset?: number;
  }): Promise<NotificationListResponse> {
    const query = new URLSearchParams();
    if (params?.unreadOnly) query.set('unreadOnly', 'true');
    if (params?.type) query.set('type', params.type);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));

    const res = await fetch(`/api/notifications?${query.toString()}`, {
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to fetch notifications');
    }
    return json.data;
  },

  /**
   * Fetch count of unread notifications
   */
  async getUnreadCount(): Promise<number> {
    const auth = getAuthHeader();
    if (!auth.Authorization) {
      return 0;
    }

    const res = await fetch('/api/notifications/unread-count', {
      headers: {
        'Content-Type': 'application/json',
        ...auth,
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      return 0;
    }
    return json.data?.count || 0;
  },

  /**
   * Mark single notification as read
   */
  async markAsRead(id: string): Promise<void> {
    const res = await fetch(`/api/notifications/${id}/read`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to mark notification read');
    }
  },

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<number> {
    const res = await fetch('/api/notifications/read-all', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to mark all notifications read');
    }
    return json.data?.count || 0;
  },

  /**
   * Delete single notification
   */
  async deleteNotification(id: string): Promise<void> {
    const res = await fetch(`/api/notifications/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to delete notification');
    }
  },
};
