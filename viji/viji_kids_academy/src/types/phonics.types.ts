export type PhonicsLevel = 'LEVEL_1' | 'LEVEL_2' | 'GRAMMAR' | 'ADULT_PHONICS' | 'ADULT_GRAMMAR' | 'TAMIL_PHONICS';

export type ApplicationStatus = 
  | 'NEW' 
  | 'CONTACTED' 
  | 'DEMO SCHEDULED' 
  | 'DEMO COMPLETED' 
  | 'ADMISSION PENDING' 
  | 'ADMITTED' 
  | 'CANCELLED';

export type MasterclassRegistrationStatus = 
  | 'NEW' 
  | 'CONTACTED' 
  | 'PAYMENT PENDING' 
  | 'REGISTERED' 
  | 'CONFIRMED' 
  | 'ATTENDED' 
  | 'CANCELLED';

export type ParticipantType = 'Parent' | 'Teacher' | 'Tutor' | 'Other';

export type MaterialCategory = 'CERTIFICATE' | 'BOOK' | 'WORKBOOK' | 'ACTIVITY' | 'PDF' | 'FLASHCARD' | 'GAME' | 'RECORDING' | 'OTHER';

export interface PhonicsCourse {
  code?: string;
  id: string;
  level: PhonicsLevel | string;
  title: string;
  subtitle: string;
  description?: string;
  targetAge: string;
  whoCanLearn: string[];
  duration: string;
  weeklySchedule: string;
  sessionDuration: string;
  fee: string;
  feeAmount: number;
  platform: string;
  classFormat: string;
  topics: string[];
  features: string[];
  audience?: 'KIDS' | 'ADULTS';
  badge?: string;
}

export interface ClassTimingSlot {
  id: string;
  dayGroup: 'MONDAY - TUESDAY' | 'WEDNESDAY - THURSDAY' | 'FRIDAY' | 'CUSTOM';
  slotTime: string;
  isAvailable: boolean;
}

export interface DemoRequest {
  id: string;
  parentName: string;
  childName: string;
  childAge: string;
  phone: string;
  email?: string;
  courseLevel: PhonicsLevel;
  preferredDay: string;
  preferredTime: string;
  message?: string;
  status: ApplicationStatus;
  notes?: string;
  createdAt: string;
}

export interface AdmissionRequest {
  id: string;
  parentName: string;
  childName: string;
  childAge: string;
  phone: string;
  email?: string;
  courseLevel: PhonicsLevel;
  preferredDay: string;
  preferredTime: string;
  message?: string;
  status: ApplicationStatus;
  notes?: string;
  createdAt: string;
}

export interface MasterclassModule {
  id: string;
  moduleNumber: number;
  title: string;
  description: string;
  isActive: boolean;
}

export interface AdvancedTopic {
  id: string;
  topicNumber: number;
  title: string;
  description?: string;
  isActive: boolean;
}

export interface TeachingMethodItem {
  id: string;
  methodNumber: number;
  title: string;
  subtitle: string;
  description: string;
  isActive: boolean;
}

export interface TakeAwayMaterial {
  id: string;
  title: string;
  category: MaterialCategory;
  quantityHighlight?: string;
  description?: string;
  fileUrl?: string;
  isPublicPreview: boolean;
  isActive: boolean;
}

export interface MasterclassInfo {
  title: string;
  subtitle: string;
  duration: string;
  sessionDuration: string;
  timing: string;
  format: string;
  materials: string;
  baseFee: number;
  gstPercentage: number;
  totalFee: number;
}

export interface MasterclassRegistration {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  participantType: ParticipantType;
  courseTitle: string;
  totalFee: number;
  status: MasterclassRegistrationStatus;
  notes?: string;
  createdAt: string;
}

// ==========================================
// REAL LMS TYPES (PostgreSQL-backed)
// ==========================================

export type LessonType = 'VIDEO' | 'PDF' | 'DOCUMENT' | 'TEXT' | 'QUIZ' | 'ASSIGNMENT';
export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface LmsLesson {
  id: string;
  moduleId: string;
  title: string;
  type: LessonType;
  content?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  documentUrl?: string | null;
  allowDownload: boolean;
  quizData?: any;
  assignmentId?: string | null;
  durationMinutes?: number | null;
  orderIndex: number;
  isFreePreview: boolean;
  isPublished: boolean;
  isLocked?: boolean;
  isCompleted?: boolean;
}

export interface LmsModule {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  orderIndex: number;
  isPublished: boolean;
  lessons: LmsLesson[];
}

export interface LmsCourse {
  id: string;
  code: string;
  title: string;
  slug: string;
  subtitle?: string | null;
  description?: string | null;
  thumbnail?: string | null;
  level: string;
  status: CourseStatus;
  fee: number;
  currency: string;
  isPublished: boolean;
  targetAge?: string | null;
  duration?: string | null;
  weeklySchedule?: string | null;
  classFormat?: string | null;
  topics: string[];
  features: string[];
  teacher?: { id: string; name: string } | null;
  modules?: LmsModule[];
  moduleCount?: number;
  enrolledCount?: number;
  isEnrolled?: boolean;
  progressPercentage?: number;
  createdAt?: string;
}

