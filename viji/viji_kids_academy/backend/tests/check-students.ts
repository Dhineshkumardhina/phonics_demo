import dotenv from 'dotenv';
dotenv.config();
import { prisma, initDb, isDbConnected } from '../src/db';

async function main() {
  await initDb();
  console.log('Database connected:', isDbConnected());
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    include: { student: true }
  });
  console.log('Total students:', students.length);
  for (const s of students) {
    console.log(`- ${s.name} (${s.email}), Student ID: ${s.student?.studentIdNumber}, Created: ${s.createdAt}`);
  }
}

main().catch(console.error).finally(() => process.exit(0));
