/**
 * Automated Production Feature & Function Verification
 * Target: https://xerova-phonics.workers.dev
 */

const BASE_URL = 'https://xerova-phonics.workers.dev';

interface TestResult {
  category: string;
  name: string;
  status: 'PASSED' | 'FAILED';
  statusCode: number;
  durationMs: number;
  details?: string;
}

const results: TestResult[] = [];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function testEndpoint(
  category: string,
  name: string,
  fn: () => Promise<{ status: number; ok: boolean; data?: any; details?: string }>
) {
  const start = Date.now();
  await sleep(400); // Gentle spacing to avoid rate limiting
  try {
    const res = await fn();
    const duration = Date.now() - start;
    const passed = res.ok;
    results.push({
      category,
      name,
      status: passed ? 'PASSED' : 'FAILED',
      statusCode: res.status,
      durationMs: duration,
      details: res.details || (passed ? 'OK' : 'Unexpected response'),
    });
    console.log(`[${passed ? '✓ PASS' : '✗ FAIL'}] ${category} :: ${name} (${duration}ms) - Status ${res.status}`);
    if (!passed && res.details) {
      console.log(`       Details: ${res.details}`);
    }
  } catch (err: any) {
    const duration = Date.now() - start;
    results.push({
      category,
      name,
      status: 'FAILED',
      statusCode: 0,
      durationMs: duration,
      details: err.message,
    });
    console.log(`[✗ FAIL] ${category} :: ${name} (${duration}ms) - Error: ${err.message}`);
  }
}

async function runAudit() {
  console.log('===============================================================');
  console.log('VIJI PHONICS ACADEMY — END-TO-END FEATURE & FUNCTION AUDIT');
  console.log(`Target: ${BASE_URL}`);
  console.log('===============================================================\n');

  // 1. Edge & Health
  await testEndpoint('Health & Edge', 'Edge Liveness Probe (/health)', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    const data = await res.json();
    return { status: res.status, ok: res.status === 200 && data.status === 'ok', details: JSON.stringify(data) };
  });

  await testEndpoint('Health & Edge', 'Database Connection Probe (/health/db)', async () => {
    const res = await fetch(`${BASE_URL}/health/db`);
    const data = await res.json();
    return { status: res.status, ok: res.status === 200 && data.database === 'connected', details: JSON.stringify(data) };
  });

  await testEndpoint('Health & Edge', 'Full API Readiness (/api/health)', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    const data = await res.json();
    return { status: res.status, ok: res.status === 200 && data.database === 'connected', details: `Status: ${data.status}, DB: ${data.database}` };
  });

  // 2. Authentication for all 4 Roles
  let adminToken = '';
  let teacherToken = '';
  let parentToken = '';
  let studentToken = '';

  await testEndpoint('Authentication', 'Super Admin Login', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@vijiskids.com', password: 'admin123' }),
    });
    const data = await res.json();
    if (data.token) adminToken = data.token;
    return { status: res.status, ok: res.status === 200 && data.success && !!data.token, details: `User: ${data.user?.name} (${data.user?.role})` };
  });

  await testEndpoint('Authentication', 'Teacher Login', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sarah@vijiskids.com', password: 'teacher123', role: 'TEACHER' }),
    });
    const data = await res.json();
    if (data.token) teacherToken = data.token;
    return { status: res.status, ok: res.status === 200 && data.success && !!data.token, details: `User: ${data.user?.name} (${data.user?.role})` };
  });

  await testEndpoint('Authentication', 'Parent Login', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'parent@vijiskids.com', password: 'parent123', role: 'PARENT' }),
    });
    const data = await res.json();
    if (data.token) parentToken = data.token;
    return { status: res.status, ok: res.status === 200 && data.success && !!data.token, details: `User: ${data.user?.name} (${data.user?.role})` };
  });

  await testEndpoint('Authentication', 'Student Login', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@vijiskids.com', password: 'student123', role: 'STUDENT' }),
    });
    const data = await res.json();
    if (data.token) studentToken = data.token;
    return { status: res.status, ok: res.status === 200 && data.success && !!data.token, details: `User: ${data.user?.name} (${data.user?.studentId})` };
  });

  // 3. User Profile Endpoint
  await testEndpoint('Authentication', 'Current Session Profile (/api/auth/me)', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    return { status: res.status, ok: res.status === 200 && data.success, details: `Role: ${data.user?.role}` };
  });

  // 4. Course Management / Catalog
  await testEndpoint('Courses', 'Public & LMS Courses Listing (/api/courses)', async () => {
    const res = await fetch(`${BASE_URL}/api/courses`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const data = await res.json();
    const count = Array.isArray(data.courses) ? data.courses.length : (Array.isArray(data.data) ? data.data.length : (Array.isArray(data) ? data.length : 0));
    return { status: res.status, ok: res.status === 200, details: `Found ${count} courses` };
  });

  // 5. Live Classes
  await testEndpoint('Live Classes', 'List Live Classes (/api/live-classes)', async () => {
    const res = await fetch(`${BASE_URL}/api/live-classes`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    const data = await res.json();
    const list = data.classes || data.data || data;
    const count = Array.isArray(list) ? list.length : 0;
    return { status: res.status, ok: res.status === 200, details: `${count} scheduled live classes` };
  });

  // 6. Assignments
  await testEndpoint('Assignments', 'Student Assignments View (/api/assignments)', async () => {
    const res = await fetch(`${BASE_URL}/api/assignments`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const data = await res.json();
    const list = data.assignments || data.data || data;
    const count = Array.isArray(list) ? list.length : 0;
    return { status: res.status, ok: res.status === 200, details: `${count} assignments retrieved` };
  });

  // 7. Attendance (Teacher Scope)
  await testEndpoint('Attendance', 'Teacher Attendance Overview (/api/attendance)', async () => {
    const res = await fetch(`${BASE_URL}/api/attendance`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    const data = await res.json();
    const count = Array.isArray(data.data) ? data.data.length : (Array.isArray(data) ? data.length : 0);
    return { status: res.status, ok: res.status === 200, details: `${count} attendance records retrieved` };
  });

  // 8. Parent Portal Multi-Child Details
  await testEndpoint('Parent Portal', 'Fetch Linked Children (/api/parent/children)', async () => {
    const res = await fetch(`${BASE_URL}/api/parent/children`, {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    const data = await res.json();
    const children = data.children || data.data || data;
    const count = Array.isArray(children) ? children.length : 0;
    return { status: res.status, ok: res.status === 200, details: `${count} children linked to parent profile` };
  });

  // 9. Notifications
  await testEndpoint('Notifications', 'User Notifications Feed (/api/notifications)', async () => {
    const res = await fetch(`${BASE_URL}/api/notifications`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const data = await res.json();
    const list = data.notifications || data.data || data;
    const count = Array.isArray(list) ? list.length : 0;
    return { status: res.status, ok: res.status === 200, details: `${count} notifications delivered` };
  });

  // 10. Audit Logs (Super Admin only)
  await testEndpoint('Audit & Compliance', 'Admin Audit Logs Access (/api/admin/audit-logs)', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    return { status: res.status, ok: res.status === 200 && data.success, details: data.message || `Audit records accessible` };
  });

  // 11. RBAC Security Defense Check (Negative Test: Student accessing Admin Audit Logs)
  await testEndpoint('RBAC Defense', 'Block Student from Admin Audit Logs (Negative Test)', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const isForbidden = res.status === 403;
    return {
      status: res.status,
      ok: isForbidden,
      details: isForbidden ? 'Access Denied 403 (Security Working)' : `Unexpected status: ${res.status}`,
    };
  });

  // 12. RBAC Security Defense Check (Negative Test: Parent accessing Admin Audit Logs)
  await testEndpoint('RBAC Defense', 'Block Parent from Admin Audit Logs (Negative Test)', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    const isForbidden = res.status === 403;
    return {
      status: res.status,
      ok: isForbidden,
      details: isForbidden ? 'Access Denied 403 (Security Working)' : `Unexpected status: ${res.status}`,
    };
  });

  console.log('\n===============================================================');
  console.log('SUMMARY RESULTS:');
  const passedCount = results.filter((r) => r.status === 'PASSED').length;
  console.log(`TOTAL FEATURES TESTED: ${results.length}`);
  console.log(`PASSED:                ${passedCount}`);
  console.log(`FAILED:                ${results.length - passedCount}`);
  console.log('===============================================================');
}

runAudit();
