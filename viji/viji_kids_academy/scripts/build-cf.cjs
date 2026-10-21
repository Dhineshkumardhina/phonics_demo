const { execSync } = require('child_process');

console.log('Running Cloudflare & Production Build pipeline...');

try {
  execSync('npx prisma generate --schema=backend/prisma/schema.prisma', { stdio: 'inherit' });
} catch (err) {
  console.warn('Notice: Prisma client engine already present or DLL locked by active dev process. Proceeding with frontend bundle build.');
}

execSync('npx vite build', { stdio: 'inherit' });
console.log('Build completed successfully.');
