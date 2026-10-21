import { apiClient } from '../api/client';

export type TimeRangeFilter = 'all' | 'today' | '7d' | '30d' | '90d' | 'year' | 'custom';

export interface AnalyticsFilterParams {
  timeRange?: TimeRangeFilter;
  startDate?: string;
  endDate?: string;
}

export interface UserMetrics {
  totalStudents: number;
  totalTeachers: number;
  totalParents: number;
  totalUsers: number;
}

export interface CourseClassMetrics {
  activeCourses: number;
  upcomingLiveClasses: number;
  todayClasses: number;
  totalAssignments: number;
}

export interface EnrollmentMetrics {
  totalEnrollments: number;
  newEnrollmentsInRange: number;
}

export interface FinancialMetrics {
  pendingPaymentsCount: number;
  pendingPaymentsAmount: number;
  successfulPaymentsCount: number;
  successfulPaymentsAmount: number;
}

export interface AssignmentMetrics {
  totalAssignments: number;
  totalSubmissions: number;
  gradedSubmissions: number;
  pendingReviewSubmissions: number;
}

export interface AttendanceMetrics {
  totalSessions: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  attendanceRate: number;
}

export interface ChartMonthItem {
  name: string;
  students: number;
  enrollments: number;
  revenue: number;
}

export interface RecentPaymentItem {
  id: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: string;
  status: string;
  invoiceNumber: string | null;
  date: string;
}

export interface RecentSubmissionItem {
  id: string;
  studentName: string;
  assignmentTitle: string;
  status: string;
  score: number | null;
  grade: string | null;
  submittedAt: string;
}

export interface AdminDashboardData {
  filter: {
    timeRange: string;
    startDate: string;
    endDate: string;
  };
  users: UserMetrics;
  coursesAndClasses: CourseClassMetrics;
  enrollments: EnrollmentMetrics;
  financials: FinancialMetrics;
  assignments: AssignmentMetrics;
  attendance: AttendanceMetrics;
  chartData: ChartMonthItem[];
  recentActivity: {
    demos: any[];
    admissions: any[];
    payments: RecentPaymentItem[];
    submissions: RecentSubmissionItem[];
  };
}

export class AdminAnalyticsService {
  /**
   * Fetch complete real-time database-backed dashboard analytics
   * Restricted to SUPER_ADMIN on backend
   */
  static async getDashboardAnalytics(params?: AnalyticsFilterParams): Promise<AdminDashboardData> {
    const res = await apiClient.get<{ success: boolean; data: AdminDashboardData }>(
      '/admin/analytics/dashboard',
      { params }
    );
    if (!res.data.success || !res.data.data) {
      throw new Error('Failed to retrieve analytics data from server');
    }
    return res.data.data;
  }
}
