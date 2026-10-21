import app from '../src/server';
import { prisma } from '../src/db';
import { Role } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';
import { AuditService } from '../src/services/audit.service';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-32-chars-long-12345';

interface TestUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  token: string;
}

let server: http.Server;
let port: number;
let baseUrl: string;

let superAdmin: TestUser;
let teacherUser: TestUser;
let studentUser: TestUser;
let parentUser: TestUser;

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
  console.log('--- Setting up Audit Suite Test Fixtures ---');

  // Super Admin
  const admin = await prisma.user.upsert({
    where: { email: 'superadmin-audit@vijiphonics.com' },
    update: { role: Role.SUPER_ADMIN },
    create: {
      email: 'superadmin-audit@vijiphonics.com',
      name: 'Super Admin Audit',
      passwordHash: 'dummy-hash',
      role: Role.SUPER_ADMIN,
    },
  });
  superAdmin = {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    token: signToken(admin),
  };

  // Teacher
  const teacher = await prisma.user.upsert({
    where: { email: 'teacher-audit@vijiphonics.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher-audit@vijiphonics.com',
      name: 'Teacher Audit',
      passwordHash: 'dummy-hash',
      role: Role.TEACHER,
    },
  });
  teacherUser = {
    id: teacher.id,
    email: teacher.email,
    name: teacher.name,
    role: teacher.role,
    token: signToken(teacher),
  };

  // Student
  const student = await prisma.user.upsert({
    where: { email: 'student-audit@vijiphonics.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student-audit@vijiphonics.com',
      name: 'Student Audit',
      passwordHash: 'dummy-hash',
      role: Role.STUDENT,
    },
  });
  studentUser = {
    id: student.id,
    email: student.email,
    name: student.name,
    role: student.role,
    token: signToken(student),
  };

  // Parent
  const parent = await prisma.user.upsert({
    where: { email: 'parent-audit@vijiphonics.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent-audit@vijiphonics.com',
      name: 'Parent Audit',
      passwordHash: 'dummy-hash',
      role: Role.PARENT,
    },
  });
  parentUser = {
    id: parent.id,
    email: parent.email,
    name: parent.name,
    role: parent.role,
    token: signToken(parent),
  };

  console.log('✓ Test fixtures configured successfully.');
}

async function runTests() {
  console.log('\n=== AUDIT LOGGING SYSTEM SUITE STARTING ===\n');

  // ----------------------------------------------------
  // TEST GROUP 1: Role-Based Access Control (SUPER_ADMIN Only)
  // ----------------------------------------------------
  console.log('--- Test Group 1: Role Defense (SUPER_ADMIN Only) ---');

  // 1.1 Unauthenticated is rejected
  const resUnauth = await request('GET', '/api/admin/audit-logs');
  assert(resUnauth.status === 401, 'Unauthenticated request rejected with 401');

  // 1.2 Teacher is forbidden
  const resTeacher = await request('GET', '/api/admin/audit-logs', teacherUser.token);
  assert(resTeacher.status === 403, 'Teacher forbidden from viewing audit logs (403)');

  // 1.3 Student is forbidden
  const resStudent = await request('GET', '/api/admin/audit-logs', studentUser.token);
  assert(resStudent.status === 403, 'Student forbidden from viewing audit logs (403)');

  // 1.4 Parent is forbidden
  const resParent = await request('GET', '/api/admin/audit-logs', parentUser.token);
  assert(resParent.status === 403, 'Parent forbidden from viewing audit logs (403)');

  // 1.5 Super Admin is authorized
  const resAdmin = await request('GET', '/api/admin/audit-logs', superAdmin.token);
  assert(resAdmin.status === 200, 'Super Admin accesses audit logs (200 OK)');
  assert(resAdmin.body.success === true, 'Response indicates success');
  assert(Array.isArray(resAdmin.body.data), 'Returns array of audit logs');
  assert(!!resAdmin.body.pagination, 'Returns pagination metadata');

  // ----------------------------------------------------
  // TEST GROUP 2: Secret Scrubbing Defense
  // ----------------------------------------------------
  console.log('\n--- Test Group 2: Secret Scrubbing & Privacy Defense ---');

  // Record an event containing sensitive keys (password, token, card number)
  await AuditService.record({
    actorUserId: superAdmin.id,
    action: 'TEST_SECRET_SCRUBBING',
    entityType: 'SECURITY_TEST',
    entityId: 'sec-123',
    metadata: {
      password: 'SuperSecretPassword123!',
      userToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakThisSignature',
      creditCard: '4111 2222 3333 4444',
      safeField: 'This field is normal and safe',
      nested: {
        rawPassword: 'another_plain_password',
        cvv: '123',
        normalInfo: 'active_session',
      },
    },
    ipAddress: '192.168.1.100',
    userAgent: 'AuditTestAgent/1.0',
  });

  const resScrub = await request('GET', '/api/admin/audit-logs?action=TEST_SECRET_SCRUBBING', superAdmin.token);
  assert(resScrub.status === 200, 'Query scrubbed test audit log succeeds');
  const scrubLog = resScrub.body.data.find((l: any) => l.action === 'TEST_SECRET_SCRUBBING');
  assert(!!scrubLog, 'Found logged test event');

  const meta = scrubLog.metadata;
  assert(meta.password === '[REDACTED]', 'Plaintext password was automatically redacted');
  assert(meta.creditCard === '[REDACTED]' || meta.creditCard === '[REDACTED_PAYMENT_CARD]', 'Credit card number was redacted');
  assert(meta.safeField === 'This field is normal and safe', 'Safe fields are preserved intact');
  assert(meta.nested.rawPassword === '[REDACTED]', 'Nested passwords are recursively redacted');
  assert(meta.nested.cvv === '[REDACTED]', 'Nested CVV was redacted');
  assert(meta.nested.normalInfo === 'active_session', 'Nested safe fields are preserved');

  // Verify that secrets are NOT present anywhere in JSON serialized log
  const stringified = JSON.stringify(scrubLog);
  assert(!stringified.includes('SuperSecretPassword123!'), 'No raw password leaked in persisted record');
  assert(!stringified.includes('another_plain_password'), 'No nested password leaked in persisted record');

  // ----------------------------------------------------
  // TEST GROUP 3: Action Audit Event Verification
  // ----------------------------------------------------
  console.log('\n--- Test Group 3: Important Actions Audit Recording ---');

  // 3.1 Failed login audit
  await request('POST', '/api/auth/login', undefined, {
    identifier: 'nonexistent-user@example.com',
    password: 'wrong-password-test',
  });
  const resFailedLogin = await request('GET', '/api/admin/audit-logs?action=USER_LOGIN_FAILED', superAdmin.token);
  assert(resFailedLogin.status === 200, 'Can query USER_LOGIN_FAILED events');
  assert(resFailedLogin.body.data.length > 0, 'USER_LOGIN_FAILED audit event was recorded');
  const failedLog = resFailedLogin.body.data[0];
  assert(!JSON.stringify(failedLog).includes('wrong-password-test'), 'Failed login password was NOT logged');

  // 3.2 Live class creation & status change audit
  const testClassCourse = await prisma.course.findFirst();
  if (testClassCourse) {
    const resCreateClass = await request('POST', '/api/live-classes', superAdmin.token, {
      courseId: testClassCourse.id,
      title: 'Audit Test Live Class Session',
      platform: 'ZOOM',
      meetingUrl: 'https://zoom.us/j/98765432101',
      scheduledStart: new Date(Date.now() + 3600000).toISOString(),
      scheduledEnd: new Date(Date.now() + 7200000).toISOString(),
    });

    if (resCreateClass.status === 201) {
      const classId = resCreateClass.body.data.id;

      // Check LIVE_CLASS_CREATED
      const resAuditCreate = await request('GET', `/api/admin/audit-logs?search=${classId}`, superAdmin.token);
      assert(resAuditCreate.body.data.some((l: any) => l.action === 'LIVE_CLASS_CREATED'), 'LIVE_CLASS_CREATED was recorded');

      // Cancel class -> LIVE_CLASS_CANCELLED
      await request('PATCH', `/api/live-classes/${classId}/status`, superAdmin.token, {
        status: 'CANCELLED',
      });
      const resAuditCancel = await request('GET', `/api/admin/audit-logs?search=${classId}`, superAdmin.token);
      assert(resAuditCancel.body.data.some((l: any) => l.action === 'LIVE_CLASS_CANCELLED'), 'LIVE_CLASS_CANCELLED was recorded');

      // Cleanup
      await prisma.liveClass.delete({ where: { id: classId } }).catch(() => {});
    }
  }

  // 3.3 Payment status update & refund audit
  const testPayment = await prisma.payment.findFirst();
  if (testPayment) {
    await request('PATCH', `/api/fees/${testPayment.id}`, superAdmin.token, {
      status: 'REFUNDED',
      reason: 'Parent requested cancellation',
    });

    const resAuditRefund = await request('GET', `/api/admin/audit-logs?search=${testPayment.id}`, superAdmin.token);
    assert(resAuditRefund.body.data.some((l: any) => l.action === 'PAYMENT_REFUNDED'), 'PAYMENT_REFUNDED was recorded');
  }

  // ----------------------------------------------------
  // TEST GROUP 4: Search, Filtering & Stats
  // ----------------------------------------------------
  console.log('\n--- Test Group 4: Search, Filters & Statistics ---');

  // 4.1 Filter by entityType
  const resEntity = await request('GET', '/api/admin/audit-logs?entityType=AUTH', superAdmin.token);
  assert(resEntity.status === 200, 'Filter by entityType=AUTH succeeds');
  assert(resEntity.body.data.every((l: any) => l.entityType === 'AUTH'), 'All returned logs match entityType=AUTH');

  // 4.2 Search query
  const resSearch = await request('GET', '/api/admin/audit-logs?search=LOGIN', superAdmin.token);
  assert(resSearch.status === 200, 'Search query succeeds');
  assert(resSearch.body.data.length > 0, 'Search query returns matched records');

  // 4.3 Pagination
  const resPage = await request('GET', '/api/admin/audit-logs?limit=5&page=1', superAdmin.token);
  assert(resPage.status === 200, 'Pagination query succeeds');
  assert(resPage.body.data.length <= 5, 'Respects limit parameter (<= 5)');
  assert(resPage.body.pagination.limit === 5, 'Pagination limit is 5');

  // 4.4 Date filter
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const resDate = await request(
    'GET',
    `/api/admin/audit-logs?startDate=${todayStart.toISOString()}`,
    superAdmin.token
  );
  assert(resDate.status === 200, 'Date filter succeeds');

  // 4.5 Stats endpoint
  const resStats = await request('GET', '/api/admin/audit-logs/stats', superAdmin.token);
  assert(resStats.status === 200, 'Stats endpoint returns 200 OK');
  assert(typeof resStats.body.data.totalEvents === 'number', 'Stats contains totalEvents count');
  assert(typeof resStats.body.data.todayEvents === 'number', 'Stats contains todayEvents count');
  assert(typeof resStats.body.data.failedLoginsToday === 'number', 'Stats contains failedLoginsToday count');
}

async function main() {
  server = app.listen(0, async () => {
    const address = server.address() as any;
    port = address.port;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Audit test server running at ${baseUrl}`);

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
        console.log('🎉 ALL AUDIT LOGGING SYSTEM INTEGRATION TESTS PASSED!');
        process.exit(0);
      }
    } catch (err) {
      console.error('Audit test suite failed with error:', err);
      server.close();
      await prisma.$disconnect();
      process.exit(1);
    }
  });
}

main();
