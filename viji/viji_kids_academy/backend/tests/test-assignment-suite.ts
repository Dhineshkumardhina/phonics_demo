import app from '../src/server';
import { prisma } from '../src/db';
import { Role, SubmissionStatus } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-32-chars-long-12345';

interface TestUser {
  id: string;
  email: string;
  name: string;
  role: Role;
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
let student2: TestUser;
let parent1: TestUser;
let parent2: TestUser;

let courseAId: string;
let courseBId: string;
let student1ProfileId: string;
let student2ProfileId: string;
let parent1ProfileId: string;
let parent2ProfileId: string;

let uploadedFileId: string;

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
  console.log('--- Setting up Assignment Test Fixtures ---');

  // 1. Super Admin
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin-asg-test@vijiphonics.com' },
    update: { role: Role.SUPER_ADMIN },
    create: {
      email: 'admin-asg-test@vijiphonics.com',
      name: 'Assignment Admin',
      passwordHash: 'dummy-hash',
      role: Role.SUPER_ADMIN,
    },
  });
  superAdmin = {
    id: adminUser.id,
    email: adminUser.email,
    name: adminUser.name,
    role: adminUser.role,
    token: signToken(adminUser),
  };

  // 2. Teacher 1 (teaches Course A)
  const t1User = await prisma.user.upsert({
    where: { email: 'teacher1-asg-test@vijiphonics.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher1-asg-test@vijiphonics.com',
      name: 'Teacher One Phonics',
      passwordHash: 'dummy-hash',
      role: Role.TEACHER,
    },
  });
  const t1Profile = await prisma.teacher.upsert({
    where: { userId: t1User.id },
    update: {},
    create: { userId: t1User.id, specialization: 'Sound Blending' },
  });
  teacher1 = {
    id: t1User.id,
    email: t1User.email,
    name: t1User.name,
    role: t1User.role,
    token: signToken(t1User),
    profileId: t1Profile.id,
  };

  // 3. Teacher 2 (teaches Course B)
  const t2User = await prisma.user.upsert({
    where: { email: 'teacher2-asg-test@vijiphonics.com' },
    update: { role: Role.TEACHER },
    create: {
      email: 'teacher2-asg-test@vijiphonics.com',
      name: 'Teacher Two Phonics',
      passwordHash: 'dummy-hash',
      role: Role.TEACHER,
    },
  });
  const t2Profile = await prisma.teacher.upsert({
    where: { userId: t2User.id },
    update: {},
    create: { userId: t2User.id, specialization: 'Advanced Readers' },
  });
  teacher2 = {
    id: t2User.id,
    email: t2User.email,
    name: t2User.name,
    role: t2User.role,
    token: signToken(t2User),
    profileId: t2Profile.id,
  };

  // 4. Parent 1 & 2
  const p1User = await prisma.user.upsert({
    where: { email: 'parent1-asg-test@vijiphonics.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent1-asg-test@vijiphonics.com',
      name: 'Parent One Asg',
      passwordHash: 'dummy-hash',
      role: Role.PARENT,
    },
  });
  const p1Profile = await prisma.parent.upsert({
    where: { userId: p1User.id },
    update: {},
    create: { userId: p1User.id },
  });
  parent1ProfileId = p1Profile.id;
  parent1 = {
    id: p1User.id,
    email: p1User.email,
    name: p1User.name,
    role: p1User.role,
    token: signToken(p1User),
    profileId: p1Profile.id,
  };

  const p2User = await prisma.user.upsert({
    where: { email: 'parent2-asg-test@vijiphonics.com' },
    update: { role: Role.PARENT },
    create: {
      email: 'parent2-asg-test@vijiphonics.com',
      name: 'Parent Two Asg',
      passwordHash: 'dummy-hash',
      role: Role.PARENT,
    },
  });
  const p2Profile = await prisma.parent.upsert({
    where: { userId: p2User.id },
    update: {},
    create: { userId: p2User.id },
  });
  parent2ProfileId = p2Profile.id;
  parent2 = {
    id: p2User.id,
    email: p2User.email,
    name: p2User.name,
    role: p2User.role,
    token: signToken(p2User),
    profileId: p2Profile.id,
  };

  // 5. Student 1 (child of Parent 1)
  const s1User = await prisma.user.upsert({
    where: { email: 'student1-asg-test@vijiphonics.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student1-asg-test@vijiphonics.com',
      name: 'Bobby Asg Student',
      passwordHash: 'dummy-hash',
      role: Role.STUDENT,
    },
  });
  const s1Profile = await prisma.student.upsert({
    where: { userId: s1User.id },
    update: { parentId: parent1ProfileId },
    create: {
      userId: s1User.id,
      studentIdNumber: 'ASG-STU-001',
      parentId: parent1ProfileId,
      gradeOrLevel: 'Level 1',
    },
  });
  student1ProfileId = s1Profile.id;
  student1 = {
    id: s1User.id,
    email: s1User.email,
    name: s1User.name,
    role: s1User.role,
    token: signToken(s1User),
    profileId: s1Profile.id,
  };

  // 6. Student 2 (child of Parent 2)
  const s2User = await prisma.user.upsert({
    where: { email: 'student2-asg-test@vijiphonics.com' },
    update: { role: Role.STUDENT },
    create: {
      email: 'student2-asg-test@vijiphonics.com',
      name: 'Jenny Asg Student',
      passwordHash: 'dummy-hash',
      role: Role.STUDENT,
    },
  });
  const s2Profile = await prisma.student.upsert({
    where: { userId: s2User.id },
    update: { parentId: parent2ProfileId },
    create: {
      userId: s2User.id,
      studentIdNumber: 'ASG-STU-002',
      parentId: parent2ProfileId,
      gradeOrLevel: 'Level 2',
    },
  });
  student2ProfileId = s2Profile.id;
  student2 = {
    id: s2User.id,
    email: s2User.email,
    name: s2User.name,
    role: s2User.role,
    token: signToken(s2User),
    profileId: s2Profile.id,
  };

  // 7. Course A (Teacher 1) and Course B (Teacher 2)
  const courseA = await prisma.course.upsert({
    where: { code: 'ASG-CRS-A' },
    update: { teacherId: teacher1.profileId },
    create: {
      code: 'ASG-CRS-A',
      title: 'Phonics Foundations Course A',
      slug: 'phonics-foundations-course-a',
      teacherId: teacher1.profileId,
      fee: 1999,
      isPublished: true,
    },
  });
  courseAId = courseA.id;

  const courseB = await prisma.course.upsert({
    where: { code: 'ASG-CRS-B' },
    update: { teacherId: teacher2.profileId },
    create: {
      code: 'ASG-CRS-B',
      title: 'Advanced Phonics Course B',
      slug: 'advanced-phonics-course-b',
      teacherId: teacher2.profileId,
      fee: 2999,
      isPublished: true,
    },
  });
  courseBId = courseB.id;

  // 8. Enrollments: Student 1 -> Course A, Student 2 -> Course B
  await prisma.enrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student1ProfileId,
        courseId: courseAId,
      },
    },
    update: { status: 'ACTIVE' },
    create: {
      studentId: student1ProfileId,
      courseId: courseAId,
      status: 'ACTIVE',
    },
  });

  await prisma.enrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student2ProfileId,
        courseId: courseBId,
      },
    },
    update: { status: 'ACTIVE' },
    create: {
      studentId: student2ProfileId,
      courseId: courseBId,
      status: 'ACTIVE',
    },
  });

  // 9. Pre-create an uploaded file for attachment testing
  const testFile = await prisma.uploadedFile.create({
    data: {
      storageKey: `test-key-${Date.now()}`,
      originalName: 'phonics_worksheet_set1.pdf',
      sanitizedName: 'phonics_worksheet_set1.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 10240,
      fileCategory: 'PDF',
      storagePath: 'courses/test/phonics_worksheet_set1.pdf',
      uploaderId: teacher1.id,
      courseId: courseAId,
    },
  });
  uploadedFileId = testFile.id;

  console.log('✓ Test fixtures configured successfully.');
}

async function runTests() {
  console.log('\n=== ASSIGNMENT MANAGEMENT INTEGRATION SUITE STARTING ===\n');

  let assignmentAId: string = '';
  let submissionAId: string = '';

  // ----------------------------------------------------
  // TEST GROUP 1: Teacher Creates Assignment
  // ----------------------------------------------------
  console.log('--- Test Group 1: Assignment Creation & BOLA Defense ---');

  // 1.1 Teacher 1 creates assignment for Course A (with deadline & attachment)
  const futureDeadline = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  const resCreate = await request('POST', '/api/assignments', teacher1.token, {
    courseId: courseAId,
    title: 'Sound Group 1 Handwriting & Blending Drill',
    description: 'Practice writing /s/, /a/, /t/, /p/ and record pronunciation audio.',
    instructions: 'Complete page 1 to 3 and record yourself reading the 5 words aloud.',
    maxScore: 100,
    dueDate: futureDeadline,
    isPublished: true,
    allowLateSubmission: false,
    attachmentFileIds: [uploadedFileId],
  });
  assert(resCreate.status === 201, 'Teacher 1 creates assignment for assigned Course A (201 Created)');
  assert(resCreate.body.success === true, 'Response indicates success');
  assert(resCreate.body.data.attachments.length === 1, 'Assignment attachment is linked');
  assignmentAId = resCreate.body.data.id;

  // 1.2 Teacher 1 BOLA DEFENSE: Attempt to create assignment for Course B (Teacher 2)
  const resCreateBola = await request('POST', '/api/assignments', teacher1.token, {
    courseId: courseBId,
    title: 'Unauthorized Assignment',
    description: 'Should be rejected',
  });
  assert(
    resCreateBola.status === 403 && resCreateBola.body.code === 'BOLA_VIOLATION',
    'Teacher 1 BOLA defense blocks assignment creation on unassigned Course B (403 BOLA_VIOLATION)'
  );

  // 1.3 Student cannot create assignment
  const resStudentCreate = await request('POST', '/api/assignments', student1.token, {
    courseId: courseAId,
    title: 'Student Attempt',
    description: 'Should be forbidden',
  });
  assert(resStudentCreate.status === 403, 'Student is forbidden from creating assignments (403 Forbidden)');

  // ----------------------------------------------------
  // TEST GROUP 2: Teacher Edits & Publishes Assignment
  // ----------------------------------------------------
  console.log('\n--- Test Group 2: Assignment Editing, Deadline & Publishing ---');

  // 2.1 Teacher 1 edits assignment details
  const resEdit = await request('PUT', `/api/assignments/${assignmentAId}`, teacher1.token, {
    title: 'Sound Group 1 & 2 Comprehensive Drill (Updated)',
    maxScore: 50,
  });
  assert(resEdit.status === 200, 'Teacher 1 updates assignment (200 OK)');
  assert(resEdit.body.data.title.includes('Updated'), 'Updated title is persisted');
  assert(Number(resEdit.body.data.maxScore) === 50, 'Updated maxScore is 50');

  // 2.2 Teacher 2 BOLA DEFENSE: Cannot edit Teacher 1's assignment
  const resEditBola = await request('PUT', `/api/assignments/${assignmentAId}`, teacher2.token, {
    title: 'Hacked Title',
  });
  assert(
    resEditBola.status === 403 && resEditBola.body.code === 'BOLA_VIOLATION',
    'Teacher 2 BOLA defense blocks editing Teacher 1 assignment (403 BOLA_VIOLATION)'
  );

  // 2.3 Unpublish assignment
  const resUnpublish = await request('PATCH', `/api/assignments/${assignmentAId}/publish`, teacher1.token, {
    isPublished: false,
  });
  assert(resUnpublish.status === 200 && resUnpublish.body.data.isPublished === false, 'Teacher unpublishes assignment');

  // 2.4 While unpublished, Student cannot view or submit
  const resStudentViewUnpub = await request('GET', `/api/assignments/${assignmentAId}`, student1.token);
  assert(resStudentViewUnpub.status === 404, 'Student cannot view unpublished assignment (404 Not Found)');

  // 2.5 Re-publish assignment
  const resPublish = await request('PATCH', `/api/assignments/${assignmentAId}/publish`, teacher1.token, {
    isPublished: true,
  });
  assert(resPublish.status === 200 && resPublish.body.data.isPublished === true, 'Teacher re-publishes assignment');

  // ----------------------------------------------------
  // TEST GROUP 3: Student Views & Submits Assignment
  // ----------------------------------------------------
  console.log('\n--- Test Group 3: Student View, Submission & IDOR Defense ---');

  // 3.1 Student 1 views assignments for enrolled Course A
  const resStudentList = await request('GET', '/api/assignments', student1.token);
  assert(resStudentList.status === 200, 'Student 1 lists enrolled assignments (200 OK)');
  assert(resStudentList.body.data.some((a: any) => a.id === assignmentAId), 'List contains Course A assignment');

  // 3.2 Student 2 (enrolled in Course B only) CANNOT view Course A assignment
  const resStudent2View = await request('GET', `/api/assignments/${assignmentAId}`, student2.token);
  assert(
    resStudent2View.status === 403 && resStudent2View.body.code === 'IDOR_VIOLATION',
    'Student 2 is blocked from viewing Course A assignment (403 IDOR_VIOLATION)'
  );

  // 3.3 Student 1 submits work before deadline
  const resSubmit = await request('POST', `/api/assignments/${assignmentAId}/submit`, student1.token, {
    submissionText: 'I finished reading the 5 words: sat, pin, tap, pan, tin.',
    audioRecordingUrl: 'https://storage.vijiphonics.com/audio/bobby-sound-reading-1.mp3',
  });
  assert(resSubmit.status === 200, 'Student 1 submits assignment (200 OK)');
  assert(resSubmit.body.data.status === SubmissionStatus.SUBMITTED, 'Submission status is SUBMITTED');
  assert(resSubmit.body.data.submittedAt !== null, 'submittedAt timestamp is recorded');
  submissionAId = resSubmit.body.data.id;

  // 3.4 Student 1 edits submission before deadline
  const resResubmit = await request('POST', `/api/assignments/${assignmentAId}/submit`, student1.token, {
    submissionText: 'Updated: I read all 5 words clearly with correct initial sounds.',
  });
  assert(resResubmit.status === 200, 'Student 1 can update submission before deadline');
  assert(resResubmit.body.data.submissionText.includes('Updated'), 'Updated text is persisted');

  // 3.5 Student 2 IDOR DEFENSE: Cannot submit to Course A assignment
  const resStudent2Submit = await request('POST', `/api/assignments/${assignmentAId}/submit`, student2.token, {
    submissionText: 'Student 2 trying to submit to Student 1 course',
  });
  assert(
    resStudent2Submit.status === 403 && resStudent2Submit.body.code === 'IDOR_VIOLATION',
    'Student 2 blocked from submitting to non-enrolled course assignment (403 IDOR_VIOLATION)'
  );

  // ----------------------------------------------------
  // TEST GROUP 4: Deadline Enforcement
  // ----------------------------------------------------
  console.log('\n--- Test Group 4: Strict Deadline Enforcement ---');

  // Set deadline in the past with allowLateSubmission: false
  const pastDeadline = new Date(Date.now() - 3600000).toISOString();
  await request('PUT', `/api/assignments/${assignmentAId}`, teacher1.token, {
    dueDate: pastDeadline,
    allowLateSubmission: false,
  });

  // Student 1 attempts to submit after deadline
  const resLateSubmit = await request('POST', `/api/assignments/${assignmentAId}/submit`, student1.token, {
    submissionText: 'Submitting after deadline',
  });
  assert(
    resLateSubmit.status === 403 && resLateSubmit.body.code === 'DEADLINE_PASSED',
    'Submission blocked after deadline when allowLateSubmission is false (403 DEADLINE_PASSED)'
  );

  // Allow late submission and verify student can submit
  await request('PUT', `/api/assignments/${assignmentAId}`, teacher1.token, {
    allowLateSubmission: true,
  });

  const resLateAllowed = await request('POST', `/api/assignments/${assignmentAId}/submit`, student1.token, {
    submissionText: 'Submitting after deadline with permission',
  });
  assert(resLateAllowed.status === 200, 'Submission allowed after deadline when explicitly allowed (200 OK)');

  // ----------------------------------------------------
  // TEST GROUP 5: Teacher Views Submissions & Grades
  // ----------------------------------------------------
  console.log('\n--- Test Group 5: Teacher Grading & Feedback ---');

  // 5.1 Teacher 1 views submissions for assignment
  const resSubList = await request('GET', `/api/assignments/${assignmentAId}/submissions`, teacher1.token);
  assert(resSubList.status === 200, 'Teacher 1 views submissions list (200 OK)');
  assert(resSubList.body.data.submissions.length === 1, 'Contains 1 student submission');
  assert(resSubList.body.data.submissions[0].studentName === 'Bobby Asg Student', 'Student name is correct');

  // 5.2 Teacher 2 BOLA DEFENSE: Cannot view submissions for Teacher 1's assignment
  const resSubListBola = await request('GET', `/api/assignments/${assignmentAId}/submissions`, teacher2.token);
  assert(
    resSubListBola.status === 403 && resSubListBola.body.code === 'BOLA_VIOLATION',
    'Teacher 2 BOLA defense blocks viewing Teacher 1 submissions (403 BOLA_VIOLATION)'
  );

  // 5.3 Teacher 1 grades submission (score, grade, feedback)
  const resGrade = await request('POST', `/api/assignments/submissions/${submissionAId}/grade`, teacher1.token, {
    score: 48,
    grade: 'A+',
    feedback: 'Excellent pronunciation and vowel blending! Great work Bobby.',
  });
  assert(resGrade.status === 200, 'Teacher 1 grades submission (200 OK)');
  assert(resGrade.body.data.status === SubmissionStatus.GRADED, 'Status changed to GRADED');
  assert(Number(resGrade.body.data.score) === 48, 'Score is 48');
  assert(resGrade.body.data.grade === 'A+', 'Grade is A+');
  assert(resGrade.body.data.feedback.includes('Excellent'), 'Feedback recorded');
  assert(resGrade.body.data.gradedAt !== null, 'gradedAt timestamp is present');

  // 5.4 Teacher 2 BOLA DEFENSE: Cannot grade Teacher 1's submission
  const resGradeBola = await request('POST', `/api/assignments/submissions/${submissionAId}/grade`, teacher2.token, {
    score: 10,
    feedback: 'Hacked score',
  });
  assert(
    resGradeBola.status === 403 && resGradeBola.body.code === 'BOLA_VIOLATION',
    'Teacher 2 BOLA defense blocks grading Teacher 1 submission (403 BOLA_VIOLATION)'
  );

  // 5.5 Student views graded result & feedback
  const resStudentMySub = await request('GET', '/api/assignments/my-submissions', student1.token);
  assert(resStudentMySub.status === 200, 'Student views own submissions (200 OK)');
  const gradedItem = resStudentMySub.body.data.find((s: any) => s.id === submissionAId);
  assert(gradedItem.status === 'GRADED', 'Student sees status GRADED');
  assert(gradedItem.score === 48, 'Student sees score 48');
  assert(gradedItem.grade === 'A+', 'Student sees grade A+');
  assert(gradedItem.feedback.includes('Excellent'), 'Student sees teacher feedback');

  // ----------------------------------------------------
  // TEST GROUP 6: Parent Portal Access & IDOR Defense
  // ----------------------------------------------------
  console.log('\n--- Test Group 6: Parent Access & IDOR Defense ---');

  // 6.1 Parent 1 views child (Student 1) assignments and grades
  const resParent1 = await request('GET', `/api/assignments/children/${student1ProfileId}`, parent1.token);
  assert(resParent1.status === 200, 'Parent 1 views child assignment status (200 OK)');
  assert(resParent1.body.data.child.name === 'Bobby Asg Student', 'Child name is correct');
  assert(resParent1.body.data.summary.graded === 1, 'Summary reflects 1 graded assignment');
  assert(resParent1.body.data.assignments[0].grade === 'A+', 'Parent sees child grade A+');

  // 6.2 Parent 1 attempts to view Student 2 (another parent's child) - IDOR DEFENSE
  const resParentBola = await request('GET', `/api/assignments/children/${student2ProfileId}`, parent1.token);
  assert(
    resParentBola.status === 403 && resParentBola.body.code === 'IDOR_VIOLATION',
    'Parent 1 is blocked from viewing Student 2 assignments (403 IDOR_VIOLATION)'
  );

  // ----------------------------------------------------
  // TEST GROUP 7: Admin Full Access
  // ----------------------------------------------------
  console.log('\n--- Test Group 7: Admin Full Access ---');

  // 7.1 Admin lists all assignments across the academy
  const resAdminList = await request('GET', '/api/assignments', superAdmin.token);
  assert(resAdminList.status === 200, 'Admin lists all assignments (200 OK)');
  assert(resAdminList.body.data.length >= 1, 'Admin sees assignments in the system');

  // 7.2 Admin grades submission
  const resAdminGrade = await request('POST', `/api/assignments/submissions/${submissionAId}/grade`, superAdmin.token, {
    score: 50,
    grade: 'A++',
    feedback: 'Reviewed and elevated to maximum grade by Administrator.',
  });
  assert(resAdminGrade.status === 200, 'Admin can grade any submission (200 OK)');
  assert(Number(resAdminGrade.body.data.score) === 50, 'Score updated by Admin to 50');

  // 7.3 Admin deletes assignment
  const resDelete = await request('DELETE', `/api/assignments/${assignmentAId}`, superAdmin.token);
  assert(resDelete.status === 200, 'Admin deletes assignment (200 OK)');

  // Verify deletion
  const resVerifyDel = await request('GET', `/api/assignments/${assignmentAId}`, superAdmin.token);
  assert(resVerifyDel.status === 404, 'Assignment is completely removed (404 Not Found)');

  // Cleanup test artifacts
  console.log('\n--- Cleaning up test records ---');
  await prisma.uploadedFile.deleteMany({ where: { id: uploadedFileId } });
  console.log('✓ Cleanup complete.');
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
        console.log('🎉 ALL ASSIGNMENT INTEGRATION TESTS PASSED!');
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
