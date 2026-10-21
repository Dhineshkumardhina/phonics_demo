import app from '../src/server';
import { prisma } from '../src/db';
import { Role } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';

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
  console.log('--- Setting up Analytics Test Fixtures ---');

  // Super Admin
  const admin = await prisma.user.upsert({
    where: { email: 'superadmin-analytics@vijiphonics.com' },
    update: { role: Role.SUPER_ADMIN },
    create: {
      email: 'superadmin-analytics@vijiphonics.com',
      name: 'Super Admin Analytics',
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
    where: { email: 'teacher-analytics@vijiphonics.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher-analytics@vijiphonics.com',
      name: 'Teacher Analytics',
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
    where: { email: 'student-analytics@vijiphonics.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student-analytics@vijiphonics.com',
      name: 'Student Analytics',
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
    where: { email: 'parent-analytics@vijiphonics.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent-analytics@vijiphonics.com',
      name: 'Parent Analytics',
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
  console.log('\n=== SUPER ADMIN ANALYTICS DASHBOARD SUITE STARTING ===\n');

  // ----------------------------------------------------
  // TEST GROUP 1: Role Defense (SUPER_ADMIN Only)
  // ----------------------------------------------------
  console.log('--- Test Group 1: Role-Based Access Control ---');

  // 1.1 Unauthenticated request is rejected
  const resUnauth = await request('GET', '/api/admin/analytics/dashboard');
  assert(resUnauth.status === 401, 'Unauthenticated request rejected (401 Unauthorized)');

  // 1.2 Teacher is rejected (SUPER_ADMIN only)
  const resTeacher = await request('GET', '/api/admin/analytics/dashboard', teacherUser.token);
  assert(resTeacher.status === 403, 'Teacher is forbidden from admin analytics (403 Forbidden)');

  // 1.3 Student is rejected
  const resStudent = await request('GET', '/api/admin/analytics/dashboard', studentUser.token);
  assert(resStudent.status === 403, 'Student is forbidden from admin analytics (403 Forbidden)');

  // 1.4 Parent is rejected
  const resParent = await request('GET', '/api/admin/analytics/dashboard', parentUser.token);
  assert(resParent.status === 403, 'Parent is forbidden from admin analytics (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 2: Super Admin Real Database Analytics
  // ----------------------------------------------------
  console.log('\n--- Test Group 2: Real Database Statistics ---');

  const resAdmin = await request('GET', '/api/admin/analytics/dashboard', superAdmin.token);
  assert(resAdmin.status === 200, 'Super Admin accesses analytics dashboard (200 OK)');
  assert(resAdmin.body.success === true, 'Response indicates success');

  const data = resAdmin.body.data;

  // 2.1 Users count
  assert(typeof data.users.totalStudents === 'number', 'Contains total students count');
  assert(typeof data.users.totalTeachers === 'number', 'Contains total teachers count');
  assert(typeof data.users.totalParents === 'number', 'Contains total parents count');

  // 2.2 Courses & Classes
  assert(typeof data.coursesAndClasses.activeCourses === 'number', 'Contains active courses count');
  assert(typeof data.coursesAndClasses.upcomingLiveClasses === 'number', 'Contains upcoming live classes count');
  assert(typeof data.coursesAndClasses.todayClasses === 'number', "Contains today's classes count");

  // 2.3 Enrollments
  assert(typeof data.enrollments.totalEnrollments === 'number', 'Contains total enrollments count');

  // 2.4 Financials (Payments)
  assert(typeof data.financials.pendingPaymentsCount === 'number', 'Contains pending payments count');
  assert(typeof data.financials.pendingPaymentsAmount === 'number', 'Contains pending payments amount sum');
  assert(typeof data.financials.successfulPaymentsCount === 'number', 'Contains successful payments count');
  assert(typeof data.financials.successfulPaymentsAmount === 'number', 'Contains successful payments amount sum');

  // 2.5 Assignment Submissions
  assert(typeof data.assignments.totalSubmissions === 'number', 'Contains assignment submissions count');
  assert(typeof data.assignments.gradedSubmissions === 'number', 'Contains graded assignment submissions count');

  // 2.6 Attendance Summary
  assert(typeof data.attendance.totalSessions === 'number', 'Contains attendance total sessions');
  assert(typeof data.attendance.present === 'number', 'Contains present count');
  assert(typeof data.attendance.late === 'number', 'Contains late count');
  assert(typeof data.attendance.absent === 'number', 'Contains absent count');
  assert(typeof data.attendance.excused === 'number', 'Contains excused count');
  assert(typeof data.attendance.attendanceRate === 'number', 'Contains attendance rate percentage');

  // 2.7 Chart Data
  assert(Array.isArray(data.chartData) && data.chartData.length === 6, 'Contains 6 months of historical trend data');

  // ----------------------------------------------------
  // TEST GROUP 3: Date Filtering
  // ----------------------------------------------------
  console.log('\n--- Test Group 3: Date Range Filters ---');

  // 3.1 Filter: today
  const resToday = await request('GET', '/api/admin/analytics/dashboard?timeRange=today', superAdmin.token);
  assert(resToday.status === 200, 'Filter timeRange=today succeeds (200 OK)');
  assert(resToday.body.data.filter.timeRange === 'today', 'Response reflects today filter');

  // 3.2 Filter: 7d
  const res7d = await request('GET', '/api/admin/analytics/dashboard?timeRange=7d', superAdmin.token);
  assert(res7d.status === 200, 'Filter timeRange=7d succeeds (200 OK)');

  // 3.3 Filter: 30d
  const res30d = await request('GET', '/api/admin/analytics/dashboard?timeRange=30d', superAdmin.token);
  assert(res30d.status === 200, 'Filter timeRange=30d succeeds (200 OK)');

  // 3.4 Custom date range
  const customStart = new Date(Date.now() - 15 * 86400000).toISOString();
  const customEnd = new Date().toISOString();
  const resCustom = await request(
    'GET',
    `/api/admin/analytics/dashboard?timeRange=custom&startDate=${customStart}&endDate=${customEnd}`,
    superAdmin.token
  );
  assert(resCustom.status === 200, 'Custom date range filter succeeds (200 OK)');
  assert(resCustom.body.data.filter.timeRange === 'custom', 'Reflects custom filter');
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
        console.log('🎉 ALL ADMIN ANALYTICS INTEGRATION TESTS PASSED!');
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
