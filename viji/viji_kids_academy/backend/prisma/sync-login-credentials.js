const { PrismaClient, Role, StudentStatus, TeacherStatus } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function syncCredentials() {
  console.log('--- Synchronizing credentials to database ---');

  // 1. Super Admin: Admin@2026
  const adminHash = await bcrypt.hash('Admin@2026', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: {
      passwordHash: adminHash,
      role: Role.SUPER_ADMIN,
      isActive: true,
      name: 'Viji SuperAdmin'
    },
    create: {
      email: 'admin@vijiskids.com',
      passwordHash: adminHash,
      name: 'Viji SuperAdmin',
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true
    }
  });
  console.log('✓ Admin synchronized:', admin.email);

  // 2. Teacher: Teacher@2026
  const teacherHash = await bcrypt.hash('Teacher@2026', 10);
  const teacherUser = await prisma.user.upsert({
    where: { email: 'viji@vijikidsacademy.com' },
    update: {
      passwordHash: teacherHash,
      role: Role.TEACHER,
      isActive: true,
      name: 'Viji'
    },
    create: {
      email: 'viji@vijikidsacademy.com',
      passwordHash: teacherHash,
      name: 'Viji',
      role: Role.TEACHER,
      phone: '+91 82208 53392',
      isActive: true
    }
  });
  await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: { status: TeacherStatus.ACTIVE },
    create: {
      userId: teacherUser.id,
      specialization: 'Level 1 & 2 Phonics, Sound Blending & Early Literacy',
      bio: 'Certified Jolly Phonics trainer with 8+ years experience.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE
    }
  });
  console.log('✓ Teacher synchronized:', teacherUser.email);

  // 3. Parent: Parent@123
  const parentHash = await bcrypt.hash('Parent@123', 10);
  const parentUser = await prisma.user.upsert({
    where: { email: 'parent@vijiskids.com' },
    update: {
      passwordHash: parentHash,
      role: Role.PARENT,
      isActive: true,
      name: 'Parent User'
    },
    create: {
      email: 'parent@vijiskids.com',
      passwordHash: parentHash,
      name: 'Parent User',
      role: Role.PARENT,
      phone: '+91 98765 43210',
      isActive: true
    }
  });
  const parentProfile = await prisma.parent.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: {
      userId: parentUser.id,
      city: 'Chennai',
      state: 'Tamil Nadu',
      country: 'India'
    }
  });
  console.log('✓ Parent synchronized:', parentUser.email);

  // 4. Student: Student@VKA2026!
  const studentHash = await bcrypt.hash('Student@VKA2026!', 10);
  const studentUser = await prisma.user.upsert({
    where: { email: 'vijiskidsacademy@gmail.com' },
    update: {
      passwordHash: studentHash,
      role: Role.STUDENT,
      isActive: true,
      name: 'VKA Student Learner'
    },
    create: {
      email: 'vijiskidsacademy@gmail.com',
      passwordHash: studentHash,
      name: 'VKA Student Learner',
      role: Role.STUDENT,
      phone: '+91 98765 43211',
      isActive: true
    }
  });
  await prisma.student.upsert({
    where: { userId: studentUser.id },
    update: {
      studentIdNumber: 'VKA-2026-001',
      parentId: parentProfile.id,
      currentStatus: StudentStatus.ACTIVE
    },
    create: {
      userId: studentUser.id,
      studentIdNumber: 'VKA-2026-001',
      parentId: parentProfile.id,
      gradeOrLevel: 'Level 1',
      age: '5',
      currentStatus: StudentStatus.ACTIVE
    }
  });
  console.log('✓ Student synchronized:', studentUser.email, 'ID: VKA-2026-001');

  console.log('=== ALL CREDENTIALS SUCCESSFULLY SYNCHRONIZED ===');
}

syncCredentials()
  .catch((err) => {
    console.error('Error synchronizing credentials:', err);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
