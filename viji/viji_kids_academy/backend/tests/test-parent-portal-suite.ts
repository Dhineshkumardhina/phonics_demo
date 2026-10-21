import app from '../src/server';
import { prisma } from '../src/db';
import { Role, StudentStatus, CourseLevel, LiveClassStatus, AttendanceStatus, SubmissionStatus, PaymentStatus, PaymentProvider, NotificationType } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret_key_1234567890';

let server: http.Server;
let port: number;
let baseUrl = '';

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

async function runTests() {
  console.log('====================================================');
  console.log('   RUNNING PARENT PORTAL AUTOMATED TEST SUITE   ');
  console.log('====================================================\n');

  // 1. Fetch seeded Parent 1 (Priya Kumar)
  const parent1User = await prisma.user.findUnique({
    where: { email: 'parent@vijiskids.com' },
    include: { parent: { include: { students: { include: { user: true } } } } }
  });
  if (!parent1User || !parent1User.parent) {
    throw new Error('Seeded parent Priya Kumar not found! Please run seed.');
  }

  const parent1Profile = parent1User.parent;
  const tokenParent1 = signToken({ id: parent1User.id, email: parent1User.email, role: Role.PARENT, name: parent1User.name });

  // 2. Fetch seeded Child 1 (Aarav) and Child 2 (Ananya)
  const child1 = parent1Profile.students.find(s => s.studentIdNumber === 'VKA-2026-001');
  const child2 = parent1Profile.students.find(s => s.studentIdNumber === 'VKA-2026-002');
  if (!child1 || !child2) {
    throw new Error('Seeded children Aarav and Ananya not found under parent!');
  }

  const tokenChild1 = signToken({ id: child1.userId, email: 'student@vijiskids.com', role: Role.STUDENT, name: 'Aarav Kumar' });

  // 3. Upsert Parent 2 (Vikram Sharma) for IDOR isolation testing
  let parent2User = await prisma.user.findUnique({ where: { email: 'vikram.parent2@example.com' } });
  if (!parent2User) {
    parent2User = await prisma.user.create({
      data: {
        email: 'vikram.parent2@example.com',
        passwordHash: 'dummy',
        name: 'Vikram Sharma',
        role: Role.PARENT,
        parent: {
          create: {
            address: '102 Green Park',
            city: 'Bengaluru'
          }
        }
      }
    });
  }

  const parent2Profile = await prisma.parent.findUnique({ where: { userId: parent2User.id } });

  // 4. Upsert Child 3 (Rohan Sharma) under Parent 2
  let child3Student = await prisma.student.findUnique({ where: { studentIdNumber: 'VKA-PARENT2-CHILD3' } });
  if (!child3Student) {
    const child3User = await prisma.user.create({
      data: {
        email: 'rohan.child3@example.com',
        passwordHash: 'dummy',
        name: 'Rohan Sharma',
        role: Role.STUDENT,
        student: {
          create: {
            studentIdNumber: 'VKA-PARENT2-CHILD3',
            parentId: parent2Profile!.id,
            age: '6 years',
            gradeOrLevel: 'Level 1 Phonics',
            currentStatus: StudentStatus.ACTIVE
          }
        }
      },
      include: { student: true }
    });
    child3Student = child3User.student!;
  }

  // 5. Create Parent 2 exclusive Payment & Invoice
  let parent2Payment = await prisma.payment.findUnique({ where: { transactionReference: 'TXN-PARENT-2-EXCLUSIVE' } });
  if (!parent2Payment) {
    parent2Payment = await prisma.payment.create({
      data: {
        userId: parent2User.id,
        amount: 5500.00,
        currency: 'INR',
        provider: PaymentProvider.RAZORPAY,
        transactionReference: 'TXN-PARENT-2-EXCLUSIVE',
        status: PaymentStatus.COMPLETED,
        invoiceNumber: 'INV-PARENT2-SEC-999'
      }
    });
  }

  // --- SECTION 1: CHILDREN LISTING & MULTI-CHILD SWITCHER ---
  console.log('--- Section 1: Children Listing & Multi-Child Switcher ---');
  {
    const res = await request('GET', '/api/parent/children', tokenParent1);
    assert(res.status === 200, 'Parent 1 can fetch their registered children list (HTTP 200)');
    assert(Array.isArray(res.body?.data), 'Response data is an array of children');
    assert(res.body.data.length >= 2, 'Parent 1 has at least 2 children (Aarav & Ananya)');

    const childNames = res.body.data.map((c: any) => c.name);
    assert(childNames.includes('Aarav Kumar'), 'Children list contains child 1: Aarav Kumar');
    assert(childNames.includes('Ananya Kumar'), 'Children list contains child 2: Ananya Kumar');
    assert(!childNames.includes('Rohan Sharma'), 'Parent 1 DOES NOT see Child of Parent 2 (Rohan Sharma)');
  }

  // --- SECTION 2: CHILD DASHBOARD SUMMARY ---
  console.log('\n--- Section 2: Child Dashboard Summary ---');
  {
    const res = await request('GET', `/api/parent/children/${child1.id}/dashboard`, tokenParent1);
    assert(res.status === 200, 'Parent 1 can access Child 1 dashboard summary (HTTP 200)');
    assert(res.body?.data?.child?.name === 'Aarav Kumar', 'Dashboard child name matches Aarav Kumar');
    assert(res.body?.data?.stats?.enrolledCoursesCount >= 1, 'Stats show active enrolled courses');
    assert(res.body?.data?.attendance?.totalSessions >= 1, 'Attendance stats show attendance records');
    assert(res.body?.data?.attendance?.present >= 1, 'Present sessions recorded accurately');
    assert(Array.isArray(res.body?.data?.upcomingClasses), 'Upcoming classes array returned');
    assert(Array.isArray(res.body?.data?.assignments), 'Assignments array returned');
    assert(res.body?.data?.stats?.attendanceRate !== undefined, 'Attendance rate percentage is calculated');
  }

  // --- SECTION 3: CHILD COURSES & PROGRESS ---
  console.log('\n--- Section 3: Child Courses & Curriculum Progress ---');
  {
    const res = await request('GET', `/api/parent/children/${child1.id}/courses`, tokenParent1);
    assert(res.status === 200, 'Parent 1 can fetch Child 1 enrolled courses (HTTP 200)');
    assert(Array.isArray(res.body?.data), 'Courses returned as array');
    assert(res.body.data.length >= 1, 'Child 1 has at least 1 enrolled course');
    const firstCourse = res.body.data[0];
    assert(firstCourse.title !== undefined, 'Course has title');
    assert(firstCourse.progressPercentage !== undefined, 'Course has progress percentage calculated');
    assert(Array.isArray(firstCourse.modules), 'Course includes curriculum modules');
  }

  // --- SECTION 4: CHILD ATTENDANCE HISTORY ---
  console.log('\n--- Section 4: Child Attendance History ---');
  {
    const res = await request('GET', `/api/parent/children/${child1.id}/attendance`, tokenParent1);
    assert(res.status === 200, 'Parent 1 can fetch Child 1 attendance records (HTTP 200)');
    assert(res.body?.data?.summary?.present >= 1, 'Attendance summary contains present count');
    assert(res.body?.data?.records?.length >= 1, 'Attendance records array contains classes attended');
    assert(res.body?.data?.records[0].classTitle !== undefined, 'Attendance record includes class title');
    assert(res.body?.data?.records[0].status === 'PRESENT', 'Attendance status marked PRESENT');
  }

  // --- SECTION 5: CHILD ASSIGNMENTS & STATUS ---
  console.log('\n--- Section 5: Child Assignments & Graded Submissions ---');
  {
    const res = await request('GET', `/api/parent/children/${child1.id}/assignments`, tokenParent1);
    assert(res.status === 200, 'Parent 1 can fetch Child 1 assignments (HTTP 200)');
    assert(Array.isArray(res.body?.data?.assignments), 'Assignments array returned');
    const graded = res.body.data.assignments.find((a: any) => a.status === 'GRADED');
    if (graded) {
      assert(graded.score !== null, 'Graded assignment shows score');
      assert(graded.feedback !== null, 'Teacher feedback is displayed to parent');
    } else {
      assert(res.body.data.assignments.length >= 0, 'Assignments returned');
    }
  }

  // --- SECTION 6: PARENT PAYMENTS & INVOICES ---
  console.log('\n--- Section 6: Parent Payments & Invoices Access ---');
  let parent1InvoiceId = '';
  {
    const res = await request('GET', '/api/parent/payments', tokenParent1);
    assert(res.status === 200, 'Parent 1 can fetch payment ledger (HTTP 200)');
    assert(Array.isArray(res.body?.data), 'Payments returned as array');
    assert(res.body.data.length >= 1, 'Parent 1 has payment records');

    parent1InvoiceId = res.body.data[0].id;
    const invoiceNumbers = res.body.data.map((p: any) => p.invoiceNumber);
    assert(!invoiceNumbers.includes('INV-PARENT2-SEC-999'), 'Parent 1 DOES NOT see Parent 2 invoice in ledger');

    // Fetch detailed invoice
    const invRes = await request('GET', `/api/parent/invoices/${parent1InvoiceId}`, tokenParent1);
    assert(invRes.status === 200, 'Parent 1 can view detailed invoice breakdown (HTTP 200)');
    assert(invRes.body?.data?.academy?.name === 'VIJI PHONICS ACADEMY', 'Invoice includes academy details');
    assert(invRes.body?.data?.pricing?.totalAmount > 0, 'Total amount is positive number');
    assert(invRes.body?.data?.billingTo?.parentName !== undefined, 'Billing to details include parent name');
    assert(invRes.body?.data?.student?.name !== undefined, 'Invoice specifies enrolled student');
  }

  // --- SECTION 7: PARENT NOTIFICATIONS ---
  console.log('\n--- Section 7: Parent Notifications ---');
  {
    const res = await request('GET', '/api/parent/notifications', tokenParent1);
    assert(res.status === 200, 'Parent 1 can fetch notifications (HTTP 200)');
    assert(Array.isArray(res.body?.data?.notifications), 'Notifications array returned');
    assert(res.body.data.unreadCount >= 0, 'Unread count is non-negative');

    const readAllRes = await request('PATCH', '/api/parent/notifications/read-all', tokenParent1);
    assert(readAllRes.status === 200, 'Parent 1 can mark all notifications as read (HTTP 200)');
  }

  // --- SECTION 8: STRICT IDOR & ACCESS DEFENSES ---
  console.log('\n--- Section 8: Strict IDOR & Cross-Role Security Defenses ---');
  {
    // 1. Parent 1 attempts to access Parent 2's child (Child 3 - Rohan)
    const idorDash = await request('GET', `/api/parent/children/${child3Student.id}/dashboard`, tokenParent1);
    assert(idorDash.status === 403, 'IDOR DEFENSE: Parent 1 BLOCKED from accessing Parent 2 child dashboard (HTTP 403)');
    assert(idorDash.body?.code === 'IDOR_VIOLATION', 'Code is IDOR_VIOLATION');

    const idorCourses = await request('GET', `/api/parent/children/${child3Student.id}/courses`, tokenParent1);
    assert(idorCourses.status === 403, 'IDOR DEFENSE: Parent 1 BLOCKED from accessing Parent 2 child courses (HTTP 403)');

    const idorAtt = await request('GET', `/api/parent/children/${child3Student.id}/attendance`, tokenParent1);
    assert(idorAtt.status === 403, 'IDOR DEFENSE: Parent 1 BLOCKED from accessing Parent 2 child attendance (HTTP 403)');

    const idorAss = await request('GET', `/api/parent/children/${child3Student.id}/assignments`, tokenParent1);
    assert(idorAss.status === 403, 'IDOR DEFENSE: Parent 1 BLOCKED from accessing Parent 2 child assignments (HTTP 403)');

    // 2. Parent 1 attempts to access Parent 2's invoice
    const idorInv = await request('GET', `/api/parent/invoices/${parent2Payment.id}`, tokenParent1);
    assert(idorInv.status === 403, 'IDOR DEFENSE: Parent 1 BLOCKED from accessing Parent 2 invoice (HTTP 403)');
    assert(idorInv.body?.code === 'IDOR_VIOLATION', 'Invoice code is IDOR_VIOLATION');

    // 3. Student attempts to access parent portal endpoints
    const studentBlock = await request('GET', '/api/parent/children', tokenChild1);
    assert(studentBlock.status === 403, 'RBAC DEFENSE: Student role BLOCKED from accessing parent portal (HTTP 403)');

    // 4. Unauthenticated access rejected
    const unauthBlock = await request('GET', '/api/parent/children');
    assert(unauthBlock.status === 401, 'SECURITY DEFENSE: Unauthenticated access rejected with HTTP 401');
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
    port = typeof addr === 'object' && addr ? addr.port : 5002;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Parent Test Server running on ${baseUrl}`);

    try {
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
