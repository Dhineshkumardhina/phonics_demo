import { PrismaClient, Role, TeacherStatus, CourseLevel, CourseStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

async function purgeAllNonProductionData() {
  console.log('========================================================================');
  console.log('🧹 VIJI PHONICS ACADEMY — PURGING ALL DUMMY & TEST DATA COMPLETELY');
  console.log('========================================================================\n');

  // ONLY KEEP THESE 3 GENUINE PRODUCTION USERS:
  const preservedEmails = [
    'admin@vijiskids.com',
    'viji@vijikidsacademy.com',
    'vijiskidsacademy@gmail.com'
  ];

  console.log('1. Identifying all non-production users...');
  const usersToDelete = await prisma.user.findMany({
    where: {
      email: {
        notIn: preservedEmails
      }
    },
    select: { id: true, email: true, name: true, role: true }
  });

  const deleteUserIds = usersToDelete.map(u => u.id);
  console.log(`Found ${deleteUserIds.length} dummy/test user accounts to purge:`);
  usersToDelete.forEach(u => console.log(`  - [${u.role}] ${u.name} (${u.email})`));

  // 2. Clean associated records
  console.log('\n2. Removing associated student/parent/teacher/attendance/assignment records...');
  await prisma.attendance.deleteMany({});
  await prisma.submissionAttachment.deleteMany({});
  await prisma.assignmentSubmission.deleteMany({});
  await prisma.assignmentAttachment.deleteMany({});
  await prisma.assignment.deleteMany({});
  await prisma.quizSubmission.deleteMany({});
  await prisma.lessonProgress.deleteMany({});

  await prisma.enrollment.deleteMany({
    where: {
      student: {
        userId: { in: deleteUserIds }
      }
    }
  });

  await prisma.student.deleteMany({
    where: {
      userId: { in: deleteUserIds }
    }
  });

  await prisma.parent.deleteMany({
    where: {
      userId: { in: deleteUserIds }
    }
  });

  await prisma.teacher.deleteMany({
    where: {
      userId: { in: deleteUserIds }
    }
  });

  // 3. Remove all dummy & test payments
  console.log('3. Purging all dummy payments...');
  await prisma.payment.deleteMany({});

  // 4. Remove all dummy live classes
  console.log('4. Purging all dummy live classes...');
  await prisma.liveClass.deleteMany({});

  // 5. Remove dummy inquiries & demo requests
  console.log('5. Purging dummy demo & admission requests...');
  await prisma.demoRequest.deleteMany({});
  await prisma.admissionRequest.deleteMany({});
  await prisma.masterclassRegistration.deleteMany({});
  await prisma.notice.deleteMany({});
  await prisma.notification.deleteMany({});

  // 6. Remove test audit logs & tokens
  console.log('6. Cleaning session tokens and audit logs...');
  await prisma.refreshToken.deleteMany({
    where: { userId: { in: deleteUserIds } }
  });
  await prisma.passwordResetToken.deleteMany({});
  await prisma.auditLog.deleteMany({});

  // 7. Delete the dummy users
  console.log('7. Deleting dummy user records...');
  const deletedUsers = await prisma.user.deleteMany({
    where: { id: { in: deleteUserIds } }
  });
  console.log(`Successfully deleted ${deletedUsers.count} dummy user records.`);

  // 8. Ensure SuperAdmin exists and is clean
  console.log('8. Ensuring clean Super Administrator account...');
  const adminPasswordHash = await bcrypt.hash('Admin@2026!', 12);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: {
      name: 'Viji SuperAdmin',
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true
    },
    create: {
      email: 'admin@vijiskids.com',
      passwordHash: adminPasswordHash,
      name: 'Viji SuperAdmin',
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true
    }
  });
  console.log(`[✓] Super Admin active: ${superAdmin.email}`);

  // 9. Ensure Primary Teacher Viji exists and is clean
  console.log('9. Ensuring genuine Teacher profile for Viji...');
  const teacherPasswordHash = await bcrypt.hash('Viji@2026!', 12);
  const teacherUser = await prisma.user.upsert({
    where: { email: 'viji@vijikidsacademy.com' },
    update: {
      name: 'Viji',
      role: Role.TEACHER,
      phone: '+91 82208 53392',
      isActive: true
    },
    create: {
      email: 'viji@vijikidsacademy.com',
      passwordHash: teacherPasswordHash,
      name: 'Viji',
      role: Role.TEACHER,
      phone: '+91 82208 53392',
      isActive: true
    }
  });

  const teacherProfile = await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: {
      specialization: 'Level 1 & 2 Phonics, Sound Blending & Early Literacy',
      bio: 'Certified Jolly Phonics trainer with 8+ years experience guiding early readers to fluency.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE
    },
    create: {
      userId: teacherUser.id,
      specialization: 'Level 1 & 2 Phonics, Sound Blending & Early Literacy',
      bio: 'Certified Jolly Phonics trainer with 8+ years experience guiding early readers to fluency.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE
    }
  });
  console.log(`[✓] Lead Teacher active: ${teacherUser.email} (Director & Lead Trainer)`);

  // 10. Ensure genuine LMS courses are active
  console.log('10. Ensuring genuine LMS course catalog is active...');
  await prisma.course.upsert({
    where: { code: 'PHONICS-L1' },
    update: {
      title: 'Basic Phonics',
      slug: 'phonics-level-1',
      description: 'Master the 42 letter sounds, tactile sound recognition, and blend sounds to read first words with confidence.',
      level: CourseLevel.BEGINNER,
      fee: 1000.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true
    },
    create: {
      code: 'PHONICS-L1',
      title: 'Basic Phonics',
      slug: 'phonics-level-1',
      description: 'Master the 42 letter sounds, tactile sound recognition, and blend sounds to read first words with confidence.',
      level: CourseLevel.BEGINNER,
      fee: 1000.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true
    }
  });

  await prisma.course.upsert({
    where: { code: 'PHONICS-L2' },
    update: {
      title: 'Level 2 – Advanced Phonics & Spelling Rules',
      slug: 'phonics-level-2',
      description: 'Vowel digraphs (ai, ee, igh, oa, oo), alternative vowel spellings, tricky words, and fluent independent reading.',
      level: CourseLevel.INTERMEDIATE,
      fee: 1000.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true
    },
    create: {
      code: 'PHONICS-L2',
      title: 'Level 2 – Advanced Phonics & Spelling Rules',
      slug: 'phonics-level-2',
      description: 'Vowel digraphs (ai, ee, igh, oa, oo), alternative vowel spellings, tricky words, and fluent independent reading.',
      level: CourseLevel.INTERMEDIATE,
      fee: 1000.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true
    }
  });

  await prisma.course.upsert({
    where: { code: 'MASTERCLASS-01' },
    update: {
      title: '10-Day Phonics Masterclass for Parents & Educators',
      slug: 'phonics-masterclass-parents-educators',
      description: 'Hands-on synthetic phonics pedagogy, lesson planning, and certification for aspiring phonics tutors and proactive parents.',
      level: CourseLevel.MASTERCLASS,
      fee: 5500.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true
    },
    create: {
      code: 'MASTERCLASS-01',
      title: '10-Day Phonics Masterclass for Parents & Educators',
      slug: 'phonics-masterclass-parents-educators',
      description: 'Hands-on synthetic phonics pedagogy, lesson planning, and certification for aspiring phonics tutors and proactive parents.',
      level: CourseLevel.MASTERCLASS,
      fee: 5500.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true
    }
  });

  // 11. Final Count Report
  const remainingUsers = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true }
  });
  const remainingStudents = await prisma.student.count();
  const remainingParents = await prisma.parent.count();
  const remainingTeachers = await prisma.teacher.count();
  const remainingPayments = await prisma.payment.count();
  const remainingClasses = await prisma.liveClass.count();

  console.log('\n========================================================================');
  console.log('✅ ALL DUMMY DATA PURGED — DATABASE IS 100% CLEAN');
  console.log('========================================================================');
  console.log(`Remaining Users:    ${remainingUsers.length}`);
  console.log(`Remaining Students: ${remainingStudents}`);
  console.log(`Remaining Parents:  ${remainingParents}`);
  console.log(`Remaining Teachers: ${remainingTeachers}`);
  console.log(`Remaining Payments: ${remainingPayments}`);
  console.log(`Remaining Classes:  ${remainingClasses}`);
  console.log('\nPreserved Production Accounts:');
  remainingUsers.forEach(u => console.log(` [✓] [${u.role}] ${u.name} — ${u.email}`));
  console.log('========================================================================\n');
}

purgeAllNonProductionData()
  .catch((err) => {
    console.error('Error during purge:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
