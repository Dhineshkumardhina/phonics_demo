import axios from 'axios';
import jwt from 'jsonwebtoken';

const BASE_URL = 'http://127.0.0.1:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'viji_phonics_academy_secure_jwt_secret_key_2026_xyz';

interface TestResult {
  name: string;
  passed: boolean;
  expectedStatus: number;
  actualStatus: number;
  details?: string;
}

const results: TestResult[] = [];

async function recordTest(
  name: string,
  expectedStatus: number,
  fn: () => Promise<{ status: number; data?: any }>
) {
  try {
    const res = await fn();
    const passed = res.status === expectedStatus;
    results.push({
      name,
      passed,
      expectedStatus,
      actualStatus: res.status,
      details: passed ? 'PASSED' : `FAILED: Got status ${res.status}`
    });
    console.log(`[${passed ? 'PASS' : 'FAIL'}] ${name} -> Expected ${expectedStatus}, got ${res.status}`);
  } catch (err: any) {
    const actualStatus = err.response ? err.response.status : 0;
    const passed = actualStatus === expectedStatus;
    results.push({
      name,
      passed,
      expectedStatus,
      actualStatus,
      details: passed ? 'PASSED' : `FAILED: ${err.message}`
    });
    console.log(`[${passed ? 'PASS' : 'FAIL'}] ${name} -> Expected ${expectedStatus}, got ${actualStatus}`);
  }
}

async function runSecuritySuite() {
  console.log('====================================================');
  console.log('  VIJI PHONICS ACADEMY - COMPREHENSIVE SECURITY SUITE');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // STEP 1: UNAUTHENTICATED & FORGED TOKEN ACCESS TESTS
  // ----------------------------------------------------
  console.log('--- 1. Testing Unauthenticated & Forged Access Controls ---');
  await recordTest('1.1 Unauthenticated GET /api/admin/audit-logs (Deny 401)', 401, async () => {
    return await axios.get(`${BASE_URL}/admin/audit-logs`);
  });

  await recordTest('1.2 Unauthenticated GET /api/students (Deny 401)', 401, async () => {
    return await axios.get(`${BASE_URL}/students`);
  });

  await recordTest('1.3 Unauthenticated POST /api/courses (Deny 401)', 401, async () => {
    return await axios.post(`${BASE_URL}/courses`, {
      code: 'HACK-101',
      title: 'Hacked Course',
      fee: 0
    });
  });

  await recordTest('1.4 Invalid Bearer Token to /api/students (Deny 401)', 401, async () => {
    return await axios.get(`${BASE_URL}/students`, {
      headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.forged.invalid' }
    });
  });

  const expiredToken = jwt.sign(
    { id: 'user-admin', email: 'admin@vijiskids.com', role: 'ADMIN', name: 'Admin' },
    JWT_SECRET,
    { expiresIn: -10 }
  );
  await recordTest('1.5 Expired Bearer Token to /api/students (Deny 401)', 401, async () => {
    return await axios.get(`${BASE_URL}/students`, {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
  });

  await recordTest('1.6 Attacker arbitrary dynamic admin login (Deny 401)', 401, async () => {
    return await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'attacker-admin@evil.com',
      password: 'password'
    });
  });

  await recordTest('1.7 Legitimate user with wrong password (Deny 401)', 401, async () => {
    return await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'admin@vijiskids.com',
      password: 'CompletelyWrongPassword!'
    });
  });

  // ----------------------------------------------------
  // STEP 2: STUDENT ROLE & SELF-ESCALATION TESTS
  // ----------------------------------------------------
  console.log('\n--- 2. Testing Student Role Permissions & Boundaries ---');
  let studentToken = '';
  try {
    const studentLogin = await axios.post(`${BASE_URL}/auth/student/login`, {
      identifier: 'student@vijiskids.com',
      password: 'TestStudent123!',
      role: 'SUPER_ADMIN' // Client attempts to supply role in body
    });
    studentToken = studentLogin.data.token || studentLogin.data.accessToken;
    const decoded: any = jwt.decode(studentToken);
    const selfEscalationPrevented = decoded?.role === 'STUDENT';
    console.log('Student Login Status:', studentLogin.status, '| Actual Token Role:', decoded?.role, '| Escalation Prevented:', selfEscalationPrevented);
    results.push({
      name: '2.1 Self-role escalation via login body payload ignored',
      passed: selfEscalationPrevented,
      expectedStatus: 200,
      actualStatus: studentLogin.status,
      details: selfEscalationPrevented ? 'PASSED' : 'FAILED: User assigned requested role'
    });
  } catch (err: any) {
    console.error('Student login error:', err.response?.data || err.message);
  }

  await recordTest('2.2 Student Token to /api/admin/audit-logs (Forbidden 403)', 403, async () => {
    return await axios.get(`${BASE_URL}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
  });

  await recordTest('2.3 Student Token to POST /api/courses (Forbidden 403)', 403, async () => {
    return await axios.post(`${BASE_URL}/courses`, {
      code: 'STU-HACK',
      title: 'Student Created Course',
      fee: 100
    }, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
  });

  await recordTest('2.4 Student Token to GET /api/admin/payments (Forbidden 403)', 403, async () => {
    return await axios.get(`${BASE_URL}/admin/payments`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
  });

  // ----------------------------------------------------
  // STEP 3: PARENT ROLE & IDOR ISOLATION TESTS
  // ----------------------------------------------------
  console.log('\n--- 3. Testing Parent Role Permissions & IDOR Boundaries ---');
  let parentToken = '';
  try {
    const parentLogin = await axios.post(`${BASE_URL}/auth/parent/login`, {
      identifier: 'parent@vijiskids.com',
      password: 'TestParent123!'
    });
    parentToken = parentLogin.data.token || parentLogin.data.accessToken;
  } catch (err: any) {
    console.error('Parent login error:', err.response?.data || err.message);
  }

  await recordTest('3.1 Parent Token to /api/admin/payments (Forbidden 403)', 403, async () => {
    return await axios.get(`${BASE_URL}/admin/payments`, {
      headers: { Authorization: `Bearer ${parentToken}` }
    });
  });

  await recordTest('3.2 Parent Token accessing unlinked child profile (IDOR Deny 403)', 403, async () => {
    return await axios.get(`${BASE_URL}/parent/children/fake-unlinked-child-id-999`, {
      headers: { Authorization: `Bearer ${parentToken}` }
    });
  });

  // ----------------------------------------------------
  // STEP 4: TEACHER ROLE PERMISSIONS & BOUNDARIES
  // ----------------------------------------------------
  console.log('\n--- 4. Testing Teacher Role Permissions & Boundaries ---');
  let teacherToken = '';
  try {
    const teacherLogin = await axios.post(`${BASE_URL}/auth/teacher/login`, {
      identifier: 'sarah@vijiskids.com',
      password: 'TestTeacher123!'
    });
    teacherToken = teacherLogin.data.token || teacherLogin.data.accessToken;
    console.log('Teacher Login Status:', teacherLogin.status, 'Role:', teacherLogin.data.user.role);
  } catch (err: any) {
    console.error('Teacher login error:', err.response?.data || err.message);
  }

  await recordTest('4.1 Teacher Token to /api/admin/audit-logs (Forbidden 403)', 403, async () => {
    return await axios.get(`${BASE_URL}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
  });

  await recordTest('4.2 Teacher Token to /api/admin/payments (Forbidden 403)', 403, async () => {
    return await axios.get(`${BASE_URL}/admin/payments`, {
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
  });

  // ----------------------------------------------------
  // STEP 5: ADMINISTRATOR & SESSION MANAGEMENT TESTS
  // ----------------------------------------------------
  console.log('\n--- 5. Testing Administrator Access & Session Lifecycle ---');
  let adminToken = '';
  let adminRefreshToken = '';
  try {
    const adminLogin = await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'admin@vijiskids.com',
      password: 'TestAdmin123!'
    });
    adminToken = adminLogin.data.token || adminLogin.data.accessToken;
    adminRefreshToken = adminLogin.data.refreshToken || '';
    console.log('Admin Login Status:', adminLogin.status, 'Role:', adminLogin.data.user.role);
  } catch (err: any) {
    console.error('Admin login error:', err.response?.data || err.message);
  }

  await recordTest('5.1 Authorized Admin GET /api/admin/audit-logs (Allow 200)', 200, async () => {
    return await axios.get(`${BASE_URL}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
  });

  await recordTest('5.2 Forged Refresh Token to /api/auth/refresh (Deny 401)', 401, async () => {
    return await axios.post(`${BASE_URL}/auth/refresh`, {
      refreshToken: 'forged_fake_refresh_token_string_1234567890'
    });
  });

  let rotatedRefreshToken = '';
  await recordTest('5.3 Valid Session Refresh & Token Rotation (Allow 200)', 200, async () => {
    const res = await axios.post(`${BASE_URL}/auth/refresh`, {
      refreshToken: adminRefreshToken
    });
    if (res.data.token) {
      adminToken = res.data.token;
      rotatedRefreshToken = res.data.refreshToken;
    }
    return res;
  });

  // Test 5.4: Old refresh token should now be invalidated / revoked
  await recordTest('5.4 Replaying old (rotated) refresh token (Deny 401)', 401, async () => {
    return await axios.post(`${BASE_URL}/auth/refresh`, {
      refreshToken: adminRefreshToken // Old token
    });
  });

  // Test 5.5: Logout invalidates the active session
  await recordTest('5.5 Logout with active refresh token (Allow 200)', 200, async () => {
    return await axios.post(`${BASE_URL}/auth/logout`, {
      refreshToken: rotatedRefreshToken
    });
  });

  // Test 5.6: Attempting refresh with logged out token must be rejected
  await recordTest('5.6 Refresh after logout (Deny 401)', 401, async () => {
    return await axios.post(`${BASE_URL}/auth/refresh`, {
      refreshToken: rotatedRefreshToken
    });
  });

  // ----------------------------------------------------
  // STEP 6: PUBLIC CATALOG & GENERAL ACCESS TESTS
  // ----------------------------------------------------
  console.log('\n--- 6. Testing Public Resources & Courses Accessibility ---');
  await recordTest('6.1 Public Course Catalog GET /api/courses (Allow 200)', 200, async () => {
    return await axios.get(`${BASE_URL}/courses`);
  });

  await recordTest('6.2 Public Resources List GET /api/files/public (Allow 200)', 200, async () => {
    return await axios.get(`${BASE_URL}/files/public`);
  });

  console.log('\n====================================================');
  const allPassed = results.every(r => r.passed);
  console.log(`SUMMARY: ${results.filter(r => r.passed).length} / ${results.length} Security Tests Passed.`);
  if (allPassed) {
    console.log('ALL VERIFICATION CHECKS COMPLETED AND CONFIRMED!');
  } else {
    console.log('SOME SECURITY CHECKS FAILED. See details above.');
    process.exit(1);
  }
}

runSecuritySuite().catch(console.error);
