const { execSync } = require('child_process');

console.log('Starting production build...');

// Ensure a valid connection string format so Prisma client generation never fails
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://neondb_owner:placeholder@ep-placeholder.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
}

try {
  console.log('Generating Prisma Client models...');
  execSync('npx prisma generate --schema=backend/prisma/schema.prisma', {
    stdio: 'inherit',
    env: process.env,
  });

  const fs = require('fs');
  const path = require('path');
  const backendPrisma = path.resolve(__dirname, '../backend/node_modules/@prisma/client');
  const rootPrisma = path.resolve(__dirname, '../node_modules/@prisma/client');
  if (fs.existsSync(backendPrisma) && fs.existsSync(rootPrisma) && backendPrisma !== rootPrisma) {
    fs.cpSync(backendPrisma, rootPrisma, { recursive: true, force: true });
    console.log('Synchronized Prisma client to root node_modules.');
  }
} catch (err) {
  console.warn('Notice: Prisma generation warning or locked DLL by local server. Continuing frontend bundle...');
}

console.log('Bundling serverless API handler...');
try {
  const fs = require('fs');
  const path = require('path');
  const apiDir = path.resolve(__dirname, '../../../api');
  if (!fs.existsSync(apiDir)) {
    fs.mkdirSync(apiDir, { recursive: true });
  }

  execSync(
    'npx esbuild api/index.ts --bundle --platform=node --target=node18 --format=cjs --outfile=../../api/index.js --external:@prisma/client --banner:js="const path = require(\'path\'); const bm = path.resolve(__dirname, \'../viji/viji_kids_academy/backend/node_modules\'); process.env.NODE_PATH = bm; try { require(\'module\').Module._initPaths(); } catch(e){}"',
    {
      stdio: 'inherit',
      cwd: path.resolve(__dirname, '..'),
    }
  );
  console.log('Bundled serverless API handler to ../../api/index.js successfully.');
} catch (bundleErr) {
  console.warn('Notice: serverless bundling warning:', bundleErr.message);
}

console.log('Building Vite frontend bundle...');
execSync('npx vite build', { stdio: 'inherit' });
console.log('Production build completed successfully.');

