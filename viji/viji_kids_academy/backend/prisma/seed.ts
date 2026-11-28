import {
  PrismaClient,
  Role,
  TeacherStatus,
  CourseLevel,
  CourseStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();
const prisma = new PrismaClient();

function requiredSeedValue(name: string, minimumLength = 1): string {
  const value = process.env[name]?.trim();
  if (!value || value.length < minimumLength) {
    throw new Error(`${name} must be configured with at least ${minimumLength} characters.`);
  }
  return value;
}

/**
 * Demo-safe foundation seed.
 * 
 * Sets up only necessary foundation data:
 * - Administrator account
 * - Educator profile
 * - Course catalog
 * - General System Settings
 */
async function main() {
  const adminEmail = requiredSeedValue('SEED_ADMIN_EMAIL');
  const adminPassword = requiredSeedValue('SEED_ADMIN_PASSWORD', 12);
  const teacherEmail = requiredSeedValue('SEED_TEACHER_EMAIL');
  const teacherPassword = requiredSeedValue('SEED_TEACHER_PASSWORD', 12);
  const adminName = process.env.SEED_ADMIN_NAME?.trim() || 'Demo Administrator';
  const teacherName = process.env.SEED_TEACHER_NAME?.trim() || 'Demo Educator';

  console.log('--- Starting Demo Platform foundation seed ---');
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
  const teacherPasswordHash = await bcrypt.hash(teacherPassword, 10);

  // 1. Seed SUPER_ADMIN
  const superAdmin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: Role.SUPER_ADMIN,
      name: adminName,
      phone: null,
      passwordHash: adminPasswordHash,
      isActive: true,
    },
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      name: adminName,
      role: Role.SUPER_ADMIN,
      isActive: true,
    },
  });
  console.log(`[+] Administrator provisioned: ${superAdmin.id}`);

  // 2. Seed Primary TEACHER User & Profile
  const teacherUser = await prisma.user.upsert({
    where: { email: teacherEmail },
    update: {
      role: Role.TEACHER,
      name: teacherName,
      phone: null,
      passwordHash: teacherPasswordHash,
      isActive: true,
    },
    create: {
      email: teacherEmail,
      passwordHash: teacherPasswordHash,
      name: teacherName,
      role: Role.TEACHER,
      isActive: true,
    },
  });

  const teacherProfile = await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: {
      specialization: 'Level 1 & 2 Phonics, Sound Blending & Early Literacy',
      bio: 'Certified Jolly Phonics trainer with 8+ years experience guiding early readers to fluency.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE,
    },
    create: {
      userId: teacherUser.id,
      specialization: 'Level 1 & 2 Phonics, Sound Blending & Early Literacy',
      bio: 'Certified Jolly Phonics trainer with 8+ years experience guiding early readers to fluency.',
      qualifications: 'B.Ed in Early Childhood Education, Jolly Phonics Certified Trainer',
      status: TeacherStatus.ACTIVE,
    },
  });
  console.log(`[+] Educator provisioned: ${teacherUser.id}`);

  // 3. Seed Official Core LMS Courses
  const course1 = await prisma.course.upsert({
    where: { code: 'PHONICS-L1' },
    update: {
      title: 'Basic Phonics',
      slug: 'phonics-level-1',
      description: 'Master the 42 letter sounds, tactile sound recognition, and blend sounds to read first words with confidence.',
      level: CourseLevel.BEGINNER,
      fee: 1000.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
    create: {
      code: 'PHONICS-L1',
      title: 'Basic Phonics',
      slug: 'phonics-level-1',
      description: 'Master the 42 letter sounds, tactile sound recognition, and blend sounds to read first words with confidence.',
      level: CourseLevel.BEGINNER,
      fee: 1000.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
  });

  const course2 = await prisma.course.upsert({
    where: { code: 'PHONICS-L2' },
    update: {
      title: 'Level 2 – Advanced Phonics & Spelling Rules',
      slug: 'phonics-level-2',
      description: 'Vowel digraphs (ai, ee, igh, oa, oo), alternative vowel spellings, tricky words, and fluent independent reading.',
      level: CourseLevel.INTERMEDIATE,
      fee: 1000.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
    create: {
      code: 'PHONICS-L2',
      title: 'Level 2 – Advanced Phonics & Spelling Rules',
      slug: 'phonics-level-2',
      description: 'Vowel digraphs (ai, ee, igh, oa, oo), alternative vowel spellings, tricky words, and fluent independent reading.',
      level: CourseLevel.INTERMEDIATE,
      fee: 1000.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
  });

  const course3 = await prisma.course.upsert({
    where: { code: 'MASTERCLASS-01' },
    update: {
      title: '10-Day Phonics Masterclass for Parents & Educators',
      slug: 'phonics-masterclass-parents-educators',
      description: 'Hands-on synthetic phonics pedagogy, lesson planning, and certification for aspiring phonics tutors and proactive parents.',
      level: CourseLevel.MASTERCLASS,
      fee: 5500.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
    create: {
      code: 'MASTERCLASS-01',
      title: '10-Day Phonics Masterclass for Parents & Educators',
      slug: 'phonics-masterclass-parents-educators',
      description: 'Hands-on synthetic phonics pedagogy, lesson planning, and certification for aspiring phonics tutors and proactive parents.',
      level: CourseLevel.MASTERCLASS,
      fee: 5500.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
  });

  const course4 = await prisma.course.upsert({
    where: { code: 'GRAMMAR-KIDS' },
    update: {
      title: 'Advanced Grammar',
      slug: 'grammar-for-kids',
      description: 'English Grammar, Vocabulary & Writing Mastery for children aged 6 to 17 years.',
      level: CourseLevel.BEGINNER,
      fee: 1000.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
    create: {
      code: 'GRAMMAR-KIDS',
      title: 'Advanced Grammar',
      slug: 'grammar-for-kids',
      description: 'English Grammar, Vocabulary & Writing Mastery for children aged 6 to 17 years.',
      level: CourseLevel.BEGINNER,
      fee: 1000.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
  });

  const course5 = await prisma.course.upsert({
    where: { code: 'GRAMMAR-ADULTS' },
    update: {
      title: 'Grammar for Adults (Tutors & Parents)',
      slug: 'grammar-for-adults',
      description: 'English Grammar, Syntax & Teaching Methodology for Adults, Tutors & Parents.',
      level: CourseLevel.MASTERCLASS,
      fee: 5500.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
    create: {
      code: 'GRAMMAR-ADULTS',
      title: 'Grammar for Adults (Tutors & Parents)',
      slug: 'grammar-for-adults',
      description: 'English Grammar, Syntax & Teaching Methodology for Adults, Tutors & Parents.',
      level: CourseLevel.MASTERCLASS,
      fee: 5500.00,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      teacherId: teacherProfile.id,
      isPublished: true,
    },
  });
  console.log(`[+] Seeded 5 Official Courses: ${course1.code}, ${course2.code}, ${course3.code}, ${course4.code}, ${course5.code}`);

  // 4. Seed Platform System Settings
  await prisma.systemSetting.upsert({
    where: { key: 'general' },
    update: {
      value: {
        academyName: 'Demo Platform',
        contactEmail: 'demo@example.com',
        level1Fee: 4000,
        level2Fee: 4000,
        masterclassFee: 5500,
      },
    },
    create: {
      key: 'general',
      value: {
        academyName: 'Demo Platform',
        contactEmail: 'demo@example.com',
        level1Fee: 4000,
        level2Fee: 4000,
        masterclassFee: 5500,
      },
    },
  });

  console.log('--- Demo Platform foundation seed completed successfully ---');
}

main()
  .catch((e) => {
    console.error('Seed Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
