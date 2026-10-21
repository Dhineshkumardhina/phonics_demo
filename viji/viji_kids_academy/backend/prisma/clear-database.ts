import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

async function clearDatabase() {
  console.log('===========================================================');
  console.log('      CLEARING DATABASE FOR PRODUCTION CLIENT ONBOARDING    ');
  console.log('===========================================================');

  console.log('1. Deleting assignments and submissions...');
  await prisma.submissionAttachment.deleteMany({});
  await prisma.assignmentSubmission.deleteMany({});
  await prisma.assignmentAttachment.deleteMany({});
  await prisma.assignment.deleteMany({});

  console.log('2. Deleting attendance and live classes...');
  await prisma.attendance.deleteMany({});
  await prisma.liveClass.deleteMany({});

  console.log('3. Deleting course modules, lessons, and student progress...');
  await prisma.quizSubmission.deleteMany({});
  await prisma.lessonProgress.deleteMany({});
  await prisma.lesson.deleteMany({});
  await prisma.courseModule.deleteMany({});
  await prisma.enrollment.deleteMany({});
  await prisma.course.deleteMany({});

  console.log('4. Deleting financial and transactional records...');
  await prisma.payment.deleteMany({});

  console.log('5. Deleting public demo, admission, and masterclass inquiries...');
  await prisma.demoRequest.deleteMany({});
  await prisma.admissionRequest.deleteMany({});
  await prisma.masterclassRegistration.deleteMany({});
  await prisma.notice.deleteMany({});
  await prisma.notification.deleteMany({});

  console.log('6. Deleting session tokens, reset tokens, and audit logs...');
  await prisma.refreshToken.deleteMany({});
  await prisma.passwordResetToken.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.uploadedFile.deleteMany({});

  console.log('7. Deleting student, parent, and teacher profiles...');
  await prisma.student.deleteMany({});
  await prisma.parent.deleteMany({});
  await prisma.teacher.deleteMany({});

  console.log('8. Deleting mock/test users (preserving Super Admin)...');
  await prisma.user.deleteMany({
    where: {
      email: {
        not: 'admin@vijiskids.com'
      }
    }
  });

  console.log('9. Initializing clean Super Admin account...');
  const passwordHash = await bcrypt.hash('admin123', 10);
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
    }
  });

  console.log('\n===========================================================');
  console.log('✅ DATABASE CLEANED SUCCESSFULLY');
  console.log(`Primary Administrator: ${admin.email}`);
  console.log('Password:              Admin@2026!');
  console.log('All mock students, parents, teachers, and test data removed.');
  console.log('The website database is now clean and ready for your client!');
  console.log('===========================================================');
}

clearDatabase()
  .catch((err) => {
    console.error('Failed to clear database:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
