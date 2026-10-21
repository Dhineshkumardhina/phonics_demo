import { apiClient } from '../api/client';

export interface EnrolledCourseSummary {
  id: string;
  title: string;
  code: string;
  level: string;
  thumbnail?: string | null;
}

export interface ParentChild {
  id: string;
  studentIdNumber: string;
  userId: string;
  name: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  age: string;
  gradeOrLevel: string;
  currentStatus: string;
  enrolledCoursesCount: number;
  enrolledCourses: EnrolledCourseSummary[];
}

export interface ChildDashboardStats {
  enrolledCoursesCount: number;
  upcomingClassesCount: number;
  attendanceRate: number;
  totalAttendanceSessions: number;
  presentCount: number;
  totalAssignments: number;
  submittedAssignmentsCount: number;
  pendingAssignmentsCount: number;
  gradedAssignmentsCount: number;
}

export interface ChildCourseProgress {
  courseId: string;
  title: string;
  code: string;
  level: string;
  thumbnail?: string | null;
  tutorName: string;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  enrolledAt: string;
}

export interface ChildUpcomingClass {
  id: string;
  title: string;
  description?: string | null;
  courseTitle: string;
  courseCode: string;
  platform: 'GOOGLE_MEET' | 'ZOOM';
  scheduledStart: string;
  scheduledEnd: string;
  status: string;
  tutorName: string;
  meetingId?: string | null;
}

export interface AttendanceRecordItem {
  id: string;
  classId?: string;
  classTitle: string;
  courseTitle: string;
  platform?: string;
  scheduledStart: string;
  scheduledEnd?: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  joinedAt?: string | null;
  notes?: string | null;
  tutorName?: string;
  topic?: string;
  timings?: string;
  date?: string;
}

export interface ChildAssignmentItem {
  id: string;
  title: string;
  description: string;
  instructions?: string | null;
  courseTitle: string;
  courseCode?: string;
  moduleTitle?: string | null;
  dueDate?: string | null;
  maxScore: number;
  status: 'PENDING' | 'SUBMITTED' | 'GRADED' | 'RESUBMISSION_REQUESTED';
  score?: number | null;
  feedback?: string | null;
  gradedBy?: string | null;
  submittedAt?: string | null;
  submissionText?: string | null;
  audioRecordingUrl?: string | null;
  fileUrl?: string | null;
}

export interface ChildDashboardData {
  child: ParentChild;
  stats: ChildDashboardStats;
  courses: ChildCourseProgress[];
  upcomingClasses: ChildUpcomingClass[];
  attendance: {
    rate: number;
    totalSessions: number;
    present: number;
    late: number;
    absent: number;
    recent: AttendanceRecordItem[];
  };
  assignments: ChildAssignmentItem[];
}

export interface DetailedModuleLesson {
  id: string;
  title: string;
  type: string;
  durationMinutes?: number | null;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface DetailedCourseModule {
  id: string;
  title: string;
  description?: string | null;
  orderIndex: number;
  lessons: DetailedModuleLesson[];
}

export interface DetailedChildCourse {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  level: string;
  thumbnail?: string | null;
  tutorName: string;
  tutorPhone?: string | null;
  enrolledAt: string;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  modules: DetailedCourseModule[];
}

export interface ParentPaymentItem {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  provider: string;
  transactionReference: string;
  status: 'COMPLETED' | 'PENDING' | 'FAILED' | 'REFUNDED';
  paymentDate: string;
  notes?: string | null;
  childName: string;
  studentIdNumber: string;
  courseTitle: string;
  courseCode: string;
  createdAt: string;
}

export interface ParentInvoiceData {
  invoiceNumber: string;
  paymentId: string;
  date: string;
  status: string;
  paymentMethod: string;
  transactionReference: string;
  academy: {
    name: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    gstin: string;
  };
  billingTo: {
    parentName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    country: string;
  };
  student: {
    name: string;
    studentIdNumber: string;
    gradeOrLevel: string;
  };
  items: Array<{
    description: string;
    courseCode: string;
    level: string;
    quantity: number;
    unitPrice: number;
    amount: number;
  }>;
  pricing: {
    subtotal: number;
    taxGst: number;
    discount: number;
    totalAmount: number;
    currency: string;
  };
  notes: string;
}

export interface ParentNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

const clientCache = new Map<string, { data: any; expiry: number }>();

function getCached<T>(key: string): T | null {
  // 1. Check in-memory cache first
  const item = clientCache.get(key);
  if (item && item.expiry > Date.now()) {
    return item.data as T;
  }

  // 2. Fall back to sessionStorage for instant 0ms navigation across reloads
  try {
    if (typeof sessionStorage !== 'undefined') {
      const stored = sessionStorage.getItem(`vka_${key}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.expiry > Date.now()) {
          clientCache.set(key, parsed);
          return parsed.data as T;
        }
      }
    }
  } catch {
    // Ignore storage parse errors
  }

  return null;
}

function setCached<T>(key: string, data: T, ttlMs = 180000): void {
  const record = { data, expiry: Date.now() + ttlMs };
  clientCache.set(key, record);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(`vka_${key}`, JSON.stringify(record));
    }
  } catch {
    // Ignore quota errors
  }
}

export function clearParentCache(): void {
  clientCache.clear();
  try {
    if (typeof sessionStorage !== 'undefined') {
      Object.keys(sessionStorage).forEach((k) => {
        if (k.startsWith('vka_parent_')) {
          sessionStorage.removeItem(k);
        }
      });
    }
  } catch {
    // Ignore
  }
}

export const ParentService = {
  getCachedChildren(): ParentChild[] | null {
    return getCached<ParentChild[]>('parent_children');
  },

  getCachedDashboard(childId: string): ChildDashboardData | null {
    return getCached<ChildDashboardData>(`parent_dash_${childId}`);
  },

  // Fetch children list
  async getChildren(): Promise<ParentChild[]> {
    const cached = getCached<ParentChild[]>('parent_children');
    if (cached) return cached;
    const res = await apiClient.get('/parent/children');
    const data = res.data.data || [];
    setCached('parent_children', data, 60000);
    return data;
  },

  // Fetch comprehensive child dashboard
  async getChildDashboard(childId: string): Promise<ChildDashboardData> {
    const key = `parent_dash_${childId}`;
    const cached = getCached<ChildDashboardData>(key);
    if (cached) return cached;
    const res = await apiClient.get(`/parent/children/${childId}/dashboard`);
    const data = res.data.data;
    setCached(key, data, 60000);
    return data;
  },

  // Fetch courses with full module curriculum & lesson completions
  async getChildCourses(childId: string): Promise<DetailedChildCourse[]> {
    const key = `parent_courses_${childId}`;
    const cached = getCached<DetailedChildCourse[]>(key);
    if (cached) return cached;
    const res = await apiClient.get(`/parent/children/${childId}/courses`);
    const data = res.data.data || [];
    setCached(key, data, 60000);
    return data;
  },

  // Fetch full attendance history
  async getChildAttendance(childId: string): Promise<{
    summary: { totalSessions: number; present: number; late: number; absent: number; attendanceRate: number };
    records: AttendanceRecordItem[];
  }> {
    const key = `parent_att_${childId}`;
    const cached = getCached<{ summary: any; records: AttendanceRecordItem[] }>(key);
    if (cached) return cached;
    const res = await apiClient.get(`/parent/children/${childId}/attendance`);
    const data = res.data.data;
    setCached(key, data, 60000);
    return data;
  },

  // Fetch child assignments
  async getChildAssignments(childId: string): Promise<{
    summary: { total: number; submitted: number; graded: number; pending: number };
    assignments: ChildAssignmentItem[];
  }> {
    const key = `parent_assign_${childId}`;
    const cached = getCached<{ summary: any; assignments: ChildAssignmentItem[] }>(key);
    if (cached) return cached;
    const res = await apiClient.get(`/parent/children/${childId}/assignments`);
    const data = res.data.data;
    setCached(key, data, 60000);
    return data;
  },

  // Fetch payment records
  async getPayments(): Promise<ParentPaymentItem[]> {
    const key = 'parent_payments';
    const cached = getCached<ParentPaymentItem[]>(key);
    if (cached) return cached;
    const res = await apiClient.get('/parent/payments');
    const data = res.data.data || [];
    setCached(key, data, 60000);
    return data;
  },

  // Fetch printable/viewable invoice
  async getInvoice(invoiceId: string): Promise<ParentInvoiceData> {
    const res = await apiClient.get(`/parent/invoices/${invoiceId}`);
    return res.data.data;
  },

  // Fetch parent notifications
  async getNotifications(): Promise<{ unreadCount: number; notifications: ParentNotification[] }> {
    const res = await apiClient.get('/parent/notifications');
    return res.data.data || { unreadCount: 0, notifications: [] };
  },

  // Mark single notification read
  async markNotificationRead(id: string): Promise<void> {
    await apiClient.patch(`/parent/notifications/${id}/read`);
  },

  // Mark all notifications read
  async markAllNotificationsRead(): Promise<void> {
    await apiClient.patch('/parent/notifications/read-all');
  }
};
