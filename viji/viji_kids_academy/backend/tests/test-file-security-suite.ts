import { prisma } from '../src/db';
import { Role, StudentStatus, TeacherStatus, CourseLevel, CourseStatus, EnrollmentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import app from '../src/server';
import http from 'http';

interface TestUser {
  id: string;
  email: string;
  role: string;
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

let courseAId: string;
let courseBId: string;
let uploadedPdfId: string;
let disabledDownloadFileId: string;

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    testsPassed++;
    console.log(`  ✅ PASS: ${testName}`);
  } else {
    testsFailed++;
    console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
  }
}

/**
 * Uploads a file buffer via multipart/form-data
 */
async function uploadFile(
  filename: string,
  buffer: Buffer,
  options: {
    token?: string;
    courseId?: string;
    lessonId?: string;
    allowDownload?: boolean;
  } = {}
) {
  const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
  const crlf = '\r\n';

  let postData = '';

  // Add courseId if provided
  if (options.courseId) {
    postData += `--${boundary}${crlf}`;
    postData += `Content-Disposition: form-data; name="courseId"${crlf}${crlf}`;
    postData += `${options.courseId}${crlf}`;
  }

  // Add allowDownload if provided
  if (options.allowDownload !== undefined) {
    postData += `--${boundary}${crlf}`;
    postData += `Content-Disposition: form-data; name="allowDownload"${crlf}${crlf}`;
    postData += `${options.allowDownload}${crlf}`;
  }

  // Add file header
  postData += `--${boundary}${crlf}`;
  postData += `Content-Disposition: form-data; name="file"; filename="${filename}"${crlf}`;
  postData += `Content-Type: application/octet-stream${crlf}${crlf}`;

  const headerBuffer = Buffer.from(postData, 'utf-8');
  const footerBuffer = Buffer.from(`${crlf}--${boundary}--${crlf}`, 'utf-8');
  const fullBody = Buffer.concat([headerBuffer, buffer, footerBuffer]);

  const headers: Record<string, string> = {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
    'Content-Length': fullBody.length.toString(),
  };

  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}/api/files/upload`, {
    method: 'POST',
    headers,
    body: fullBody,
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }

  return { status: res.status, ok: res.ok, data };
}

async function api(path: string, options: { method?: string; token?: string; body?: any } = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data: any = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
  } else {
    data = await res.arrayBuffer();
  }

  return {
    status: res.status,
    ok: res.ok,
    headers: res.headers,
    data,
  };
}

async function setupFixtures() {
  console.log('--- Setting up File Security Test Personas & Courses ---');
  const hashedPw = await bcrypt.hash('password123', 10);

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: { role: Role.SUPER_ADMIN, passwordHash: hashedPw },
    create: { email: 'admin@vijiskids.com', passwordHash: hashedPw, name: 'Super Admin', role: Role.SUPER_ADMIN },
  });

  // 2. Teacher 1 (assigned to Course A)
  const t1User = await prisma.user.upsert({
    where: { email: 'teacher1.sec@vijiskids.com' },
    update: { role: Role.TEACHER, passwordHash: hashedPw },
    create: {
      email: 'teacher1.sec@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Teacher One Security',
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Phonics Material Creator', status: TeacherStatus.ACTIVE } },
    },
    include: { teacher: true },
  });
  const t1Profile = t1User.teacher || (await prisma.teacher.findUnique({ where: { userId: t1User.id } }))!;

  // 3. Teacher 2 (assigned to Course B)
  const t2User = await prisma.user.upsert({
    where: { email: 'teacher2.sec@vijiskids.com' },
    update: { role: Role.TEACHER, passwordHash: hashedPw },
    create: {
      email: 'teacher2.sec@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Teacher Two Security',
      role: Role.TEACHER,
      teacher: { create: { specialization: 'Level 2 Creator', status: TeacherStatus.ACTIVE } },
    },
    include: { teacher: true },
  });
  const t2Profile = t2User.teacher || (await prisma.teacher.findUnique({ where: { userId: t2User.id } }))!;

  // 4. Student 1
  const s1User = await prisma.user.upsert({
    where: { email: 'student1.sec@vijiskids.com' },
    update: { role: Role.STUDENT, passwordHash: hashedPw },
    create: {
      email: 'student1.sec@vijiskids.com',
      passwordHash: hashedPw,
      name: 'Student One Security',
      role: Role.STUDENT,
      student: { create: { studentIdNumber: 'VKA-SEC-001', gradeOrLevel: 'LEVEL_1', currentStatus: StudentStatus.ACTIVE } },
    },
    include: { student: true },
  });
  const s1Profile = s1User.student || (await prisma.student.findUnique({ where: { userId: s1User.id } }))!;

  // 5. Course A (Teacher 1)
  const courseA = await prisma.course.upsert({
    where: { code: 'SEC-COURSE-A' },
    update: { teacherId: t1Profile.id },
    create: {
      code: 'SEC-COURSE-A',
      title: 'Course A - Phonics Printables',
      slug: 'sec-course-a-phonics-printables',
      fee: 4000,
      teacherId: t1Profile.id,
      status: CourseStatus.PUBLISHED,
    },
  });
  courseAId = courseA.id;

  // 6. Course B (Teacher 2)
  const courseB = await prisma.course.upsert({
    where: { code: 'SEC-COURSE-B' },
    update: { teacherId: t2Profile.id },
    create: {
      code: 'SEC-COURSE-B',
      title: 'Course B - Restricted Curriculum',
      slug: 'sec-course-b-restricted',
      fee: 4000,
      teacherId: t2Profile.id,
      status: CourseStatus.PUBLISHED,
    },
  });
  courseBId = courseB.id;

  // 7. Student 1 enrolled in Course A ONLY
  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: s1Profile.id, courseId: courseA.id } },
    update: { status: EnrollmentStatus.ACTIVE },
    create: { studentId: s1Profile.id, courseId: courseA.id, status: EnrollmentStatus.ACTIVE },
  });

  // Log in personas
  const loginAdmin = await api('/api/auth/login', { method: 'POST', body: { email: 'admin@vijiskids.com', password: 'password123' } });
  superAdmin = { id: adminUser.id, email: adminUser.email, role: 'SUPER_ADMIN', token: loginAdmin.data.accessToken };

  const loginT1 = await api('/api/auth/login', { method: 'POST', body: { email: 'teacher1.sec@vijiskids.com', password: 'password123' } });
  teacher1 = { id: t1User.id, email: t1User.email, role: 'TEACHER', token: loginT1.data.accessToken, profileId: t1Profile.id };

  const loginT2 = await api('/api/auth/login', { method: 'POST', body: { email: 'teacher2.sec@vijiskids.com', password: 'password123' } });
  teacher2 = { id: t2User.id, email: t2User.email, role: 'TEACHER', token: loginT2.data.accessToken, profileId: t2Profile.id };

  const loginS1 = await api('/api/auth/login', { method: 'POST', body: { email: 'student1.sec@vijiskids.com', password: 'password123' } });
  student1 = { id: s1User.id, email: s1User.email, role: 'STUDENT', token: loginS1.data.accessToken, profileId: s1Profile.id };

  console.log('Fixtures initialized.');
}

async function runFileSecurityTests() {
  console.log('\n====================================================');
  console.log('🔒 STARTING SECURE FILE UPLOAD & STORAGE TEST SUITE');
  console.log('====================================================\n');

  // ---------------------------------------------------------
  // 1. VALID LEARNING MATERIAL UPLOADS
  // ---------------------------------------------------------
  console.log('--- 1. Testing Valid Learning Material Uploads ---');

  // Valid PDF buffer: starts with %PDF-
  const validPdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF');
  const validPdfUpload = await uploadFile('sound_s_worksheet.pdf', validPdfBuffer, {
    token: teacher1.token,
    courseId: courseAId,
    allowDownload: true,
  });
  assert(validPdfUpload.status === 201, 'Valid PDF with %PDF- magic bytes uploads successfully (201 Created)');
  assert(validPdfUpload.data.data.category === 'PDF', 'Category correctly detected as PDF from signature');
  uploadedPdfId = validPdfUpload.data.data.id;

  // Valid PNG buffer: starts with PNG magic bytes (0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A)
  const validPngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  const validPngUpload = await uploadFile('phonics_snake_icon.png', validPngBuffer, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(validPngUpload.status === 201 && validPngUpload.data.data.category === 'IMAGE', 'Valid PNG image with magic bytes uploads successfully (201 Created)');

  // Valid DOCX buffer: starts with PK\x03\x04
  const validDocxBuffer = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00, 0x08, 0x00, 0x00, 0x00]);
  const validDocxUpload = await uploadFile('lesson_guide.docx', validDocxBuffer, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(validDocxUpload.status === 201 && validDocxUpload.data.data.category === 'DOCUMENT', 'Valid DOCX document with ZIP signature uploads successfully (201 Created)');

  // Valid MP4 Video buffer: starts with ftyp box at offset 4..7
  const validMp4Buffer = Buffer.from([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, // ....ftyp
    0x6d, 0x70, 0x34, 0x32, 0x00, 0x00, 0x00, 0x00  // mp42....
  ]);
  const validMp4Upload = await uploadFile('phonics_sound_drill.mp4', validMp4Buffer, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(validMp4Upload.status === 201 && validMp4Upload.data.data.category === 'VIDEO', 'Valid MP4 video with ftyp signature uploads successfully (201 Created)');

  // Upload a file with allowDownload: false
  const noDownloadUpload = await uploadFile('restricted_view_only.pdf', validPdfBuffer, {
    token: teacher1.token,
    courseId: courseAId,
    allowDownload: false,
  });
  assert(noDownloadUpload.status === 201, 'View-only file with allowDownload=false uploaded');
  disabledDownloadFileId = noDownloadUpload.data.data.id;

  // ---------------------------------------------------------
  // 2. MALICIOUS UPLOAD ATTACKS & SIGNATURE DEFENSE
  // ---------------------------------------------------------
  console.log('\n--- 2. Testing Malicious Upload Defense & Rejections ---');

  // Attack 1: Windows PE Executable disguised as PDF (MZ header 0x4D 0x5A)
  const peExeDisguisedAsPdf = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
  const attackPe = await uploadFile('innocent_homework.pdf', peExeDisguisedAsPdf, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackPe.status === 400 && attackPe.data.message.includes('executable'),
    'SECURITY DEFENSE: Windows PE executable disguised as PDF rejected with 400 Bad Request'
  );

  // Attack 2: Linux ELF Binary disguised as text document
  const elfBinary = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00]);
  const attackElf = await uploadFile('notes.txt', elfBinary, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackElf.status === 400 && attackElf.data.message.includes('ELF executable'),
    'SECURITY DEFENSE: Linux ELF binary disguised as text file rejected with 400 Bad Request'
  );

  // Attack 3: Shell Script (#!) disguised as document
  const shellScript = Buffer.from('#!/bin/bash\nrm -rf /\n');
  const attackShell = await uploadFile('script.txt', shellScript, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackShell.status === 400 && attackShell.data.message.includes('shell script'),
    'SECURITY DEFENSE: Shell script (#!) execution payload rejected with 400 Bad Request'
  );

  // Attack 4: Dangerous File Extension (.exe / .php / .sh / .svg)
  const phpPayload = Buffer.from('<?php system($_GET["cmd"]); ?>');
  const attackPhp = await uploadFile('backdoor.php', phpPayload, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackPhp.status === 400 && attackPhp.data.message.includes('prohibited'),
    'SECURITY DEFENSE: Prohibited dangerous extension (.php) rejected with 400 Bad Request'
  );

  const attackExe = await uploadFile('virus.exe', validPdfBuffer, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackExe.status === 400 && attackExe.data.message.includes('prohibited'),
    'SECURITY DEFENSE: Prohibited executable extension (.exe) rejected with 400 Bad Request'
  );

  // Attack 5: MIME Mismatch / Fake extension (named .png but contains random garbage)
  const fakePng = Buffer.from('THIS IS NOT A REAL PNG IMAGE AT ALL 123456');
  const attackMimeMismatch = await uploadFile('fake.png', fakePng, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackMimeMismatch.status === 400,
    'SECURITY DEFENSE: Fake PNG extension without matching magic bytes rejected with 400 Bad Request'
  );

  // Attack 6: Embedded Script Payload in text file
  const xssText = Buffer.from('Hello world <script>alert(document.cookie)</script>');
  const attackXss = await uploadFile('story.txt', xssText, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackXss.status === 400 && attackXss.data.message.includes('script'),
    'SECURITY DEFENSE: Embedded <script> execution payload in text file rejected with 400 Bad Request'
  );

  // Attack 7: Path Traversal in filename (../../../../etc/passwd)
  const attackTraversal = await uploadFile('../../../../etc/passwd.pdf', validPdfBuffer, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackTraversal.status === 201 && !attackTraversal.data.data.sanitizedName.includes('..'),
    'SECURITY DEFENSE: Directory traversal sequences in filename sanitized cleanly'
  );

  // Attack 8: Oversized Upload (exceeding category limit)
  // For images, limit is 10 MB. Generate 11 MB buffer with PNG header
  const oversizedPng = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(11 * 1024 * 1024)
  ]);
  const attackOversized = await uploadFile('oversized.png', oversizedPng, {
    token: teacher1.token,
    courseId: courseAId,
  });
  assert(
    attackOversized.status === 413,
    'SECURITY DEFENSE: Oversized image (> 10 MB) rejected with 413 Payload Too Large'
  );

  // ---------------------------------------------------------
  // 3. AUTHORIZATION & IDOR BOUNDARIES (Upload & Download)
  // ---------------------------------------------------------
  console.log('\n--- 3. Testing Upload & Download Authorization (BOLA/IDOR) ---');

  // BOLA Upload: Teacher 1 attempts to upload for Course B (Teacher 2's course)
  const attackUploadCourseB = await uploadFile('teacher1_for_b.pdf', validPdfBuffer, {
    token: teacher1.token,
    courseId: courseBId,
  });
  assert(
    attackUploadCourseB.status === 403,
    'BOLA DEFENSE: Teacher 1 CANNOT upload files to Course B assigned to Teacher 2 (403 Forbidden)'
  );

  // Authorized Download: Student 1 downloads permitted PDF from enrolled Course A
  const studentDownload = await api(`/api/files/${uploadedPdfId}/download`, {
    token: student1.token,
  });
  assert(studentDownload.status === 200, 'Student 1 can download authorized material from enrolled Course A (200 OK)');
  assert(
    studentDownload.headers.get('content-disposition')?.includes('attachment'),
    'Response enforces Content-Disposition: attachment header'
  );
  assert(
    studentDownload.headers.get('x-content-type-options') === 'nosniff',
    'Response enforces X-Content-Type-Options: nosniff header'
  );
  assert(
    studentDownload.headers.get('content-security-policy') === "default-src 'none'",
    'Response enforces strict Content-Security-Policy: default-src none header'
  );

  // IDOR Download: Teacher 2 uploads file for Course B, Student 1 (not enrolled in B) tries to download it
  const teacher2Upload = await uploadFile('course_b_exclusive.pdf', validPdfBuffer, {
    token: teacher2.token,
    courseId: courseBId,
    allowDownload: true,
  });
  assert(teacher2Upload.status === 201, 'Teacher 2 uploaded material to Course B');
  const courseBFileId = teacher2Upload.data.data.id;

  const attackStudentDownloadB = await api(`/api/files/${courseBFileId}/download`, {
    token: student1.token,
  });
  assert(
    attackStudentDownloadB.status === 403,
    'IDOR DEFENSE: Student 1 CANNOT download materials from un-enrolled Course B (403 Forbidden)'
  );

  // Download Disabled Enforcement: Student attempts to download file with allowDownload: false
  const attackDisabledDownload = await api(`/api/files/${disabledDownloadFileId}/download`, {
    token: student1.token,
  });
  assert(
    attackDisabledDownload.status === 403,
    'SECURITY DEFENSE: Student CANNOT download material when allowDownload=false (403 Forbidden)'
  );

  // Unauthenticated Download Attempt (Private storage gate)
  const unauthDownload = await api(`/api/files/${uploadedPdfId}/download`);
  assert(
    unauthDownload.status === 401,
    'SECURITY DEFENSE: Unauthenticated download rejected (401 Unauthorized - No public exposure)'
  );

  // File Deletion Authorization: Student attempts to delete Teacher 1's file
  const studentDeleteAttack = await api(`/api/files/${uploadedPdfId}`, {
    method: 'DELETE',
    token: student1.token,
  });
  assert(
    studentDeleteAttack.status === 403,
    'RBAC DEFENSE: Student CANNOT delete learning materials (403 Forbidden)'
  );

  // Authorized File Deletion: Teacher 1 deletes own uploaded file
  const teacherDelete = await api(`/api/files/${uploadedPdfId}`, {
    method: 'DELETE',
    token: teacher1.token,
  });
  assert(teacherDelete.status === 200, 'Teacher 1 can delete their own uploaded learning material (200 OK)');

  // Clean up remaining test files
  await api(`/api/files/${disabledDownloadFileId}`, { method: 'DELETE', token: superAdmin.token });
  await api(`/api/files/${courseBFileId}`, { method: 'DELETE', token: superAdmin.token });

  console.log('\n====================================================');
  console.log('📊 SECURE FILE UPLOAD TEST SUMMARY');
  console.log('====================================================');
  console.log(`Total Assertions: ${testsPassed + testsFailed}`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log('====================================================\n');
}

async function run() {
  server = app.listen(0, async () => {
    port = (server.address() as any).port;
    baseUrl = `http://localhost:${port}`;
    console.log(`File Security Test Server running on ${baseUrl}`);

    try {
      await setupFixtures();
      await runFileSecurityTests();
    } catch (e: any) {
      console.error('File Security Test Suite Error:', e);
      testsFailed++;
    } finally {
      server.close();
      await prisma.$disconnect();
      process.exit(testsFailed === 0 ? 0 : 1);
    }
  });
}

run();
