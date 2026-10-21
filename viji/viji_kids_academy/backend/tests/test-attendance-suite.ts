import app from '../src/server';
import { prisma } from '../src/db';
import { Role, LiveClassPlatform, LiveClassStatus, AttendanceStatus } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-32-chars-long-12345';

interface TestUser {
  id: string;
  email: string;
  name: string;
  role: Role;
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
let student2: TestUser;
let parent1: TestUser;
let parent2: TestUser;

let courseAId: string;
let courseBId: string;
let liveClassAId: string;
let liveClassBId: string;
let student1ProfileId: string;
let student2ProfileId: string;
let parent1ProfileId: string;
let parent2ProfileId: string;


function signToken(user: { id: string; email: string; role: Role; name?: string }): string {
  return jwt.sign(
    {
      id: user.id,
      sub: user.id,
      email: user.email,
      role: user.role,
      
      name: user.name || 'Test User',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function request(
  method: string,
  path: string,
  token?: string,
  body?: any
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(
      url,
      {
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsedBody;
          try {
            parsedBody = JSON.parse(data);
          } catch {
            parsedBody = data;
          }
          resolve({ status: res.statusCode || 500, body: parsedBody });
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${testName}${detail ? ` - ${detail}` : ''}`);
  }
}

async function setupTestData() {
  console.log('--- Setting up Attendance Test Fixtures ---');

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin-att-test@vijiphonics.com' },
    update: { role: Role.SUPER_ADMIN },
    create: {
      email: 'admin-att-test@vijiphonics.com',
      name: 'Attendance Admin',
      passwordHash: 'dummy-hash',
      role: Role.SUPER_ADMIN,
    },
  });
  superAdmin = {
    id: adminUser.id,
    email: adminUser.email,
    name: adminUser.name,
    role: adminUser.role,
    token: signToken(adminUser),
  };

  // 2. Teacher 1
  const t1User = await prisma.user.upsert({
    where: { email: 'teacher1-att-test@vijiphonics.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher1-att-test@vijiphonics.com',
      name: 'Teacher One Attendance',
      passwordHash: 'dummy-hash',
      role: Role.TEACHER,
    },
  });
  const t1Profile = await prisma.teacher.upsert({
    where: { userId: t1User.id },
    update: {},
    create: { userId: t1User.id, specialization: 'Phonics Foundations' },
  });
  teacher1 = {
    id: t1User.id,
    email: t1User.email,
    name: t1User.name,
    role: t1User.role,
    token: signToken(t1User),
    profileId: t1Profile.id,
  };

  // 3. Teacher 2
  const t2User = await prisma.user.upsert({
    where: { email: 'teacher2-att-test@vijiphonics.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher2-att-test@vijiphonics.com',
      name: 'Teacher Two Attendance',
      passwordHash: 'dummy-hash',
      role: Role.TEACHER,
    },
  });
  const t2Profile = await prisma.teacher.upsert({
    where: { userId: t2User.id },
    update: {},
    create: { userId: t2User.id, specialization: 'Advanced Phonics' },
  });
  teacher2 = {
    id: t2User.id,
    email: t2User.email,
    name: t2User.name,
    role: t2User.role,
    token: signToken(t2User),
    profileId: t2Profile.id,
  };

  // 4. Parent 1 & 2
  const p1User = await prisma.user.upsert({
    where: { email: 'parent1-att-test@vijiphonics.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent1-att-test@vijiphonics.com',
      name: 'Parent One Attendance',
      passwordHash: 'dummy-hash',
      role: Role.PARENT,
    },
  });
  const p1Profile = await prisma.parent.upsert({
    where: { userId: p1User.id },
    update: {},
    create: { userId: p1User.id },
  });
  parent1ProfileId = p1Profile.id;
  parent1 = {
    id: p1User.id,
    email: p1User.email,
    name: p1User.name,
    role: p1User.role,
    token: signToken(p1User),
    profileId: p1Profile.id,
  };

  const p2User = await prisma.user.upsert({
    where: { email: 'parent2-att-test@vijiphonics.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent2-att-test@vijiphonics.com',
      name: 'Parent Two Attendance',
      passwordHash: 'dummy-hash',
      role: Role.PARENT,
    },
  });
  const p2Profile = await prisma.parent.upsert({
    where: { userId: p2User.id },
    update: {},
    create: { userId: p2User.id },
  });
  parent2ProfileId = p2Profile.id;
  parent2 = {
    id: p2User.id,
    email: p2User.email,
    name: p2User.name,
    role: p2User.role,
    token: signToken(p2User),
    profileId: p2Profile.id,
  };

  // 5. Student 1 (child of Parent 1)
  const s1User = await prisma.user.upsert({
    where: { email: 'student1-att-test@vijiphonics.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student1-att-test@vijiphonics.com',
      name: 'Little Johnny Attendance',
      passwordHash: 'dummy-hash',
      role: Role.STUDENT,
    },
  });
  const s1Profile = await prisma.student.upsert({
    where: { userId: s1User.id },
    update: { parentId: parent1ProfileId },
    create: {
      userId: s1User.id,
      studentIdNumber: 'ATT-STU-001',
      parentId: parent1ProfileId,
      gradeOrLevel: 'Level 1',
    },
  });
  student1ProfileId = s1Profile.id;
  student1 = {
    id: s1User.id,
    email: s1User.email,
    name: s1User.name,
    role: s1User.role,
    token: signToken(s1User),
    profileId: s1Profile.id,
  };

  // 6. Student 2 (child of Parent 2)
  const s2User = await prisma.user.upsert({
    where: { email: 'student2-att-test@vijiphonics.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student2-att-test@vijiphonics.com',
      name: 'Little Sally Attendance',
      passwordHash: 'dummy-hash',
      role: Role.STUDENT,
    },
  });
  const s2Profile = await prisma.student.upsert({
    where: { userId: s2User.id },
    update: { parentId: parent2ProfileId },
    create: {
      userId: s2User.id,
      studentIdNumber: 'ATT-STU-002',
      parentId: parent2ProfileId,
      gradeOrLevel: 'Level 2',
    },
  });
  student2ProfileId = s2Profile.id;
  student2 = {
    id: s2User.id,
    email: s2User.email,
    name: s2User.name,
    role: s2User.role,
    token: signToken(s2User),
    profileId: s2Profile.id,
  };

  // 7. Course A (Teacher 1) and Course B (Teacher 2)
  const courseA = await prisma.course.upsert({
    where: { code: 'ATT-CRS-A' },
    update: { teacherId: teacher1.profileId },
    create: {
      code: 'ATT-CRS-A',
      title: 'Course A Attendance Basics',
      slug: 'course-a-attendance-basics',
      teacherId: teacher1.profileId,
      fee: 2999,
      isPublished: true,
    },
  });
  courseAId = courseA.id;

  const courseB = await prisma.course.upsert({
    where: { code: 'ATT-CRS-B' },
    update: { teacherId: teacher2.profileId },
    create: {
      code: 'ATT-CRS-B',
      title: 'Course B Attendance Advanced',
      slug: 'course-b-attendance-advanced',
      teacherId: teacher2.profileId,
      fee: 3999,
      isPublished: true,
    },
  });
  courseBId = courseB.id;

  // 8. Enrollments: Student 1 -> Course A, Student 2 -> Course B
  await prisma.enrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student1ProfileId,
        courseId: courseAId,
      },
    },
    update: { status: 'ACTIVE' },
    create: {
      studentId: student1ProfileId,
      courseId: courseAId,
      status: 'ACTIVE',
    },
  });

  await prisma.enrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student2ProfileId,
        courseId: courseBId,
      },
    },
    update: { status: 'ACTIVE' },
    create: {
      studentId: student2ProfileId,
      courseId: courseBId,
      status: 'ACTIVE',
    },
  });

  // 9. Live Classes: LiveClass A (Teacher 1), LiveClass B (Teacher 2)
  const classA = await prisma.liveClass.create({
    data: {
      courseId: courseAId,
      teacherId: teacher1.profileId,
      title: 'Live Session A - Vowel Sounds',
      platform: LiveClassPlatform.ZOOM,
      meetingUrl: 'https://zoom.us/j/1112223334',
      scheduledStart: new Date(Date.now() + 3600000),
      scheduledEnd: new Date(Date.now() + 7200000),
      status: LiveClassStatus.SCHEDULED,
    },
  });
  liveClassAId = classA.id;

  const classB = await prisma.liveClass.create({
    data: {
      courseId: courseBId,
      teacherId: teacher2.profileId,
      title: 'Live Session B - Consonant Blends',
      platform: LiveClassPlatform.GOOGLE_MEET,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      scheduledStart: new Date(Date.now() + 3600000),
      scheduledEnd: new Date(Date.now() + 7200000),
      status: LiveClassStatus.SCHEDULED,
    },
  });
  liveClassBId = classB.id;

  console.log('✓ Test fixtures configured successfully.');
}

async function runTests() {
  console.log('\n=== ATTENDANCE MANAGEMENT SUITE STARTING ===\n');

  let attendanceRecordAId: string = '';

  // ----------------------------------------------------
  // TEST GROUP 1: Class Roster for Roll Call
  // ----------------------------------------------------
  console.log('--- Test Group 1: Live Class Roster for Roll Call ---');

  // 1.1 Teacher 1 can fetch roster for assigned LiveClass A
  const res1 = await request('GET', `/api/attendance/classes/${liveClassAId}/roster`, teacher1.token);
  assert(res1.status === 200, 'Teacher 1 fetches roster for assigned LiveClass A (200 OK)');
  assert(res1.body.success === true && res1.body.data.roster.length === 1, 'Roster contains enrolled Student 1');
  assert(res1.body.data.roster[0].studentName === 'Little Johnny Attendance', 'Student name is correct');

  // 1.2 Teacher 1 BOLA DEFENSE: Cannot fetch roster for unassigned LiveClass B
  const res2 = await request('GET', `/api/attendance/classes/${liveClassBId}/roster`, teacher1.token);
  assert(
    res2.status === 403 && res2.body.code === 'BOLA_VIOLATION',
    'Teacher 1 is blocked from unassigned LiveClass B roster (403 BOLA_VIOLATION)'
  );

  // 1.3 Student is blocked from fetching class roster
  const res3 = await request('GET', `/api/attendance/classes/${liveClassAId}/roster`, student1.token);
  assert(res3.status === 403, 'Student is blocked from fetching class roster (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 2: Marking Attendance & Audit Logging
  // ----------------------------------------------------
  console.log('\n--- Test Group 2: Marking Attendance & Audit Logging ---');

  // 2.1 Teacher 1 marks Student 1 as PRESENT in LiveClass A
  const resMark = await request('POST', `/api/attendance/classes/${liveClassAId}/mark`, teacher1.token, {
    records: [
      {
        studentId: student1ProfileId,
        status: AttendanceStatus.PRESENT,
        notes: 'Active participant in vowel drills',
      },
    ],
  });
  assert(resMark.status === 200, 'Teacher 1 marks Student 1 as PRESENT (200 OK)');
  assert(resMark.body.success === true && resMark.body.count === 1, 'Attendance record created');
  attendanceRecordAId = resMark.body.data[0].id;

  // 2.2 Verify Audit Log was recorded for attendance creation
  const auditLogCreate = await prisma.auditLog.findFirst({
    where: {
      entityType: 'Attendance',
      entityId: attendanceRecordAId,
      action: 'ATTENDANCE_RECORD_CREATED',
    },
  });
  assert(!!auditLogCreate, 'AuditLog entry created with action ATTENDANCE_RECORD_CREATED');
  assert(
    (auditLogCreate?.details as any)?.newStatus === AttendanceStatus.PRESENT,
    'AuditLog details contain newStatus PRESENT'
  );

  // 2.3 Teacher 1 BOLA DEFENSE: Cannot mark attendance for unassigned LiveClass B
  const resMarkBola = await request('POST', `/api/attendance/classes/${liveClassBId}/mark`, teacher1.token, {
    records: [
      {
        studentId: student2ProfileId,
        status: AttendanceStatus.PRESENT,
      },
    ],
  });
  assert(
    resMarkBola.status === 403 && resMarkBola.body.code === 'BOLA_VIOLATION',
    'Teacher 1 BOLA defense blocks marking attendance for LiveClass B (403 BOLA_VIOLATION)'
  );

  // 2.4 Student cannot mark attendance
  const resStudentMark = await request('POST', `/api/attendance/classes/${liveClassAId}/mark`, student1.token, {
    records: [{ studentId: student1ProfileId, status: AttendanceStatus.PRESENT }],
  });
  assert(resStudentMark.status === 403, 'Student cannot mark attendance (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 3: Editing Attendance & BOLA Defense
  // ----------------------------------------------------
  console.log('\n--- Test Group 3: Editing Attendance & BOLA Defense ---');

  // 3.1 Teacher 1 updates Student 1 attendance to LATE
  const resEdit = await request('PATCH', `/api/attendance/${attendanceRecordAId}`, teacher1.token, {
    status: AttendanceStatus.LATE,
    notes: 'Arrived 10 minutes late due to network glitch',
  });
  assert(resEdit.status === 200, 'Teacher 1 updates attendance to LATE (200 OK)');
  assert(resEdit.body.data.status === AttendanceStatus.LATE, 'Status is updated to LATE');

  // 3.2 Verify Audit Log for edit
  const auditLogEdit = await prisma.auditLog.findFirst({
    where: {
      entityType: 'Attendance',
      entityId: attendanceRecordAId,
      action: 'ATTENDANCE_MODIFIED',
    },
  });
  assert(!!auditLogEdit, 'AuditLog entry created with action ATTENDANCE_MODIFIED');
  assert(
    (auditLogEdit?.details as any)?.oldStatus === AttendanceStatus.PRESENT &&
      (auditLogEdit?.details as any)?.newStatus === AttendanceStatus.LATE,
    'AuditLog records status change from PRESENT to LATE'
  );

  // 3.3 Teacher 2 BOLA DEFENSE: Cannot edit Teacher 1's attendance record
  const resEditBola = await request('PATCH', `/api/attendance/${attendanceRecordAId}`, teacher2.token, {
    status: AttendanceStatus.ABSENT,
  });
  assert(
    resEditBola.status === 403 && resEditBola.body.code === 'BOLA_VIOLATION',
    'Teacher 2 BOLA defense blocks editing Teacher 1 class attendance (403 BOLA_VIOLATION)'
  );

  // 3.4 Student cannot edit attendance
  const resStudentEdit = await request('PATCH', `/api/attendance/${attendanceRecordAId}`, student1.token, {
    status: AttendanceStatus.PRESENT,
  });
  assert(resStudentEdit.status === 403, 'Student cannot edit attendance (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 4: Admin Capabilities
  // ----------------------------------------------------
  console.log('\n--- Test Group 4: Admin Capabilities ---');

  // 4.1 Admin can view all attendance
  const resAdminList = await request('GET', '/api/attendance', superAdmin.token);
  assert(resAdminList.status === 200, 'Admin views all attendance records (200 OK)');
  assert(resAdminList.body.data.length >= 1, 'Admin sees attendance records in the system');

  // 4.2 Admin can edit any attendance record
  const resAdminEdit = await request('PATCH', `/api/attendance/${attendanceRecordAId}`, superAdmin.token, {
    status: AttendanceStatus.EXCUSED,
    notes: 'Excused by admin upon medical note verification',
  });
  assert(resAdminEdit.status === 200, 'Admin can edit any attendance record to EXCUSED (200 OK)');
  assert(resAdminEdit.body.data.status === AttendanceStatus.EXCUSED, 'Status is updated to EXCUSED');

  // 4.3 Admin can view attendance reports
  const resReports = await request('GET', '/api/attendance/reports', superAdmin.token);
  assert(resReports.status === 200, 'Admin views attendance reports (200 OK)');
  assert(resReports.body.data.overall !== undefined, 'Reports include overall metrics');
  assert(Array.isArray(resReports.body.data.courses), 'Reports include course breakdown');

  // 4.4 Admin can view attendance audit logs
  const resAuditLogs = await request('GET', '/api/attendance/audit-logs', superAdmin.token);
  assert(resAuditLogs.status === 200, 'Admin views attendance audit logs (200 OK)');
  assert(resAuditLogs.body.data.length >= 2, 'Audit logs contains attendance modifications');

  // 4.5 Teacher cannot view audit logs
  const resTeacherAudit = await request('GET', '/api/attendance/audit-logs', teacher1.token);
  assert(resTeacherAudit.status === 403, 'Teacher cannot view attendance audit logs (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 5: Student Attendance & Percentage
  // ----------------------------------------------------
  console.log('\n--- Test Group 5: Student Attendance & Percentage ---');

  // 5.1 Student 1 views own attendance
  const resMyAtt = await request('GET', '/api/attendance/my-attendance', student1.token);
  assert(resMyAtt.status === 200, 'Student views own attendance (200 OK)');
  assert(resMyAtt.body.data.summary !== undefined, 'Student response includes summary');
  assert(resMyAtt.body.data.summary.totalSessions === 1, 'Total sessions is 1');
  assert(resMyAtt.body.data.summary.excused === 1, 'Excused count is 1');
  assert(resMyAtt.body.data.summary.attendanceRate === 100, 'Attendance rate is 100% (Excused counts as present)');

  // 5.2 Student 1 cannot view Student 2 attendance (IDOR Defense)
  const resStudentIdor = await request('GET', `/api/attendance/students/${student2ProfileId}`, student1.token);
  assert(
    resStudentIdor.status === 403 && resStudentIdor.body.code === 'IDOR_VIOLATION',
    'Student 1 blocked from Student 2 attendance (403 IDOR_VIOLATION)'
  );

  // ----------------------------------------------------
  // TEST GROUP 6: Parent Attendance & IDOR Defense
  // ----------------------------------------------------
  console.log('\n--- Test Group 6: Parent Attendance & IDOR Defense ---');

  // 6.1 Parent 1 views child (Student 1) attendance
  const resParent1 = await request('GET', `/api/attendance/students/${student1ProfileId}`, parent1.token);
  assert(resParent1.status === 200, 'Parent 1 views Student 1 attendance (200 OK)');
  assert(resParent1.body.data.student.id === student1ProfileId, 'Child profile returned');
  assert(resParent1.body.data.summary.attendanceRate === 100, 'Child attendance rate is 100%');

  // 6.2 Parent 1 attempts to view Student 2 (another parent child) - IDOR DEFENSE
  const resParentBola = await request('GET', `/api/attendance/students/${student2ProfileId}`, parent1.token);
  assert(
    resParentBola.status === 403 && resParentBola.body.code === 'IDOR_VIOLATION',
    'Parent 1 blocked from viewing non-child Student 2 attendance (403 IDOR_VIOLATION)'
  );

  // 6.3 Parent cannot mark or edit attendance
  const resParentMark = await request('POST', `/api/attendance/classes/${liveClassAId}/mark`, parent1.token, {
    records: [{ studentId: student1ProfileId, status: AttendanceStatus.PRESENT }],
  });
  assert(resParentMark.status === 403, 'Parent cannot mark attendance (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 7: Attendance Percentage Edge Cases
  // ----------------------------------------------------
  console.log('\n--- Test Group 7: Attendance Percentage Calculation ---');

  // Reset Student 1 to ABSENT to verify rate drops
  await request('PATCH', `/api/attendance/${attendanceRecordAId}`, superAdmin.token, {
    status: AttendanceStatus.ABSENT,
  });

  const resStudentAbsent = await request('GET', '/api/attendance/my-attendance', student1.token);
  assert(resStudentAbsent.body.data.summary.attendanceRate === 0, 'Attendance rate is 0% when ABSENT (1 session)');

  // Set Student 1 to LATE to verify 50% rate
  await request('PATCH', `/api/attendance/${attendanceRecordAId}`, superAdmin.token, {
    status: AttendanceStatus.LATE,
  });

  const resStudentLate = await request('GET', '/api/attendance/my-attendance', student1.token);
  assert(resStudentLate.body.data.summary.attendanceRate === 50, 'Attendance rate is 50% when LATE (1 session)');

  // Set Student 1 to PRESENT to verify 100% rate
  await request('PATCH', `/api/attendance/${attendanceRecordAId}`, superAdmin.token, {
    status: AttendanceStatus.PRESENT,
  });

  const resStudentPresent = await request('GET', '/api/attendance/my-attendance', student1.token);
  assert(resStudentPresent.body.data.summary.attendanceRate === 100, 'Attendance rate is 100% when PRESENT (1 session)');

  // Clean up test live classes and records
  console.log('\n--- Cleaning up test records ---');
  await prisma.attendance.deleteMany({
    where: { liveClassId: { in: [liveClassAId, liveClassBId] } },
  });
  await prisma.liveClass.deleteMany({
    where: { id: { in: [liveClassAId, liveClassBId] } },
  });
  console.log('✓ Test cleanup complete.');
}

async function main() {
  server = app.listen(0, async () => {
    const address = server.address() as any;
    port = address.port;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Test server running at ${baseUrl}`);

    try {
      await setupTestData();
      await runTests();

      console.log('\n=============================================');
      console.log(`TOTAL TESTS:  ${totalTests}`);
      console.log(`PASSED:       ${passedTests}`);
      console.log(`FAILED:       ${failedTests}`);
      console.log('=============================================\n');

      server.close();
      await prisma.$disconnect();

      if (failedTests > 0) {
        process.exit(1);
      } else {
        console.log('🎉 ALL ATTENDANCE INTEGRATION TESTS PASSED!');
        process.exit(0);
      }
    } catch (err) {
      console.error('Test suite failed with unexpected error:', err);
      server.close();
      await prisma.$disconnect();
      process.exit(1);
    }
  });
}

main();
