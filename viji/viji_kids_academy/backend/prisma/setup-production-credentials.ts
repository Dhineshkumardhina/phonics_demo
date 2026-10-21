import { Role, StudentStatus, TeacherStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { prisma } from '../src/db';
dotenv.config();

export const PRODUCTION_ACCOUNTS = {
  ADMIN: {
    email: 'admin@vijiskids.com',
    password: 'Admin@2026',
    name: 'Viji SuperAdmin',
    role: Role.SUPER_ADMIN,
    phone: '+91 82208 53392',
    portalUrl: '/admin/login'
  },
  TEACHER: {
    email: 'viji@vijikidsacademy.com',
    password: 'Teacher@2026',
    name: 'Viji (Academy Director & Lead Trainer)',
    role: Role.TEACHER,
    phone: '+91 82208 53392',
    portalUrl: '/teacher/login'
  },
  STUDENT: {
    email: 'vijiskidsacademy@gmail.com',
    studentId: 'VKA-2026-001',
    password: 'Student@VKA2026!',
    name: 'VKA Student Learner',
    role: Role.STUDENT,
    grade: 'Phonics Foundation & Masterclass',
    phone: '+91 82208 53392',
    portalUrl: '/student/login'
  }
};

async function setupProductionCredentials() {
  console.log('========================================================================');
  console.log('🔑 CONFIGURING REAL PRODUCTION CREDENTIALS FOR VIJI PHONICS ACADEMY');
  console.log('========================================================================\n');

  // Use 8 rounds for edge worker compatibility (< 25ms CPU time)
  const HASH_ROUNDS = 8;

  // 1. Super Admin
  const adminHash = await bcrypt.hash(PRODUCTION_ACCOUNTS.ADMIN.password, HASH_ROUNDS);
  const adminUser = await prisma.user.upsert({
    where: { email: PRODUCTION_ACCOUNTS.ADMIN.email },
    update: {
      passwordHash: adminHash,
      role: Role.SUPER_ADMIN,
      name: PRODUCTION_ACCOUNTS.ADMIN.name,
      phone: PRODUCTION_ACCOUNTS.ADMIN.phone,
      isActive: true
    },
    create: {
      email: PRODUCTION_ACCOUNTS.ADMIN.email,
      passwordHash: adminHash,
      name: PRODUCTION_ACCOUNTS.ADMIN.name,
      role: Role.SUPER_ADMIN,
      phone: PRODUCTION_ACCOUNTS.ADMIN.phone,
      isActive: true
    }
  });
  console.log(`[✓] Super Admin Configured: ${adminUser.email}`);

  // 2. Lead Teacher (Viji)
  const teacherHash = await bcrypt.hash(PRODUCTION_ACCOUNTS.TEACHER.password, HASH_ROUNDS);
  const teacherUser = await prisma.user.upsert({
    where: { email: PRODUCTION_ACCOUNTS.TEACHER.email },
    update: {
      passwordHash: teacherHash,
      role: Role.TEACHER,
      name: PRODUCTION_ACCOUNTS.TEACHER.name,
      phone: PRODUCTION_ACCOUNTS.TEACHER.phone,
      isActive: true
    },
    create: {
      email: PRODUCTION_ACCOUNTS.TEACHER.email,
      passwordHash: teacherHash,
      name: PRODUCTION_ACCOUNTS.TEACHER.name,
      role: Role.TEACHER,
      phone: PRODUCTION_ACCOUNTS.TEACHER.phone,
      isActive: true
    }
  });

  await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: {
      specialization: 'Jolly Phonics, Sound Blending, Early Reading & Teacher Pedagogy',
      bio: 'Certified Jolly Phonics Lead Trainer & Founder with 8+ years of dedicated experience guiding early readers to fluency.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE
    },
    create: {
      userId: teacherUser.id,
      specialization: 'Jolly Phonics, Sound Blending, Early Reading & Teacher Pedagogy',
      bio: 'Certified Jolly Phonics Lead Trainer & Founder with 8+ years of dedicated experience guiding early readers to fluency.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE
    }
  });
  console.log(`[✓] Lead Teacher Configured: ${teacherUser.email}`);

  // 3. Student Account (VKA Student Learner)
  const studentHash = await bcrypt.hash(PRODUCTION_ACCOUNTS.STUDENT.password, HASH_ROUNDS);
  const studentUser = await prisma.user.upsert({
    where: { email: PRODUCTION_ACCOUNTS.STUDENT.email },
    update: {
      passwordHash: studentHash,
      role: Role.STUDENT,
      name: PRODUCTION_ACCOUNTS.STUDENT.name,
      phone: PRODUCTION_ACCOUNTS.STUDENT.phone,
      isActive: true
    },
    create: {
      email: PRODUCTION_ACCOUNTS.STUDENT.email,
      passwordHash: studentHash,
      name: PRODUCTION_ACCOUNTS.STUDENT.name,
      role: Role.STUDENT,
      phone: PRODUCTION_ACCOUNTS.STUDENT.phone,
      isActive: true
    }
  });

  await prisma.student.upsert({
    where: { userId: studentUser.id },
    update: {
      studentIdNumber: PRODUCTION_ACCOUNTS.STUDENT.studentId,
      gradeOrLevel: PRODUCTION_ACCOUNTS.STUDENT.grade,
      currentStatus: StudentStatus.ACTIVE
    },
    create: {
      userId: studentUser.id,
      studentIdNumber: PRODUCTION_ACCOUNTS.STUDENT.studentId,
      gradeOrLevel: PRODUCTION_ACCOUNTS.STUDENT.grade,
      currentStatus: StudentStatus.ACTIVE
    }
  });
  console.log(`[✓] Student Account Configured: ${studentUser.email} (ID: ${PRODUCTION_ACCOUNTS.STUDENT.studentId})`);

  console.log('\n========================================================================');
  console.log('✅ ALL PRODUCTION CREDENTIALS ACTIVE & READY');
  console.log('========================================================================');
}

setupProductionCredentials()
  .catch((err) => {
    console.error('Failed to configure production credentials:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
