import { prisma } from '../src/db';

const BASE_URL = 'http://localhost:5000';

interface TestResult {
  suite: string;
  name: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function record(suite: string, name: string, passed: boolean, details?: string) {
  results.push({ suite, name, passed, details });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} [${suite}] ${name}${details ? ` -> ${details}` : ''}`);
}

async function run() {
  console.log('====================================================');
  console.log('VIJI PHONICS ACADEMY — SECURITY & ISOLATION TEST SUITE');
  console.log('====================================================\n');

  // Lookup IDs from database
  const aarav = await prisma.student.findFirst({
    where: { user: { email: 'student@vijiskids.com' } },
    include: { user: true, parent: { include: { user: true } } }
  });

  const ananya = await prisma.student.findFirst({
    where: { user: { email: 'ananya@vijiskids.com' } },
    include: { user: true, parent: { include: { user: true } } }
  });

  const rohan = await prisma.student.findFirst({
    where: { user: { email: 'student3@vijiskids.com' } },
    include: { user: true, parent: { include: { user: true } } }
  });

  const parent1 = await prisma.parent.findFirst({
    where: { user: { email: 'parent@vijiskids.com' } },
    include: { user: true }
  });

  const parent2 = await prisma.parent.findFirst({
    where: { user: { email: 'parent2@vijiskids.com' } },
    include: { user: true }
  });

  console.log('Test Fixtures:');
  console.log(`- Parent 1 (Priya): ${parent1?.id} (user: ${parent1?.user.email})`);
  console.log(`  - Child 1 (Aarav): ${aarav?.id} (${aarav?.studentIdNumber})`);
  console.log(`  - Child 2 (Ananya): ${ananya?.id} (${ananya?.studentIdNumber})`);
  console.log(`- Parent 2 (Karthik): ${parent2?.id} (user: ${parent2?.user.email})`);
  console.log(`  - Child 3 (Rohan): ${rohan?.id} (${rohan?.studentIdNumber})`);
  console.log('\n----------------------------------------------------\n');

  // ==========================================
  // SUITE 1: SEPARATE LOGIN ENDPOINTS & ROLE REJECTION
  // ==========================================
  console.log('--- SUITE 1: Login Endpoints & Role Verification ---');

  // 1.1 Student login with Student credentials -> 200 OK
  const sRes1 = await fetch(`${BASE_URL}/api/auth/student/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'student@vijiskids.com', password: 'TestStudent123!' })
  });
  const sData1 = await sRes1.json();
  const studentToken = sData1.token;
  record('Auth Endpoints', 'Student endpoint accepts Student account', sRes1.status === 200 && sData1.success === true && sData1.user.role === 'STUDENT', `Status: ${sRes1.status}`);

  // 1.2 Student login with Parent credentials -> 403 Forbidden
  const sRes2 = await fetch(`${BASE_URL}/api/auth/student/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'parent@vijiskids.com', password: 'TestParent123!' })
  });
  const sData2 = await sRes2.json();
  record('Auth Endpoints', 'Student endpoint REJECTS Parent account with 403', sRes2.status === 403 && sData2.code === 'ROLE_MISMATCH', `Status: ${sRes2.status}, msg: ${sData2.message}`);

  // 1.3 Parent login with Parent credentials -> 200 OK
  const pRes1 = await fetch(`${BASE_URL}/api/auth/parent/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'parent@vijiskids.com', password: 'TestParent123!' })
  });
  const pData1 = await pRes1.json();
  const parent1Token = pData1.token;
  record('Auth Endpoints', 'Parent endpoint accepts Parent account', pRes1.status === 200 && pData1.success === true && pData1.user.role === 'PARENT', `Status: ${pRes1.status}`);

  // 1.4 Parent login with Student credentials -> 403 Forbidden
  const pRes2 = await fetch(`${BASE_URL}/api/auth/parent/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'student@vijiskids.com', password: 'TestStudent123!' })
  });
  const pData2 = await pRes2.json();
  record('Auth Endpoints', 'Parent endpoint REJECTS Student account with 403', pRes2.status === 403 && pData2.code === 'ROLE_MISMATCH', `Status: ${pRes2.status}, msg: ${pData2.message}`);

  // 1.5 Parent 2 Login
  const p2Res = await fetch(`${BASE_URL}/api/auth/parent/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'parent2@vijiskids.com', password: 'TestParent123!' })
  });
  const p2Data = await p2Res.json();
  const parent2Token = p2Data.token;
  record('Auth Endpoints', 'Parent 2 logs in successfully', p2Res.status === 200 && p2Data.success === true);

  // 1.6 Admin Login
  const aRes = await fetch(`${BASE_URL}/api/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin@vijiskids.com', password: 'TestAdmin123!' })
  });
  const aData = await aRes.json();
  const adminToken = aData.token;
  record('Auth Endpoints', 'Admin endpoint accepts Admin account', aRes.status === 200 && aData.success === true);

  // 1.7 Admin endpoint rejects Student account -> 403
  const aRes2 = await fetch(`${BASE_URL}/api/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'student@vijiskids.com', password: 'TestStudent123!' })
  });
  const aData2 = await aRes2.json();
  record('Auth Endpoints', 'Admin endpoint REJECTS Student account with 403', aRes2.status === 403 && aData2.code === 'ROLE_MISMATCH');

  // ==========================================
  // SUITE 2: CRITICAL PARENT ↔ STUDENT DATA ISOLATION (IDOR / BOLA)
  // ==========================================
  console.log('\n--- SUITE 2: Parent ↔ Student Isolation & IDOR Protection ---');

  // 2.1 Parent 1 fetches children list
  const c1Res = await fetch(`${BASE_URL}/api/parent/children`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const c1Data = await c1Res.json();
  const c1Ids = c1Data.data.map((c: any) => c.id);
  const parent1SeesOnlyAaravAndAnanya = c1Ids.includes(aarav!.id) && c1Ids.includes(ananya!.id) && !c1Ids.includes(rohan!.id);
  record('Data Isolation', 'Parent 1 lists children: sees Aarav & Ananya, NEVER sees Rohan', parent1SeesOnlyAaravAndAnanya, `Returned: ${c1Data.data.map((c: any) => c.name).join(', ')}`);

  // 2.2 Parent 2 fetches children list
  const c2Res = await fetch(`${BASE_URL}/api/parent/children`, {
    headers: { Authorization: `Bearer ${parent2Token}` }
  });
  const c2Data = await c2Res.json();
  const c2Ids = c2Data.data.map((c: any) => c.id);
  const parent2SeesOnlyRohan = c2Ids.includes(rohan!.id) && !c2Ids.includes(aarav!.id) && !c2Ids.includes(ananya!.id);
  record('Data Isolation', 'Parent 2 lists children: sees Rohan, NEVER sees Aarav or Ananya', parent2SeesOnlyRohan, `Returned: ${c2Data.data.map((c: any) => c.name).join(', ')}`);

  // 2.3 Parent 1 accesses own child dashboard (Aarav) -> 200 OK
  const d1Res = await fetch(`${BASE_URL}/api/parent/children/${aarav!.id}/dashboard`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const d1Data = await d1Res.json();
  record('IDOR Prevention', 'Parent 1 accesses own child dashboard (Aarav) -> 200 OK', d1Res.status === 200 && d1Data.success === true);

  // 2.4 Parent 1 attempts to access OTHER parent\'s child (Rohan) via /api/parent/children/:id/dashboard -> 403 Forbidden!
  const idor1Res = await fetch(`${BASE_URL}/api/parent/children/${rohan!.id}/dashboard`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const idor1Data = await idor1Res.json();
  record('IDOR Prevention', 'Parent 1 accessing Rohan dashboard -> 403 Forbidden (IDOR_VIOLATION)', idor1Res.status === 403 && idor1Data.code === 'IDOR_VIOLATION', `Status: ${idor1Res.status}, reason: ${idor1Data.message}`);

  // 2.5 Parent 1 attempts direct request /api/parent/students/:studentId with Rohan\'s ID -> 403 Forbidden!
  const idor2Res = await fetch(`${BASE_URL}/api/parent/students/${rohan!.id}`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const idor2Data = await idor2Res.json();
  record('IDOR Prevention', 'Parent 1 requesting /api/parent/students/:rohanId -> 403 Forbidden (IDOR_VIOLATION)', idor2Res.status === 403 && idor2Data.code === 'IDOR_VIOLATION', `Status: ${idor2Res.status}`);

  // 2.6 Parent 1 attempts direct request /api/parent/students/:studentId/courses with Rohan\'s ID -> 403 Forbidden!
  const idor3Res = await fetch(`${BASE_URL}/api/parent/students/${rohan!.id}/courses`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const idor3Data = await idor3Res.json();
  record('IDOR Prevention', 'Parent 1 requesting /api/parent/students/:rohanId/courses -> 403 Forbidden', idor3Res.status === 403 && idor3Data.code === 'IDOR_VIOLATION');

  // 2.7 Parent 1 attempts direct request /api/parent/students/:studentId/attendance with Rohan\'s ID -> 403 Forbidden!
  const idor4Res = await fetch(`${BASE_URL}/api/parent/students/${rohan!.id}/attendance`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const idor4Data = await idor4Res.json();
  record('IDOR Prevention', 'Parent 1 requesting /api/parent/students/:rohanId/attendance -> 403 Forbidden', idor4Res.status === 403 && idor4Data.code === 'IDOR_VIOLATION');

  // 2.8 Parent 1 attempts direct request /api/parent/students/:studentId/assignments with Rohan\'s ID -> 403 Forbidden!
  const idor5Res = await fetch(`${BASE_URL}/api/parent/students/${rohan!.id}/assignments`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const idor5Data = await idor5Res.json();
  record('IDOR Prevention', 'Parent 1 requesting /api/parent/students/:rohanId/assignments -> 403 Forbidden', idor5Res.status === 403 && idor5Data.code === 'IDOR_VIOLATION');

  // 2.9 Parent 2 accesses own child (Rohan) -> 200 OK
  const p2OwnRes = await fetch(`${BASE_URL}/api/parent/children/${rohan!.id}/dashboard`, {
    headers: { Authorization: `Bearer ${parent2Token}` }
  });
  record('IDOR Prevention', 'Parent 2 accesses own child (Rohan) -> 200 OK', p2OwnRes.status === 200);

  // 2.10 Parent 2 attempts to access Parent 1\'s child (Aarav) -> 403 Forbidden!
  const idor6Res = await fetch(`${BASE_URL}/api/parent/children/${aarav!.id}/dashboard`, {
    headers: { Authorization: `Bearer ${parent2Token}` }
  });
  const idor6Data = await idor6Res.json();
  record('IDOR Prevention', 'Parent 2 accessing Aarav dashboard -> 403 Forbidden (IDOR_VIOLATION)', idor6Res.status === 403 && idor6Data.code === 'IDOR_VIOLATION');

  // 2.11 Parent attempts to tamper with parentId in query parameter: Backend ignores parentId query param
  const tamperRes = await fetch(`${BASE_URL}/api/parent/children?parentId=${parent2!.id}`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  const tamperData = await tamperRes.json();
  const tamperIds = tamperData.data.map((c: any) => c.id);
  const ignoredTamperedParentId = tamperIds.includes(aarav!.id) && !tamperIds.includes(rohan!.id);
  record('Security Non-Trust', 'Backend ignores parentId in query/body; determines parent from session', ignoredTamperedParentId);

  // ==========================================
  // SUITE 3: CROSS-ROLE RBAC ACCESS ENFORCEMENT
  // ==========================================
  console.log('\n--- SUITE 3: Cross-Role RBAC Authorization ---');

  // 3.1 Student attempts to access parent children API -> 403 Forbidden
  const sCross1 = await fetch(`${BASE_URL}/api/parent/children`, {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  record('Cross-Role RBAC', 'Student accessing /api/parent/children -> 403 Forbidden', sCross1.status === 403);

  // 3.2 Student attempts to access admin parents API -> 403 Forbidden
  const sCross2 = await fetch(`${BASE_URL}/api/parents`, {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  record('Cross-Role RBAC', 'Student accessing /api/parents (Admin) -> 403 Forbidden', sCross2.status === 403);

  // 3.3 Parent attempts to access admin parents API -> 403 Forbidden
  const pCross1 = await fetch(`${BASE_URL}/api/parents`, {
    headers: { Authorization: `Bearer ${parent1Token}` }
  });
  record('Cross-Role RBAC', 'Parent accessing /api/parents (Admin) -> 403 Forbidden', pCross1.status === 403);

  // 3.4 Unauthenticated request -> 401 Unauthorized
  const unauthRes = await fetch(`${BASE_URL}/api/parent/children`);
  record('Cross-Role RBAC', 'Unauthenticated request to protected API -> 401 Unauthorized', unauthRes.status === 401);

  // ==========================================
  // SUITE 4: ADMIN PARENT-STUDENT MANAGEMENT
  // ==========================================
  console.log('\n--- SUITE 4: Admin Parent-Student Relationship Management ---');

  // 4.1 Admin lists all parents with linked children
  const admPRes = await fetch(`${BASE_URL}/api/parents`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const admPData = await admPRes.json();
  record('Admin Management', 'Admin retrieves all parents with linked children', admPRes.status === 200 && Array.isArray(admPData.data) && admPData.data.length >= 2);

  // Summary
  console.log('\n====================================================');
  const passedCount = results.filter(r => r.passed).length;
  const failedCount = results.filter(r => !r.passed).length;
  console.log(`TOTAL TESTS: ${results.length}`);
  console.log(`PASSED: ${passedCount}`);
  console.log(`FAILED: ${failedCount}`);
  console.log('====================================================');

  if (failedCount > 0) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
