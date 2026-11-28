/**
 * Local Development & Offline Fallback Store
 *
 * Ensures all Admin Portal functionalities (Dashboard Analytics, Students,
 * Teachers, Classes, Fees, Notices, Settings, Audit Logs, Phonics Leads)
 * operate seamlessly without crashing or throwing 500 errors when a local
 * or external cloud database (such as Neon PostgreSQL) is not connected.
 */

export interface FallbackStudent {
  id: string;
  studentId: string;
  userId: string;
  name: string;
  email: string;
  password?: string;
  passwordHash?: string;
  parentName: string;
  parentId?: string | null;
  parentEmail?: string | null;
  parentPhone?: string | null;
  parentUserId?: string | null;
  age: string;
  phone: string;
  level: string;
  teacherAssigned: string;
  feeStatus: string;
  joinedDate: string;
  createdAt: string;
}

export interface FallbackSessionAttendance {
  sessionNumber: number; // 1 to 8
  week: number; // 1 to 4
  classInWeek: number; // 1 or 2
  title: string; // e.g. "Week 1 • Class 1"
  dayName: string; // "Tuesday", "Thursday", etc.
  scheduledTime: string; // "04:00 PM - 05:00 PM"
  timings?: string; // alias for scheduledTime
  date: string; // "2026-10-06"
  topic: string; // e.g. "Short Vowels: /a/ and /e/ Sound Exploration"
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'UPCOMING';
  notes?: string;
}

export interface FallbackMonthlyAttendance {
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  month: string; // "YYYY-MM"
  level: string;
  teacherAssigned: string;
  parentName?: string;
  parentPhone?: string;
  sessions: FallbackSessionAttendance[];
  attendedCount: number;
  totalHeld: number;
  attendancePercentage: number;
  status: 'EXCELLENT' | 'GOOD' | 'ATTENTION_NEEDED';
}

export interface FallbackTeacher {
  id: string;
  userId?: string;
  name: string;
  email: string;
  password?: string;
  passwordHash?: string;
  phone: string;
  specialization: string;
  activeStudents: number;
  status: 'ACTIVE' | 'ON LEAVE';
  createdAt: string;
}

export interface FallbackLiveClass {
  id: string;
  courseId: string;
  title: string;
  description: string;
  platform: 'ZOOM' | 'GOOGLE_MEET';
  meetingUrl: string;
  meetingId?: string;
  scheduledStart: string;
  scheduledEnd: string;
  durationMinutes: number;
  status: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
  maxParticipants: number;
  course?: { id: string; title: string; code: string };
  teacher?: { id: string; name: string };
  attendances?: any[];
  enrolledChildNames?: string[];
  createdAt: string;
}

export interface FallbackFee {
  id: string;
  studentId: string;
  studentName: string;
  parentName: string;
  phone: string;
  courseName: string;
  amount: number;
  dueDate: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  createdAt: string;
}

export interface FallbackNotice {
  id: string;
  title: string;
  targetAudience: 'ALL' | 'STUDENTS' | 'PARENTS' | 'TEACHERS';
  content: string;
  date: string;
  createdAt: string;
}

export interface FallbackSettings {
  academyName: string;
  whatsappNumber: string;
  level1Fee: number;
  level2Fee: number;
  masterclassFee: number;
}

export interface FallbackAuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: any;
  details: any;
  timestamp: string;
  createdAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  actor: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

export interface FallbackDemoRequest {
  id: string;
  parentName: string;
  childName: string;
  childAge: string;
  phone: string;
  email: string | null;
  courseLevel: string;
  preferredDay: string;
  preferredTime: string;
  message: string | null;
  status: string;
  notes?: string | null;
  createdAt: string;
}

export interface FallbackAdmissionRequest {
  id: string;
  parentName: string;
  childName: string;
  childAge: string;
  phone: string;
  email: string | null;
  courseLevel: string;
  preferredDay: string;
  preferredTime: string;
  message: string | null;
  status: string;
  notes?: string | null;
  createdAt: string;
}

export interface FallbackMasterclassReg {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  participantType: string;
  courseTitle: string;
  totalFee: number;
  status: string;
  notes?: string | null;
  createdAt: string;
}

export interface FallbackParent {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  occupation: string;
  status: string;
  isActive: boolean;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  createdAt: string;
  linkedStudents?: any[];
}

export interface FallbackPaymentSubmission {
  id: string;
  referenceNumber: string;
  participantName: string;
  email?: string | null;
  phone: string;
  address?: string | null;
  addressNumber?: string | null;
  city?: string | null;
  pincode?: string | null;
  itemType: 'COURSE' | 'WORKSHOP' | 'NOTE' | 'PRODUCT' | 'DOCUMENT';
  itemId: string;
  itemTitle: string;
  amount: number;
  paymentMethod: 'ONLINE_GATEWAY' | 'MANUAL_UPI' | 'MANUAL_BANK';
  utrNumber?: string | null;
  screenshotUrl?: string | null;
  status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  rejectionReason?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  downloadToken?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FallbackUploadedFile {
  id: string;
  storageKey: string;
  originalName: string;
  sanitizedName: string;
  mimeType: string;
  sizeBytes: number;
  fileCategory: string;
  storagePath: string;
  uploaderId?: string | null;
  courseId?: string | null;
  isPrivate: boolean;
  allowDownload: boolean;
  downloadCount: number;
  price: number;
  description?: string;
  imageUrl?: string;
  itemType?: 'DOCUMENT' | 'PRODUCT';
  badge?: string;
  isPosted?: boolean;
  createdAt: string;
}

export interface FallbackDocumentDistribution {
  id: string;
  documentId: string;
  documentTitle: string;
  documentCategory: string;
  teacherId: string;
  teacherName: string;
  targetType: 'ALL' | 'COURSE_GROUP' | 'INDIVIDUAL_STUDENTS';
  courseId?: string | null;
  courseTitle?: string | null;
  studentIds: string[];
  notes?: string | null;
  allowDownload: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FallbackCourse {
  id: string;
  code: string;
  title: string;
  slug: string;
  subtitle?: string | null;
  description?: string | null;
  thumbnail?: string | null;
  level: string;
  status: string;
  fee: number;
  currency: string;
  isPublished: boolean;
  targetAge?: string | null;
  duration?: string | null;
  weeklySchedule?: string | null;
  sessionDuration?: string | null;
  classFormat?: string | null;
  topics: string[];
  features?: string[];
  teacher?: { id: string; name: string } | null;
  moduleCount?: number;
  enrolledCount?: number;
  isEnrolled?: boolean;
  progressPercentage?: number;
  createdAt: string;
  audience?: 'KIDS' | 'ADULTS';
}

class DevFallbackStore {
  private courses: FallbackCourse[] = [];
  private students: FallbackStudent[] = [];
  private teachers: FallbackTeacher[] = [];
  private deletedTeacherIds: Set<string> = new Set();
  private classes: FallbackLiveClass[] = [];
  private fees: FallbackFee[] = [];
  private notices: FallbackNotice[] = [];
  private uploadedFiles: FallbackUploadedFile[] = [];
  private documentDistributions: FallbackDocumentDistribution[] = [];
  private settings: FallbackSettings = {
    academyName: process.env.DEMO_MODE === 'true' ? 'Demo Organization' : 'Vijis Kids Academy',
    whatsappNumber: process.env.DEMO_MODE === 'true' ? '' : '8220853392',
    level1Fee: 4000,
    level2Fee: 4000,
    masterclassFee: 5500,
  };
  private auditLogs: FallbackAuditLog[] = [];
  private demoRequests: FallbackDemoRequest[] = [];
  private admissionRequests: FallbackAdmissionRequest[] = [];
  private masterclassRegistrations: FallbackMasterclassReg[] = [];
  private parents: FallbackParent[] = [];
  private paymentSubmissions: FallbackPaymentSubmission[] = [];
  private monthlyAttendanceMap: Map<string, FallbackMonthlyAttendance> = new Map();
  private monthSessionMetaMap: Map<string, Map<number, { topic?: string; scheduledTime?: string; timings?: string; date?: string; dayName?: string }>> = new Map();

  constructor() {
    this.seedInitialData();
  }

  private seedInitialData() {
    this.teachers = process.env.DEMO_MODE === 'true' ? [] : [
      {
        id: 'teacher-viji-01',
        userId: 'user-teacher-001',
        name: 'Viji',
        email: 'viji@vijikidsacademy.com',
        password: 'Teacher@2026',
        phone: '8220853392',
        specialization: 'Level 1 & 2 Phonics Specialist',
        activeStudents: 0,
        status: 'ACTIVE',
        createdAt: new Date().toISOString()
      }
    ];
    this.students = [];
    this.classes = [];
    this.fees = [];
    this.notices = [];
    this.demoRequests = [];
    this.admissionRequests = [];
    this.masterclassRegistrations = [];
    this.paymentSubmissions = [];
    this.courses = [
      {
        id: 'phonics-level-1',
        title: 'Basic Phonics',
        code: 'PHON-L1',
        slug: 'phonics-level-1',
        subtitle: '42 Letter Sounds & Foundation Reading',
        description: 'Comprehensive phonics foundation course designed for young learners aged 4.5 to 6 years.',
        thumbnail: '/images/phonics-kids-bg.webp',
        level: 'LEVEL_1',
        status: 'PUBLISHED',
        fee: 1000,
        currency: 'INR',
        isPublished: true,
        targetAge: '4.5 – 6 years',
        duration: '6 to 7 months',
        weeklySchedule: '2 days a week',
        sessionDuration: '1 hour session',
        classFormat: '1-on-1 (₹4,500/mo) & Small Group 1:3 (₹1,500/mo) / 1:5 (₹1,000/mo)',
        topics: [
          'Learning 42 letter sounds',
          'Blending (Reading)',
          'Identifying the sounds in words (Segmenting)',
          'Tricky Words',
          'Long Vowels & Short Vowels Sounds',
          'Story book reading practice'
        ],
        features: ['One-to-One Classes', 'Online Learning', 'Zoom Sessions', 'Phonics-Based Learning'],
        teacher: null,
        moduleCount: 6,
        enrolledCount: 0,
        isEnrolled: false,
        progressPercentage: 0,
        createdAt: new Date().toISOString(),
        audience: 'KIDS'
      },
      {
        id: 'phonics-level-2',
        title: 'Advanced Phonics',
        code: 'PHONICS-L2',
        slug: 'phonics-level-2',
        subtitle: 'Alternative Sounds & Spelling Rules',
        description: 'Advanced phonics master course focusing on spelling rules, alternative vowel sounds, and independent reading.',
        thumbnail: '/images/phonics-kids-bg.webp',
        level: 'LEVEL_2',
        status: 'PUBLISHED',
        fee: 1000,
        currency: 'INR',
        isPublished: true,
        targetAge: 'Above 6 years',
        duration: '5 to 6 months',
        weeklySchedule: '2 days a week',
        sessionDuration: '1 hour session',
        classFormat: '1-on-1 (₹4,500/mo) & Small Group 1:3 (₹1,500/mo) / 1:5 (₹1,000/mo)',
        topics: [
          'Level 1 – 42 sounds revision only',
          'Spelling rules for reading & writing +15 rules',
          'Alternative sounds and rules',
          'Story book reading practice'
        ],
        features: ['One-to-One Classes', 'Online Learning', 'Zoom Sessions', 'Phonics-Based Learning'],
        teacher: null,
        moduleCount: 5,
        enrolledCount: 0,
        isEnrolled: false,
        progressPercentage: 0,
        createdAt: new Date().toISOString(),
        audience: 'KIDS'
      },
      {
        id: 'course-grammar-kids',
        title: 'Advanced Grammar',
        code: 'GRAMMAR-KIDS',
        slug: 'grammar-kids',
        subtitle: 'English Grammar, Vocabulary & Writing Mastery',
        description: 'Comprehensive English grammar, writing, and vocabulary course tailored for kids and young learners.',
        thumbnail: '/images/phonics-kids-bg.webp',
        level: 'GRAMMAR',
        status: 'PUBLISHED',
        fee: 1000,
        currency: 'INR',
        isPublished: true,
        targetAge: '6 to 17 years',
        duration: '8 to 10 months',
        weeklySchedule: '2 days a week',
        sessionDuration: '1 hour session',
        classFormat: '1-on-1 (₹4,500/mo) & Small Group 1:3 (₹1,500/mo) / 1:5 (₹1,000/mo)',
        topics: [
          'Noun',
          'Pronoun',
          'Adjective',
          'Verbs',
          'Prepositions',
          'Articles',
          'Adverbs',
          'Punctuations',
          'Basic Sentence Structure',
          'Tenses',
          'Vocabulary Expansion',
          'Writing Skills and much more'
        ],
        features: ['Improved Writing Skills', 'Enhanced Speaking Ability', 'One-to-one & Group'],
        teacher: null,
        moduleCount: 6,
        enrolledCount: 0,
        isEnrolled: false,
        progressPercentage: 0,
        createdAt: new Date().toISOString(),
        audience: 'KIDS'
      },
      {
        id: 'course-tamil-phonics-kids',
        title: 'Tamil Phonics for Kids',
        code: 'TAMIL-PHON',
        slug: 'tamil-phonics-kids',
        subtitle: 'Tamil Phonics Online Class for Kids (உயிர், மெய், உயிர்மெய் எழுத்துகள்)',
        description: 'Online 1-on-1 class covering உயிர், மெய் & உயிர்மெய் எழுத்துகள், sound recognition, and independent word reading & writing.',
        thumbnail: '/images/phonics-kids-bg.webp',
        level: 'TAMIL_PHONICS',
        status: 'PUBLISHED',
        fee: 4000,
        currency: 'INR',
        isPublished: true,
        targetAge: 'Kids (Ages 2 to 6+ yrs)',
        duration: '6 to 8 months',
        weeklySchedule: 'Weekly 2 classes',
        sessionDuration: '1 hour session',
        classFormat: 'One to one session',
        topics: [
          '1. உயிர்எழுத்துகள்',
          '2. மெய்எழுத்துகள்',
          '3. உயிர்மெய் எழுத்துகள்',
          '4. Letter and sound recognition',
          '5. Word reading and writing',
          '6. Revision and assessment'
        ],
        features: ['One to One Session', 'Free Demo Available', '8 Sessions Per Month'],
        teacher: null,
        moduleCount: 6,
        enrolledCount: 0,
        isEnrolled: false,
        progressPercentage: 0,
        createdAt: new Date().toISOString(),
        audience: 'KIDS'
      },
      {
        id: 'course-adult-phonics',
        title: 'Phonics Teacher Training (Adults)',
        code: 'PHON-MC',
        slug: 'phonics-masterclass',
        subtitle: 'Phonics Masterclass for Parents & Tutors',
        description: 'Specialized 10-day certification workshop for parents and tutors to master phonics teaching methodologies and 19 spelling rules.',
        thumbnail: '/images/phonics-masterclass-bg.webp',
        level: 'ADULT_PHONICS',
        status: 'PUBLISHED',
        fee: 5500,
        currency: 'INR',
        isPublished: true,
        targetAge: 'Adults (Parents, Teachers & Tutors)',
        duration: '10 Days',
        weeklySchedule: 'Daily (7:00 PM – 8:00 PM IST)',
        sessionDuration: '1 hour session',
        classFormat: 'Group session',
        topics: [
          'Complete 42 Jolly Phonics letter sounds & actions',
          'Multi-sensory blending & segmenting techniques',
          'Alternative vowel spellings (digraphs & diphthongs)',
          '19+ Advanced spelling rules with reference charts',
          'Classroom lesson plans & takeaway materials',
          'Official Certificate of Completion & Soft Copies'
        ],
        features: ['Live Certified Training', 'All Materials Included', '10 Days Interactive Workshop'],
        teacher: null,
        moduleCount: 8,
        enrolledCount: 0,
        isEnrolled: false,
        progressPercentage: 0,
        createdAt: new Date().toISOString(),
        audience: 'ADULTS'
      },
      {
        id: 'course-adult-grammar',
        title: 'Grammar for Adults (Tutors & Parents)',
        code: 'GRAM-ADULT',
        slug: 'grammar-adults',
        subtitle: 'English Grammar, Syntax & Teaching Methodology for Adults',
        description: '8-day intensive grammar and syntax pedagogy masterclass for parents, educators, and tutors.',
        thumbnail: '/images/phonics-masterclass-bg.webp',
        level: 'ADULT_GRAMMAR',
        status: 'PUBLISHED',
        fee: 5500,
        currency: 'INR',
        isPublished: true,
        targetAge: 'Adults (Parents, Teachers & Tutors)',
        duration: '8 Days',
        weeklySchedule: 'Daily (7:00 PM – 8:30 PM IST)',
        sessionDuration: '1 hour 30 mins session',
        classFormat: 'Group session only',
        topics: [
          'Comprehensive Parts of Speech & syntax',
          'Tenses, Verb Conjugations & Sentence Structures',
          'Active & passive voice, clauses, and punctuation',
          'Structured adult grammar teaching methodology',
          'Writing skills, vocabulary & pedagogy techniques',
          'Digital study materials, worksheets & certificate'
        ],
        features: ['8 Days Live Sessions', 'All Digital Worksheets Included', 'Verified Certificate'],
        teacher: null,
        moduleCount: 6,
        enrolledCount: 0,
        isEnrolled: false,
        progressPercentage: 0,
        createdAt: new Date().toISOString(),
        audience: 'ADULTS'
      }
    ];
    this.uploadedFiles = [
      {
        id: 'res-jolly-phonics-decodable-stories-99',
        storageKey: 'jolly_phonics_decodable_stories_groups_1_to_7.pdf',
        originalName: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
        sanitizedName: 'jolly_phonics_decodable_stories_groups_1_to_7.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 31481,
        fileCategory: 'WORKSHEET',
        storagePath: 'uploads/jolly_phonics_decodable_stories_groups_1_to_7.pdf',
        isPrivate: false,
        allowDownload: true,
        downloadCount: 86,
        price: 99,
        itemType: 'DOCUMENT',
        imageUrl: '/images/phonics-kids-bg.jpg',
        badge: 'BESTSELLER PDF',
        description: 'Complete 19-page reading booklet of progressive decodable stories for kids (ages 2 to 5+ yrs) covering all Jolly Phonics sound groups: Group 1 through Group 7.',
        createdAt: new Date('2026-03-02T11:00:00Z').toISOString(),
      },

      {
        id: 'res-jolly-phonics-long-vowel-sounds',
        storageKey: 'jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf',
        originalName: 'Jolly Phonics: Different Spellings for Long Vowel Sounds & Diphthongs',
        sanitizedName: 'jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 9777,
        fileCategory: 'STUDY_NOTE',
        storagePath: 'uploads/jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf',
        isPrivate: false,
        allowDownload: true,
        downloadCount: 48,
        price: 0,
        itemType: 'DOCUMENT',
        imageUrl: '/images/grammar-kids-bg.jpg',
        badge: 'FREE GUIDE',
        description: 'Comprehensive 5-page reference chart & study guide covering all different spelling variations with word lists for long vowel sounds: a, i, o, e, and u with diphthongs.',
        createdAt: new Date('2026-03-01T10:00:00Z').toISOString(),
      },
      {
        id: 'res-uploaded-study-note-doc',
        storageKey: 'coursesNONE/c6a810ca-97af-4472-ad27-f714b1d13e79-1791297884886.docx',
        originalName: 'Phonics Study Notes & Learning Exercises',
        sanitizedName: 'phonics_study_notes_and_learning_exercises.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        sizeBytes: 1357486,
        fileCategory: 'STUDY_NOTE',
        storagePath: 'coursesNONE/c6a810ca-97af-4472-ad27-f714b1d13e79-1791297884886.docx',
        isPrivate: false,
        allowDownload: true,
        downloadCount: 14,
        price: 0,
        itemType: 'DOCUMENT',
        imageUrl: '/images/about.jpg',
        badge: 'FREE DOWNLOAD',
        description: 'Comprehensive phonics lesson exercises, worksheets, and study notes for students and parents.',
        createdAt: new Date().toISOString(),
      }
    ];
  }

  // Default 8-Class progressive curriculum syllabus topics
  private static readonly DEFAULT_PHONICS_TOPICS = [
    'Letter Sounds & Short Vowels (/a/, /i/, /u/)',
    'Short Vowels (/o/, /e/) & 2-Letter Sound Blending',
    'Consonant Digraphs (/sh/, /ch/, /th/) Differentiation',
    'Blending CVC Words & Word Family Rhyming',
    'Long Vowels & Magic "e" Rule (Silent E)',
    'Consonant Blends (/bl/, /cl/, /st/, /tr/) Mastery',
    'Diphthongs (/oi/, /ou/, /ai/) & Sight Word Fluency',
    'Decodable Story Reading & Monthly Phonics Fluency Assessment',
  ];

  // Generate 8 classes (2 classes per week: Tue & Thu across 4 weeks) with Topic, Timings, Date
  private createDefault8Sessions(month: string): FallbackSessionAttendance[] {
    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10) || 2026;
    const monthIndex = (parseInt(monthStr, 10) || 10) - 1;

    // Find Tuesdays and Thursdays in that month
    const tuesThurs: Date[] = [];
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, monthIndex, day);
      const dayOfWeek = d.getDay(); // 2 = Tuesday, 4 = Thursday
      if (dayOfWeek === 2 || dayOfWeek === 4) {
        tuesThurs.push(d);
      }
    }

    const monthMeta = this.monthSessionMetaMap.get(month);
    const sessions: FallbackSessionAttendance[] = [];
    for (let i = 0; i < 8; i++) {
      const sessionNumber = i + 1;
      const week = Math.floor(i / 2) + 1;
      const classInWeek = (i % 2) + 1;
      const sessionDate = tuesThurs[i] || new Date(year, monthIndex, 1 + i * 3);
      const dayName = sessionDate.getDay() === 2 ? 'Tuesday' : 'Thursday';
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateStr = `${sessionDate.getFullYear()}-${pad(sessionDate.getMonth() + 1)}-${pad(sessionDate.getDate())}`;

      const customMeta = monthMeta?.get(sessionNumber);

      // Default: earlier sessions marked PRESENT, later ones UPCOMING
      let defaultStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'UPCOMING' = 'UPCOMING';
      if (sessionDate.getTime() <= Date.now()) {
        defaultStatus = i % 4 === 3 ? 'LATE' : 'PRESENT';
      }

      const scheduledTime = customMeta?.scheduledTime || customMeta?.timings || '04:00 PM - 05:00 PM';
      const topic = customMeta?.topic || DevFallbackStore.DEFAULT_PHONICS_TOPICS[i] || `Phonics Unit ${sessionNumber} Interactive Practice`;

      sessions.push({
        sessionNumber,
        week,
        classInWeek,
        title: `Week ${week} • Class ${classInWeek}`,
        dayName: customMeta?.dayName || dayName,
        scheduledTime,
        timings: scheduledTime,
        date: customMeta?.date || dateStr,
        topic,
        status: defaultStatus,
        notes: defaultStatus === 'PRESENT' ? 'Active participation in sound blending' : undefined,
      });
    }

    return sessions;
  }

  private initMonthlyAttendanceForStudent(studentId: string, month: string): FallbackMonthlyAttendance {
    const student = this.students.find((s) => s.id === studentId);
    const sessions = this.createDefault8Sessions(month);
    const attendedCount = sessions.filter((s) => s.status === 'PRESENT' || s.status === 'LATE').length;
    const totalHeld = sessions.filter((s) => s.status !== 'UPCOMING').length;
    const attendancePercentage = totalHeld > 0 ? Math.round((attendedCount / totalHeld) * 100) : 100;

    const record: FallbackMonthlyAttendance = {
      studentId,
      studentName: student?.name || 'Phonics Student',
      studentIdNumber: student?.studentId || 'VKA-2026-001',
      month,
      level: student?.level || 'LEVEL_1',
      teacherAssigned: student?.teacherAssigned || 'Tutor',
      parentName: student?.parentName,
      parentPhone: student?.parentPhone || student?.phone,
      sessions,
      attendedCount,
      totalHeld,
      attendancePercentage,
      status: attendancePercentage >= 85 ? 'EXCELLENT' : attendancePercentage >= 70 ? 'GOOD' : 'ATTENTION_NEEDED',
    };

    this.monthlyAttendanceMap.set(`${studentId}_${month}`, record);
    return record;
  }

  // Students
  getStudents() {
    return [...this.students];
  }
  addStudent(student: Omit<FallbackStudent, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) {
    const item: FallbackStudent = {
      ...student,
      id: student.id || `student-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: student.createdAt || new Date().toISOString(),
    };
    this.students.unshift(item);

    // Initialize 8-class attendance for current month
    const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    this.initMonthlyAttendanceForStudent(item.id, currentMonth);

    return item;
  }
  updateStudent(id: string, partial: Partial<FallbackStudent>) {
    const idx = this.students.findIndex((s) => s.id === id || s.studentId === id || s.userId === id);
    if (idx !== -1) {
      this.students[idx] = { ...this.students[idx], ...partial };
      if (partial.teacherAssigned) {
        for (const record of this.monthlyAttendanceMap.values()) {
          if (record.studentId === this.students[idx].id || record.studentId === this.students[idx].studentId) {
            record.teacherAssigned = partial.teacherAssigned;
          }
        }
      }
      return this.students[idx];
    }
    return null;
  }
  deleteStudent(id: string) {
    const idx = this.students.findIndex((s) => s.id === id || s.studentId === id);
    if (idx !== -1) {
      const removed = this.students.splice(idx, 1)[0];
      this.parents.forEach((p) => {
        if (p.linkedStudents) {
          p.linkedStudents = p.linkedStudents.filter((ls) => ls.id !== removed.id && ls.studentId !== removed.studentId);
        }
      });
      for (const key of Array.from(this.monthlyAttendanceMap.keys())) {
        if (key.startsWith(`${id}_`) || key.startsWith(`${removed.id}_`) || key.startsWith(`${removed.studentId}_`)) {
          this.monthlyAttendanceMap.delete(key);
        }
      }
      return true;
    }
    return false;
  }
  deleteParent(id: string) {
    const idx = this.parents.findIndex((p) => p.id === id || p.userId === id);
    if (idx !== -1) {
      const removed = this.parents.splice(idx, 1)[0];
      this.students.forEach((s) => {
        if (s.parentId === removed.id || s.parentUserId === removed.userId) {
          s.parentId = null;
          s.parentUserId = null;
          s.parentEmail = null;
          s.parentPhone = null;
        }
      });
      return true;
    }
    return false;
  }

  // 1-to-1 Parent Link Enforcement: Once student profile created, create parent account
  createParentForStudent(studentId: string, parentData: {
    name: string;
    email: string;
    password?: string;
    phone?: string;
    occupation?: string;
    address?: string;
    city?: string;
    state?: string;
  }) {
    const student = this.students.find((s) => s.id === studentId || s.studentId === studentId);
    if (!student) {
      throw new Error('Student profile not found. Please create the student profile first.');
    }

    if (student.parentId) {
      throw new Error(`This student (${student.name}) already has a linked parent login account (${student.parentEmail || student.parentName}). Each student can have only one parent login account.`);
    }

    const normalizedEmail = parentData.email.trim().toLowerCase();
    const existingParent = this.parents.find((p) => p.email.toLowerCase() === normalizedEmail);
    if (existingParent) {
      throw new Error('A parent user with this email already exists.');
    }

    const newParentId = `parent-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newParentUserId = `user-parent-${Date.now()}`;

    const newParent: FallbackParent = {
      id: newParentId,
      userId: newParentUserId,
      name: parentData.name.trim(),
      email: normalizedEmail,
      phone: parentData.phone || student.phone,
      occupation: parentData.occupation || 'Parent/Guardian',
      status: 'ACTIVE',
      isActive: true,
      address: parentData.address || null,
      city: parentData.city || 'Chennai',
      state: parentData.state || 'Tamil Nadu',
      createdAt: new Date().toISOString(),
      linkedStudents: [student],
    };

    this.parents.unshift(newParent);

    // Link exclusively to this student
    student.parentId = newParent.id;
    student.parentUserId = newParent.userId;
    student.parentName = newParent.name;
    student.parentEmail = newParent.email;
    student.parentPhone = newParent.phone;

    return { parent: newParent, student };
  }

  // 8 Classes Per Month Attendance Management
  getMonthlyAttendance(month: string, studentId?: string): FallbackMonthlyAttendance[] {
    const targetMonth = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    let studentsToQuery = this.students;
    if (studentId) {
      studentsToQuery = this.students.filter((s) => s.id === studentId || s.studentId === studentId);
    }

    return studentsToQuery.map((s) => {
      const key = `${s.id}_${targetMonth}`;
      let record = this.monthlyAttendanceMap.get(key);
      if (!record) {
        record = this.initMonthlyAttendanceForStudent(s.id, targetMonth);
      }
      if (s.teacherAssigned) record.teacherAssigned = s.teacherAssigned;
      if (s.name) record.studentName = s.name;
      if (s.studentId) record.studentIdNumber = s.studentId;
      return record;
    });
  }

  saveMonthlyAttendance(month: string, studentId: string, updatedSessions: Partial<FallbackSessionAttendance>[]) {
    const key = `${studentId}_${month}`;
    let record = this.monthlyAttendanceMap.get(key);
    if (!record) {
      record = this.initMonthlyAttendanceForStudent(studentId, month);
    }

    updatedSessions.forEach((upd) => {
      const session = record!.sessions.find((s) => s.sessionNumber === upd.sessionNumber);
      if (session) {
        if (upd.status) session.status = upd.status;
        if (upd.notes !== undefined) session.notes = upd.notes;
        if (upd.date) session.date = upd.date;
        if (upd.topic !== undefined) session.topic = upd.topic;
        if (upd.scheduledTime !== undefined) {
          session.scheduledTime = upd.scheduledTime;
          session.timings = upd.scheduledTime;
        }
        if (upd.timings !== undefined) {
          session.timings = upd.timings;
          session.scheduledTime = upd.timings;
        }
        if (upd.dayName !== undefined) session.dayName = upd.dayName;
      }
    });

    const attendedCount = record.sessions.filter((s) => s.status === 'PRESENT' || s.status === 'LATE').length;
    const totalHeld = record.sessions.filter((s) => s.status !== 'UPCOMING').length;
    const attendancePercentage = totalHeld > 0 ? Math.round((attendedCount / totalHeld) * 100) : 100;

    record.attendedCount = attendedCount;
    record.totalHeld = totalHeld;
    record.attendancePercentage = attendancePercentage;
    record.status = attendancePercentage >= 85 ? 'EXCELLENT' : attendancePercentage >= 70 ? 'GOOD' : 'ATTENTION_NEEDED';

    this.monthlyAttendanceMap.set(key, record);
    return record;
  }

  updateMonthSessionMeta(
    month: string,
    sessionNumber: number,
    meta: { topic?: string; scheduledTime?: string; timings?: string; date?: string; dayName?: string }
  ) {
    if (!this.monthSessionMetaMap.has(month)) {
      this.monthSessionMetaMap.set(month, new Map());
    }
    const monthMeta = this.monthSessionMetaMap.get(month)!;
    const existing = monthMeta.get(sessionNumber) || {};
    const updatedMeta = {
      ...existing,
      ...meta,
      scheduledTime: meta.scheduledTime || meta.timings || existing.scheduledTime || '04:00 PM - 05:00 PM',
      timings: meta.timings || meta.scheduledTime || existing.timings || '04:00 PM - 05:00 PM',
    };
    monthMeta.set(sessionNumber, updatedMeta);

    // Apply updates across all student records for this month
    for (const [key, record] of this.monthlyAttendanceMap.entries()) {
      if (key.endsWith(`_${month}`)) {
        const session = record.sessions.find((s) => s.sessionNumber === sessionNumber);
        if (session) {
          if (updatedMeta.topic) session.topic = updatedMeta.topic;
          if (updatedMeta.date) session.date = updatedMeta.date;
          if (updatedMeta.scheduledTime) {
            session.scheduledTime = updatedMeta.scheduledTime;
            session.timings = updatedMeta.scheduledTime;
          }
          if (updatedMeta.dayName) session.dayName = updatedMeta.dayName;
        }
      }
    }

    return updatedMeta;
  }

  getMonthSessionMeta(month: string) {
    const targetMonth = month || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const defaultSessions = this.createDefault8Sessions(targetMonth);
    return defaultSessions.map((s) => ({
      sessionNumber: s.sessionNumber,
      week: s.week,
      classInWeek: s.classInWeek,
      title: s.title,
      dayName: s.dayName,
      date: s.date,
      scheduledTime: s.scheduledTime,
      timings: s.timings,
      topic: s.topic,
    }));
  }

  // Auth credential lookup for student & parent logins
  findUserByIdentifier(identifier: string) {
    const raw = identifier.trim();
    const normalized = raw.toLowerCase();

    // Check students
    const student = this.students.find(
      (s) => s.email.toLowerCase() === normalized || s.studentId.toUpperCase() === raw.toUpperCase()
    );
    if (student) {
      return {
        id: student.userId,
        email: student.email,
        password: student.password,
        name: student.name,
        role: 'STUDENT',
        isActive: true,
        avatar: null,
        student: { studentIdNumber: student.studentId, id: student.id }
      };
    }

    // Check parents
    const parent = this.parents.find(
      (p) => p.email.toLowerCase() === normalized || p.phone === raw
    );
    if (parent) {
      return {
        id: parent.userId,
        email: parent.email,
        name: parent.name,
        role: 'PARENT',
        isActive: true,
        avatar: null,
        parent: { id: parent.id }
      };
    }

    // Check teachers
    const teacher = this.teachers.find(
      (t) => t.email.toLowerCase() === normalized || t.phone === raw
    );
    if (teacher) {
      return {
        id: teacher.userId || teacher.id,
        email: teacher.email,
        password: teacher.password,
        passwordHash: teacher.passwordHash,
        name: teacher.name,
        role: 'TEACHER',
        isActive: true,
        avatar: null,
        teacher: { id: teacher.id }
      };
    }

    return null;
  }

  findUserById(id: string): { id: string; role: string; name: string; email: string } | null {
    if (!id) return null;
    const student = this.students.find((s) => s.userId === id || s.id === id);
    if (student) return { id: student.userId, role: 'STUDENT', name: student.name, email: student.email };
    const parent = this.parents.find((p) => p.userId === id || p.id === id);
    if (parent) return { id: parent.userId, role: 'PARENT', name: parent.name, email: parent.email };
    const teacher = this.teachers.find((t) => (t.userId && t.userId === id) || t.id === id);
    if (teacher) return { id: teacher.userId || teacher.id, role: 'TEACHER', name: teacher.name, email: teacher.email };
    if (id.includes('superadmin')) return { id, role: 'SUPER_ADMIN', name: 'Demo Administrator', email: 'demo@example.com' };
    if (id.includes('admin')) return { id, role: 'ADMIN', name: 'Demo Administrator', email: 'demo@example.com' };
    return null;
  }

  findTeacher(id: string): FallbackTeacher | null {
    if (!id) return null;
    const clean = id.trim().toLowerCase();
    return (
      this.teachers.find(
        (t) =>
          t.id === id ||
          t.userId === id ||
          (t.email && t.email.toLowerCase() === clean) ||
          (t.name && t.name.toLowerCase() === clean)
      ) || null
    );
  }

  deleteTeacher(id: string): boolean {
    if (!id) return false;
    const clean = id.trim().toLowerCase();
    const prevCount = this.teachers.length;
    const toRemove = this.teachers.filter(
      (t) =>
        t.id === id ||
        (t.userId && t.userId === id) ||
        (t.email && t.email.toLowerCase() === clean) ||
        (t.name && t.name.toLowerCase() === clean)
    );

    this.teachers = this.teachers.filter(
      (t) =>
        t.id !== id &&
        (!t.userId || t.userId !== id) &&
        (!t.email || t.email.toLowerCase() !== clean) &&
        (!t.name || t.name.toLowerCase() !== clean)
    );

    if (!this.deletedTeacherIds) {
      this.deletedTeacherIds = new Set<string>();
    }
    this.deletedTeacherIds.add(id);
    toRemove.forEach((t) => {
      this.deletedTeacherIds.add(t.id);
      if (t.userId) this.deletedTeacherIds.add(t.userId);
      if (t.email) this.deletedTeacherIds.add(t.email.toLowerCase());
    });

    if (this.classes) {
      this.classes.forEach((c) => {
        if (
          c.teacher &&
          (c.teacher.id === id ||
            (c as any).teacherId === id ||
            toRemove.some((r) => r.id === c.teacher?.id || r.name === c.teacher?.name))
        ) {
          c.teacher = undefined;
        }
      });
    }

    return this.teachers.length < prevCount || toRemove.length > 0;
  }

  getTeachers() {
    return this.teachers
      .filter((t) => !this.deletedTeacherIds.has(t.id) && (!t.userId || !this.deletedTeacherIds.has(t.userId)))
      .map((t) => {
        const teacherName = (t.name || '').trim().toLowerCase();
        const assigned = this.students.filter((s) => {
          const st = (s.teacherAssigned || '').trim().toLowerCase();
          return (
            st === teacherName ||
            st.includes(teacherName) ||
            teacherName.includes(st) ||
            (teacherName.includes('viji') && st.includes('viji'))
          );
        });
        return {
          ...t,
          activeStudents: assigned.length,
          assignedStudents: assigned.map((s) => ({
            id: s.id,
            name: s.name,
            studentId: s.studentId,
            level: s.level,
            phone: s.phone,
            parentName: s.parentName
          }))
        };
      });
  }

  addTeacher(teacher: Omit<FallbackTeacher, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) {
    const item: FallbackTeacher = {
      ...teacher,
      id: teacher.id || `teacher-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: teacher.userId || `user-teacher-${Date.now()}`,
      createdAt: teacher.createdAt || new Date().toISOString(),
    };

    if (this.deletedTeacherIds) {
      this.deletedTeacherIds.delete(item.id);
      if (item.userId) this.deletedTeacherIds.delete(item.userId);
      if (item.email) this.deletedTeacherIds.delete(item.email.toLowerCase());
    }

    const existingIdx = this.teachers.findIndex(t => t.email.toLowerCase() === item.email.toLowerCase());
    if (existingIdx !== -1) {
      this.teachers[existingIdx] = { ...this.teachers[existingIdx], ...item };
      return this.teachers[existingIdx];
    }
    this.teachers.unshift(item);
    return item;
  }

  // Live Classes
  getClasses(timeFilter?: string, statusFilter?: string) {
    let result = [...this.classes];
    const now = new Date().toISOString();
    if (timeFilter === 'upcoming') {
      result = result.filter((c) => c.status !== 'CANCELLED' && c.scheduledEnd >= now);
    } else if (timeFilter === 'past') {
      result = result.filter((c) => c.scheduledEnd < now || c.status === 'COMPLETED');
    } else if (timeFilter === 'live') {
      result = result.filter((c) => c.status === 'LIVE');
    } else if (timeFilter === 'cancelled') {
      result = result.filter((c) => c.status === 'CANCELLED');
    }
    if (statusFilter && statusFilter !== 'ALL') {
      result = result.filter((c) => c.status === statusFilter);
    }
    return result;
  }
  addClass(liveClass: Omit<FallbackLiveClass, 'id' | 'createdAt'>) {
    const item: FallbackLiveClass = {
      ...liveClass,
      id: `class-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    this.classes.unshift(item);
    return item;
  }
  updateClass(id: string, partial: Partial<FallbackLiveClass>) {
    const idx = this.classes.findIndex((c) => c.id === id);
    if (idx !== -1) {
      this.classes[idx] = { ...this.classes[idx], ...partial };
      return this.classes[idx];
    }
    return null;
  }
  deleteClass(id: string) {
    this.classes = this.classes.filter((c) => c.id !== id);
  }

  // Fees
  getFees() {
    return [...this.fees];
  }
  addFee(fee: Omit<FallbackFee, 'id' | 'createdAt'>) {
    const item: FallbackFee = {
      ...fee,
      id: `fee-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    this.fees.unshift(item);
    return item;
  }
  updateFee(id: string, status: 'PAID' | 'PENDING' | 'OVERDUE') {
    const idx = this.fees.findIndex((f) => f.id === id);
    if (idx !== -1) {
      this.fees[idx].status = status;
      return this.fees[idx];
    }
    return null;
  }

  // Payment Submissions & Manual Verifications
  getPaymentSubmissions(statusFilter?: string): FallbackPaymentSubmission[] {
    let list = [...this.paymentSubmissions];
    if (statusFilter && statusFilter !== 'ALL') {
      list = list.filter((p) => p.status === statusFilter);
    }
    return list;
  }

  getPaymentSubmissionByRef(ref: string): FallbackPaymentSubmission | undefined {
    return this.paymentSubmissions.find(
      (p) => p.referenceNumber === ref || p.id === ref || (p.utrNumber && p.utrNumber.toUpperCase() === ref.toUpperCase())
    );
  }

  addPaymentSubmission(
    submission: Omit<FallbackPaymentSubmission, 'id' | 'createdAt' | 'updatedAt'>
  ): FallbackPaymentSubmission {
    const item: FallbackPaymentSubmission = {
      ...submission,
      id: `pay-sub-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.paymentSubmissions.unshift(item);

    // Also mirror to fees ledger if course/workshop
    if (submission.itemType === 'COURSE' || submission.itemType === 'WORKSHOP') {
      this.fees.unshift({
        id: item.id,
        studentId: `VKA-${Date.now().toString().slice(-4)}`,
        studentName: submission.participantName,
        parentName: submission.participantName,
        phone: submission.phone,
        courseName: submission.itemTitle,
        amount: submission.amount,
        dueDate: new Date().toISOString().split('T')[0],
        status: submission.status === 'VERIFIED' ? 'PAID' : 'PENDING',
        createdAt: item.createdAt,
      });
    }

    return item;
  }

  verifyPaymentSubmission(
    idOrRef: string,
    status: 'VERIFIED' | 'REJECTED',
    verifiedBy: string,
    reason?: string
  ): FallbackPaymentSubmission | null {
    const idx = this.paymentSubmissions.findIndex(
      (p) => p.id === idOrRef || p.referenceNumber === idOrRef
    );
    if (idx === -1) return null;

    this.paymentSubmissions[idx].status = status;
    this.paymentSubmissions[idx].verifiedBy = verifiedBy;
    this.paymentSubmissions[idx].verifiedAt = new Date().toISOString();
    this.paymentSubmissions[idx].updatedAt = new Date().toISOString();
    if (reason) {
      this.paymentSubmissions[idx].rejectionReason = reason;
    }

    // Mirror to fees ledger
    const matchingFee = this.fees.find((f) => f.id === this.paymentSubmissions[idx].id);
    if (matchingFee) {
      matchingFee.status = status === 'VERIFIED' ? 'PAID' : 'PENDING';
    }

    return this.paymentSubmissions[idx];
  }

  // Notices
  getNotices(audience?: string) {
    let list = [...this.notices];
    if (audience && audience !== 'ALL') {
      const audUpper = audience.toUpperCase();
      if (audUpper === 'PARENT' || audUpper === 'PARENTS') {
        list = list.filter((n) => n.targetAudience === 'ALL' || n.targetAudience === 'PARENTS' || n.targetAudience === 'STUDENTS');
      } else if (audUpper === 'STUDENT' || audUpper === 'STUDENTS') {
        list = list.filter((n) => n.targetAudience === 'ALL' || n.targetAudience === 'STUDENTS');
      } else if (audUpper === 'TEACHER' || audUpper === 'TEACHERS') {
        list = list.filter((n) => n.targetAudience === 'ALL' || n.targetAudience === 'TEACHERS' || n.targetAudience === 'STUDENTS');
      } else {
        list = list.filter((n) => n.targetAudience === 'ALL' || n.targetAudience === audience);
      }
    }
    return list;
  }
  addNotice(notice: Omit<FallbackNotice, 'id' | 'createdAt' | 'date'>) {
    const item: FallbackNotice = {
      ...notice,
      id: `notice-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
    };
    this.notices.unshift(item);
    return item;
  }
  updateNotice(id: string, partial: Partial<Omit<FallbackNotice, 'id' | 'createdAt'>>) {
    const idx = this.notices.findIndex((n) => n.id === id);
    if (idx === -1) return null;
    this.notices[idx] = {
      ...this.notices[idx],
      ...partial,
      date: partial.date || this.notices[idx].date || new Date().toISOString().split('T')[0],
    };
    return this.notices[idx];
  }
  deleteNotice(id: string) {
    this.notices = this.notices.filter((n) => n.id !== id);
  }

  // Settings
  getSettings() {
    return { ...this.settings };
  }
  updateSettings(newSettings: Partial<FallbackSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    return { ...this.settings };
  }

  // Audit Logs
  getAuditLogs(query?: { page?: number; limit?: number; search?: string; action?: string; entityType?: string }) {
    let filtered = [...this.auditLogs];
    if (query?.action) {
      filtered = filtered.filter((l) => l.action === query.action);
    }
    if (query?.entityType) {
      filtered = filtered.filter((l) => l.entityType === query.entityType);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      filtered = filtered.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.entityType.toLowerCase().includes(q) ||
          (l.actor?.name && l.actor.name.toLowerCase().includes(q))
      );
    }
    const page = Math.max(1, query?.page || 1);
    const limit = Math.max(1, query?.limit || 25);
    const total = filtered.length;
    const start = (page - 1) * limit;
    const data = filtered.slice(start, start + limit);
    const actions = Array.from(new Set(this.auditLogs.map((l) => l.action))).sort();
    const entityTypes = Array.from(new Set(this.auditLogs.map((l) => l.entityType))).sort();

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      filters: {
        actions,
        entityTypes,
      },
    };
  }

  getAuditStats() {
    const today = new Date().toISOString().split('T')[0];
    const todayEvents = this.auditLogs.filter((l) => l.createdAt.startsWith(today)).length;
    const failedLoginsToday = this.auditLogs.filter(
      (l) => l.action.includes('FAIL') && l.createdAt.startsWith(today)
    ).length;

    return {
      totalEvents: this.auditLogs.length,
      todayEvents,
      failedLoginsToday,
      recentLoginsToday: this.auditLogs.filter((l) => l.action.includes('LOGIN')).length,
    };
  }

  addAuditLog(log: Omit<FallbackAuditLog, 'id' | 'timestamp' | 'createdAt'>) {
    const item: FallbackAuditLog = {
      ...log,
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.unshift(item);
    return item;
  }

  deleteAuditLog(id: string) {
    this.auditLogs = this.auditLogs.filter((l) => l.id !== id);
  }

  clearAuditLogs() {
    this.auditLogs = [];
  }

  // Demo Requests
  getDemoRequests() {
    return [...this.demoRequests];
  }
  addDemoRequest(req: Omit<FallbackDemoRequest, 'id' | 'status' | 'createdAt'>) {
    const item: FallbackDemoRequest = {
      ...req,
      id: `demo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };
    this.demoRequests.unshift(item);
    return item;
  }
  updateDemoRequest(id: string, partial: Partial<FallbackDemoRequest>) {
    const idx = this.demoRequests.findIndex((d) => d.id === id);
    if (idx !== -1) {
      this.demoRequests[idx] = { ...this.demoRequests[idx], ...partial };
      return this.demoRequests[idx];
    }
    return null;
  }

  // Admission Requests
  getAdmissionRequests() {
    return [...this.admissionRequests];
  }
  addAdmissionRequest(req: Omit<FallbackAdmissionRequest, 'id' | 'status' | 'createdAt'>) {
    const item: FallbackAdmissionRequest = {
      ...req,
      id: `adm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };
    this.admissionRequests.unshift(item);
    return item;
  }
  updateAdmissionRequest(id: string, partial: Partial<FallbackAdmissionRequest>) {
    const idx = this.admissionRequests.findIndex((a) => a.id === id);
    if (idx !== -1) {
      this.admissionRequests[idx] = { ...this.admissionRequests[idx], ...partial };
      return this.admissionRequests[idx];
    }
    return null;
  }

  // Masterclass Registrations
  getMasterclassRegistrations() {
    return [...this.masterclassRegistrations];
  }
  addMasterclassRegistration(reg: Omit<FallbackMasterclassReg, 'id' | 'status' | 'createdAt'>) {
    const item: FallbackMasterclassReg = {
      ...reg,
      id: `mc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };
    this.masterclassRegistrations.unshift(item);
    return item;
  }
  updateMasterclassRegistration(id: string, partial: Partial<FallbackMasterclassReg>) {
    const idx = this.masterclassRegistrations.findIndex((m) => m.id === id);
    if (idx !== -1) {
      this.masterclassRegistrations[idx] = { ...this.masterclassRegistrations[idx], ...partial };
      return this.masterclassRegistrations[idx];
    }
    return null;
  }

  deleteDemoRequest(id: string) {
    this.demoRequests = this.demoRequests.filter((d) => d.id !== id);
  }

  deleteAdmissionRequest(id: string) {
    this.admissionRequests = this.admissionRequests.filter((a) => a.id !== id);
  }

  deleteMasterclassRegistration(id: string) {
    this.masterclassRegistrations = this.masterclassRegistrations.filter((m) => m.id !== id);
  }

  // Parents
  getParents() {
    return [...this.parents];
  }
  addParent(parent: Omit<FallbackParent, 'id' | 'createdAt'>) {
    const item: FallbackParent = {
      ...parent,
      id: `parent-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    this.parents.unshift(item);
    return item;
  }

  // Uploaded Files / Study Notes & Worksheets
  getUploadedFiles() {
    return [...this.uploadedFiles];
  }
  addUploadedFile(file: Omit<FallbackUploadedFile, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) {
    const item: FallbackUploadedFile = {
      ...file,
      id: (file as any).id || `res-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: (file as any).createdAt || new Date().toISOString(),
    };
    this.uploadedFiles.unshift(item);
    return item;
  }
  updateUploadedFile(id: string, partial: Partial<FallbackUploadedFile>) {
    const idx = this.uploadedFiles.findIndex((f) => f.id === id);
    if (idx !== -1) {
      this.uploadedFiles[idx] = { ...this.uploadedFiles[idx], ...partial };
      return this.uploadedFiles[idx];
    }
    return null;
  }
  deleteUploadedFile(id: string) {
    this.uploadedFiles = this.uploadedFiles.filter((f) => f.id !== id);
  }

  // Document Distributions (Teacher assigning docs to selective students or groups)
  getDocumentDistributions(filter?: { teacherId?: string; studentId?: string; documentId?: string; courseId?: string }) {
    let list = [...this.documentDistributions];
    if (filter?.teacherId) {
      list = list.filter((d) => d.teacherId === filter.teacherId);
    }
    if (filter?.documentId) {
      list = list.filter((d) => d.documentId === filter.documentId);
    }
    if (filter?.studentId) {
      list = list.filter(
        (d) =>
          d.targetType === 'ALL' ||
          (d.studentIds && d.studentIds.includes(filter.studentId!))
      );
    }
    if (filter?.courseId) {
      list = list.filter(
        (d) =>
          d.targetType === 'ALL' ||
          d.courseId === filter.courseId ||
          (d.studentIds && filter.studentId && d.studentIds.includes(filter.studentId))
      );
    }
    return list;
  }

  addDocumentDistribution(
    dist: Omit<FallbackDocumentDistribution, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: string;
      updatedAt?: string;
    }
  ): FallbackDocumentDistribution {
    const item: FallbackDocumentDistribution = {
      ...dist,
      id: dist.id || `dist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      allowDownload: false, // Strict: Web-view only!
      createdAt: dist.createdAt || new Date().toISOString(),
      updatedAt: dist.updatedAt || new Date().toISOString(),
    };
    this.documentDistributions.unshift(item);
    return item;
  }

  deleteDocumentDistribution(id: string) {
    this.documentDistributions = this.documentDistributions.filter((d) => d.id !== id);
  }

  // Complete Dashboard Analytics Aggregation
  getDashboardAnalytics(timeRange = 'all') {
    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonthIdx = now.getMonth();
    const chartMonths = [];
    for (let i = 5; i >= 0; i--) {
      const idx = (currentMonthIdx - i + 12) % 12;
      chartMonths.push({
        name: months[idx],
        students: this.students.length,
        enrollments: this.students.length,
        revenue: this.fees.filter((f) => f.status === 'PAID').reduce((sum, f) => sum + f.amount, 0),
      });
    }

    const successfulPayments = this.fees.filter((f) => f.status === 'PAID');
    const pendingPayments = this.fees.filter((f) => f.status !== 'PAID');

    return {
      filter: {
        timeRange,
        startDate: new Date(2020, 0, 1).toISOString(),
        endDate: now.toISOString(),
      },
      users: {
        totalStudents: this.students.length,
        totalTeachers: this.teachers.length,
        totalParents: this.parents.length,
        totalUsers: 1 + this.teachers.length + this.students.length + this.parents.length,
      },
      coursesAndClasses: {
        activeCourses: 5, // All 5 active courses (Kids & Adult programs)
        upcomingLiveClasses: this.classes.filter((c) => c.status === 'SCHEDULED').length,
        todayClasses: this.classes.filter((c) => c.status === 'LIVE' || c.status === 'SCHEDULED').length,
        totalAssignments: 0,
      },
      enrollments: {
        totalEnrollments: this.students.length,
        newEnrollmentsInRange: this.students.length,
      },
      financials: {
        pendingPaymentsCount: pendingPayments.length,
        pendingPaymentsAmount: pendingPayments.reduce((acc, f) => acc + f.amount, 0),
        successfulPaymentsCount: successfulPayments.length,
        successfulPaymentsAmount: successfulPayments.reduce((acc, f) => acc + f.amount, 0),
      },
      assignments: {
        totalAssignments: 0,
        totalSubmissions: 0,
        gradedSubmissions: 0,
        pendingReviewSubmissions: 0,
      },
      attendance: {
        totalSessions: this.classes.length,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        attendanceRate: this.classes.length > 0 ? 100 : 0,
      },
      chartData: chartMonths,
      recentActivity: {
        demos: this.demoRequests.slice(0, 5),
        admissions: this.admissionRequests.slice(0, 5),
        payments: this.fees.slice(0, 5).map((f) => ({
          id: f.id,
          userName: f.parentName,
          userEmail: 'demo@example.com',
          amount: f.amount,
          currency: 'INR',
          status: f.status === 'PAID' ? 'COMPLETED' : 'PENDING',
          invoiceNumber: `INV-${f.id.slice(-4).toUpperCase()}`,
          date: f.dueDate,
        })),
        submissions: [],
      },
    };
  }

  getDashboardSummary() {
    return {
      demos: {
        total: this.demoRequests.length,
        newCount: this.demoRequests.filter((d) => d.status === 'NEW').length,
      },
      admissions: {
        total: this.admissionRequests.length,
        pendingCount: this.admissionRequests.filter((a) => a.status === 'NEW' || a.status === 'ADMISSION PENDING').length,
      },
      masterclass: {
        total: this.masterclassRegistrations.length,
        newCount: this.masterclassRegistrations.filter((m) => m.status === 'NEW').length,
      },
      studentsCount: this.students.length,
      teachersCount: this.teachers.length,
      classesCount: this.classes.length,
    };
  }

  public resetAllData() {
    this.seedInitialData();
  }

  // Course Management
  public getCourses(): FallbackCourse[] {
    return this.courses;
  }

  public getCourseById(id: string): FallbackCourse | undefined {
    const q = id.trim().toLowerCase();
    return this.courses.find(c => {
      if (c.id === id || c.slug === id || c.code.toLowerCase() === q) return true;
      if ((id === 'phonics-level-1' || id === 'course-level-1' || q === 'phonics-l1') && (c.id.includes('level-1') || c.code.includes('L1'))) return true;
      if ((id === 'phonics-level-2' || id === 'course-level-2' || q === 'phonics-l2') && (c.id.includes('level-2') || c.code.includes('L2'))) return true;
      if ((id === 'course-grammar-kids' || q === 'grammar-kids') && (c.id.includes('grammar-kids') || c.code.includes('GRAMMAR-KIDS'))) return true;
      if ((id === 'course-tamil-phonics-kids' || q === 'tamil-kids') && (c.id.includes('tamil') || c.code.includes('TAMIL'))) return true;
      if ((id === 'course-adult-grammar' || q === 'grammar-adults' || q === 'gram-adult') && (c.id === 'course-adult-grammar' || c.code === 'GRAMMAR-ADULTS')) return true;
      if ((id === 'course-adult-phonics' || q === 'masterclass-01' || q === 'phon-mc') && (c.id === 'course-adult-phonics' || c.code === 'MASTERCLASS-01' || c.code === 'PHON-MC')) return true;
      return false;
    });
  }

  public createCourse(data: any): FallbackCourse {
    const isAdult = data.audience === 'ADULTS' || data.targetAge?.toLowerCase().includes('adult') || data.level === 'ADULT_PHONICS' || data.level === 'ADULT_GRAMMAR' || data.level === 'MASTERCLASS';
    const newCourse: FallbackCourse = {
      id: data.id || `course-${Date.now()}`,
      code: (data.code || `COURSE-${Date.now().toString().slice(-4)}`).toUpperCase(),
      title: data.title || 'New Course',
      slug: (data.title || 'course').toLowerCase().replace(/[^a-z0-9]+/g, '-') + `-${Date.now()}`,
      subtitle: data.subtitle || data.description || '',
      description: data.description || '',
      thumbnail: data.thumbnail || (isAdult ? '/images/phonics-masterclass-bg.webp' : '/images/phonics-kids-bg.webp'),
      level: data.level || (isAdult ? 'ADULT_PHONICS' : 'LEVEL_1'),
      status: data.status || 'PUBLISHED',
      fee: Number(data.fee) || (isAdult ? 5500 : 1000),
      currency: 'INR',
      isPublished: true,
      targetAge: data.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 – 6 years'),
      duration: data.duration || (isAdult ? '10 Days' : '6 to 7 months'),
      weeklySchedule: data.weeklySchedule || (isAdult ? 'Daily (7:00 PM – 8:00 PM IST)' : '2 days a week'),
      sessionDuration: data.sessionDuration || '1 hour session',
      classFormat: data.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'),
      topics: Array.isArray(data.topics) ? data.topics : typeof data.topics === 'string' ? data.topics.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
      features: Array.isArray(data.features) ? data.features : ['Live Interactive Classes', 'Study Materials Included', 'Verified Certificate'],
      teacher: null,
      moduleCount: 4,
      enrolledCount: 0,
      isEnrolled: false,
      progressPercentage: 0,
      createdAt: new Date().toISOString(),
      audience: isAdult ? 'ADULTS' : 'KIDS'
    };
    this.courses.unshift(newCourse);
    return newCourse;
  }

  public updateCourse(id: string, updates: Partial<FallbackCourse>): FallbackCourse {
    let course = this.getCourseById(id);
    if (!course) {
      // If course doesn't exist yet, create it with updates
      return this.createCourse({ id, ...updates });
    }
    const idx = this.courses.findIndex(c => c.id === course!.id);
    const updated: FallbackCourse = {
      ...course,
      ...updates,
      fee: updates.fee !== undefined ? Number(updates.fee) : course.fee,
      topics: updates.topics !== undefined
        ? (Array.isArray(updates.topics) ? updates.topics : typeof updates.topics === 'string' ? (updates.topics as string).split(',').map(t => t.trim()).filter(Boolean) : course.topics)
        : course.topics,
    };
    if (idx !== -1) {
      this.courses[idx] = updated;
    }
    return updated;
  }

  public deleteCourse(id: string): boolean {
    const course = this.getCourseById(id);
    if (!course) return false;
    this.courses = this.courses.filter(c => c.id !== course.id);
    return true;
  }
}

export const devFallbackStore = new DevFallbackStore();
