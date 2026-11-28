import http from 'http';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { isDbConnected } from '../src/db';
import { devFallbackStore } from '../src/utils/devFallbackStore';
import { UPLOAD_STORAGE_DIR } from '../src/middleware/fileSecurity';

async function runRBACOwnershipSecuritySuite() {
  console.log('\n========================================================================');
  console.log('🛡️  AUTHENTICATION, RBAC & DATA-OWNERSHIP REGRESSION TEST SUITE');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(title: string, condition: boolean, details?: string) {
    if (condition) {
      passed++;
      console.log(`  ✅ PASS: ${title}`);
    } else {
      failed++;
      console.error(`  ❌ FAIL: ${title} ${details ? `(${details})` : ''}`);
    }
  }

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const JWT_SECRET = process.env.JWT_SECRET || 'secure_jwt_secret_key_2026';

  // Seed sample actors in devFallbackStore if not present
  const studentA = devFallbackStore.getStudents()[0] || {
    id: 'stu-demo-001',
    studentId: 'VKA-2026-001',
    name: 'Aarav Sharma',
    userId: 'user-stu-001',
    parentId: 'user-par-001',
    parentEmail: 'parent.aarav@example.com',
    level: 'LEVEL_1',
    teacherAssigned: 'Kavitha R',
  };

  const studentB = devFallbackStore.getStudents()[1] || {
    id: 'stu-demo-002',
    studentId: 'VKA-2026-002',
    name: 'Diya Patel',
    userId: 'user-stu-002',
    parentId: 'user-par-002',
    parentEmail: 'parent.diya@example.com',
    level: 'LEVEL_2',
    teacherAssigned: 'Suresh K',
  };

  // Helper tokens
  function makeToken(user: { id: string; email: string; role: string; name?: string; studentId?: string }) {
    return jwt.sign(
      {
        id: user.id,
        sub: user.id,
        email: user.email,
        role: user.role,
        name: user.name || 'User',
        studentId: user.studentId,
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  }

  const studentAToken = makeToken({ id: studentA.userId, email: 'aarav@example.com', role: 'STUDENT', studentId: studentA.id });
  const studentBToken = makeToken({ id: studentB.userId, email: 'diya@example.com', role: 'STUDENT', studentId: studentB.id });
  const parentAToken = makeToken({ id: studentA.parentId || 'user-par-001', email: studentA.parentEmail || 'parent.aarav@example.com', role: 'PARENT' });
  const parentBToken = makeToken({ id: studentB.parentId || 'user-par-002', email: studentB.parentEmail || 'parent.diya@example.com', role: 'PARENT' });
  const teacherToken = makeToken({ id: 'teacher-kavitha-id', email: 'kavitha@vijiskids.com', role: 'TEACHER', name: 'Kavitha R' });
  const otherTeacherToken = makeToken({ id: 'teacher-other-id', email: 'other.teacher@vijiskids.com', role: 'TEACHER', name: 'Other Teacher' });
  const adminToken = makeToken({ id: 'admin-ops-id', email: 'admin.ops@vijiskids.com', role: 'ADMIN', name: 'Admin Ops' });
  const superAdminToken = makeToken({ id: 'superadmin-boss-id', email: 'superadmin@vijiskids.com', role: 'SUPER_ADMIN', name: 'Super Administrator' });

  try {
    // -----------------------------------------------------------------------
    // PART 1: TEACHER PRIVILEGE RESTRICTION TESTS
    // -----------------------------------------------------------------------
    console.log('--- 1. Teacher Privilege Restrictions ---');

    // 1a. Teacher cannot delete student accounts
    const teacherDeleteRes = await fetch(`${baseUrl}/api/students/${studentA.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert('Teacher cannot delete student accounts (HTTP 403)', teacherDeleteRes.status === 403);

    // 1b. Teacher is authorized to delete notices
    const teacherNoticeDeleteRes = await fetch(`${baseUrl}/api/notices/notice-demo-1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert('Teacher is authorized to delete notices (HTTP 200/404)', [200, 404].includes(teacherNoticeDeleteRes.status));

    // 1c. Teacher cannot modify student outside assigned courses
    const teacherPatchStudentRes = await fetch(`${baseUrl}/api/students/${studentB.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${otherTeacherToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ level: 'LEVEL_2' }),
    });
    assert('Teacher cannot modify student outside assigned courses (HTTP 403)', teacherPatchStudentRes.status === 403);

    // 1d. Teacher GET /api/students shows assigned students
    devFallbackStore.addStudent({
      id: 'stu-kavitha-test-01',
      studentId: 'VKA-2026-999',
      userId: 'user-stu-kavitha',
      name: 'Kavitha Learner',
      email: 'kavitha.learner@example.com',
      parentName: 'Parent K',
      parentId: null,
      parentEmail: null,
      parentPhone: '8220853392',
      parentUserId: null,
      age: '5 years',
      phone: '8220853392',
      level: 'LEVEL_1',
      teacherAssigned: 'Kavitha R',
      feeStatus: 'PAID',
      joinedDate: '2026-10-22'
    });

    const teacherGetStudentsRes = await fetch(`${baseUrl}/api/students`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    const teacherGetStudentsData = await teacherGetStudentsRes.json();
    assert('Teacher GET /api/students succeeds (HTTP 200)', teacherGetStudentsRes.status === 200);
    const assignedStudentFound = teacherGetStudentsData.data?.some((s: any) => s.id === 'stu-kavitha-test-01' || s.name === 'Kavitha Learner');
    assert('Teacher login shows students assigned to that teacher', Boolean(assignedStudentFound));
    const unassignedExcluded = !teacherGetStudentsData.data?.some((s: any) => s.teacherAssigned === 'Suresh K');
    assert('Teacher login excludes students assigned to other tutors', Boolean(unassignedExcluded));

    // -----------------------------------------------------------------------
    // PART 2: ADMIN VS SUPER ADMIN PRIVILEGE DEFENSE
    // -----------------------------------------------------------------------
    console.log('\n--- 2. Admin vs Super Admin Privilege Escalation Defense ---');

    // 2a. Admin cannot promote a user to SUPER_ADMIN
    const adminEscalateRes = await fetch(`${baseUrl}/api/admin/users/${studentB.userId}/role`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'SUPER_ADMIN' }),
    });
    const adminEscalateData = await adminEscalateRes.json();
    assert('Admin cannot promote user to SUPER_ADMIN (HTTP 403)', adminEscalateRes.status === 403);
    assert('Admin privilege escalation code is PRIVILEGE_ESCALATION_FORBIDDEN', adminEscalateData.code === 'PRIVILEGE_ESCALATION_FORBIDDEN');

    // 2b. Admin cannot modify a SUPER_ADMIN account
    const adminModifySuperRes = await fetch(`${baseUrl}/api/admin/users/superadmin-boss-id/role`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'STUDENT' }),
    });
    const adminModifySuperData = await adminModifySuperRes.json();
    assert('Admin cannot modify SUPER_ADMIN role (HTTP 403)', adminModifySuperRes.status === 403);

    // 2c. Admin cannot delete a SUPER_ADMIN account
    const adminDeleteSuperRes = await fetch(`${baseUrl}/api/admin/users/superadmin-boss-id`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert('Admin cannot delete a SUPER_ADMIN account (HTTP 403)', adminDeleteSuperRes.status === 403);

    // 2d. Admin cannot deactivate a SUPER_ADMIN account
    const adminDeactivateSuperRes = await fetch(`${baseUrl}/api/admin/users/superadmin-boss-id/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: false }),
    });
    assert('Admin cannot deactivate a SUPER_ADMIN account (HTTP 403)', adminDeactivateSuperRes.status === 403);

    // 2e. Admin cannot modify their own role (self-escalation)
    const adminSelfModifyRes = await fetch(`${baseUrl}/api/admin/users/admin-ops-id/role`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'SUPER_ADMIN' }),
    });
    const adminSelfModifyData = await adminSelfModifyRes.json();
    assert('Admin cannot modify own role (HTTP 400)', adminSelfModifyRes.status === 400);
    assert('Self role modification code is CANNOT_MODIFY_OWN_ROLE', adminSelfModifyData.code === 'CANNOT_MODIFY_OWN_ROLE');

    // 2f. Admin CAN delete notices and students (authorized admin tasks)
    const adminNoticeDeleteRes = await fetch(`${baseUrl}/api/notices/notice-test-temp`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert('Admin is authorized to delete notices (HTTP 200/404)', adminNoticeDeleteRes.status === 200 || adminNoticeDeleteRes.status === 404);

    // -----------------------------------------------------------------------
    // PART 3: ATTENDANCE API SCOPING & IDOR/BOLA DEFENSE
    // -----------------------------------------------------------------------
    console.log('\n--- 3. Attendance API Scoping & IDOR Defense ---');

    // 3a. Student cannot view another student's monthly attendance
    const studentCrossAttendanceRes = await fetch(`${baseUrl}/api/attendance/monthly?studentId=${studentB.id}`, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const studentCrossAttendanceData = await studentCrossAttendanceRes.json();
    assert('Student cannot view other student monthly attendance (HTTP 403)', studentCrossAttendanceRes.status === 403);
    assert('Cross student attendance code is IDOR_VIOLATION', studentCrossAttendanceData.code === 'IDOR_VIOLATION');

    // 3b. Student viewing monthly attendance with no studentId param gets ONLY their own record
    const studentSelfAttendanceRes = await fetch(`${baseUrl}/api/attendance/monthly`, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const studentSelfAttendanceData = await studentSelfAttendanceRes.json();
    assert('Student GET /monthly succeeds (HTTP 200)', studentSelfAttendanceRes.status === 200);
    const studentRecords = studentSelfAttendanceData.data?.records || [];
    const leaksOtherStudents = studentRecords.some((r: any) => r.studentId !== studentA.id);
    assert('Student does not see other students records in unscoped monthly query', !leaksOtherStudents);

    // 3c. Parent cannot view attendance for a child they are not linked to
    const parentCrossAttendanceRes = await fetch(`${baseUrl}/api/attendance/monthly?studentId=${studentB.id}`, {
      headers: { Authorization: `Bearer ${parentAToken}` },
    });
    const parentCrossAttendanceData = await parentCrossAttendanceRes.json();
    assert('Parent cannot view non-child monthly attendance (HTTP 403)', parentCrossAttendanceRes.status === 403);
    assert('Parent cross-child attendance code is IDOR_VIOLATION', parentCrossAttendanceData.code === 'IDOR_VIOLATION');

    // 3d. Parent viewing monthly attendance with no studentId gets only their linked children
    const parentUnscopedAttendanceRes = await fetch(`${baseUrl}/api/attendance/monthly`, {
      headers: { Authorization: `Bearer ${parentAToken}` },
    });
    const parentUnscopedAttendanceData = await parentUnscopedAttendanceRes.json();
    assert('Parent GET /monthly succeeds (HTTP 200)', parentUnscopedAttendanceRes.status === 200);
    const parentRecords = parentUnscopedAttendanceData.data?.records || [];
    const parentLeaksOtherChildren = parentRecords.some((r: any) => r.studentId === studentB.id);
    assert('Parent does not see other parents children in unscoped monthly query', !parentLeaksOtherChildren);

    // 3e. Teacher cannot mark monthly attendance for student outside assigned courses
    const teacherCrossAttendancePostRes = await fetch(`${baseUrl}/api/attendance/monthly`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${otherTeacherToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: studentA.id,
        sessions: [{ sessionNumber: 1, status: 'PRESENT' }],
      }),
    });
    const teacherCrossAttendancePostData = await teacherCrossAttendancePostRes.json();
    assert('Teacher cannot mark attendance outside assigned courses (HTTP 403)', teacherCrossAttendancePostRes.status === 403);
    assert('Teacher cross-attendance code is BOLA_VIOLATION', teacherCrossAttendancePostData.code === 'BOLA_VIOLATION');

    // -----------------------------------------------------------------------
    // PART 4: PRIVATE FILE DOWNLOAD BOUNDARY DEFENSE
    // -----------------------------------------------------------------------
    console.log('\n--- 4. Private File Download Enrollment Enforcement ---');

    // Seed a private file in dev store attached to LEVEL_2 course
    const privateFileId = `file-priv-${Date.now()}`;
    const dummyStoragePath = path.resolve(UPLOAD_STORAGE_DIR, `private/materials/${privateFileId}.pdf`);
    fs.mkdirSync(path.dirname(dummyStoragePath), { recursive: true });
    fs.writeFileSync(dummyStoragePath, '%PDF-1.4 dummy confidential content');

    devFallbackStore.addUploadedFile({
      id: privateFileId,
      storageKey: `private/materials/${privateFileId}.pdf`,
      originalName: 'Confidential_Level2_Workbook.pdf',
      sanitizedName: 'confidential_level2_workbook.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      fileCategory: 'WORKSHEET',
      storagePath: `private/materials/${privateFileId}.pdf`,
      courseId: 'LEVEL_2',
      isPrivate: true,
      allowDownload: true,
      price: 0,
    });

    const studentUnassignedViewRes = await fetch(`${baseUrl}/api/files/documents/view/${privateFileId}`, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    assert('Student cannot view a private document without an assignment (HTTP 403)', studentUnassignedViewRes.status === 403);

    const teacherUnassignedViewRes = await fetch(`${baseUrl}/api/files/documents/view/${privateFileId}`, {
      headers: { Authorization: `Bearer ${otherTeacherToken}` },
    });
    assert("Teacher cannot view another teacher's private document (HTTP 403)", teacherUnassignedViewRes.status === 403);

    if (isDbConnected()) {
      const fallbackOnlyUserId = `fallback-only-teacher-${Date.now()}`;
      const fallbackOnlyTeacherName = `Fallback Only Teacher ${Date.now()}`;
      devFallbackStore.addTeacher({
        userId: fallbackOnlyUserId,
        name: fallbackOnlyTeacherName,
        email: `${fallbackOnlyUserId}@example.com`,
        phone: '',
        specialization: '',
        activeStudents: 0,
        status: 'ACTIVE',
      });
      const fallbackOnlyTeacherToken = makeToken({
        id: fallbackOnlyUserId,
        email: `${fallbackOnlyUserId}@example.com`,
        role: 'TEACHER',
        name: fallbackOnlyTeacherName,
      });
      const fallbackOnlyTeacherViewRes = await fetch(`${baseUrl}/api/files/documents/view/${privateFileId}`, {
        headers: { Authorization: `Bearer ${fallbackOnlyTeacherToken}` },
      });
      assert('Database-backed viewer rejects teachers found only in the fallback store (HTTP 403)', fallbackOnlyTeacherViewRes.status === 403);
    }

    const unknownDocumentViewRes = await fetch(`${baseUrl}/api/files/documents/view/not-a-real-document`, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    assert('Viewer does not synthesize files for arbitrary IDs (HTTP 404)', unknownDocumentViewRes.status === 404);

    devFallbackStore.addDocumentDistribution({
      documentId: privateFileId,
      documentTitle: 'Confidential_Level2_Workbook.pdf',
      documentCategory: 'WORKSHEET',
      teacherId: 'teacher-kavitha-id',
      teacherName: 'Kavitha R',
      targetType: 'INDIVIDUAL_STUDENTS',
      courseId: null,
      courseTitle: null,
      studentIds: [studentA.id],
      notes: null,
      allowDownload: false,
    });
    const assignedStudentViewRes = await fetch(`${baseUrl}/api/files/documents/view/${privateFileId}`, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    assert('Student can view a private document assigned to them (HTTP 200)', assignedStudentViewRes.status === 200);

    // Student A (enrolled in LEVEL_1, not LEVEL_2) tries to download private LEVEL_2 file
    const studentUnenrolledDownloadRes = await fetch(`${baseUrl}/api/files/${privateFileId}/download`, {
      headers: { Authorization: `Bearer ${studentAToken}` },
    });
    const studentUnenrolledDownloadData = await studentUnenrolledDownloadRes.json();
    assert('Unenrolled student cannot download private course file (HTTP 403)', studentUnenrolledDownloadRes.status === 403);
    assert('Unenrolled student code is ENROLLMENT_REQUIRED', studentUnenrolledDownloadData.code === 'ENROLLMENT_REQUIRED');

    // Parent A (children in LEVEL_1, not LEVEL_2) tries to download private LEVEL_2 file
    const parentUnenrolledDownloadRes = await fetch(`${baseUrl}/api/files/${privateFileId}/download`, {
      headers: { Authorization: `Bearer ${parentAToken}` },
    });
    const parentUnenrolledDownloadData = await parentUnenrolledDownloadRes.json();
    assert('Unenrolled parent cannot download private course file (HTTP 403)', parentUnenrolledDownloadRes.status === 403);
    assert('Unenrolled parent code is ENROLLMENT_REQUIRED', parentUnenrolledDownloadData.code === 'ENROLLMENT_REQUIRED');

    // Admin CAN access the file
    const adminDownloadRes = await fetch(`${baseUrl}/api/files/${privateFileId}/download`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert('Administrator is authorized to download private file (HTTP 200/302)', adminDownloadRes.status === 200 || adminDownloadRes.status === 302);

    // Cleanup dummy file
    if (fs.existsSync(dummyStoragePath)) {
      fs.unlinkSync(dummyStoragePath);
    }

  } catch (err: any) {
    console.error('Unexpected error during test execution:', err);
    failed++;
  } finally {
    server.close();
  }

  console.log('\n========================================================================');
  console.log(`TEST RESULTS: ${passed} passed, ${failed} failed`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runRBACOwnershipSecuritySuite();
