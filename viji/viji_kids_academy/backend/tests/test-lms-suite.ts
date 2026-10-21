import { prisma } from '../src/db';
import { Role, StudentStatus, TeacherStatus, CourseLevel, CourseStatus, LessonType, EnrollmentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import app from '../src/server';
import http from 'http';

interface TestUser {
  id: string;
  email: string;
  role: string;
  token: string;
  profileId?: string;
}

let server: http.Server;
let port: number;
let baseUrl: string;

let superAdmin: TestUser;
let teacher1: TestUser;
let teacher2: TestUser;
let student1: TestUser;

let testCourseId: string;
let teacher2CourseId: string;
let testModuleId: string;
let videoLessonId: string;
let pdfLessonId: string;
let docLessonId: string;
let textLessonId: string;
let quizLessonId: string;
let assignLessonId: string;
let draftLessonId: string;

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    testsPassed++;
    console.log(`  ✅ PASS: ${testName}`);
  } else {
    testsFailed++;
    console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
  }
}

async function api(path: string, options: { method?: string; token?: string; body?: any } = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }

  return { status: res.status, ok: res.ok, data };
}

async function setupLmsFixtures() {
  console.log('--- Setting up LMS test users & baseline fixtures ---');
  const hashedPw = await bcrypt.hash('password123', 10);

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: { role: Role.SUPER_ADMIN, passwordHash: hashedPw },
    create: { email: 'admin@vijiskids.com', passwordHash: hashedPw, name: 'Super Admin', role: Role.SUPER_ADMIN },
  });

  // 2. Teacher 1
  const t1User = await prisma.user.upsert({
    where: { email: 'teacher1.lms@vijiskids.com' },
    update: { role: Role.TEACHER, passwordHash: hashedPw },
    create: {
      email: 'teacher1.lms@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Teacher One LMS',
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Level 1 Phonics Lead', status: TeacherStatus.ACTIVE } },
    },
    include: { teacher: true },
  });
  const t1Profile = t1User.teacher || (await prisma.teacher.findUnique({ where: { userId: t1User.id } }))!;

  // 3. Teacher 2
  const t2User = await prisma.user.upsert({
    where: { email: 'teacher2.lms@vijiskids.com' },
    update: { role: Role.TEACHER, passwordHash: hashedPw },
    create: {
      email: 'teacher2.lms@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Teacher Two LMS',
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Level 2 Phonics Lead', status: TeacherStatus.ACTIVE } },
    },
    include: { teacher: true },
  });
  const t2Profile = t2User.teacher || (await prisma.teacher.findUnique({ where: { userId: t2User.id } }))!;

  // 4. Student 1
  const s1User = await prisma.user.upsert({
    where: { email: 'student1.lms@vijiskids.com' },
    update: { role: Role.STUDENT, passwordHash: hashedPw },
    create: {
      email: 'student1.lms@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Student One LMS',
      role: Role.STUDENT,
      student: { create: { studentIdNumber: 'VKA-LMS-001', gradeOrLevel: 'LEVEL_1', currentStatus: StudentStatus.ACTIVE } },
    },
    include: { student: true },
  });
  const s1Profile = s1User.student || (await prisma.student.findUnique({ where: { userId: s1User.id } }))!;

  // Obtain tokens
  const loginAdmin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@vijiskids.com', password: 'password123' },
  });
  superAdmin = { id: adminUser.id, email: adminUser.email, role: 'SUPER_ADMIN', token: loginAdmin.data.accessToken };

  const loginT1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'teacher1.lms@vijiskids.com', password: 'password123' },
  });
  teacher1 = { id: t1User.id, email: t1User.email, role: 'TEACHER', token: loginT1.data.accessToken, profileId: t1Profile.id };

  const loginT2 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'teacher2.lms@vijiskids.com', password: 'password123' },
  });
  teacher2 = { id: t2User.id, email: t2User.email, role: 'TEACHER', token: loginT2.data.accessToken, profileId: t2Profile.id };

  const loginS1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'student1.lms@vijiskids.com', password: 'password123' },
  });
  student1 = { id: s1User.id, email: s1User.email, role: 'STUDENT', token: loginS1.data.accessToken, profileId: s1Profile.id };

  // Setup Teacher 2 course in advance
  const courseT2 = await prisma.course.upsert({
    where: { code: 'LMS-COURSE-T2' },
    update: { teacherId: t2Profile.id },
    create: {
      code: 'LMS-COURSE-T2',
      title: 'Teacher 2 Private Course',
      slug: 'teacher-2-private-course',
      fee: 4500,
      teacherId: t2Profile.id,
      status: CourseStatus.PUBLISHED,
    },
  });
  teacher2CourseId = courseT2.id;

  console.log('LMS Fixtures ready.');
}

async function runLmsTests() {
  console.log('\n====================================================');
  console.log('📚 STARTING REAL LMS COURSE MANAGEMENT TEST SUITE');
  console.log('====================================================\n');

  // ---------------------------------------------------------
  // 1. COURSE CRUD & PUBLISH/ARCHIVE (SuperAdmin)
  // ---------------------------------------------------------
  console.log('--- 1. Testing Course CRUD & Publishing ---');

  // SuperAdmin creates a course
  const createCourseRes = await api('/api/courses', {
    method: 'POST',
    token: superAdmin.token,
    body: {
      code: 'LMS-PHONICS-L1',
      title: 'Full Phonics Curriculum Level 1',
      subtitle: 'Complete 42 Sound Journey',
      description: 'Systematic synthetic phonics instruction with multisensory drills.',
      fee: 4000,
      level: 'BEGINNER',
      status: 'PUBLISHED',
      targetAge: '4.5 - 6 years',
      duration: '6 months',
      weeklySchedule: '2 days/week',
      topics: ['Letter Sounds', 'Blending', 'Segmenting'],
      features: ['1-on-1 Classes', 'Digital Printables'],
      teacherId: teacher1.profileId,
    },
  });
  assert(createCourseRes.status === 201, 'SuperAdmin can create a new course (201 Created)');
  testCourseId = createCourseRes.data.data.id;

  // Verify course in public list
  const listCoursesRes = await api('/api/courses');
  assert(
    listCoursesRes.status === 200 && listCoursesRes.data.data.some((c: any) => c.id === testCourseId),
    'Created course is returned in GET /api/courses'
  );

  // Edit course (SuperAdmin)
  const editCourseRes = await api(`/api/courses/${testCourseId}`, {
    method: 'PATCH',
    token: superAdmin.token,
    body: { subtitle: 'Updated Phonics Subtitle' },
  });
  assert(editCourseRes.status === 200 && editCourseRes.data.data.subtitle === 'Updated Phonics Subtitle', 'SuperAdmin can update course metadata');

  // Archive course (SuperAdmin)
  const archiveRes = await api(`/api/courses/${testCourseId}/archive`, {
    method: 'PATCH',
    token: superAdmin.token,
  });
  assert(archiveRes.status === 200 && archiveRes.data.data.status === 'ARCHIVED', 'SuperAdmin can archive a course');

  // Restore to published
  await api(`/api/courses/${testCourseId}/publish`, {
    method: 'PATCH',
    token: superAdmin.token,
    body: { isPublished: true },
  });

  // ---------------------------------------------------------
  // 2. MODULE CRUD & REORDERING
  // ---------------------------------------------------------
  console.log('\n--- 2. Testing Module CRUD & Hierarchy ---');

  // Teacher 1 creates a module in assigned course
  const createModRes = await api(`/api/courses/${testCourseId}/modules`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Module 1: Basic Letter Sounds',
      description: 'First set of phonics sounds.',
      orderIndex: 1,
      isPublished: true,
    },
  });
  assert(createModRes.status === 201, 'Teacher 1 can create module for assigned course (201 Created)');
  testModuleId = createModRes.data.data.id;

  // Teacher 1 creates Module 2
  const createMod2Res = await api(`/api/courses/${testCourseId}/modules`, {
    method: 'POST',
    token: teacher1.token,
    body: { title: 'Module 2: Blending Exercises', orderIndex: 2 },
  });
  assert(createMod2Res.status === 201, 'Teacher 1 can create second module');

  // Reorder modules
  const reorderModRes = await api(`/api/courses/${testCourseId}/modules/reorder`, {
    method: 'PUT',
    token: teacher1.token,
    body: { orderedModuleIds: [createMod2Res.data.data.id, testModuleId] },
  });
  assert(reorderModRes.status === 200, 'Teacher 1 can reorder modules within assigned course');

  // ---------------------------------------------------------
  // 3. ALL 6 LESSON TYPES
  // ---------------------------------------------------------
  console.log('\n--- 3. Testing All 6 Lesson Types ---');

  // Type 1: VIDEO
  const videoRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Video Lesson: /s/ Sound Demonstration',
      type: 'VIDEO',
      videoUrl: 'https://youtube.com/watch?v=1Qpn2UBl6XA',
      content: 'Watch tutor pronounce /s/.',
      orderIndex: 1,
      isFreePreview: true,
    },
  });
  assert(videoRes.status === 201 && videoRes.data.data.type === 'VIDEO', 'Lesson Type 1 [VIDEO] created successfully (201 Created)');
  videoLessonId = videoRes.data.data.id;

  // Type 2: PDF
  const pdfRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'PDF Lesson: Letter S Handwriting Practice Sheet',
      type: 'PDF',
      documentUrl: 'https://example.com/worksheets/sound-s.pdf',
      allowDownload: true,
      orderIndex: 2,
    },
  });
  assert(pdfRes.status === 201 && pdfRes.data.data.type === 'PDF' && pdfRes.data.data.allowDownload === true, 'Lesson Type 2 [PDF] created successfully (201 Created)');
  pdfLessonId = pdfRes.data.data.id;

  // Type 3: DOCUMENT
  const docRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Document Lesson: Phonics Story Card Word Document',
      type: 'DOCUMENT',
      documentUrl: 'https://example.com/docs/story-cards.docx',
      orderIndex: 3,
    },
  });
  assert(docRes.status === 201 && docRes.data.data.type === 'DOCUMENT', 'Lesson Type 3 [DOCUMENT] created successfully (201 Created)');
  docLessonId = docRes.data.data.id;

  // Type 4: TEXT
  const textRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Text Lesson: Parent Reading Strategies',
      type: 'TEXT',
      content: 'Follow these 5 daily phonics habits with your child before bedtime.',
      orderIndex: 4,
    },
  });
  assert(textRes.status === 201 && textRes.data.data.type === 'TEXT', 'Lesson Type 4 [TEXT] created successfully (201 Created)');
  textLessonId = textRes.data.data.id;

  // Type 5: QUIZ
  const quizRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Quiz Lesson: Phonics Sound Assessment',
      type: 'QUIZ',
      quizData: {
        questions: [{ question: 'Which sound does Snake make?', options: ['/s/', '/t/'], answer: '/s/' }],
      },
      orderIndex: 5,
    },
  });
  assert(quizRes.status === 201 && quizRes.data.data.type === 'QUIZ', 'Lesson Type 5 [QUIZ] created successfully (201 Created)');
  quizLessonId = quizRes.data.data.id;

  // Type 6: ASSIGNMENT
  const assignRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Assignment Lesson: Student Audio Homework',
      type: 'ASSIGNMENT',
      content: 'Submit a 30-second audio clip saying 5 words starting with s.',
      orderIndex: 6,
    },
  });
  assert(assignRes.status === 201 && assignRes.data.data.type === 'ASSIGNMENT', 'Lesson Type 6 [ASSIGNMENT] created successfully (201 Created)');
  assignLessonId = assignRes.data.data.id;

  // Create Draft Lesson (isPublished: false) to test student visibility
  const draftRes = await api(`/api/modules/${testModuleId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: {
      title: 'Draft Lesson (Hidden)',
      type: 'TEXT',
      content: 'Unfinished lesson content.',
      isPublished: false,
      orderIndex: 7,
    },
  });
  assert(draftRes.status === 201, 'Teacher can create draft unpublished lesson');
  draftLessonId = draftRes.data.data.id;

  // ---------------------------------------------------------
  // 4. TEACHER AUTHORIZATION & BOLA DEFENSE
  // ---------------------------------------------------------
  console.log('\n--- 4. Testing Teacher Ownership & BOLA Defense ---');

  // Teacher 1 attempts to add module to Teacher 2's course
  const attackModule = await api(`/api/courses/${teacher2CourseId}/modules`, {
    method: 'POST',
    token: teacher1.token,
    body: { title: 'Unauthorized Module' },
  });
  assert(attackModule.status === 403, 'BOLA DEFENSE: Teacher 1 CANNOT create module in Teacher 2 course (403 Forbidden)');

  // Teacher 1 attempts to update Teacher 2's course
  const attackCourse = await api(`/api/courses/${teacher2CourseId}`, {
    method: 'PATCH',
    token: teacher1.token,
    body: { title: 'Hacked Title' },
  });
  assert(attackCourse.status === 403, 'BOLA DEFENSE: Teacher 1 CANNOT edit Teacher 2 course (403 Forbidden)');

  // ---------------------------------------------------------
  // 5. STUDENT ENROLLMENT GATE & PROGRESS TRACKING
  // ---------------------------------------------------------
  console.log('\n--- 5. Testing Student Enrollment Gates & Progress Tracking ---');

  // Un-enrolled Student attempts to access non-preview Lesson (PDF)
  const unEnrolledAccess = await api(`/api/lessons/${pdfLessonId}`, {
    token: student1.token,
  });
  assert(
    unEnrolledAccess.status === 403,
    'ENROLLMENT GATE: Un-enrolled student CANNOT access locked course lesson (403 Forbidden)'
  );

  // Un-enrolled Student CAN access free preview lesson (VIDEO)
  const previewAccess = await api(`/api/lessons/${videoLessonId}`, {
    token: student1.token,
  });
  assert(previewAccess.status === 200, 'Student CAN access isFreePreview lesson (200 OK)');

  // Enroll Student 1 in Course
  const enrollRes = await api(`/api/courses/${testCourseId}/enroll`, {
    method: 'POST',
    token: superAdmin.token,
    body: { studentId: student1.profileId },
  });
  assert(enrollRes.status === 201, 'Student successfully enrolled in course (201 Created)');

  // Enrolled Student can now access the full lesson (PDF)
  const enrolledAccess = await api(`/api/lessons/${pdfLessonId}`, {
    token: student1.token,
  });
  assert(enrolledAccess.status === 200, 'Enrolled student CAN now access full lesson material (200 OK)');

  // DRAFT LESSON VISIBILITY: Enrolled student attempts to view Draft Lesson
  const draftAccess = await api(`/api/lessons/${draftLessonId}`, {
    token: student1.token,
  });
  assert(
    draftAccess.status === 403,
    'VISIBILITY DEFENSE: Enrolled student CANNOT view draft unpublished lesson (403 Forbidden)'
  );

  // Student marks Lesson 1 as completed
  const progressRes = await api(`/api/lessons/${videoLessonId}/progress`, {
    method: 'POST',
    token: student1.token,
    body: { isCompleted: true },
  });
  assert(
    progressRes.status === 200 && progressRes.data.data.progress.isCompleted === true,
    'Student can mark lesson as completed (200 OK)'
  );

  // Student marks Lesson 2 as completed
  await api(`/api/lessons/${pdfLessonId}/progress`, {
    method: 'POST',
    token: student1.token,
    body: { isCompleted: true },
  });

  // Verify overall course progress percentage
  const myProgress = await api(`/api/courses/${testCourseId}/my-progress`, {
    token: student1.token,
  });
  assert(
    myProgress.status === 200 && myProgress.data.data.completedCount === 2 && myProgress.data.data.percentage > 0,
    `Student course progress calculated correctly: ${myProgress.data.data.percentage}% (${myProgress.data.data.completedCount}/${myProgress.data.data.totalLessons} lessons)`
  );

  // Teacher views course enrollments list
  const teacherEnrollments = await api(`/api/courses/${testCourseId}/enrollments`, {
    token: teacher1.token,
  });
  assert(
    teacherEnrollments.status === 200 && teacherEnrollments.data.data.some((e: any) => e.studentId === student1.profileId),
    'Teacher can view enrolled students list with completion percentages'
  );

  // Clean up test course
  await api(`/api/courses/${testCourseId}`, {
    method: 'DELETE',
    token: superAdmin.token,
  });
  await api(`/api/courses/${teacher2CourseId}`, {
    method: 'DELETE',
    token: superAdmin.token,
  });

  console.log('\n====================================================');
  console.log('📊 REAL LMS TEST SUMMARY');
  console.log('====================================================');
  console.log(`Total Assertions: ${testsPassed + testsFailed}`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log('====================================================\n');
}

async function run() {
  server = app.listen(0, async () => {
    port = (server.address() as any).port;
    baseUrl = `http://localhost:${port}`;
    console.log(`LMS Test Server running on ${baseUrl}`);

    try {
      await setupLmsFixtures();
      await runLmsTests();
    } catch (e: any) {
      console.error('LMS Test Suite Error:', e);
      testsFailed++;
    } finally {
      server.close();
      await prisma.$disconnect();
      process.exit(testsFailed === 0 ? 0 : 1);
    }
  });
}

run();
