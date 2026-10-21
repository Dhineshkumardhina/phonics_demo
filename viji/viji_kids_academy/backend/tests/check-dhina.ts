import dotenv from 'dotenv';
dotenv.config();
import { prisma, initDb } from '../src/db';

async function main() {
  await initDb();
  const u = await prisma.user.findFirst({
    where: { email: 'dhineshkumardhina18@gmail.com' },
    include: { student: true, parent: true }
  });
  console.log('User found:', u ? {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    hasPasswordHash: !!u.passwordHash,
    student: u.student,
    parent: u.parent
  } : 'NOT FOUND');
}

main().catch(console.error).finally(() => process.exit(0));
