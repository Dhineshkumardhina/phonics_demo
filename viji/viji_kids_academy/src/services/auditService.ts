import { apiClient } from '../api/client';

export interface AuditLogActor {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AuditLogItem {
  id: string;
  actorUserId: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, any> | null;
  details?: Record<string, any> | null;
  timestamp: string;
  createdAt?: string;
  ipAddress: string | null;
  userAgent: string | null;
  actor: AuditLogActor | null;
}

export interface AuditLogQueryParams {
  search?: string;
  action?: string;
  entityType?: string;
  actorUserId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogResponse {
  success: boolean;
  data: AuditLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  filters: {
    actions: string[];
    entityTypes: string[];
  };
}

export interface AuditStats {
  totalEvents: number;
  todayEvents: number;
  failedLoginsToday: number;
  recentLoginsToday: number;
}

export class AuditService {
  /**
   * Fetch paginated and filtered audit logs
   * Strictly restricted to SUPER_ADMIN on backend
   */
  static async getAuditLogs(params?: AuditLogQueryParams): Promise<AuditLogResponse> {
    const res = await apiClient.get<AuditLogResponse>('/admin/audit-logs', { params });
    if (!res.data.success) {
      throw new Error('Failed to retrieve audit logs');
    }
    return res.data;
  }

  /**
   * Fetch audit log overview statistics
   */
  static async getAuditStats(): Promise<AuditStats> {
    const res = await apiClient.get<{ success: boolean; data: AuditStats }>('/admin/audit-logs/stats');
    if (!res.data.success) {
      throw new Error('Failed to retrieve audit log stats');
    }
    return res.data.data;
  }

  /**
   * Fetch single audit log detail by ID
   */
  static async getAuditLogById(id: string): Promise<AuditLogItem> {
    const res = await apiClient.get<{ success: boolean; data: AuditLogItem }>(`/admin/audit-logs/${id}`);
    if (!res.data.success) {
      throw new Error('Failed to retrieve audit log detail');
    }
    return res.data.data;
  }

  /**
   * Delete single audit log entry
   */
  static async deleteAuditLog(id: string): Promise<boolean> {
    const res = await apiClient.delete<{ success: boolean; message: string }>(`/admin/audit-logs/${id}`);
    return res.data.success;
  }

  /**
   * Delete / clear all audit logs
   */
  static async clearAllAuditLogs(): Promise<boolean> {
    const res = await apiClient.delete<{ success: boolean; message: string }>('/admin/audit-logs');
    return res.data.success;
  }
}
