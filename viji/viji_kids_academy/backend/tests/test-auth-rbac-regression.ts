import http from 'http';
import app from '../src/server';
import { prisma } from '../src/db';
import jwt from 'jsonwebtoken';
import { signAccessToken } from '../src/middleware/auth';

let server: http.Server;
let baseUrl: string;

interface TestAssertion {
  category: string;
  name: string;
  passed: boolean;
  expected: string | number;
  actual: string | number;
  error?: string;
}

const assertions: TestAssertion[] = [];

function record(category: string, name: string, condition: boolean, expected: string | number, actual: string | number, error?: string) {
  assertions.push({ category, name, passed: condition, expected, actual, error });
  if (condition) {
    console.log(`  ✅ PASS: [${category}] ${name}`);
  } else {
    console.error(`  ❌ FAIL: [${category}] ${name} (Expected: ${expected}, Got: ${actual})${error ? ` - ${error}` : ''}`);
  }
}

async function request(path: string, options: {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
} = {}): Promise<{ status: number; headers: Headers; body: any; rawText: string }> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = { ...(options.headers || {}) };
  let bodyData: any = undefined;

  if (options.body !== undefined) {
    if (typeof options.body === 'string') {
      bodyData = options.body;
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    } else {
      bodyData = JSON.stringify(options.body);
      headers['Content-Type'] = 'application/json';
    }
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: bodyData,
  });

  const rawText = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(rawText);
  } catch {
    body = null;
  }

  return { status: res.status, headers: res.headers, body, rawText };
}

async function runRegressionSuite() {
  console.log('\n========================================================================');
  console.log('🛡️ VIJI PHONICS ACADEMY — AUTHENTICATION & RBAC SECURITY AUDIT REGRESSION');
  console.log('========================================================================\n');

  // Start test server on dynamic ephemeral port
  server = app.listen(0);
  const addr = server.address() as any;
  baseUrl = `http://127.0.0.1:${addr.port}`;
  console.log(`Test server active on ${baseUrl}\n`);

  // -------------------------------------------------------------------
  // Setup: Authenticate test personas and obtain verified JWT tokens
  // -------------------------------------------------------------------
  console.log('--- Phase 0: Authenticating Isolated Test Personas ---');

  // 1. Admin
  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'admin@vijiskids.com', password: 'TestAdmin123!' }
  });
  const adminToken = adminLogin.body?.accessToken || adminLogin.body?.token;
  const adminUser = adminLogin.body?.user;
  record('Setup', 'Admin login succeeds', adminLogin.status === 200 && Boolean(adminToken), 200, adminLogin.status);

  // 2. Teacher
  const teacherLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'sarah@vijiskids.com', password: 'TestTeacher123!' }
  });
  const teacherToken = teacherLogin.body?.accessToken || teacherLogin.body?.token;
  const teacherUser = teacherLogin.body?.user;
  record('Setup', 'Teacher login succeeds', teacherLogin.status === 200 && Boolean(teacherToken), 200, teacherLogin.status);

  // 3. Parent 1 & Student 1
  const parent1Login = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'parent@vijiskids.com', password: 'TestParent123!' }
  });
  const parent1Token = parent1Login.body?.accessToken || parent1Login.body?.token;
  const parent1User = parent1Login.body?.user;
  record('Setup', 'Parent 1 login succeeds', parent1Login.status === 200 && Boolean(parent1Token), 200, parent1Login.status);

  const student1Login = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'student@vijiskids.com', password: 'TestStudent123!' }
  });
  const student1Token = student1Login.body?.accessToken || student1Login.body?.token;
  const student1User = student1Login.body?.user;
  record('Setup', 'Student 1 login succeeds', student1Login.status === 200 && Boolean(student1Token), 200, student1Login.status);

  // 4. Parent 2 & Student 2
  const parent2Login = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'parent2@vijiskids.com', password: 'TestParent123!' }
  });
  const parent2Token = parent2Login.body?.accessToken || parent2Login.body?.token;
  const parent2User = parent2Login.body?.user;
  record('Setup', 'Parent 2 login succeeds', parent2Login.status === 200 && Boolean(parent2Token), 200, parent2Login.status);

  const student2Login = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'student3@vijiskids.com', password: 'TestStudent123!' }
  });
  const student2Token = student2Login.body?.accessToken || student2Login.body?.token;
  const student2User = student2Login.body?.user;
  record('Setup', 'Student 2 login succeeds', student2Login.status === 200 && Boolean(student2Token), 200, student2Login.status);

  // Lookup profile IDs
  const student1Db = await prisma.student.findFirst({ where: { userId: student1User?.id } });
  const student2Db = await prisma.student.findFirst({ where: { userId: student2User?.id } });

  console.log(`\nIdentified Fixtures:`);
  console.log(`- Admin ID: ${adminUser?.id}`);
  console.log(`- Parent 1 ID: ${parent1User?.id}, Student 1 ID: ${student1Db?.id} (${student1Db?.studentIdNumber})`);
  console.log(`- Parent 2 ID: ${parent2User?.id}, Student 2 ID: ${student2Db?.id} (${student2Db?.studentIdNumber})\n`);

  // -------------------------------------------------------------------
  // 1. Unauthenticated users cannot access protected backend resources
  // -------------------------------------------------------------------
  console.log('--- 1. Testing Unauthenticated Access Rejection (401) ---');
  const unauthMe = await request('/api/auth/me');
  record('Unauth Guard', 'GET /api/auth/me returns 401', unauthMe.status === 401, 401, unauthMe.status);

  const unauthChildren = await request('/api/parent/children');
  record('Unauth Guard', 'GET /api/parent/children returns 401', unauthChildren.status === 401, 401, unauthChildren.status);

  const unauthAudit = await request('/api/admin/audit-logs');
  record('Unauth Guard', 'GET /api/admin/audit-logs returns 401', unauthAudit.status === 401, 401, unauthAudit.status);

  const unauthPayments = await request('/api/payments/admin/list');
  record('Unauth Guard', 'GET /api/payments/admin/list returns 401', unauthPayments.status === 401, 401, unauthPayments.status);

  const unauthUsers = await request('/api/admin/users');
  record('Unauth Guard', 'GET /api/admin/users returns 401', unauthUsers.status === 401, 401, unauthUsers.status);

  // -------------------------------------------------------------------
  // 2. Students cannot access admin-only endpoints
  // -------------------------------------------------------------------
  console.log('\n--- 2. Testing Student Access to Admin Endpoints (403) ---');
  const studentAudit = await request('/api/admin/audit-logs', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Admin Guard', 'Student cannot access GET /api/admin/audit-logs', studentAudit.status === 403, 403, studentAudit.status);

  const studentUsers = await request('/api/admin/users', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Admin Guard', 'Student cannot access GET /api/admin/users', studentUsers.status === 403, 403, studentUsers.status);

  const studentPayments = await request('/api/payments/admin/list', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Admin Guard', 'Student cannot access GET /api/payments/admin/list', studentPayments.status === 403, 403, studentPayments.status);

  const studentAnalytics = await request('/api/admin/analytics/dashboard', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Admin Guard', 'Student cannot access GET /api/admin/analytics/dashboard', studentAnalytics.status === 403, 403, studentAnalytics.status);

  const studentFees = await request('/api/fees', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Admin Guard', 'Student cannot access GET /api/fees', studentFees.status === 403, 403, studentFees.status);

  const studentDemos = await request('/api/phonics/demo-requests', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Admin Guard', 'Student cannot access GET /api/phonics/demo-requests', studentDemos.status === 403, 403, studentDemos.status);

  // -------------------------------------------------------------------
  // 3. Users cannot change their own roles
  // -------------------------------------------------------------------
  console.log('\n--- 3. Testing Self-Role Modification Defense ---');
  // Student attempts to promote self
  const studentSelfRole = await request(`/api/admin/users/${student1User.id}/role`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${student1Token}` },
    body: { role: 'ADMIN' }
  });
  record('Role Tampering', 'Student cannot change own role (403 Forbidden)', studentSelfRole.status === 403, 403, studentSelfRole.status);

  // Parent attempts to promote self
  const parentSelfRole = await request(`/api/admin/users/${parent1User.id}/role`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${parent1Token}` },
    body: { role: 'SUPER_ADMIN' }
  });
  record('Role Tampering', 'Parent cannot change own role (403 Forbidden)', parentSelfRole.status === 403, 403, parentSelfRole.status);

  // Teacher attempts to promote self
  const teacherSelfRole = await request(`/api/admin/users/${teacherUser.id}/role`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: { role: 'SUPER_ADMIN' }
  });
  record('Role Tampering', 'Teacher cannot change own role (403 Forbidden)', teacherSelfRole.status === 403, 403, teacherSelfRole.status);

  // Administrator attempts to modify own role -> Rejected with 400 CANNOT_MODIFY_OWN_ROLE
  const adminSelfRole = await request(`/api/admin/users/${adminUser.id}/role`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { role: 'STUDENT' }
  });
  record('Role Tampering', 'Admin cannot modify own role (400 CANNOT_MODIFY_OWN_ROLE)', adminSelfRole.status === 400 && adminSelfRole.body?.code === 'CANNOT_MODIFY_OWN_ROLE', 400, adminSelfRole.status);

  // Confirm admin role was NOT modified
  const adminDbCheck = await prisma.user.findUnique({ where: { id: adminUser.id }, select: { role: true } });
  record('Role Tampering', 'Admin role in database remains SUPER_ADMIN', adminDbCheck?.role === 'SUPER_ADMIN', 'SUPER_ADMIN', adminDbCheck?.role || '');

  // -------------------------------------------------------------------
  // 4. Student A cannot access Student B's records
  // -------------------------------------------------------------------
  console.log('\n--- 4. Testing Student-to-Student Isolation (IDOR) ---');
  if (student1Db && student2Db) {
    // Student 1 accesses own record -> 200 OK
    const s1Own = await request(`/api/students/${student1Db.id}`, { headers: { Authorization: `Bearer ${student1Token}` } });
    record('Student IDOR', 'Student 1 can access own student record (200 OK)', s1Own.status === 200, 200, s1Own.status);

    // Student 1 attempts to access Student 2 record -> 403 IDOR_VIOLATION
    const s1Other = await request(`/api/students/${student2Db.id}`, { headers: { Authorization: `Bearer ${student1Token}` } });
    record('Student IDOR', 'Student 1 cannot access Student 2 record (403 IDOR_VIOLATION)', s1Other.status === 403 && s1Other.body?.code === 'IDOR_VIOLATION', 403, s1Other.status);

    // Student 1 attempts to access Student 2 attendance -> 403
    const s1OtherAtt = await request(`/api/attendance/students/${student2Db.id}`, { headers: { Authorization: `Bearer ${student1Token}` } });
    record('Student IDOR', 'Student 1 cannot access Student 2 attendance (403)', s1OtherAtt.status === 403, 403, s1OtherAtt.status);
  } else {
    record('Student IDOR', 'Student fixtures available', false, 'Found', 'Missing');
  }

  // -------------------------------------------------------------------
  // 5. Parents cannot access unrelated students' records
  // -------------------------------------------------------------------
  console.log('\n--- 5. Testing Parent-to-Child Scope & Privacy (IDOR) ---');
  if (student1Db && student2Db) {
    // Parent 1 accesses own child dashboard -> 200 OK
    const p1OwnChild = await request(`/api/parent/children/${student1Db.id}/dashboard`, { headers: { Authorization: `Bearer ${parent1Token}` } });
    record('Parent IDOR', 'Parent 1 can access own child dashboard (200 OK)', p1OwnChild.status === 200, 200, p1OwnChild.status);

    // Parent 1 attempts to access Parent 2 child dashboard -> 403 IDOR_VIOLATION
    const p1OtherChild = await request(`/api/parent/children/${student2Db.id}/dashboard`, { headers: { Authorization: `Bearer ${parent1Token}` } });
    record('Parent IDOR', 'Parent 1 cannot access unrelated child dashboard (403 IDOR_VIOLATION)', p1OtherChild.status === 403 && p1OtherChild.body?.code === 'IDOR_VIOLATION', 403, p1OtherChild.status);

    // Parent 1 attempts to access unrelated child attendance -> 403
    const p1OtherAtt = await request(`/api/parent/children/${student2Db.id}/attendance`, { headers: { Authorization: `Bearer ${parent1Token}` } });
    record('Parent IDOR', 'Parent 1 cannot access unrelated child attendance (403 IDOR_VIOLATION)', p1OtherAtt.status === 403 && p1OtherAtt.body?.code === 'IDOR_VIOLATION', 403, p1OtherAtt.status);

    // Parent 1 attempts to access unrelated child courses -> 403
    const p1OtherCourses = await request(`/api/parent/children/${student2Db.id}/courses`, { headers: { Authorization: `Bearer ${parent1Token}` } });
    record('Parent IDOR', 'Parent 1 cannot access unrelated child courses (403 IDOR_VIOLATION)', p1OtherCourses.status === 403 && p1OtherCourses.body?.code === 'IDOR_VIOLATION', 403, p1OtherCourses.status);
  }

  // -------------------------------------------------------------------
  // 6. Users cannot access another user's payment history
  // -------------------------------------------------------------------
  console.log('\n--- 6. Testing Payment History Isolation & Receipt Access ---');
  // Create test payment for Parent 2
  const p2Payment = await prisma.payment.upsert({
    where: { invoiceNumber: 'INV-TEST-PARENT2-001' },
    update: { userId: parent2User.id },
    create: {
      userId: parent2User.id,
      amount: 4500,
      currency: 'INR',
      status: 'COMPLETED',
      provider: 'UPI',
      invoiceNumber: 'INV-TEST-PARENT2-001',
      transactionReference: 'UTR-TEST-P2-888999'
    }
  });

  // Parent 1 lists payments -> only sees payments for Parent 1
  const p1Payments = await request('/api/parent/payments', { headers: { Authorization: `Bearer ${parent1Token}` } });
  const p1InvoiceNumbers = (p1Payments.body?.data || []).map((p: any) => p.invoiceNumber);
  const p1CannotSeeP2Payment = !p1InvoiceNumbers.includes('INV-TEST-PARENT2-001');
  record('Payment Privacy', 'Parent 1 payments ledger NEVER lists Parent 2 payment', p1CannotSeeP2Payment, String(true), String(p1CannotSeeP2Payment));

  // Parent 1 attempts direct request to view Parent 2 invoice -> 403 IDOR_VIOLATION
  const p1ViewP2Invoice = await request(`/api/parent/invoices/${p2Payment.id}`, { headers: { Authorization: `Bearer ${parent1Token}` } });
  record('Payment Privacy', 'Parent 1 cannot access Parent 2 invoice (403 IDOR_VIOLATION)', p1ViewP2Invoice.status === 403 && p1ViewP2Invoice.body?.code === 'IDOR_VIOLATION', 403, p1ViewP2Invoice.status);

  // Student attempts to access parent payments endpoint -> 403 Forbidden
  const studentPayList = await request('/api/parent/payments', { headers: { Authorization: `Bearer ${student1Token}` } });
  record('Payment Privacy', 'Student cannot access /api/parent/payments (403 Forbidden)', studentPayList.status === 403, 403, studentPayList.status);

  // Unauthenticated user attempts to view receipt proof -> 401 Unauthorized
  const unauthProof = await request('/api/payments/proof/some-receipt.jpg');
  record('Payment Privacy', 'Unauthenticated receipt download returns 401', unauthProof.status === 401, 401, unauthProof.status);

  // -------------------------------------------------------------------
  // 7. Only authorized administrators can perform administrative actions
  // -------------------------------------------------------------------
  console.log('\n--- 7. Testing Authorized Administrator Actions ---');
  // Admin lists users -> 200 OK
  const adminUsersList = await request('/api/admin/users', { headers: { Authorization: `Bearer ${adminToken}` } });
  record('Admin Action', 'Admin can list users via /api/admin/users (200 OK)', adminUsersList.status === 200, 200, adminUsersList.status);

  // Admin lists payment queue -> 200 OK
  const adminPaymentsList = await request('/api/payments/admin/list', { headers: { Authorization: `Bearer ${adminToken}` } });
  record('Admin Action', 'Admin can list payment queue via /api/payments/admin/list (200 OK)', adminPaymentsList.status === 200, 200, adminPaymentsList.status);

  // Admin views audit logs -> 200 OK
  const adminAuditLogs = await request('/api/admin/audit-logs', { headers: { Authorization: `Bearer ${adminToken}` } });
  record('Admin Action', 'Admin can view audit logs via /api/admin/audit-logs (200 OK)', adminAuditLogs.status === 200, 200, adminAuditLogs.status);

  // Non-admin (teacher) attempts to view audit logs -> 403 Forbidden
  const teacherAudit = await request('/api/admin/audit-logs', { headers: { Authorization: `Bearer ${teacherToken}` } });
  record('Admin Action', 'Teacher cannot view admin audit logs (403 Forbidden)', teacherAudit.status === 403, 403, teacherAudit.status);

  // -------------------------------------------------------------------
  // 8. User identity and permissions are verified on the backend
  // -------------------------------------------------------------------
  console.log('\n--- 8. Testing Backend Identity & Session Verification ---');
  // Parent 1 tries query parameter tampering: ?parentId=<parent2Id>
  const tamperQuery = await request(`/api/parent/children?parentId=${parent2User.id}`, { headers: { Authorization: `Bearer ${parent1Token}` } });
  const tamperReturnedIds = (tamperQuery.body?.data || []).map((c: any) => c.id);
  const tamperIgnored = !tamperReturnedIds.includes(student2Db?.id);
  record('Backend Identity', 'Backend extracts identity from token, ignoring query param injection', tamperIgnored, String(true), String(tamperIgnored));

  // /api/auth/me returns the verified backend identity matching the token
  const meAdmin = await request('/api/auth/me', { headers: { Authorization: `Bearer ${adminToken}` } });
  record('Backend Identity', '/api/auth/me resolves exact database identity', meAdmin.body?.user?.email === adminUser.email && meAdmin.body?.user?.role === 'SUPER_ADMIN', String(true), String(meAdmin.body?.user?.role === 'SUPER_ADMIN'));

  // -------------------------------------------------------------------
  // 9. Invalid and expired tokens are rejected
  // -------------------------------------------------------------------
  console.log('\n--- 9. Testing Invalid and Expired Token Rejection ---');
  // Forged signature
  const forgedToken = jwt.sign(
    { id: adminUser.id, email: adminUser.email, role: 'SUPER_ADMIN', name: 'Forged' },
    'untrusted_attacker_secret_key_123',
    { expiresIn: '15m' }
  );
  const forgedRes = await request('/api/auth/me', { headers: { Authorization: `Bearer ${forgedToken}` } });
  record('Token Integrity', 'Forged JWT signature rejected with 401', forgedRes.status === 401, 401, forgedRes.status);

  // Tampered payload (signature from valid token attached to altered payload)
  const parts = adminToken.split('.');
  const tamperedPayload = Buffer.from(JSON.stringify({ id: adminUser.id, role: 'SUPER_ADMIN' })).toString('base64url');
  const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
  const tamperedRes = await request('/api/auth/me', { headers: { Authorization: `Bearer ${tamperedToken}` } });
  record('Token Integrity', 'Tampered JWT payload rejected with 401', tamperedRes.status === 401, 401, tamperedRes.status);

  // Expired token (signed with valid key but expired 10 minutes ago)
  const jwtSecret = process.env.JWT_SECRET || 'viji_phonics_academy_secure_jwt_secret_key_2026_xyz';
  const expiredToken = jwt.sign(
    { id: student1User.id, email: student1User.email, role: 'STUDENT', name: student1User.name },
    jwtSecret,
    { expiresIn: '-10m' }
  );
  const expiredRes = await request('/api/parent/children', { headers: { Authorization: `Bearer ${expiredToken}` } });
  record('Token Integrity', 'Expired JWT rejected with 401 (TOKEN_EXPIRED)', expiredRes.status === 401 && expiredRes.body?.code === 'TOKEN_EXPIRED', 401, expiredRes.status);

  const expiredMeRes = await request('/api/auth/me', { headers: { Authorization: `Bearer ${expiredToken}` } });
  record('Token Integrity', 'Expired JWT on /api/auth/me rejected with 401', expiredMeRes.status === 401, 401, expiredMeRes.status);

  // Blank / malformed header
  const malformedRes = await request('/api/auth/me', { headers: { Authorization: 'Bearer not-a-real-token' } });
  record('Token Integrity', 'Malformed token string rejected with 401', malformedRes.status === 401, 401, malformedRes.status);

  // -------------------------------------------------------------------
  // Summary Report
  // -------------------------------------------------------------------
  console.log('\n========================================================================');
  console.log('📊 AUTHENTICATION & RBAC REGRESSION TEST SUMMARY');
  console.log('========================================================================');
  const total = assertions.length;
  const passed = assertions.filter(a => a.passed).length;
  const failed = assertions.filter(a => !a.passed).length;

  console.log(`TOTAL ASSERTIONS EVALUATED: ${total}`);
  console.log(`PASSED:                    ${passed}`);
  console.log(`FAILED:                    ${failed}`);
  console.log('========================================================================\n');

  // Clean shutdown
  try {
    if (server) {
      server.close();
    }
    await prisma.$disconnect();
  } catch {}

  process.exit(failed > 0 ? 1 : 0);
}

runRegressionSuite().catch(async (err) => {
  console.error('Fatal regression suite error:', err);
  try {
    if (server) server.close();
    await prisma.$disconnect();
  } catch {}
  process.exit(1);
});
