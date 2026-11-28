import { Role, StudentStatus, TeacherStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { prisma } from '../src/db';
dotenv.config();

function requiredSeedValue(name: string, minimumLength = 1): string {
  const value = process.env[name]?.trim();
  if (!value || value.length < minimumLength) {
    throw new Error(`${name} must be configured with at least ${minimumLength} characters.`);
  }
  return value;
}

export const SEED_ACCOUNTS = {
  ADMIN: {
    email: requiredSeedValue('SEED_ADMIN_EMAIL'),
    password: requiredSeedValue('SEED_ADMIN_PASSWORD', 12),
    name: process.env.SEED_ADMIN_NAME?.trim() || 'Demo Administrator',
    role: Role.SUPER_ADMIN,
  },
  TEACHER: {
    email: requiredSeedValue('SEED_TEACHER_EMAIL'),
    password: requiredSeedValue('SEED_TEACHER_PASSWORD', 12),
    name: process.env.SEED_TEACHER_NAME?.trim() || 'Demo Educator',
    role: Role.TEACHER,
  },
  STUDENT: {
    email: requiredSeedValue('SEED_STUDENT_EMAIL'),
    studentId: 'DEMO-2026-001',
    password: requiredSeedValue('SEED_STUDENT_PASSWORD', 12),
    name: process.env.SEED_STUDENT_NAME?.trim() || 'Demo Learner',
    role: Role.STUDENT,
    grade: 'Foundation Learning',
  }
};

async function setupProductionCredentials() {
  console.log('========================================================================');
  console.log('Provisioning configured Demo Platform accounts');
  console.log('========================================================================\n');

  // Use 8 rounds for edge worker compatibility (< 25ms CPU time)
  const HASH_ROUNDS = 8;

  // 1. Super Admin
  const adminHash = await bcrypt.hash(SEED_ACCOUNTS.ADMIN.password, HASH_ROUNDS);
  const adminUser = await prisma.user.upsert({
    where: { email: SEED_ACCOUNTS.ADMIN.email },
    update: {
      passwordHash: adminHash,
      role: Role.SUPER_ADMIN,
      name: SEED_ACCOUNTS.ADMIN.name,
      phone: null,
      isActive: true
    },
    create: {
      email: SEED_ACCOUNTS.ADMIN.email,
      passwordHash: adminHash,
      name: SEED_ACCOUNTS.ADMIN.name,
      role: Role.SUPER_ADMIN,
      isActive: true
    }
  });
  console.log(`[✓] Administrator provisioned: ${adminUser.id}`);

  // 2. Educator
  const teacherHash = await bcrypt.hash(SEED_ACCOUNTS.TEACHER.password, HASH_ROUNDS);
  const teacherUser = await prisma.user.upsert({
    where: { email: SEED_ACCOUNTS.TEACHER.email },
    update: {
      passwordHash: teacherHash,
      role: Role.TEACHER,
      name: SEED_ACCOUNTS.TEACHER.name,
      phone: null,
      isActive: true
    },
    create: {
      email: SEED_ACCOUNTS.TEACHER.email,
      passwordHash: teacherHash,
      name: SEED_ACCOUNTS.TEACHER.name,
      role: Role.TEACHER,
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
  console.log(`[✓] Educator provisioned: ${teacherUser.id}`);

  // 3. Demo learner account
  const studentHash = await bcrypt.hash(SEED_ACCOUNTS.STUDENT.password, HASH_ROUNDS);
  const studentUser = await prisma.user.upsert({
    where: { email: SEED_ACCOUNTS.STUDENT.email },
    update: {
      passwordHash: studentHash,
      role: Role.STUDENT,
      name: SEED_ACCOUNTS.STUDENT.name,
      phone: null,
      isActive: true
    },
    create: {
      email: SEED_ACCOUNTS.STUDENT.email,
      passwordHash: studentHash,
      name: SEED_ACCOUNTS.STUDENT.name,
      role: Role.STUDENT,
      isActive: true
    }
  });

  await prisma.student.upsert({
    where: { userId: studentUser.id },
    update: {
      studentIdNumber: SEED_ACCOUNTS.STUDENT.studentId,
      gradeOrLevel: SEED_ACCOUNTS.STUDENT.grade,
      currentStatus: StudentStatus.ACTIVE
    },
    create: {
      userId: studentUser.id,
      studentIdNumber: SEED_ACCOUNTS.STUDENT.studentId,
      gradeOrLevel: SEED_ACCOUNTS.STUDENT.grade,
      currentStatus: StudentStatus.ACTIVE
    }
  });
  console.log(`[✓] Demo learner provisioned: ${studentUser.id} (${SEED_ACCOUNTS.STUDENT.studentId})`);

  console.log('\n========================================================================');
  console.log('Demo accounts provisioned successfully');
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
