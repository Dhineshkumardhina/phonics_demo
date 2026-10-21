import {
  PrismaClient,
  Role,
  TeacherStatus,
  CourseLevel,
  CourseStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * CLEAN PRODUCTION SEED
 * 
 * Sets up only necessary foundation data:
 * - Super Administrator account
 * - Primary Teacher profile
 * - Official Phonics Courses (Level 1, Level 2, Masterclass)
 * - General System Settings
 * 
 * Does NOT seed any mock/dummy students, parents, submissions, payments, or inquiries.
 */
async function main() {
  console.log('--- Starting Clean VIJI PHONICS ACADEMY Database Initialization ---');

  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const teacherPasswordHash = await bcrypt.hash('teacher123', 10);

  // 1. Seed SUPER_ADMIN
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: {
      role: Role.SUPER_ADMIN,
      name: 'Viji SuperAdmin',
      phone: '+91 82208 53392',
      passwordHash: adminPasswordHash,
      isActive: true,
    },
    create: {
      email: 'admin@vijiskids.com',
      passwordHash: adminPasswordHash,
      name: 'Viji SuperAdmin',
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true,
    },
  });
  console.log(`[+] Primary Administrator ready: ${superAdmin.email}`);

  // 2. Seed Primary TEACHER User & Profile
  const teacherUser = await prisma.user.upsert({
    where: { email: 'viji@vijikidsacademy.com' },
    update: {
      role: Role.TEACHER,
      name: 'Viji',
      phone: '+91 82208 53392',
      passwordHash: teacherPasswordHash,
      isActive: true,
    },
    create: {
      email: 'viji@vijikidsacademy.com',
      passwordHash: teacherPasswordHash,
      name: 'Viji',
      role: Role.TEACHER,
      phone: '+91 82208 53392',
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
  console.log(`[+] Primary Teacher ready: ${teacherUser.email}`);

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
        academyName: 'Vijis Kids Academy',
        whatsappNumber: '8220853392',
        level1Fee: 4000,
        level2Fee: 4000,
        masterclassFee: 5500,
      },
    },
    create: {
      key: 'general',
      value: {
        academyName: 'Vijis Kids Academy',
        whatsappNumber: '8220853392',
        level1Fee: 4000,
        level2Fee: 4000,
        masterclassFee: 5500,
      },
    },
  });

  console.log('--- VIJI PHONICS ACADEMY Clean Database Seed Completed Successfully ---');
  console.log('No dummy/mock students, parents, attendance, payments, or inquiries seeded.');
}

main()
  .catch((e) => {
    console.error('Seed Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
