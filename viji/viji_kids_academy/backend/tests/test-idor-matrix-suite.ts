import http from 'http';
import bcrypt from 'bcryptjs';
import app from '../src/server';
import { prisma } from '../src/db';
import { 
  Role, 
  StudentStatus, 
  TeacherStatus, 
  CourseLevel, 
  CourseStatus, 
  EnrollmentStatus, 
  LiveClassStatus, 
  LiveClassPlatform,
  PaymentStatus 
} from '@prisma/client';
import { signAccessToken } from '../src/middleware/auth';

let server: http.Server;
let baseUrl: string;

interface Persona {
  id: string;
  email: string;
  role: Role;
  name: string;
  token: string;
  profileId: string;
}

let superAdmin: Persona;
let teacherA: Persona;
let teacherB: Persona;
let parentA: Persona;
let parentB: Persona;
let studentA: Persona;
let studentB: Persona;

let courseAId: string;
let courseBId: string;
let liveClassAId: string;
let liveClassBId: string;
let assignmentAId: string;
let paymentAId: string;
let lessonAId: string;
let lessonBId: string;

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, msg: string, detail?: string) {
  if (condition) {
    testsPassed++;
    console.log(`  ✓ PASS: ${msg}`);
  } else {
    testsFailed++;
    console.error(`  ❌ FAIL: ${msg} ${detail ? `(${detail})` : ''}`);
    throw new Error(msg);
  }
}

async function request(path: string, options: {
  method?: string;
  token?: string;
  body?: any;
} = {}): Promise<{ status: number; body: any; rawText: string }> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  const rawText = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }

  return { status: res.status, body: json, rawText };
}

async function setupFixtures() {
  console.log('--- Setting Up Multi-Tenant Security Fixtures in Neon PostgreSQL ---');
  const passwordHash = await bcrypt.hash('SecurePassword#2026', 10);

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin.matrix@vka.com' },
    update: { role: Role.SUPER_ADMIN },
    create: { email: 'admin.matrix@vka.com', name: 'Super Admin Matrix', passwordHash, role: Role.SUPER_ADMIN }
  });
  superAdmin = {
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role,
    name: adminUser.name,
    token: signAccessToken({ id: adminUser.id, email: adminUser.email, role: 'SUPER_ADMIN', name: adminUser.name }),
    profileId: adminUser.id
  };

  // 2. Teacher A
  const tAUser = await prisma.user.upsert({
    where: { email: 'teacher.a@vka.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher.a@vka.com',
      name: 'Teacher Alpha',
      passwordHash,
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Level 1 Phonics', status: TeacherStatus.ACTIVE } }
    },
    include: { teacher: true }
  });
  const tAProfile = tAUser.teacher || (await prisma.teacher.findUnique({ where: { userId: tAUser.id } }))!;
  teacherA = {
    id: tAUser.id,
    email: tAUser.email,
    role: tAUser.role,
    name: tAUser.name,
    token: signAccessToken({ id: tAUser.id, email: tAUser.email, role: 'TEACHER', name: tAUser.name }),
    profileId: tAProfile.id
  };

  // 3. Teacher B
  const tBUser = await prisma.user.upsert({
    where: { email: 'teacher.b@vka.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher.b@vka.com',
      name: 'Teacher Beta',
      passwordHash,
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Masterclass Phonics', status: TeacherStatus.ACTIVE } }
    },
    include: { teacher: true }
  });
  const tBProfile = tBUser.teacher || (await prisma.teacher.findUnique({ where: { userId: tBUser.id } }))!;
  teacherB = {
    id: tBUser.id,
    email: tBUser.email,
    role: tBUser.role,
    name: tBUser.name,
    token: signAccessToken({ id: tBUser.id, email: tBUser.email, role: 'TEACHER', name: tBUser.name }),
    profileId: tBProfile.id
  };

  // 4. Parent A & Parent B
  const pAUser = await prisma.user.upsert({
    where: { email: 'parent.a@vka.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent.a@vka.com',
      name: 'Parent Alpha',
      passwordHash,
      role: Role.PARENT,
      parent: { create: { city: 'Chennai' } }
    },
    include: { parent: true }
  });
  const pAProfile = pAUser.parent || (await prisma.parent.findUnique({ where: { userId: pAUser.id } }))!;
  parentA = {
    id: pAUser.id,
    email: pAUser.email,
    role: pAUser.role,
    name: pAUser.name,
    token: signAccessToken({ id: pAUser.id, email: pAUser.email, role: 'PARENT', name: pAUser.name }),
    profileId: pAProfile.id
  };

  const pBUser = await prisma.user.upsert({
    where: { email: 'parent.b@vka.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent.b@vka.com',
      name: 'Parent Beta',
      passwordHash,
      role: Role.PARENT,
      parent: { create: { city: 'Coimbatore' } }
    },
    include: { parent: true }
  });
  const pBProfile = pBUser.parent || (await prisma.parent.findUnique({ where: { userId: pBUser.id } }))!;
  parentB = {
    id: pBUser.id,
    email: pBUser.email,
    role: pBUser.role,
    name: pBUser.name,
    token: signAccessToken({ id: pBUser.id, email: pBUser.email, role: 'PARENT', name: pBUser.name }),
    profileId: pBProfile.id
  };

  // 5. Student A (Child of Parent A)
  const sAUser = await prisma.user.upsert({
    where: { email: 'student.a@vka.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student.a@vka.com',
      name: 'Student Alpha',
      passwordHash,
      role: Role.STUDENT,
      student: { create: { studentIdNumber: 'VKA-TEST-STU-A', parentId: pAProfile.id, gradeOrLevel: 'LEVEL_1' } }
    },
    include: { student: true }
  });
  const sAProfile = sAUser.student || (await prisma.student.findUnique({ where: { userId: sAUser.id } }))!;
  studentA = {
    id: sAUser.id,
    email: sAUser.email,
    role: sAUser.role,
    name: sAUser.name,
    token: signAccessToken({ id: sAUser.id, email: sAUser.email, role: 'STUDENT', name: sAUser.name, studentId: sAProfile.id }),
    profileId: sAProfile.id
  };

  // 6. Student B (Child of Parent B)
  const sBUser = await prisma.user.upsert({
    where: { email: 'student.b@vka.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student.b@vka.com',
      name: 'Student Beta',
      passwordHash,
      role: Role.STUDENT,
      student: { create: { studentIdNumber: 'VKA-TEST-STU-B', parentId: pBProfile.id, gradeOrLevel: 'LEVEL_2' } }
    },
    include: { student: true }
  });
  const sBProfile = sBUser.student || (await prisma.student.findUnique({ where: { userId: sBUser.id } }))!;
  studentB = {
    id: sBUser.id,
    email: sBUser.email,
    role: sBUser.role,
    name: sBUser.name,
    token: signAccessToken({ id: sBUser.id, email: sBUser.email, role: 'STUDENT', name: sBUser.name, studentId: sBProfile.id }),
    profileId: sBProfile.id
  };

  // 7. Course A (Taught by Teacher A)
  const courseA = await prisma.course.upsert({
    where: { code: 'VKA-CRSE-A' },
    update: { teacherId: tAProfile.id },
    create: {
      code: 'VKA-CRSE-A',
      title: 'Course Alpha - Level 1',
      slug: 'course-alpha-level-1',
      level: CourseLevel.BEGINNER,
      status: CourseStatus.PUBLISHED,
      fee: 2500,
      teacherId: tAProfile.id,
      isPublished: true
    }
  });
  courseAId = courseA.id;

  // 8. Course B (Taught by Teacher B)
  const courseB = await prisma.course.upsert({
    where: { code: 'VKA-CRSE-B' },
    update: { teacherId: tBProfile.id },
    create: {
      code: 'VKA-CRSE-B',
      title: 'Course Beta - Level 2',
      slug: 'course-beta-level-2',
      level: CourseLevel.INTERMEDIATE,
      status: CourseStatus.PUBLISHED,
      fee: 3500,
      teacherId: tBProfile.id,
      isPublished: true
    }
  });
  courseBId = courseB.id;

  // 9. Enroll Student A into Course A ONLY (NOT in Course B)
  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: sAProfile.id, courseId: courseAId } },
    update: { status: EnrollmentStatus.ACTIVE },
    create: {
      studentId: sAProfile.id,
      courseId: courseAId,
      status: EnrollmentStatus.ACTIVE
    }
  });

  // 10. Enroll Student B into Course B ONLY (NOT in Course A)
  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: sBProfile.id, courseId: courseBId } },
    update: { status: EnrollmentStatus.ACTIVE },
    create: {
      studentId: sBProfile.id,
      courseId: courseBId,
      status: EnrollmentStatus.ACTIVE
    }
  });

  // 11. Live Class A (Course A, Teacher A)
  const liveClassA = await prisma.liveClass.create({
    data: {
      title: 'Live Phonics Interactive A',
      courseId: courseAId,
      teacherId: tAProfile.id,
      platform: LiveClassPlatform.GOOGLE_MEET,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      scheduledStart: new Date(Date.now() + 3600000),
      scheduledEnd: new Date(Date.now() + 7200000),
      status: LiveClassStatus.SCHEDULED
    }
  });
  liveClassAId = liveClassA.id;

  // 12. Live Class B (Course B, Teacher B)
  const liveClassB = await prisma.liveClass.create({
    data: {
      title: 'Live Masterclass B',
      courseId: courseBId,
      teacherId: tBProfile.id,
      platform: LiveClassPlatform.ZOOM,
      meetingUrl: 'https://zoom.us/j/1234567890',
      scheduledStart: new Date(Date.now() + 3600000),
      scheduledEnd: new Date(Date.now() + 7200000),
      status: LiveClassStatus.SCHEDULED
    }
  });
  liveClassBId = liveClassB.id;

  // 13. Assignment in Course A
  const assignmentA = await prisma.assignment.create({
    data: {
      title: 'Alphabet Phonics Sound Worksheet',
      courseId: courseAId,
      description: 'Record sounds and submit work',
      dueDate: new Date(Date.now() + 86400000 * 3),
      maxScore: 100,
      isPublished: true
    }
  });
  assignmentAId = assignmentA.id;

  // 14. Payment record for Student A
  const enrollmentA = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: sAProfile.id, courseId: courseAId } }
  });
  const paymentA = await prisma.payment.create({
    data: {
      userId: pAUser.id,
      enrollmentId: enrollmentA!.id,
      amount: 2500,
      currency: 'INR',
      status: PaymentStatus.COMPLETED,
      invoiceNumber: `INV-${Date.now()}`
    }
  });
  paymentAId = paymentA.id;

  // 15. Modules & Lessons for Course A and Course B
  const moduleA = await prisma.courseModule.create({
    data: {
      courseId: courseAId,
      title: 'Module 1 - Beginner Phonics',
      orderIndex: 1
    }
  });

  const lessonA = await prisma.lesson.create({
    data: {
      moduleId: moduleA.id,
      title: 'Sound Recognition Alpha',
      type: 'VIDEO',
      orderIndex: 1,
      isPublished: true,
      isFreePreview: false
    }
  });
  lessonAId = lessonA.id;

  const moduleB = await prisma.courseModule.create({
    data: {
      courseId: courseBId,
      title: 'Module 1 - Intermediate Phonics',
      orderIndex: 1
    }
  });

  const lessonB = await prisma.lesson.create({
    data: {
      moduleId: moduleB.id,
      title: 'Private Lesson in Course B',
      type: 'VIDEO',
      orderIndex: 1,
      isPublished: true,
      isFreePreview: false
    }
  });
  lessonBId = lessonB.id;

  console.log('✓ All multi-tenant test fixtures configured.');
}

async function runIdorMatrixSuite() {
  console.log('\n=================================================================');
  console.log('🛡️ LAYER 2: MULTI-TENANT IDOR, BOLA & ACCESS CONTROL TEST MATRIX');
  console.log('=================================================================\n');

  server = app.listen(0);
  const address = server.address() as any;
  baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await setupFixtures();

    // =========================================================================
    // 1. COURSE ACCESS & STUDENT ENROLLMENT ISOLATION
    // Scenario: Student A cannot access Student B's course data
    // =========================================================================
    console.log('\n--- 1. Course Access & Student Enrollment Isolation ---');
    {
      // Allowed: Student A accesses Course A (enrolled)
      const allowedRes = await request(`/api/courses/${courseAId}`, {
        token: studentA.token
      });
      assert(allowedRes.status === 200, 'Student A can access enrolled Course A details (200 OK)');

      // Allowed: Student A accesses enrolled Lesson in Course A
      const allowedLessonRes = await request(`/api/lessons/${lessonAId}`, {
        token: studentA.token
      });
      assert(allowedLessonRes.status === 200, 'Student A can access enrolled Lesson A (200 OK)');

      // Denied: Student A attempts to access private Lesson in Course B (unenrolled)
      const deniedLessonRes = await request(`/api/lessons/${lessonBId}`, {
        token: studentA.token
      });
      assert(
        deniedLessonRes.status === 403,
        'IDOR DEFENSE: Student A CANNOT access lesson from unenrolled Course B (403 Forbidden)'
      );

      // Denied: Student A attempts to view Student B's student profile directly
      const stuBProfileAttempt = await request(`/api/students/${studentB.profileId}`, {
        token: studentA.token
      });
      assert(
        stuBProfileAttempt.status === 403,
        'IDOR DEFENSE: Student A CANNOT view Student B profile (403 Forbidden)'
      );
    }

    // =========================================================================
    // 2. PARENT-CHILD ISOLATION
    // Scenario: Parent A cannot access Parent B's children
    // =========================================================================
    console.log('\n--- 2. Parent-Child Privacy & IDOR Boundaries ---');
    {
      // Allowed: Parent A accesses linked Child (Student A)
      const parentAllowed = await request(`/api/parent/children/${studentA.profileId}/dashboard`, {
        token: parentA.token
      });
      assert(parentAllowed.status === 200, 'Parent A can access own child (Student A) dashboard (200 OK)');

      // Denied: Parent A attempts to access Student B (Parent B's child)
      const parentIdorAttack = await request(`/api/parent/children/${studentB.profileId}/dashboard`, {
        token: parentA.token
      });
      assert(
        parentIdorAttack.status === 403,
        'IDOR DEFENSE: Parent A CANNOT access Parent B child data (403 IDOR_VIOLATION)'
      );

      // Denied: Parent A attempts to view Student B attendance
      const parentBAttendanceAttack = await request(`/api/parent/children/${studentB.profileId}/attendance`, {
        token: parentA.token
      });
      assert(
        parentBAttendanceAttack.status === 403,
        'IDOR DEFENSE: Parent A CANNOT view Parent B child attendance (403 Forbidden)'
      );
    }

    // =========================================================================
    // 3. TEACHER COURSE OWNERSHIP & BOLA BOUNDARIES
    // Scenario: Teacher A cannot edit Teacher B's course
    // =========================================================================
    console.log('\n--- 3. Teacher Ownership & BOLA Boundaries ---');
    {
      // Allowed: Teacher A updates Course A (assigned to Teacher A)
      const tAUpdate = await request(`/api/courses/${courseAId}`, {
        method: 'PATCH',
        token: teacherA.token,
        body: { description: 'Updated description by assigned Teacher A' }
      });
      assert(tAUpdate.status === 200, 'Teacher A can edit assigned Course A (200 OK)');

      // Denied: Teacher A attempts to edit Course B (assigned to Teacher B)
      const tAAttackCourseB = await request(`/api/courses/${courseBId}`, {
        method: 'PATCH',
        token: teacherA.token,
        body: { description: 'Hacked by unauthorized teacher' }
      });
      assert(
        tAAttackCourseB.status === 403,
        'BOLA DEFENSE: Teacher A CANNOT edit Teacher B course (403 Forbidden)'
      );

      // Denied: Teacher A attempts to add a module to Teacher B's Course B
      const tAAttackModule = await request(`/api/courses/${courseBId}/modules`, {
        method: 'POST',
        token: teacherA.token,
        body: { title: 'Unauthorized Module Injection' }
      });
      assert(
        tAAttackModule.status === 403,
        'BOLA DEFENSE: Teacher A CANNOT create module in Course B (403 Forbidden)'
      );
    }

    // =========================================================================
    // 4. LIVE CLASS CREATION & DELETION RESTRICTIONS
    // Scenario: Student cannot create/delete a live class
    // =========================================================================
    console.log('\n--- 4. Live Class Authorization Restrictions ---');
    {
      // Denied: Student attempts to create a live class
      const studentCreateLive = await request('/api/live-classes', {
        method: 'POST',
        token: studentA.token,
        body: {
          title: 'Student Attempted Live Class',
          courseId: courseAId,
          platform: 'GOOGLE_MEET',
          meetingUrl: 'https://meet.google.com/malicious-link',
          scheduledStart: new Date().toISOString(),
          scheduledEnd: new Date(Date.now() + 3600000).toISOString()
        }
      });
      assert(
        studentCreateLive.status === 403,
        'RBAC DEFENSE: Student CANNOT create a live class (403 Forbidden)'
      );

      // Denied: Student attempts to delete Live Class A
      const studentDeleteLive = await request(`/api/live-classes/${liveClassAId}`, {
        method: 'DELETE',
        token: studentA.token
      });
      assert(
        studentDeleteLive.status === 403,
        'RBAC DEFENSE: Student CANNOT delete a live class (403 Forbidden)'
      );

      // Denied: Teacher A attempts to delete Teacher B's live class
      const teacherDeleteB = await request(`/api/live-classes/${liveClassBId}`, {
        method: 'DELETE',
        token: teacherA.token
      });
      assert(
        teacherDeleteB.status === 403,
        'BOLA DEFENSE: Teacher A CANNOT delete Teacher B live class (403 Forbidden)'
      );

      // Allowed: Student A joins enrolled Class A
      const studentJoinA = await request(`/api/live-classes/${liveClassAId}/join`, {
        token: studentA.token
      });
      assert(studentJoinA.status === 200, 'Student A can join enrolled Live Class A (200 OK)');

      // Denied: Student A attempts to join unenrolled Class B
      const studentJoinB = await request(`/api/live-classes/${liveClassBId}/join`, {
        token: studentA.token
      });
      assert(
        studentJoinB.status === 403,
        'IDOR DEFENSE: Student A CANNOT join unenrolled Live Class B (403 Forbidden)'
      );
    }

    // =========================================================================
    // 5. PAYMENT INTEGRITY & FINANCIAL DEFENSE
    // Scenario: Student cannot modify payment amount or status
    // =========================================================================
    console.log('\n--- 5. Payment Integrity & Financial Tampering Defense ---');
    {
      // Denied: Student attempts to alter payment status or amount
      const studentTamperPayment = await request(`/api/fees/${paymentAId}`, {
        method: 'PATCH',
        token: studentA.token,
        body: { status: 'PAID', amount: 0 }
      });
      assert(
        studentTamperPayment.status === 403,
        'RBAC DEFENSE: Student CANNOT modify payment or fee ledger (403 Forbidden)'
      );

      // Denied: Teacher attempts to modify payment status or refund
      const teacherTamperPayment = await request(`/api/fees/${paymentAId}`, {
        method: 'PATCH',
        token: teacherA.token,
        body: { status: 'REFUNDED' }
      });
      assert(
        teacherTamperPayment.status === 403,
        'RBAC DEFENSE: Teacher CANNOT modify fee ledger or trigger refunds (403 Forbidden)'
      );

      // Allowed: Admin can update payment record
      const adminUpdatePayment = await request(`/api/fees/${paymentAId}`, {
        method: 'PATCH',
        token: superAdmin.token,
        body: { status: 'COMPLETED' }
      });
      assert(adminUpdatePayment.status === 200, 'Admin can modify fee records (200 OK)');
    }

    // =========================================================================
    // 6. ATTENDANCE TAMPERING PREVENTION
    // =========================================================================
    console.log('\n--- 6. Attendance Modification IDOR Defense ---');
    {
      // Denied: Student attempts to mark attendance
      const studentMarkAttendance = await request(`/api/attendance/classes/${liveClassAId}/mark`, {
        method: 'POST',
        token: studentA.token,
        body: { studentId: studentA.profileId, status: 'PRESENT' }
      });
      assert(
        studentMarkAttendance.status === 403,
        'RBAC DEFENSE: Student CANNOT mark attendance (403 Forbidden)'
      );

      // Denied: Teacher A attempts to mark attendance for Teacher B class
      const teacherCrossAttendance = await request(`/api/attendance/classes/${liveClassBId}/mark`, {
        method: 'POST',
        token: teacherA.token,
        body: { studentId: studentB.profileId, status: 'PRESENT' }
      });
      assert(
        teacherCrossAttendance.status === 403,
        'BOLA DEFENSE: Teacher A CANNOT record attendance for Teacher B class (403 Forbidden)'
      );

      // Allowed: Teacher A marks attendance for assigned Live Class A
      const teacherMarkOwn = await request(`/api/attendance/classes/${liveClassAId}/mark`, {
        method: 'POST',
        token: teacherA.token,
        body: { studentId: studentA.profileId, status: 'PRESENT' }
      });
      assert(
        teacherMarkOwn.status === 200,
        'Teacher A can mark attendance for assigned class (200 OK)'
      );
    }

    // =========================================================================
    // 7. ASSIGNMENT & GRADING INTEGRITY
    // =========================================================================
    console.log('\n--- 7. Assignment & Grading Integrity ---');
    {
      // Denied: Student attempts to grade assignment
      const studentGradeAttempt = await request('/api/assignments/submissions/any-sub-id/grade', {
        method: 'POST',
        token: studentA.token,
        body: { score: 100 }
      });
      assert(
        studentGradeAttempt.status === 403,
        'RBAC DEFENSE: Student CANNOT grade assignments (403 Forbidden)'
      );
    }

    // =========================================================================
    // 8. NOTIFICATIONS PRIVACY ISOLATION
    // =========================================================================
    console.log('\n--- 8. Notifications Isolation ---');
    {
      // Create test notification for Student B
      const notifB = await prisma.notification.create({
        data: {
          userId: studentB.id,
          type: 'GENERAL',
          title: 'Private Notice for Student B',
          message: 'Top secret student data'
        }
      });

      // Denied: Student A attempts to mark Student B's notification as read
      const studentAMarkB = await request(`/api/notifications/${notifB.id}/read`, {
        method: 'PATCH',
        token: studentA.token
      });
      assert(
        studentAMarkB.status === 403 || studentAMarkB.status === 404,
        'IDOR DEFENSE: Student A CANNOT mark Student B notification as read (403/404 Forbidden)'
      );
    }

    // =========================================================================
    // 9. FILE UPLOADS & DOWNLOADS ISOLATION
    // =========================================================================
    console.log('\n--- 9. Learning Materials & File Download IDOR Defense ---');
    {
      // Create private uploaded file in Course B
      const fileB = await prisma.uploadedFile.create({
        data: {
          originalName: 'CourseB_Test_Material.pdf',
          sanitizedName: 'CourseB_Test_Material.pdf',
          storageKey: `courseb-test-${Date.now()}.pdf`,
          fileCategory: 'PDF',
          storagePath: 'storage/uploads/courseb-test.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          uploaderId: teacherB.id,
          courseId: courseBId
        }
      });

      // Denied: Student A attempts to download file from unenrolled Course B
      const stuADownloadB = await request(`/api/files/${fileB.id}/download`, {
        token: studentA.token
      });
      assert(
        stuADownloadB.status === 403,
        'IDOR DEFENSE: Student A CANNOT download private files from unenrolled Course B (403 Forbidden)'
      );
    }

    // =========================================================================
    // 10. FRONTEND ROUTE BYPASSING DEFENSE
    // Scenario: Direct backend API access without tokens or with mismatched role
    // =========================================================================
    console.log('\n--- 10. Frontend Route Bypass Resistance ---');
    {
      // Attacker attempts direct call to admin endpoints without token
      const bypassNoToken = await request('/api/admin/audit-logs');
      assert(
        bypassNoToken.status === 401,
        'BACKEND ENFORCEMENT: Direct call without token rejected with 401'
      );

      // Student token used to call Super Admin endpoint
      const studentAdminBypass = await request('/api/admin/audit-logs', {
        token: studentA.token
      });
      assert(
        studentAdminBypass.status === 403,
        'BACKEND ENFORCEMENT: Student token cannot access admin routes (403 Forbidden)'
      );

      // Teacher token used to call Super Admin audit logs
      const teacherAdminBypass = await request('/api/admin/audit-logs', {
        token: teacherA.token
      });
      assert(
        teacherAdminBypass.status === 403,
        'BACKEND ENFORCEMENT: Teacher token cannot access admin audit logs (403 Forbidden)'
      );
    }

  } finally {
    if (server) {
      server.close();
    }
    await prisma.$disconnect();
  }

  console.log('\n=============================================');
  console.log(`TOTAL IDOR MATRIX TESTS: ${testsPassed + testsFailed}`);
  console.log(`PASSED:                  ${testsPassed}`);
  console.log(`FAILED:                  ${testsFailed}`);
  console.log('=============================================\n');

  if (testsFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runIdorMatrixSuite().catch((err) => {
  console.error('Fatal IDOR matrix test error:', err);
  process.exit(1);
});
