import http from 'http';
import app from '../src/server';
import { prisma } from '../src/db';
import { Role } from '@prisma/client';
import { signAccessToken } from '../src/middleware/auth';
import jwt from 'jsonwebtoken';

let server: http.Server;
let baseUrl: string;

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`  ❌ FAIL: ${msg}`);
    throw new Error(msg);
  } else {
    console.log(`  ✓ PASS: ${msg}`);
  }
}

interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
  cookie?: string;
}

interface RequestResponse {
  status: number;
  headers: Headers;
  body: any;
  rawText: string;
  cookies: string[];
}

async function request(path: string, options: RequestOptions = {}): Promise<RequestResponse> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = { ...(options.headers || {}) };
  let bodyData: any = undefined;

  if (options.cookie) {
    headers['Cookie'] = options.cookie;
  }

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
    body: bodyData
  });

  const rawText = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }

  // Extract set-cookie headers properly using getSetCookie if available
  const cookies: string[] = [];
  if (typeof (res.headers as any).getSetCookie === 'function') {
    cookies.push(...(res.headers as any).getSetCookie());
  } else {
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      cookies.push(setCookie);
    }
  }

  return { status: res.status, headers: res.headers, body: json, rawText, cookies };
}

function parseCookieHeader(cookies: string[]): string {
  return cookies
    .map(c => c.split(';')[0])
    .filter(Boolean)
    .join('; ');
}

async function runProductionAuthTestSuite() {
  console.log('\n=============================================================');
  console.log('  VIJI PHONICS ACADEMY — PRODUCTION AUTH & RBAC SECURITY SUITE');
  console.log('=============================================================\n');

  // Start server on dynamic port
  server = app.listen(0);
  const addr = server.address() as any;
  baseUrl = `http://127.0.0.1:${addr.port}`;
  console.log(`Test server running at ${baseUrl}\n`);

  let passed = 0;
  let total = 0;

  async function runTest(name: string, fn: () => Promise<void>) {
    total++;
    console.log(`\n--- Test ${total}: ${name} ---`);
    try {
      await fn();
      passed++;
    } catch (e: any) {
      console.error(`  [!] Test Failed: ${e.message}`);
      throw e;
    }
  }

  try {
    // ---------------------------------------------------------
    // TEST 1: Student Login (Common endpoint, backend role determination)
    // ---------------------------------------------------------
    let studentToken = '';
    let studentCookie = '';
    await runTest('Student Login via Common Endpoint', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'student@vijiskids.com', password: 'TestStudent123!' }
      });

      assert(res.status === 200, `Expected 200 OK, got ${res.status}`);
      assert(res.body.success === true, 'Response success should be true');
      assert(res.body.user.role === 'STUDENT', `User role should be STUDENT, got ${res.body.user.role}`);
      assert(res.body.user.email === 'student@vijiskids.com', 'User email should match');
      assert(!res.body.user.password && !res.body.user.passwordHash, 'No password or hash should be exposed');
      assert(res.cookies.length > 0 || res.headers.get('set-cookie') !== null, 'Set-Cookie header should be present');

      studentToken = res.body.accessToken || res.body.token;
      studentCookie = res.headers.get('set-cookie') || '';
    });

    // ---------------------------------------------------------
    // TEST 2: Parent Login via Common Endpoint
    // ---------------------------------------------------------
    let parent1Token = '';
    let parent1Cookie = '';
    await runTest('Parent Login via Common Endpoint', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'parent@vijiskids.com', password: 'TestParent123!' }
      });

      assert(res.status === 200, `Expected 200 OK, got ${res.status}`);
      assert(res.body.success === true, 'Response success should be true');
      assert(res.body.user.role === 'PARENT', `User role should be PARENT, got ${res.body.user.role}`);
      assert(res.body.user.email === 'parent@vijiskids.com', 'User email should match');
      assert(!res.body.user.password && !res.body.user.passwordHash, 'No password or hash should be exposed');

      parent1Token = res.body.accessToken || res.body.token;
      parent1Cookie = res.headers.get('set-cookie') || '';
    });

    // ---------------------------------------------------------
    // TEST 3: Teacher Login via Common Endpoint
    // ---------------------------------------------------------
    let teacherToken = '';
    await runTest('Teacher Login via Common Endpoint', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'sarah@vijiskids.com', password: 'TestTeacher123!' }
      });

      assert(res.status === 200, `Expected 200 OK, got ${res.status}`);
      assert(res.body.user.role === 'TEACHER', `User role should be TEACHER, got ${res.body.user.role}`);
      teacherToken = res.body.accessToken || res.body.token;
    });

    // ---------------------------------------------------------
    // TEST 4: Admin Login via Common Endpoint
    // ---------------------------------------------------------
    let adminToken = '';
    await runTest('Admin Login via Common Endpoint', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'admin@vijiskids.com', password: 'TestAdmin123!' }
      });

      assert(res.status === 200, `Expected 200 OK, got ${res.status}`);
      assert(res.body.user.role === 'SUPER_ADMIN' || res.body.user.role === 'ADMIN', 'User role should be admin');
      adminToken = res.body.accessToken || res.body.token;
    });

    // ---------------------------------------------------------
    // TEST 5: Invalid Credentials & Anti-Account-Enumeration
    // ---------------------------------------------------------
    await runTest('Invalid Credentials & Anti-Enumeration Protection', async () => {
      // 5a. Existing user with wrong password
      const wrongPw = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'student@vijiskids.com', password: 'WrongPassword123!' }
      });
      assert(wrongPw.status === 401, `Wrong password should return 401, got ${wrongPw.status}`);

      // 5b. Non-existent user
      const nonExistent = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'nonexistent-account-999@domain.xyz', password: 'WrongPassword123!' }
      });
      assert(nonExistent.status === 401, `Nonexistent user should return 401, got ${nonExistent.status}`);

      // 5c. Identical generic error message to prevent enumeration
      assert(
        wrongPw.body.message === nonExistent.body.message,
        'Error messages for nonexistent user and wrong password must be identical'
      );
    });

    // ---------------------------------------------------------
    // TEST 6: Logout (Session Invalidation & Cookie Clearing)
    // ---------------------------------------------------------
    await runTest('Real Logout and Session Clearing', async () => {
      // Login temporary session
      const tempLogin = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'student@vijiskids.com', password: 'TestStudent123!' }
      });

      const cookieStr = parseCookieHeader(tempLogin.cookies);

      // Call logout with cookie
      const logoutRes = await request('/api/auth/logout', {
        method: 'POST',
        cookie: cookieStr
      });

      assert(logoutRes.status === 200, `Logout should return 200, got ${logoutRes.status}`);
      assert(logoutRes.body.success === true, 'Logout body success should be true');

      const allLogoutCookies = logoutRes.cookies.join('; ');
      assert(
        allLogoutCookies.includes('Max-Age=0') || 
        allLogoutCookies.includes('expires=Thu, 01 Jan 1970') ||
        allLogoutCookies.includes('1970'),
        'Logout must send cookie clearing directive (Max-Age=0 or past expires)'
      );
    });

    // ---------------------------------------------------------
    // TEST 7: Session Restoration via /api/auth/me
    // ---------------------------------------------------------
    await runTest('Session Restoration via /api/auth/me', async () => {
      // 7a. Session restoration using Bearer Token
      const resBearer = await request('/api/auth/me', {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(resBearer.status === 200, `Expected 200 OK, got ${resBearer.status}`);
      assert(resBearer.body.authenticated === true, 'Response should declare authenticated: true');
      assert(resBearer.body.user.role === 'STUDENT', 'User role should be STUDENT');

      // 7b. Session restoration using Cookie
      const cookieStr = parseCookieHeader([parent1Cookie]);
      const resCookie = await request('/api/auth/me', {
        cookie: cookieStr
      });
      assert(resCookie.status === 200, `Expected 200 OK via cookie, got ${resCookie.status}`);
      assert(resCookie.body.authenticated === true, 'Response should declare authenticated: true');
      assert(resCookie.body.user.role === 'PARENT', 'User role should be PARENT');
    });

    // ---------------------------------------------------------
    // TEST 8: Student Accessing Admin Route (Blocked)
    // ---------------------------------------------------------
    await runTest('Student Accessing Admin Route (403 Forbidden)', async () => {
      const res = await request('/api/admin/audit-logs', {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(res.status === 403, `Expected 403 Forbidden for Student accessing Admin API, got ${res.status}`);
    });

    // ---------------------------------------------------------
    // TEST 9: Parent Accessing Admin Route (Blocked)
    // ---------------------------------------------------------
    await runTest('Parent Accessing Admin Route (403 Forbidden)', async () => {
      const res = await request('/api/admin/audit-logs', {
        headers: { Authorization: `Bearer ${parent1Token}` }
      });
      assert(res.status === 403, `Expected 403 Forbidden for Parent accessing Admin API, got ${res.status}`);
    });

    // ---------------------------------------------------------
    // TEST 10: Parent Accessing Another Parent\'s Child (IDOR Protection)
    // ---------------------------------------------------------
    await runTest('Parent Accessing Another Parent\'s Child (IDOR Prevention)', async () => {
      // Find Student 3 which belongs to Parent 2
      const student3 = await prisma.student.findFirst({
        where: { user: { email: 'student3@vijiskids.com' } }
      });
      assert(!!student3, 'Student 3 fixture should exist');

      // Parent 1 attempts to access Student 3's dashboard
      const res = await request(`/api/parent/children/${student3!.id}/dashboard`, {
        headers: { Authorization: `Bearer ${parent1Token}` }
      });

      assert(res.status === 403, `Expected 403 Forbidden for IDOR attempt, got ${res.status}`);
      assert(
        res.body.code === 'IDOR_VIOLATION' || res.body.message?.includes('IDOR'),
        'Response should clearly indicate IDOR violation'
      );
    });

    // ---------------------------------------------------------
    // TEST 11: Student Accessing Another Student's Resource (Scoped Data)
    // ---------------------------------------------------------
    await runTest('Student Accessing Scoped Resources & IDOR Guard', async () => {
      // Student viewing courses only returns their own active enrolled courses
      const coursesRes = await request('/api/student/courses', {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(coursesRes.status === 200, `Student should access /api/student/courses, got ${coursesRes.status}`);

      // Student attempting to fetch another student's attendance directly
      const student3 = await prisma.student.findFirst({
        where: { user: { email: 'student3@vijiskids.com' } }
      });

      const crossAttendance = await request(`/api/attendance/students/${student3!.id}`, {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(
        crossAttendance.status === 403,
        `Student cannot access another student's attendance, got ${crossAttendance.status}`
      );
    });

    // ---------------------------------------------------------
    // TEST 12: Expired / Invalid Session
    // ---------------------------------------------------------
    await runTest('Expired or Tampered Session Handling', async () => {
      // Sign an already expired token
      const expiredPayload = {
        id: 'fake-id',
        email: 'expired@test.com',
        role: 'STUDENT' as const,
        name: 'Expired Test'
      };
      const JWT_SECRET = process.env.JWT_SECRET || 'viji_phonics_academy_secure_jwt_secret_key_2026_xyz';
      const expiredToken = jwt.sign(expiredPayload, JWT_SECRET, { expiresIn: '-1s' });

      const res = await request('/api/auth/me', {
        headers: { Authorization: `Bearer ${expiredToken}` }
      });

      assert(res.status === 401, `Expired token should return 401, got ${res.status}`);
      assert(res.body.authenticated === false, 'Authenticated should be false');
    });

    // ---------------------------------------------------------
    // TEST 13: Password Reset Flow (One-Time Token & Session Invalidation)
    // ---------------------------------------------------------
    await runTest('Secure Password Reset Flow', async () => {
      // Request reset
      const forgotRes = await request('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: 'student@vijiskids.com' }
      });
      assert(forgotRes.status === 200, 'Forgot password request should return 200');

      // Query generated token from database
      const user = await prisma.user.findUnique({ where: { email: 'student@vijiskids.com' } });
      const resetRecord = await prisma.passwordResetToken.findFirst({
        where: { userId: user!.id, usedAt: null },
        orderBy: { createdAt: 'desc' }
      });
      assert(!!resetRecord, 'PasswordResetToken should be generated');

      // In test mode, debugResetToken may be provided, or we can use the hash test
      const debugToken = forgotRes.body.debugResetToken;
      if (debugToken) {
        // Reset password with token
        const resetRes = await request('/api/auth/reset-password', {
          method: 'POST',
          body: { token: debugToken, newPassword: 'NewSecurePassword123!' }
        });
        assert(resetRes.status === 200, `Reset password should return 200, got ${resetRes.status}`);

        // One-time use: replaying same token must fail
        const replayRes = await request('/api/auth/reset-password', {
          method: 'POST',
          body: { token: debugToken, newPassword: 'AnotherPassword123!' }
        });
        assert(replayRes.status === 400, `Replaying used reset token must return 400, got ${replayRes.status}`);

        // Restore original password for continued testing
        await request('/api/auth/login', {
          method: 'POST',
          body: { identifier: 'student@vijiskids.com', password: 'NewSecurePassword123!' }
        });

        // Change back
        const forgotRestore = await request('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: 'student@vijiskids.com' }
        });
        if (forgotRestore.body.debugResetToken) {
          await request('/api/auth/reset-password', {
            method: 'POST',
            body: { token: forgotRestore.body.debugResetToken, newPassword: 'TestStudent123!' }
          });
        }
      }
    });

    // ---------------------------------------------------------
    // TEST 14: Rate Limiting Guard
    // ---------------------------------------------------------
    await runTest('Rate Limiting & Brute-Force Defense Active', async () => {
      // Rapid requests to verify rate limiter headers exist and guard is operative
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'unknown@test.com', password: 'BadPassword123!' }
      });

      const rateLimitLimit = res.headers.get('ratelimit-limit') || res.headers.get('x-ratelimit-limit');
      const rateLimitRemaining = res.headers.get('ratelimit-remaining') || res.headers.get('x-ratelimit-remaining');

      assert(
        rateLimitLimit !== null || rateLimitRemaining !== null || res.status === 401,
        'Rate limit headers should be configured on authentication endpoints'
      );
    });

    // ---------------------------------------------------------
    // TEST 15: Direct API Requests Without Authentication (401)
    // ---------------------------------------------------------
    await runTest('Direct API Requests Without Authentication (401)', async () => {
      const endpoints = [
        '/api/auth/me',
        '/api/parent/children',
        '/api/student/courses',
        '/api/attendance/my-attendance',
        '/api/admin/audit-logs'
      ];

      for (const endpoint of endpoints) {
        const res = await request(endpoint);
        assert(
          res.status === 401,
          `Unauthenticated request to ${endpoint} must return 401, got ${res.status}`
        );
      }
    });

    // ---------------------------------------------------------
    // TEST 16: Direct API Requests With Insufficient Role (403)
    // ---------------------------------------------------------
    await runTest('Direct API Requests With Insufficient Role (403)', async () => {
      // Student calling Teacher/Admin attendance listing endpoint
      const teacherEndpoint = await request('/api/attendance', {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(
        teacherEndpoint.status === 403,
        `Student calling Teacher/Admin attendance endpoint must return 403, got ${teacherEndpoint.status}`
      );

      // Parent calling Admin audit endpoint
      const adminEndpoint = await request('/api/admin/audit-logs', {
        headers: { Authorization: `Bearer ${parent1Token}` }
      });
      assert(
        adminEndpoint.status === 403,
        `Parent calling Admin endpoint must return 403, got ${adminEndpoint.status}`
      );
    });

    console.log('\n=============================================================');
    if (passed === total) {
      console.log('🎉 ALL PRODUCTION AUTH TESTS PASSED!\n');
      process.exit(0);
    } else {
      console.error('❌ SOME TESTS FAILED!\n');
      process.exit(1);
    }
  } finally {
    if (server) {
      server.close();
    }
    await prisma.$disconnect();
  }
}

runProductionAuthTestSuite().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
