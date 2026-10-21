import app from '../src/server';
import { prisma } from '../src/db';
import { Role, LiveClassPlatform, LiveClassStatus, AttendanceStatus } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';
import { validateMeetingUrl } from '../src/routes/liveClass.routes';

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

let courseAId: string;
let courseBId: string;

let liveClassAId: string; // Course A, Teacher 1, Student 1 enrolled
let liveClassBId: string; // Course B, Teacher 2, Student 2 enrolled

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
    console.log(`  ✓ [PASS] ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
  }
}

async function setupTestData() {
  console.log('\n--- Setting up Test Data for Live Class Suite ---');

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'liveclass-admin@vijiskids.com' },
    update: {},
    create: {
      email: 'liveclass-admin@vijiskids.com',
      passwordHash: 'hash',
      name: 'Super Admin LiveClass',
      role: Role.SUPER_ADMIN,
    },
  });
  superAdmin = {
    id: adminUser.id,
    email: adminUser.email,
    name: adminUser.name,
    role: Role.SUPER_ADMIN,
    token: signToken(adminUser),
  };

  // 2. Teacher 1
  const t1User = await prisma.user.upsert({
    where: { email: 'liveclass-teacher1@vijiskids.com' },
    update: {},
    create: {
      email: 'liveclass-teacher1@vijiskids.com',
      passwordHash: 'hash',
      name: 'Teacher One LiveClass',
      role: Role.TEACHER,
    },
  });
  const t1Profile = await prisma.teacher.upsert({
    where: { userId: t1User.id },
    update: {},
    create: {
      userId: t1User.id,
      specialization: 'Phonics Level 1',
    },
  });
  teacher1 = {
    id: t1User.id,
    email: t1User.email,
    name: t1User.name,
    role: Role.TEACHER,
    token: signToken(t1User),
    profileId: t1Profile.id,
  };

  // 3. Teacher 2
  const t2User = await prisma.user.upsert({
    where: { email: 'liveclass-teacher2@vijiskids.com' },
    update: {},
    create: {
      email: 'liveclass-teacher2@vijiskids.com',
      passwordHash: 'hash',
      name: 'Teacher Two LiveClass',
      role: Role.TEACHER,
    },
  });
  const t2Profile = await prisma.teacher.upsert({
    where: { userId: t2User.id },
    update: {},
    create: {
      userId: t2User.id,
      specialization: 'Phonics Level 2',
    },
  });
  teacher2 = {
    id: t2User.id,
    email: t2User.email,
    name: t2User.name,
    role: Role.TEACHER,
    token: signToken(t2User),
    profileId: t2Profile.id,
  };

  // 4. Parent 1
  const p1User = await prisma.user.upsert({
    where: { email: 'liveclass-parent1@vijiskids.com' },
    update: {},
    create: {
      email: 'liveclass-parent1@vijiskids.com',
      passwordHash: 'hash',
      name: 'Parent One LiveClass',
      role: Role.PARENT,
    },
  });
  const p1Profile = await prisma.parent.upsert({
    where: { userId: p1User.id },
    update: {},
    create: {
      userId: p1User.id,
      alternatePhone: '+919876543210',
    },
  });
  parent1 = {
    id: p1User.id,
    email: p1User.email,
    name: p1User.name,
    role: Role.PARENT,
    token: signToken(p1User),
    profileId: p1Profile.id,
  };

  // 5. Student 1 (belongs to Parent 1)
  const s1User = await prisma.user.upsert({
    where: { email: 'liveclass-student1@vijiskids.com' },
    update: {},
    create: {
      email: 'liveclass-student1@vijiskids.com',
      passwordHash: 'hash',
      name: 'Aarav LiveClass',
      role: Role.STUDENT,
    },
  });
  const s1Profile = await prisma.student.upsert({
    where: { userId: s1User.id },
    update: { parentId: p1Profile.id },
    create: {
      userId: s1User.id,
      parentId: p1Profile.id,
      studentIdNumber: 'VKA-LC-001',
    },
  });
  student1 = {
    id: s1User.id,
    email: s1User.email,
    name: s1User.name,
    role: Role.STUDENT,
    token: signToken(s1User),
    profileId: s1Profile.id,
  };

  // 6. Student 2 (no parent, independent)
  const s2User = await prisma.user.upsert({
    where: { email: 'liveclass-student2@vijiskids.com' },
    update: {},
    create: {
      email: 'liveclass-student2@vijiskids.com',
      passwordHash: 'hash',
      name: 'Ananya LiveClass',
      role: Role.STUDENT,
    },
  });
  const s2Profile = await prisma.student.upsert({
    where: { userId: s2User.id },
    update: {},
    create: {
      userId: s2User.id,
      studentIdNumber: 'VKA-LC-002',
    },
  });
  student2 = {
    id: s2User.id,
    email: s2User.email,
    name: s2User.name,
    role: Role.STUDENT,
    token: signToken(s2User),
    profileId: s2Profile.id,
  };

  // 7. Courses: Course A taught by Teacher 1; Course B taught by Teacher 2
  const courseA = await prisma.course.upsert({
    where: { code: 'TEST-LC-01' },
    update: { teacherId: t1Profile.id },
    create: {
      code: 'TEST-LC-01',
      title: 'Course A Phonics',
      slug: 'test-lc-01',
      fee: 3000,
      teacherId: t1Profile.id,
    },
  });
  courseAId = courseA.id;

  const courseB = await prisma.course.upsert({
    where: { code: 'TEST-LC-02' },
    update: { teacherId: t2Profile.id },
    create: {
      code: 'TEST-LC-02',
      title: 'Course B Phonics',
      slug: 'test-lc-02',
      fee: 3500,
      teacherId: t2Profile.id,
    },
  });
  courseBId = courseB.id;

  // 8. Enrollments: Student 1 enrolled in Course A; Student 2 enrolled in Course B
  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: s1Profile.id, courseId: courseA.id } },
    update: { status: 'ACTIVE' },
    create: {
      studentId: s1Profile.id,
      courseId: courseA.id,
      status: 'ACTIVE',
    },
  });

  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: s2Profile.id, courseId: courseB.id } },
    update: { status: 'ACTIVE' },
    create: {
      studentId: s2Profile.id,
      courseId: courseB.id,
      status: 'ACTIVE',
    },
  });

  // 9. Initial Live Classes
  const now = new Date();
  const classA = await prisma.liveClass.upsert({
    where: { id: 'test-class-a-live' },
    update: {
      courseId: courseA.id,
      teacherId: t1Profile.id,
      meetingUrl: 'https://zoom.us/j/9876543210',
      platform: LiveClassPlatform.ZOOM,
      meetingId: '9876543210',
      scheduledStart: new Date(now.getTime() + 86400000), // tomorrow
      scheduledEnd: new Date(now.getTime() + 86400000 + 3600000),
      status: LiveClassStatus.SCHEDULED,
    },
    create: {
      id: 'test-class-a-live',
      courseId: courseA.id,
      teacherId: t1Profile.id,
      title: 'Live Session Course A',
      description: 'Sound blending drill',
      platform: LiveClassPlatform.ZOOM,
      meetingUrl: 'https://zoom.us/j/9876543210',
      meetingId: '9876543210',
      scheduledStart: new Date(now.getTime() + 86400000),
      scheduledEnd: new Date(now.getTime() + 86400000 + 3600000),
      status: LiveClassStatus.SCHEDULED,
    },
  });
  liveClassAId = classA.id;

  const classB = await prisma.liveClass.upsert({
    where: { id: 'test-class-b-live' },
    update: {
      courseId: courseB.id,
      teacherId: t2Profile.id,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      platform: LiveClassPlatform.GOOGLE_MEET,
      meetingId: 'abc-defg-hij',
      scheduledStart: new Date(now.getTime() + 86400000 * 2), // 2 days later
      scheduledEnd: new Date(now.getTime() + 86400000 * 2 + 3600000),
      status: LiveClassStatus.SCHEDULED,
    },
    create: {
      id: 'test-class-b-live',
      courseId: courseB.id,
      teacherId: t2Profile.id,
      title: 'Live Session Course B',
      description: 'Digraphs reading',
      platform: LiveClassPlatform.GOOGLE_MEET,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      meetingId: 'abc-defg-hij',
      scheduledStart: new Date(now.getTime() + 86400000 * 2),
      scheduledEnd: new Date(now.getTime() + 86400000 * 2 + 3600000),
      status: LiveClassStatus.SCHEDULED,
    },
  });
  liveClassBId = classB.id;

  console.log('✓ Test data setup complete.\n');
}

async function runTests() {
  console.log('====================================================');
  console.log('   RUNNING LIVE CLASS SYSTEM AUTOMATED TEST SUITE   ');
  console.log('====================================================\n');

  // --- SECTION 1: URL VALIDATION ---
  console.log('--- Section 1: Meeting URL Validation & Formatting ---');
  {
    // Valid Zoom URL
    const z1 = validateMeetingUrl(LiveClassPlatform.ZOOM, 'https://zoom.us/j/1234567890');
    assert(z1.valid && z1.meetingId === '1234567890', 'Valid Zoom join URL accepted with meetingId extracted');

    // Valid Zoom Personal Link
    const z2 = validateMeetingUrl(LiveClassPlatform.ZOOM, 'https://us04web.zoom.us/my/viji.phonics');
    assert(z2.valid && z2.meetingId === 'viji.phonics', 'Valid Zoom vanity/my link accepted with ID extracted');

    // Invalid Zoom Domain
    const z3 = validateMeetingUrl(LiveClassPlatform.ZOOM, 'https://attacker-zoom.com/j/1234567890');
    assert(!z3.valid, 'Malicious/fake Zoom domain rejected');

    // HTTP rejected (must be HTTPS)
    const z4 = validateMeetingUrl(LiveClassPlatform.ZOOM, 'http://zoom.us/j/1234567890');
    assert(!z4.valid, 'Insecure HTTP Zoom URL rejected');

    // Valid Google Meet URL
    const m1 = validateMeetingUrl(LiveClassPlatform.GOOGLE_MEET, 'https://meet.google.com/abc-defg-hij');
    assert(m1.valid && m1.meetingId === 'abc-defg-hij', 'Valid Google Meet URL accepted with meet code extracted');

    // Invalid Meet Domain
    const m2 = validateMeetingUrl(LiveClassPlatform.GOOGLE_MEET, 'https://evilmeet.google.com.phish.com/abc-defg-hij');
    assert(!m2.valid, 'Phishing Google Meet domain rejected');

    // Cross-Platform Mismatch
    const cm = validateMeetingUrl(LiveClassPlatform.GOOGLE_MEET, 'https://zoom.us/j/1234567890');
    assert(!cm.valid, 'Zoom link rejected when platform is GOOGLE_MEET');

    // Dangerous javascript scheme
    const js = validateMeetingUrl(LiveClassPlatform.ZOOM, 'javascript:alert(1)');
    assert(!js.valid, 'javascript: URI scheme strictly rejected');
  }

  // --- SECTION 2: SUPER_ADMIN PERMISSIONS ---
  console.log('\n--- Section 2: Super Admin Live Class Operations ---');
  let adminCreatedClassId = '';
  {
    // 1. Super Admin creates a live class
    const start = new Date(Date.now() + 86400000 * 3).toISOString();
    const end = new Date(Date.now() + 86400000 * 3 + 3600000).toISOString();
    const createRes = await request('POST', '/api/live-classes', superAdmin.token, {
      courseId: courseAId,
      teacherId: teacher1.profileId,
      title: 'Admin Created Master Session',
      description: 'High priority training',
      platform: 'ZOOM',
      meetingUrl: 'https://zoom.us/j/5556667778',
      scheduledStart: start,
      scheduledEnd: end,
      maxParticipants: 20,
    });
    assert(createRes.status === 201, 'Super Admin can create a live class (HTTP 201)');
    assert(createRes.body.data?.platform === 'ZOOM', 'Platform recorded as ZOOM');
    adminCreatedClassId = createRes.body.data?.id;

    // 2. Super Admin edits the class
    const editRes = await request('PATCH', `/api/live-classes/${adminCreatedClassId}`, superAdmin.token, {
      title: 'Admin Updated Session Title',
      platform: 'GOOGLE_MEET',
      meetingUrl: 'https://meet.google.com/xyz-uvwx-rst',
    });
    assert(editRes.status === 200, 'Super Admin can update live class details (HTTP 200)');
    assert(editRes.body.data?.platform === 'GOOGLE_MEET', 'Platform updated to GOOGLE_MEET');

    // 3. Super Admin reschedules the class
    const newStart = new Date(Date.now() + 86400000 * 4).toISOString();
    const newEnd = new Date(Date.now() + 86400000 * 4 + 3600000).toISOString();
    const reschRes = await request('PATCH', `/api/live-classes/${adminCreatedClassId}/reschedule`, superAdmin.token, {
      scheduledStart: newStart,
      scheduledEnd: newEnd,
    });
    assert(reschRes.status === 200, 'Super Admin can reschedule live class (HTTP 200)');
    assert(reschRes.body.data?.scheduledStart === newStart, 'scheduledStart updated in UTC ISO');

    // 4. Super Admin updates status to LIVE then COMPLETED
    const statusRes = await request('PATCH', `/api/live-classes/${adminCreatedClassId}/status`, superAdmin.token, {
      status: 'LIVE',
    });
    assert(statusRes.status === 200 && statusRes.body.data?.status === 'LIVE', 'Super Admin can mark class LIVE');

    // 5. Super Admin deletes the class
    const delRes = await request('DELETE', `/api/live-classes/${adminCreatedClassId}`, superAdmin.token);
    assert(delRes.status === 200, 'Super Admin can hard delete live class (HTTP 200)');
  }

  // --- SECTION 3: TEACHER PERMISSIONS & BOLA/IDOR DEFENSE ---
  console.log('\n--- Section 3: Teacher Operations & BOLA/IDOR Defense ---');
  let teacherCreatedClassId = '';
  {
    // 1. Teacher 1 creates class for assigned Course A
    const start = new Date(Date.now() + 86400000 * 3).toISOString();
    const end = new Date(Date.now() + 86400000 * 3 + 3600000).toISOString();
    const tCreateRes = await request('POST', '/api/live-classes', teacher1.token, {
      courseId: courseAId,
      title: 'Teacher 1 Batch Session',
      platform: 'ZOOM',
      meetingUrl: 'https://zoom.us/j/9988776655',
      scheduledStart: start,
      scheduledEnd: end,
    });
    assert(tCreateRes.status === 201, 'Teacher can create live class for assigned course (HTTP 201)');
    teacherCreatedClassId = tCreateRes.body.data?.id;

    // 2. BOLA DEFENSE: Teacher 1 tries to create class for Course B (assigned to Teacher 2)
    const tBolarRes = await request('POST', '/api/live-classes', teacher1.token, {
      courseId: courseBId,
      title: 'Malicious BOLA Session',
      platform: 'ZOOM',
      meetingUrl: 'https://zoom.us/j/9988776655',
      scheduledStart: start,
      scheduledEnd: end,
    });
    assert(
      tBolarRes.status === 403 && tBolarRes.body.code === 'BOLA_VIOLATION',
      'Teacher BOLA defense: Cannot create live class for course assigned to another teacher (HTTP 403)'
    );

    // 3. Teacher 1 edits own class
    const tEditRes = await request('PATCH', `/api/live-classes/${teacherCreatedClassId}`, teacher1.token, {
      title: 'Teacher 1 Updated Batch Session',
      meetingUrl: 'https://zoom.us/j/1122334455',
    });
    assert(tEditRes.status === 200, 'Teacher can edit their own live class');

    // 4. IDOR DEFENSE: Teacher 1 tries to edit Teacher 2's class (liveClassBId)
    const tIdorRes = await request('PATCH', `/api/live-classes/${liveClassBId}`, teacher1.token, {
      title: 'Hacked Class B Title',
    });
    assert(tIdorRes.status === 403, 'Teacher IDOR defense: Cannot edit another teacher\'s live class (HTTP 403)');

    // 5. Teacher 1 reschedules own class
    const newStart = new Date(Date.now() + 86400000 * 5).toISOString();
    const newEnd = new Date(Date.now() + 86400000 * 5 + 3600000).toISOString();
    const tReschRes = await request('PATCH', `/api/live-classes/${teacherCreatedClassId}/reschedule`, teacher1.token, {
      scheduledStart: newStart,
      scheduledEnd: newEnd,
    });
    assert(tReschRes.status === 200, 'Teacher can reschedule their own live class');

    // 6. Teacher 1 cancels own class
    const tCancelRes = await request('PATCH', `/api/live-classes/${teacherCreatedClassId}/status`, teacher1.token, {
      status: 'CANCELLED',
    });
    assert(tCancelRes.status === 200 && tCancelRes.body.data?.status === 'CANCELLED', 'Teacher can cancel their own live class');

    // 7. Teacher CANNOT hard-delete class (SuperAdmin only)
    const tDelRes = await request('DELETE', `/api/live-classes/${teacherCreatedClassId}`, teacher1.token);
    assert(tDelRes.status === 403, 'Teacher cannot hard-delete class (only SuperAdmin) (HTTP 403)');
  }

  // --- SECTION 4: STUDENT PERMISSIONS & ATTENDANCE ON JOIN ---
  console.log('\n--- Section 4: Student Role Restrictions & Authorized Join Access ---');
  {
    // 1. Student 1 views live classes (only Course A)
    const sListRes = await request('GET', '/api/live-classes', student1.token);
    assert(sListRes.status === 200, 'Student can fetch their live classes (HTTP 200)');
    const classIds = sListRes.body.data?.map((c: any) => c.id) || [];
    assert(classIds.includes(liveClassAId), 'Student 1 sees Course A live class');
    assert(!classIds.includes(liveClassBId), 'Student 1 cannot see un-enrolled Course B live class');

    // 2. Student cannot create live class
    const sCreateRes = await request('POST', '/api/live-classes', student1.token, {
      courseId: courseAId,
      title: 'Student Rogue Class',
      meetingUrl: 'https://zoom.us/j/1234567890',
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date(Date.now() + 3600000).toISOString(),
    });
    assert(sCreateRes.status === 403, 'Student blocked from creating live class (HTTP 403)');

    // 3. Student cannot edit or change meeting URL
    const sEditRes = await request('PATCH', `/api/live-classes/${liveClassAId}`, student1.token, {
      title: 'Student Changed Title',
    });
    assert(sEditRes.status === 403, 'Student blocked from editing live class or changing URL (HTTP 403)');

    // 4. Student cannot reschedule
    const sReschRes = await request('PATCH', `/api/live-classes/${liveClassAId}/reschedule`, student1.token, {
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date(Date.now() + 3600000).toISOString(),
    });
    assert(sReschRes.status === 403, 'Student blocked from rescheduling live class (HTTP 403)');

    // 5. Student cannot delete
    const sDelRes = await request('DELETE', `/api/live-classes/${liveClassAId}`, student1.token);
    assert(sDelRes.status === 403, 'Student blocked from deleting live class (HTTP 403)');

    // 6. Student 1 joins authorized enrolled class (liveClassAId) -> Records Attendance!
    const sJoinRes = await request('POST', `/api/live-classes/${liveClassAId}/join`, student1.token);
    assert(sJoinRes.status === 200, 'Student 1 authorized to join enrolled class (HTTP 200)');
    assert(sJoinRes.body.data?.meetingUrl === 'https://zoom.us/j/9876543210', 'Meeting URL securely returned upon authorization');

    // Verify Attendance was recorded in database
    const attRecord = await prisma.attendance.findUnique({
      where: {
        liveClassId_studentId: {
          liveClassId: liveClassAId,
          studentId: student1.profileId!,
        },
      },
    });
    assert(attRecord !== null && attRecord.status === AttendanceStatus.PRESENT, 'Student attendance automatically recorded as PRESENT');

    // 7. Student 1 blocked from joining un-enrolled class (liveClassBId)
    const sIllegalJoin = await request('POST', `/api/live-classes/${liveClassBId}/join`, student1.token);
    assert(sIllegalJoin.status === 403, 'Student blocked from joining class of un-enrolled course (HTTP 403)');
  }

  // --- SECTION 5: PARENT PERMISSIONS ---
  console.log('\n--- Section 5: Parent View & Join Access ---');
  {
    // 1. Parent 1 views classes for their children (Student 1 is enrolled in Course A)
    const pListRes = await request('GET', '/api/live-classes', parent1.token);
    assert(pListRes.status === 200, 'Parent can fetch their children\'s live classes');
    const pClassIds = pListRes.body.data?.map((c: any) => c.id) || [];
    assert(pClassIds.includes(liveClassAId), 'Parent sees Course A live class (enrolled child Aarav)');
    assert(!pClassIds.includes(liveClassBId), 'Parent does not see Course B live class (no children enrolled)');

    const classItem = pListRes.body.data?.find((c: any) => c.id === liveClassAId);
    assert(classItem?.children?.includes('Aarav LiveClass'), 'Parent response lists the enrolled child name');

    // 2. Parent can join enrolled child\'s session
    const pJoinRes = await request('POST', `/api/live-classes/${liveClassAId}/join`, parent1.token);
    assert(pJoinRes.status === 200, 'Parent authorized to join child\'s live class');

    // 3. Parent cannot join un-enrolled course class
    const pIllegalJoin = await request('POST', `/api/live-classes/${liveClassBId}/join`, parent1.token);
    assert(pIllegalJoin.status === 403, 'Parent blocked from joining un-enrolled class (HTTP 403)');

    // 4. Parent cannot edit or delete classes
    const pEditRes = await request('PATCH', `/api/live-classes/${liveClassAId}`, parent1.token, { title: 'Parent edit' });
    assert(pEditRes.status === 403, 'Parent blocked from editing live class');
  }

  // --- SECTION 6: TIME FILTERING & TIMESTAMPS ---
  console.log('\n--- Section 6: Time Filtering & Status Queries ---');
  {
    // Query Upcoming classes
    const upRes = await request('GET', '/api/live-classes?timeFilter=upcoming', superAdmin.token);
    assert(upRes.status === 200 && Array.isArray(upRes.body.data), 'timeFilter=upcoming returned successfully');

    // Query Cancelled classes
    const canRes = await request('GET', '/api/live-classes?timeFilter=cancelled', superAdmin.token);
    assert(canRes.status === 200, 'timeFilter=cancelled returned successfully');
    const cancelledFound = canRes.body.data?.every((c: any) => c.status === 'CANCELLED');
    assert(cancelledFound, 'All returned items in cancelled filter have status CANCELLED');

    // Timestamps stored and returned in UTC ISO format
    const item = upRes.body.data[0];
    if (item) {
      assert(
        item.scheduledStart.endsWith('Z') || item.scheduledStart.includes('+00:00'),
        'Timestamps formatted in UTC ISO standard'
      );
    }
  }

  // Clean up created test class
  if (teacherCreatedClassId) {
    await prisma.liveClass.deleteMany({ where: { id: teacherCreatedClassId } }).catch(() => {});
  }

  console.log('\n====================================================');
  console.log(`TEST RESULTS: ${passedTests} passed, ${failedTests} failed out of ${totalTests} total tests`);
  console.log('====================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

async function main() {
  server = app.listen(0, async () => {
    const addr = server.address();
    port = typeof addr === 'object' && addr ? addr.port : 5001;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Test server running on ${baseUrl}`);

    try {
      await setupTestData();
      await runTests();
    } catch (err) {
      console.error('Test Suite Failed Exception:', err);
      process.exit(1);
    } finally {
      server.close();
      await prisma.$disconnect();
    }
  });
}

main();
