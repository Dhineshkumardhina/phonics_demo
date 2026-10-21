import { apiClient } from '../api/client';
import type { LmsCourse, LmsModule, LmsLesson, LessonType, CourseStatus } from '../types/phonics.types';

export class CourseService {
  /**
   * Fetch all courses (filtered by user role & publish status)
   */
  static async getCourses(): Promise<LmsCourse[]> {
    const res = await apiClient.get<{ success: boolean; data: LmsCourse[] }>('/courses');
    return res.data?.data || [];
  }

  /**
   * Fetch full course details with modules, lessons, and completion status
   */
  static async getCourseById(id: string): Promise<LmsCourse> {
    const res = await apiClient.get<{ success: boolean; data: LmsCourse }>(`/courses/${id}`);
    return res.data.data;
  }

  /**
   * Create a new course (SuperAdmin only)
   */
  static async createCourse(data: {
    code: string;
    title: string;
    subtitle?: string;
    description?: string;
    thumbnail?: string;
    level?: string;
    status?: CourseStatus;
    fee: number;
    targetAge?: string;
    duration?: string;
    weeklySchedule?: string;
    classFormat?: string;
    topics?: string[];
    features?: string[];
    teacherId?: string;
  }): Promise<LmsCourse> {
    const res = await apiClient.post<{ success: boolean; data: LmsCourse }>('/courses', data);
    return res.data.data;
  }

  /**
   * Update an existing course (SuperAdmin or assigned Teacher)
   */
  static async updateCourse(id: string, data: Partial<LmsCourse>): Promise<LmsCourse> {
    const res = await apiClient.patch<{ success: boolean; data: LmsCourse }>(`/courses/${id}`, data);
    return res.data.data;
  }

  /**
   * Delete course (SuperAdmin only)
   */
  static async deleteCourse(id: string): Promise<void> {
    await apiClient.delete(`/courses/${id}`);
  }

  /**
   * Publish or unpublish a course
   */
  static async setCoursePublish(id: string, isPublished: boolean): Promise<LmsCourse> {
    const res = await apiClient.patch<{ success: boolean; data: LmsCourse }>(`/courses/${id}/publish`, { isPublished });
    return res.data.data;
  }

  /**
   * Archive a course (SuperAdmin only)
   */
  static async archiveCourse(id: string): Promise<LmsCourse> {
    const res = await apiClient.patch<{ success: boolean; data: LmsCourse }>(`/courses/${id}/archive`);
    return res.data.data;
  }

  // ==========================================
  // MODULE MANAGEMENT
  // ==========================================

  /**
   * Create a new module inside a course
   */
  static async createModule(courseId: string, data: {
    title: string;
    description?: string;
    orderIndex?: number;
    isPublished?: boolean;
  }): Promise<LmsModule> {
    const res = await apiClient.post<{ success: boolean; data: LmsModule }>(`/courses/${courseId}/modules`, data);
    return res.data.data;
  }

  /**
   * Update module
   */
  static async updateModule(id: string, data: Partial<LmsModule>): Promise<LmsModule> {
    const res = await apiClient.patch<{ success: boolean; data: LmsModule }>(`/modules/${id}`, data);
    return res.data.data;
  }

  /**
   * Delete module
   */
  static async deleteModule(id: string): Promise<void> {
    await apiClient.delete(`/modules/${id}`);
  }

  /**
   * Reorder modules within a course
   */
  static async reorderModules(courseId: string, orderedModuleIds: string[]): Promise<void> {
    await apiClient.put(`/courses/${courseId}/modules/reorder`, { orderedModuleIds });
  }

  // ==========================================
  // LESSON MANAGEMENT
  // ==========================================

  /**
   * Fetch single lesson with materials
   */
  static async getLessonById(id: string): Promise<LmsLesson> {
    const res = await apiClient.get<{ success: boolean; data: LmsLesson }>(`/lessons/${id}`);
    return res.data.data;
  }

  /**
   * Create lesson inside a module
   */
  static async createLesson(moduleId: string, data: {
    title: string;
    type?: LessonType;
    content?: string;
    videoUrl?: string;
    audioUrl?: string;
    documentUrl?: string;
    allowDownload?: boolean;
    quizData?: any;
    assignmentId?: string;
    durationMinutes?: number;
    orderIndex?: number;
    isFreePreview?: boolean;
    isPublished?: boolean;
  }): Promise<LmsLesson> {
    const res = await apiClient.post<{ success: boolean; data: LmsLesson }>(`/modules/${moduleId}/lessons`, data);
    return res.data.data;
  }

  /**
   * Update lesson
   */
  static async updateLesson(id: string, data: Partial<LmsLesson>): Promise<LmsLesson> {
    const res = await apiClient.patch<{ success: boolean; data: LmsLesson }>(`/lessons/${id}`, data);
    return res.data.data;
  }

  /**
   * Delete lesson
   */
  static async deleteLesson(id: string): Promise<void> {
    await apiClient.delete(`/lessons/${id}`);
  }

  /**
   * Publish or unpublish a lesson
   */
  static async setLessonPublish(id: string, isPublished: boolean): Promise<LmsLesson> {
    const res = await apiClient.patch<{ success: boolean; data: LmsLesson }>(`/lessons/${id}/publish`, { isPublished });
    return res.data.data;
  }

  /**
   * Reorder lessons within a module
   */
  static async reorderLessons(moduleId: string, orderedLessonIds: string[]): Promise<void> {
    await apiClient.put(`/modules/${moduleId}/lessons/reorder`, { orderedLessonIds });
  }

  // ==========================================
  // ENROLLMENT & PROGRESS
  // ==========================================

  /**
   * Enroll a student in a course
   */
  static async enroll(courseId: string, studentId?: string): Promise<any> {
    const res = await apiClient.post<{ success: boolean; data: any; message: string }>(`/courses/${courseId}/enroll`, { studentId });
    return res.data;
  }

  /**
   * Fetch enrolled students and their progress for a course
   */
  static async getEnrollments(courseId: string): Promise<any[]> {
    const res = await apiClient.get<{ success: boolean; data: any[] }>(`/courses/${courseId}/enrollments`);
    return res.data?.data || [];
  }

  /**
   * Record student progress for a lesson (mark completed)
   */
  static async recordProgress(lessonId: string, isCompleted: boolean = true): Promise<{
    progress: any;
    courseProgress: number;
    completedCount: number;
    totalLessons: number;
  }> {
    const res = await apiClient.post<{ success: boolean; data: any; message: string }>(`/lessons/${lessonId}/progress`, { isCompleted });
    return res.data.data;
  }

  /**
   * Get student's overall progress for a course
   */
  static async getMyProgress(courseId: string): Promise<{
    courseId: string;
    totalLessons: number;
    completedCount: number;
    percentage: number;
    completedLessons: any[];
  }> {
    const res = await apiClient.get<{ success: boolean; data: any }>(`/courses/${courseId}/my-progress`);
    return res.data.data;
  }
}
