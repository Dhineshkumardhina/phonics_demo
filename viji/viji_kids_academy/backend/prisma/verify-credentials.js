const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function verify() {
  const users = await prisma.user.findMany({
    include: { student: true }
  });

  const credentialsToCheck = [
    { email: 'admin@vijiskids.com', pass: 'Admin@2026', expectedRole: 'SUPER_ADMIN' },
    { email: 'viji@vijikidsacademy.com', pass: 'Teacher@2026', expectedRole: 'TEACHER' },
    { email: 'parent@vijiskids.com', pass: 'Parent@123', expectedRole: 'PARENT' },
    { email: 'vijiskidsacademy@gmail.com', pass: 'Student@VKA2026!', expectedRole: 'STUDENT', studentId: 'VKA-2026-001' }
  ];

  console.log('=== VERIFYING CREDENTIALS IN NEON DATABASE ===');
  for (const cred of credentialsToCheck) {
    const user = users.find(u => u.email === cred.email);
    if (!user) {
      console.error(`❌ User ${cred.email} NOT FOUND in database!`);
      continue;
    }
    const isPasswordValid = await bcrypt.compare(cred.pass, user.passwordHash);
    const isRoleMatch = user.role === cred.expectedRole;
    const isStudentIdMatch = !cred.studentId || user.student?.studentIdNumber === cred.studentId;

    if (isPasswordValid && isRoleMatch && isStudentIdMatch) {
      console.log(`✅ SUCCESS: [${user.role}] ${user.email} -> Password & Profile Verified!`);
    } else {
      console.error(`❌ FAILED for ${user.email}: ValidPass=${isPasswordValid}, RoleMatch=${isRoleMatch}, IdMatch=${isStudentIdMatch}`);
    }
  }
}

verify()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
