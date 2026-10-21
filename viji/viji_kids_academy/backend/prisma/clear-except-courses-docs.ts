import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

async function clearExceptCoursesAndDocs() {
  console.log('===========================================================');
  console.log('  CLEARING ALL DATA — KEEPING COURSES, MODULES, LESSONS,  ');
  console.log('              UPLOADED FILES, AND SUPER ADMIN               ');
  console.log('===========================================================\n');

  // ─── 1. Assignment submissions & attachments ──────────────────────────────
  console.log('1. Deleting assignment submissions and attachments...');
  await prisma.submissionAttachment.deleteMany({});
  await prisma.assignmentSubmission.deleteMany({});
  await prisma.assignmentAttachment.deleteMany({});
  await prisma.assignment.deleteMany({});

  // ─── 2. Attendance & live classes ────────────────────────────────────────
  console.log('2. Deleting attendance records and live classes...');
  await prisma.attendance.deleteMany({});
  await prisma.liveClass.deleteMany({});

  // ─── 3. Student progress & quiz submissions ───────────────────────────────
  console.log('3. Deleting lesson progress and quiz submissions...');
  await prisma.quizSubmission.deleteMany({});
  await prisma.lessonProgress.deleteMany({});

  // ─── 4. Enrollments ──────────────────────────────────────────────────────
  console.log('4. Deleting enrollments...');
  await prisma.payment.deleteMany({});
  await prisma.enrollment.deleteMany({});

  // ─── 5. Public inquiry forms ─────────────────────────────────────────────
  console.log('5. Deleting demo requests, admission requests, masterclass registrations, and notices...');
  await prisma.demoRequest.deleteMany({});
  await prisma.admissionRequest.deleteMany({});
  await prisma.masterclassRegistration.deleteMany({});
  await prisma.notice.deleteMany({});

  // ─── 6. Notifications, tokens & audit logs ───────────────────────────────
  console.log('6. Deleting notifications, session tokens, audit logs, and settings...');
  await prisma.notification.deleteMany({});
  await prisma.refreshToken.deleteMany({});
  await prisma.passwordResetToken.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.systemSetting.deleteMany({});

  // ─── 7. User profiles ────────────────────────────────────────────────────
  console.log('7. Deleting student, parent, and teacher profiles...');
  await prisma.student.deleteMany({});
  await prisma.parent.deleteMany({});
  await prisma.teacher.deleteMany({});

  // ─── 8. Non-admin users ───────────────────────────────────────────────────
  console.log('8. Deleting all users except Super Admin...');
  await prisma.user.deleteMany({
    where: {
      email: {
        not: 'admin@vijiskids.com',
      },
    },
  });

  // ─── 9. Ensure Super Admin account is clean & active ─────────────────────
  console.log('9. Upserting Super Admin account...');
  const passwordHash = await bcrypt.hash('Admin@2026!', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: {
      name: 'Administrator',
      passwordHash,
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true,
    },
    create: {
      email: 'admin@vijiskids.com',
      passwordHash,
      name: 'Administrator',
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true,
    },
  });

  // Re-link preserved document notes to Super Admin to ensure integrity
  await prisma.uploadedFile.updateMany({
    data: {
      uploaderId: admin.id,
    },
  });

  // ─── Summary ──────────────────────────────────────────────────────────────
  const [courseCount, moduleCount, lessonCount, fileCount] = await Promise.all([
    prisma.course.count(),
    prisma.courseModule.count(),
    prisma.lesson.count(),
    prisma.uploadedFile.count(),
  ]);

  console.log('\n===========================================================');
  console.log('✅ CLEANUP COMPLETE — COURSES & DOCUMENTS PRESERVED');
  console.log('-----------------------------------------------------------');
  console.log(`  Courses retained    : ${courseCount}`);
  console.log(`  Modules retained    : ${moduleCount}`);
  console.log(`  Lessons retained    : ${lessonCount}`);
  console.log(`  Uploaded files kept : ${fileCount}`);
  console.log('-----------------------------------------------------------');
  console.log(`  Super Admin         : ${admin.email}`);
  console.log('  Password            : Admin@2026!');
  console.log('-----------------------------------------------------------');
  console.log('  Removed: users, students, parents, teachers, enrollments,');
  console.log('  payments, live classes, attendance, assignments, quiz data,');
  console.log('  notifications, tokens, audit logs, demo/admission requests.');
  console.log('===========================================================\n');
}

clearExceptCoursesAndDocs()
  .catch((err) => {
    console.error('❌ Cleanup failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
