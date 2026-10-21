import { prisma } from '../src/db';
import { Role, StudentStatus, TeacherStatus, CourseLevel, EnrollmentStatus, LiveClassStatus } from '@prisma/client';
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
let parent1: TestUser;
let parent2: TestUser;
let student1: TestUser;
let student2: TestUser;

let courseAId: string;
let courseBId: string;
let classAId: string;
let classBId: string;
let assignmentAId: string;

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

async function setupData() {
  console.log('--- Setting Up Test Fixtures in Neon PostgreSQL ---');
  const hashedPw = await bcrypt.hash('password123', 10);
  const adminHashedPw = await bcrypt.hash('TestAdmin123!', 10);

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: { role: Role.SUPER_ADMIN, passwordHash: adminHashedPw },
    create: { email: 'admin@vijiskids.com', passwordHash: adminHashedPw, name: 'Super Admin', role: Role.SUPER_ADMIN },
  });

  // 2. Teacher 1 (teaches Course A)
  const t1User = await prisma.user.upsert({
    where: { email: 'teacher1.test@vijiskids.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher1.test@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Teacher One',
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Level 1 Phonics', status: TeacherStatus.ACTIVE } },
    },
    include: { teacher: true },
  });
  const t1Profile = t1User.teacher || (await prisma.teacher.findUnique({ where: { userId: t1User.id } }))!;

  // 3. Teacher 2 (teaches Course B)
  const t2User = await prisma.user.upsert({
    where: { email: 'teacher2.test@vijiskids.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher2.test@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Teacher Two',
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Level 2 Phonics', status: TeacherStatus.ACTIVE } },
    },
    include: { teacher: true },
  });
  const t2Profile = t2User.teacher || (await prisma.teacher.findUnique({ where: { userId: t2User.id } }))!;

  // 4. Parent 1
  const p1User = await prisma.user.upsert({
    where: { email: 'parent1.test@vijiskids.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent1.test@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Parent One',
      role: Role.PARENT,
      parent: { create: { alternatePhone: '9876543210' } },
    },
    include: { parent: true },
  });
  const p1Profile = p1User.parent || (await prisma.parent.findUnique({ where: { userId: p1User.id } }))!;

  // 5. Parent 2
  const p2User = await prisma.user.upsert({
    where: { email: 'parent2.test@vijiskids.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent2.test@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Parent Two',
      role: Role.PARENT,
      parent: { create: { alternatePhone: '9876543211' } },
    },
    include: { parent: true },
  });
  const p2Profile = p2User.parent || (await prisma.parent.findUnique({ where: { userId: p2User.id } }))!;

  // 6. Student 1 (belongs to Parent 1)
  const s1User = await prisma.user.upsert({
    where: { email: 'student1.test@vijiskids.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student1.test@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Student One',
      role: Role.STUDENT,
      student: {
        create: {
          studentIdNumber: 'VKA-TEST-001',
          parentId: p1Profile.id,
          gradeOrLevel: 'LEVEL_1',
          currentStatus: StudentStatus.ACTIVE,
        },
      },
    },
    include: { student: true },
  });
  let s1Profile = s1User.student;
  if (!s1Profile) {
    s1Profile = await prisma.student.upsert({
      where: { userId: s1User.id },
      update: { parentId: p1Profile.id },
      create: {
        studentIdNumber: 'VKA-TEST-001',
        userId: s1User.id,
        parentId: p1Profile.id,
        gradeOrLevel: 'LEVEL_1',
      },
    });
  } else if (!s1Profile.parentId) {
    s1Profile = await prisma.student.update({
      where: { id: s1Profile.id },
      data: { parentId: p1Profile.id },
    });
  }

  // 7. Student 2 (belongs to Parent 2)
  const s2User = await prisma.user.upsert({
    where: { email: 'student2.test@vijiskids.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student2.test@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Student Two',
      role: Role.STUDENT,
      student: {
        create: {
          studentIdNumber: 'VKA-TEST-002',
          parentId: p2Profile.id,
          gradeOrLevel: 'LEVEL_2',
          currentStatus: StudentStatus.ACTIVE,
        },
      },
    },
    include: { student: true },
  });
  let s2Profile = s2User.student;
  if (!s2Profile) {
    s2Profile = await prisma.student.upsert({
      where: { userId: s2User.id },
      update: { parentId: p2Profile.id },
      create: {
        studentIdNumber: 'VKA-TEST-002',
        userId: s2User.id,
        parentId: p2Profile.id,
        gradeOrLevel: 'LEVEL_2',
      },
    });
  } else if (!s2Profile.parentId) {
    s2Profile = await prisma.student.update({
      where: { id: s2Profile.id },
      data: { parentId: p2Profile.id },
    });
  }

  // 8. Courses: Course A taught by Teacher 1; Course B taught by Teacher 2
  const courseA = await prisma.course.upsert({
    where: { code: 'TEST-COURSE-A' },
    update: { teacherId: t1Profile.id },
    create: {
      code: 'TEST-COURSE-A',
      title: 'Course A - Phonics Sounds',
      slug: 'course-a-phonics-sounds',
      level: CourseLevel.BEGINNER,
      fee: 4000,
      teacherId: t1Profile.id,
      isPublished: true,
    },
  });
  courseAId = courseA.id;

  const courseB = await prisma.course.upsert({
    where: { code: 'TEST-COURSE-B' },
    update: { teacherId: t2Profile.id },
    create: {
      code: 'TEST-COURSE-B',
      title: 'Course B - Advanced Phonics',
      slug: 'course-b-advanced-phonics',
      level: CourseLevel.ADVANCED,
      fee: 4500,
      teacherId: t2Profile.id,
      isPublished: true,
    },
  });
  courseBId = courseB.id;

  // 9. Enrollments: Student 1 enrolled in Course A; Student 2 enrolled in Course B
  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: s1Profile.id, courseId: courseA.id } },
    update: { status: EnrollmentStatus.ACTIVE },
    create: { studentId: s1Profile.id, courseId: courseA.id, status: EnrollmentStatus.ACTIVE },
  });

  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: s2Profile.id, courseId: courseB.id } },
    update: { status: EnrollmentStatus.ACTIVE },
    create: { studentId: s2Profile.id, courseId: courseB.id, status: EnrollmentStatus.ACTIVE },
  });

  // 10. Live Classes: Class A for Course A; Class B for Course B
  const now = new Date();
  const classA = await prisma.liveClass.upsert({
    where: { id: 'test-live-class-a' },
    update: { teacherId: t1Profile.id, courseId: courseA.id },
    create: {
      id: 'test-live-class-a',
      courseId: courseA.id,
      teacherId: t1Profile.id,
      title: 'Class A Live Session',
      meetingUrl: 'https://zoom.us/j/111111111',
      platform: 'ZOOM',
      scheduledStart: new Date(now.getTime() + 3600000),
      scheduledEnd: new Date(now.getTime() + 7200000),
      status: LiveClassStatus.SCHEDULED,
    },
  });
  classAId = classA.id;

  const classB = await prisma.liveClass.upsert({
    where: { id: 'test-live-class-b' },
    update: { teacherId: t2Profile.id, courseId: courseB.id },
    create: {
      id: 'test-live-class-b',
      courseId: courseB.id,
      teacherId: t2Profile.id,
      title: 'Class B Live Session',
      meetingUrl: 'https://zoom.us/j/222222222',
      platform: 'ZOOM',
      scheduledStart: new Date(now.getTime() + 3600000),
      scheduledEnd: new Date(now.getTime() + 7200000),
      status: LiveClassStatus.SCHEDULED,
    },
  });
  classBId = classB.id;

  // 11. Assignment for Course A
  const assignmentA = await prisma.assignment.upsert({
    where: { id: 'test-assignment-a' },
    update: { courseId: courseA.id },
    create: {
      id: 'test-assignment-a',
      courseId: courseA.id,
      title: 'Sound Recognition Worksheet 1',
      description: 'Practice 42 phonics sounds',
      maxScore: 100,
    },
  });
  assignmentAId = assignmentA.id;

  // Log in all test users to obtain real JWT access tokens
  console.log('--- Logging in all 7 role personas ---');

  const loginAdmin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@vijiskids.com', password: 'TestAdmin123!' },
  });
  superAdmin = { id: adminUser.id, email: adminUser.email, role: 'SUPER_ADMIN', token: loginAdmin.data.accessToken };

  const loginT1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'teacher1.test@vijiskids.com', password: 'password123' },
  });
  teacher1 = { id: t1User.id, email: t1User.email, role: 'TEACHER', token: loginT1.data.accessToken, profileId: t1Profile.id };

  const loginT2 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'teacher2.test@vijiskids.com', password: 'password123' },
  });
  teacher2 = { id: t2User.id, email: t2User.email, role: 'TEACHER', token: loginT2.data.accessToken, profileId: t2Profile.id };

  const loginP1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'parent1.test@vijiskids.com', password: 'password123' },
  });
  parent1 = { id: p1User.id, email: p1User.email, role: 'PARENT', token: loginP1.data.accessToken, profileId: p1Profile.id };

  const loginP2 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'parent2.test@vijiskids.com', password: 'password123' },
  });
  parent2 = { id: p2User.id, email: p2User.email, role: 'PARENT', token: loginP2.data.accessToken, profileId: p2Profile.id };

  const loginS1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'student1.test@vijiskids.com', password: 'password123' },
  });
  student1 = { id: s1User.id, email: s1User.email, role: 'STUDENT', token: loginS1.data.accessToken, profileId: s1Profile.id };

  const loginS2 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'student2.test@vijiskids.com', password: 'password123' },
  });
  student2 = { id: s2User.id, email: s2User.email, role: 'STUDENT', token: loginS2.data.accessToken, profileId: s2Profile.id };

  console.log('All personas authenticated successfully.');
}

async function runRbacTests() {
  console.log('\n====================================================');
  console.log('🛡️ STARTING ROLE-BASED ACCESS CONTROL & IDOR TEST SUITE');
  console.log('====================================================\n');

  // ---------------------------------------------------------
  // 1. SUPER_ADMIN PERMISSIONS
  // ---------------------------------------------------------
  console.log('--- 1. Testing SUPER_ADMIN Permissions ---');

  // Admin: manage users (list)
  const adminUsers = await api('/api/rbac/admin/users', { token: superAdmin.token });
  assert(adminUsers.status === 200 && Array.isArray(adminUsers.data.data), 'SuperAdmin can list all system users (200 OK)');

  // Admin: view reports overview
  const adminReports = await api('/api/rbac/admin/reports/overview', { token: superAdmin.token });
  assert(adminReports.status === 200 && adminReports.data.data.metrics !== undefined, 'SuperAdmin can view financial/enrollment reports (200 OK)');

  // Admin: view audit logs
  const adminAudit = await api('/api/rbac/admin/audit-logs', { token: superAdmin.token });
  assert(adminAudit.status === 200 && Array.isArray(adminAudit.data.data), 'SuperAdmin can view system audit logs (200 OK)');

  // Admin: list parents
  const adminParents = await api('/api/rbac/admin/parents', { token: superAdmin.token });
  assert(adminParents.status === 200 && Array.isArray(adminParents.data.data), 'SuperAdmin can view all parent accounts (200 OK)');

  // ---------------------------------------------------------
  // 2. TEACHER AUTHORIZATION & BOLA/IDOR BOUNDARIES
  // ---------------------------------------------------------
  console.log('\n--- 2. Testing TEACHER Scoping & IDOR Boundaries ---');

  // Teacher 1: view assigned courses
  const t1Courses = await api('/api/rbac/teacher/courses', { token: teacher1.token });
  assert(
    t1Courses.status === 200 && t1Courses.data.data.some((c: any) => c.id === courseAId),
    'Teacher 1 can view assigned Course A (200 OK)'
  );
  assert(
    !t1Courses.data.data.some((c: any) => c.id === courseBId),
    'Teacher 1 does NOT see unassigned Course B in assigned courses list'
  );

  // Teacher 1: manage lessons for assigned course A
  const t1Lesson = await api(`/api/rbac/teacher/courses/${courseAId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: { title: 'Sound /s/ Phonics Lesson' },
  });
  assert(t1Lesson.status === 201, 'Teacher 1 can create lesson for assigned Course A (201 Created)');

  // IDOR / BOLA CHECK: Teacher 1 attempting to manage lessons for Course B (assigned to Teacher 2)
  const t1CourseBAttack = await api(`/api/rbac/teacher/courses/${courseBId}/lessons`, {
    method: 'POST',
    token: teacher1.token,
    body: { title: 'Hacked Lesson' },
  });
  assert(
    t1CourseBAttack.status === 403,
    'BOLA DEFENSE: Teacher 1 CANNOT create lesson for unassigned Course B (403 Forbidden)'
  );

  // Teacher 1: view enrolled students for assigned courses
  const t1Students = await api('/api/rbac/teacher/students', { token: teacher1.token });
  assert(
    t1Students.status === 200 && t1Students.data.data.some((s: any) => s.id === student1.profileId),
    'Teacher 1 can view Student 1 enrolled in Course A'
  );
  assert(
    !t1Students.data.data.some((s: any) => s.id === student2.profileId),
    'BOLA DEFENSE: Teacher 1 does NOT see Student 2 (Student 2 is outside assigned courses)'
  );

  // IDOR CHECK: Teacher 1 attempting to view Student 2 progress directly
  const t1Student2Progress = await api(`/api/rbac/teacher/students/${student2.profileId}/progress`, {
    token: teacher1.token,
  });
  assert(
    t1Student2Progress.status === 403,
    'IDOR DEFENSE: Teacher 1 CANNOT access Student 2 progress via URL tampering (403 Forbidden)'
  );

  // Teacher 1: record attendance for assigned live class A
  const t1Attendance = await api(`/api/rbac/teacher/classes/${classAId}/attendance`, {
    method: 'POST',
    token: teacher1.token,
    body: { studentId: student1.profileId, status: 'PRESENT' },
  });
  assert(t1Attendance.status === 200, 'Teacher 1 can record attendance for assigned Class A (200 OK)');

  // IDOR CHECK: Teacher 1 attempting to record attendance for Class B (Teacher 2's class)
  const t1ClassBAttack = await api(`/api/rbac/teacher/classes/${classBId}/attendance`, {
    method: 'POST',
    token: teacher1.token,
    body: { studentId: student2.profileId, status: 'PRESENT' },
  });
  assert(
    t1ClassBAttack.status === 403,
    'IDOR DEFENSE: Teacher 1 CANNOT record attendance for Teacher 2 Class B (403 Forbidden)'
  );

  // Teacher attempting to access SuperAdmin-only endpoint
  const t1AdminAttack = await api('/api/rbac/admin/users', { token: teacher1.token });
  assert(t1AdminAttack.status === 403, 'RBAC DEFENSE: Teacher CANNOT access Admin user management (403 Forbidden)');

  // ---------------------------------------------------------
  // 3. PARENT AUTHORIZATION & IDOR BOUNDARIES
  // ---------------------------------------------------------
  console.log('\n--- 3. Testing PARENT Scoping & IDOR Boundaries ---');

  // Parent 1: view own children
  const p1Children = await api('/api/rbac/parent/children', { token: parent1.token });
  assert(
    p1Children.status === 200 && p1Children.data.data.some((c: any) => c.id === student1.profileId),
    'Parent 1 can view registered child Student 1 (200 OK)'
  );
  assert(
    !p1Children.data.data.some((c: any) => c.id === student2.profileId),
    'IDOR DEFENSE: Parent 1 does NOT see Student 2 (Student 2 belongs to Parent 2)'
  );

  // Parent 1: view own child attendance
  const p1Attendance = await api(`/api/rbac/parent/children/${student1.profileId}/attendance`, {
    token: parent1.token,
  });
  assert(p1Attendance.status === 200, 'Parent 1 can view Student 1 attendance (200 OK)');

  // IDOR CHECK: Parent 1 attempting to view Student 2 attendance (Parent 2's child)
  const p1AttackS2 = await api(`/api/rbac/parent/children/${student2.profileId}/attendance`, {
    token: parent1.token,
  });
  assert(
    p1AttackS2.status === 403,
    'IDOR DEFENSE: Parent 1 CANNOT view Student 2 attendance by tampering ID in URL (403 Forbidden)'
  );

  // Parent 1: view invoices
  const p1Invoices = await api('/api/rbac/parent/invoices', { token: parent1.token });
  assert(p1Invoices.status === 200 && Array.isArray(p1Invoices.data.data), 'Parent 1 can view own invoices (200 OK)');

  // Parent attempting to access Teacher-only endpoint
  const p1TeacherAttack = await api('/api/rbac/teacher/courses', { token: parent1.token });
  assert(p1TeacherAttack.status === 403, 'RBAC DEFENSE: Parent CANNOT access Teacher courses endpoint (403 Forbidden)');

  // ---------------------------------------------------------
  // 4. STUDENT AUTHORIZATION & IDOR BOUNDARIES
  // ---------------------------------------------------------
  console.log('\n--- 4. Testing STUDENT Scoping & IDOR Boundaries ---');

  // Student 1: view enrolled courses
  const s1Courses = await api('/api/rbac/student/courses', { token: student1.token });
  assert(
    s1Courses.status === 200 && s1Courses.data.data.some((c: any) => c.id === courseAId),
    'Student 1 can view enrolled Course A (200 OK)'
  );
  assert(
    !s1Courses.data.data.some((c: any) => c.id === courseBId),
    'Student 1 does NOT see Course B in enrolled list (Not enrolled in Course B)'
  );

  // Student 1: view lessons for enrolled Course A
  const s1Lessons = await api(`/api/rbac/student/courses/${courseAId}/lessons`, {
    token: student1.token,
  });
  assert(s1Lessons.status === 200, 'Student 1 can view lessons for enrolled Course A (200 OK)');

  // Student 1: join permitted live classes (only Course A live classes returned)
  const s1Classes = await api('/api/rbac/student/classes', { token: student1.token });
  assert(
    s1Classes.status === 200 && s1Classes.data.data.some((c: any) => c.id === classAId),
    'Student 1 sees permitted live Class A (200 OK)'
  );
  assert(
    !s1Classes.data.data.some((c: any) => c.id === classBId),
    'IDOR DEFENSE: Student 1 does NOT see live Class B (Student 1 is not enrolled in Course B)'
  );

  // Student 1: submit assignment for enrolled Course A
  const s1Submit = await api(`/api/rbac/student/assignments/${assignmentAId}/submit`, {
    method: 'POST',
    token: student1.token,
    body: { submissionText: 'Sound /s/ phonics drill completed.' },
  });
  assert(s1Submit.status === 201, 'Student 1 can submit assignment for enrolled Course A (201 Created)');

  // Student 1: view own progress
  const s1Progress = await api('/api/rbac/student/progress', { token: student1.token });
  assert(s1Progress.status === 200 && s1Progress.data.data.totalSubmissions >= 1, 'Student 1 can view own progress (200 OK)');

  // IDOR CHECK: Student 1 attempting to view Student 2 profile via general /api/students/:id
  const s1TamperStudent2 = await api(`/api/students/${student2.profileId}`, { token: student1.token });
  assert(
    s1TamperStudent2.status === 403,
    'IDOR DEFENSE: Student 1 CANNOT view Student 2 profile by changing ID in URL (403 Forbidden)'
  );

  // Student 1 viewing their OWN profile via /api/students/:id
  const s1OwnProfile = await api(`/api/students/${student1.profileId}`, { token: student1.token });
  assert(s1OwnProfile.status === 200, 'Student 1 CAN view their own student profile via /api/students/:id (200 OK)');

  // Student attempting to access Fees management endpoint
  const s1FeesAttack = await api('/api/fees', { token: student1.token });
  assert(s1FeesAttack.status === 403, 'RBAC DEFENSE: Student CANNOT access Admin Fees ledger (403 Forbidden)');

  // Student attempting to schedule a live class
  const s1ScheduleAttack = await api('/api/classes', {
    method: 'POST',
    token: student1.token,
    body: { className: 'Hacked Class' },
  });
  assert(s1ScheduleAttack.status === 403, 'RBAC DEFENSE: Student CANNOT schedule live classes (403 Forbidden)');

  console.log('\n====================================================');
  console.log('📊 RBAC & IDOR TEST SUMMARY');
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
    console.log(`RBAC Test Server running on ${baseUrl}`);

    try {
      await setupData();
      await runRbacTests();
    } catch (e: any) {
      console.error('RBAC Test Suite Error:', e);
      testsFailed++;
    } finally {
      server.close();
      await prisma.$disconnect();
      process.exit(testsFailed === 0 ? 0 : 1);
    }
  });
}

run();
