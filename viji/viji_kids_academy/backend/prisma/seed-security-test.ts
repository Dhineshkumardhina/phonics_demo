import {
  PrismaClient,
  Role,
  StudentStatus,
  TeacherStatus,
  CourseLevel,
  EnrollmentStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export async function seedSecurityTestingAccounts() {
  console.log('===========================================================');
  console.log('   INITIALIZING OWASP ZAP SECURITY TESTING ENVIRONMENT     ');
  console.log('===========================================================');

  const adminHash = await bcrypt.hash('TestAdmin123!', 10);
  const teacherHash = await bcrypt.hash('TestTeacher123!', 10);
  const parentHash = await bcrypt.hash('TestParent123!', 10);
  const studentHash = await bcrypt.hash('TestStudent123!', 10);

  // 1. SUPER_ADMIN Test Account
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@vijiskids.com' },
    update: { passwordHash: adminHash, role: Role.SUPER_ADMIN, isActive: true },
    create: {
      email: 'admin@vijiskids.com',
      passwordHash: adminHash,
      name: 'Security Admin',
      role: Role.SUPER_ADMIN,
      phone: '+91 82208 53392',
      isActive: true,
    },
  });
  console.log(`[+] SUPER_ADMIN account ready: ${superAdmin.email} / TestAdmin123!`);

  // 2. TEACHER 1 Account (Authorized for Course 1)
  const teacherUser1 = await prisma.user.upsert({
    where: { email: 'sarah@vijiskids.com' },
    update: { passwordHash: teacherHash, role: Role.TEACHER, isActive: true },
    create: {
      email: 'sarah@vijiskids.com',
      passwordHash: teacherHash,
      name: 'Ms. Sarah (Teacher 1)',
      role: Role.TEACHER,
      phone: '+91 82208 53393',
      isActive: true,
    },
  });
  const teacherProfile1 = await prisma.teacher.upsert({
    where: { userId: teacherUser1.id },
    update: { status: TeacherStatus.ACTIVE },
    create: {
      userId: teacherUser1.id,
      specialization: 'Phonics Level 1 & 2',
      status: TeacherStatus.ACTIVE,
    },
  });
  console.log(`[+] TEACHER 1 account ready: ${teacherUser1.email} / TestTeacher123!`);

  // 3. TEACHER 2 Account (For IDOR cross-teacher boundary testing)
  const teacherUser2 = await prisma.user.upsert({
    where: { email: 'priya.teacher@vijiskids.com' },
    update: { passwordHash: teacherHash, role: Role.TEACHER, isActive: true },
    create: {
      email: 'priya.teacher@vijiskids.com',
      passwordHash: teacherHash,
      name: 'Ms. Priya (Teacher 2)',
      role: Role.TEACHER,
      phone: '+91 82208 53394',
      isActive: true,
    },
  });
  const _teacherProfile2 = await prisma.teacher.upsert({
    where: { userId: teacherUser2.id },
    update: { status: TeacherStatus.ACTIVE },
    create: {
      userId: teacherUser2.id,
      specialization: 'Grammar & Creative Writing',
      status: TeacherStatus.ACTIVE,
    },
  });
  console.log(`[+] TEACHER 2 account ready: ${teacherUser2.email} / TestTeacher123!`);

  // 4. PARENT 1 Account
  const parentUser1 = await prisma.user.upsert({
    where: { email: 'parent@vijiskids.com' },
    update: { passwordHash: parentHash, role: Role.PARENT, isActive: true },
    create: {
      email: 'parent@vijiskids.com',
      passwordHash: parentHash,
      name: 'Parent One (Priya)',
      role: Role.PARENT,
      phone: '+91 98765 43210',
      isActive: true,
    },
  });
  const parentProfile1 = await prisma.parent.upsert({
    where: { userId: parentUser1.id },
    update: { city: 'Chennai' },
    create: { userId: parentUser1.id, city: 'Chennai', country: 'India' },
  });
  console.log(`[+] PARENT 1 account ready: ${parentUser1.email} / TestParent123!`);

  // 5. PARENT 2 Account (For IDOR cross-parent child access testing)
  const parentUser2 = await prisma.user.upsert({
    where: { email: 'parent2@vijiskids.com' },
    update: { passwordHash: parentHash, role: Role.PARENT, isActive: true },
    create: {
      email: 'parent2@vijiskids.com',
      passwordHash: parentHash,
      name: 'Parent Two (Karthik)',
      role: Role.PARENT,
      phone: '+91 98765 43219',
      isActive: true,
    },
  });
  const parentProfile2 = await prisma.parent.upsert({
    where: { userId: parentUser2.id },
    update: { city: 'Bengaluru' },
    create: { userId: parentUser2.id, city: 'Bengaluru', country: 'India' },
  });
  console.log(`[+] PARENT 2 account ready: ${parentUser2.email} / TestParent123!`);

  // 6. STUDENT 1 (Child of Parent 1)
  const studentUser1 = await prisma.user.upsert({
    where: { email: 'student@vijiskids.com' },
    update: { passwordHash: studentHash, role: Role.STUDENT, isActive: true },
    create: {
      email: 'student@vijiskids.com',
      passwordHash: studentHash,
      name: 'Aarav Kumar (Student 1)',
      role: Role.STUDENT,
      phone: '+91 98765 43210',
      isActive: true,
    },
  });
  const studentProfile1 = await prisma.student.upsert({
    where: { userId: studentUser1.id },
    update: { parentId: parentProfile1.id },
    create: {
      studentIdNumber: `VKA-SEC-${Date.now().toString().slice(-4)}-1`,
      userId: studentUser1.id,
      parentId: parentProfile1.id,
      age: '6 years',
      gradeOrLevel: 'Level 1 Phonics',
      currentStatus: StudentStatus.ACTIVE,
    },
  });
  console.log(`[+] STUDENT 1 account ready: ${studentUser1.email} / TestStudent123! (Parent 1)`);

  // 7. STUDENT 2 (Child of Parent 1)
  const studentUser2 = await prisma.user.upsert({
    where: { email: 'ananya@vijiskids.com' },
    update: { passwordHash: studentHash, role: Role.STUDENT, isActive: true },
    create: {
      email: 'ananya@vijiskids.com',
      passwordHash: studentHash,
      name: 'Ananya Kumar (Student 2)',
      role: Role.STUDENT,
      phone: '+91 98765 43210',
      isActive: true,
    },
  });
  const _studentProfile2 = await prisma.student.upsert({
    where: { userId: studentUser2.id },
    update: { parentId: parentProfile1.id },
    create: {
      studentIdNumber: `VKA-SEC-${Date.now().toString().slice(-4)}-2`,
      userId: studentUser2.id,
      parentId: parentProfile1.id,
      age: '8 years',
      gradeOrLevel: 'Level 2 Phonics',
      currentStatus: StudentStatus.ACTIVE,
    },
  });
  console.log(`[+] STUDENT 2 account ready: ${studentUser2.email} / TestStudent123! (Parent 1)`);

  // 8. STUDENT 3 (Child of Parent 2 - for IDOR verification)
  const studentUser3 = await prisma.user.upsert({
    where: { email: 'student3@vijiskids.com' },
    update: { passwordHash: studentHash, role: Role.STUDENT, isActive: true },
    create: {
      email: 'student3@vijiskids.com',
      passwordHash: studentHash,
      name: 'Rohan Karthik (Student 3)',
      role: Role.STUDENT,
      phone: '+91 98765 43219',
      isActive: true,
    },
  });
  const _studentProfile3 = await prisma.student.upsert({
    where: { userId: studentUser3.id },
    update: { parentId: parentProfile2.id },
    create: {
      studentIdNumber: `VKA-SEC-${Date.now().toString().slice(-4)}-3`,
      userId: studentUser3.id,
      parentId: parentProfile2.id,
      age: '5 years',
      gradeOrLevel: 'Foundation Phonics',
      currentStatus: StudentStatus.ACTIVE,
    },
  });
  console.log(`[+] STUDENT 3 account ready: ${studentUser3.email} / TestStudent123! (Parent 2)`);

  // 9. Seed Course 1 (Teacher 1)
  const course1 = await prisma.course.upsert({
    where: { code: 'TEST-PHONICS-L1' },
    update: { teacherId: teacherProfile1.id, isPublished: true },
    create: {
      code: 'TEST-PHONICS-L1',
      title: 'Security Testing: Foundation Phonics',
      slug: 'security-testing-foundation-phonics',
      description: 'Course target for authorized DAST and access control testing.',
      level: CourseLevel.BEGINNER,
      fee: 1000.0,
      currency: 'INR',
      teacherId: teacherProfile1.id,
      isPublished: true,
    },
  });

  // 10. Enroll Student 1 in Course 1
  await prisma.enrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: studentProfile1.id,
        courseId: course1.id,
      },
    },
    update: { status: EnrollmentStatus.ACTIVE },
    create: {
      studentId: studentProfile1.id,
      courseId: course1.id,
      status: EnrollmentStatus.ACTIVE,
    },
  });

  console.log('===========================================================');
  console.log('   OWASP ZAP SECURITY ACCOUNTS READY FOR TESTING           ');
  console.log('===========================================================');
}

if (require.main === module) {
  seedSecurityTestingAccounts()
    .catch((e) => {
      console.error('Failed to seed security testing accounts:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
